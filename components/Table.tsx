"use client";
import React, { useState, useEffect } from "react";
import { v4 as uuidv4 } from "uuid";
import { formatDateTime, parseDateTime, addHours } from "../utils/date";
import { activityTypes, percentOptions, layTimes } from "../utils/constants";
import {
  Table, TableHeader, TableColumn, TableBody, TableRow, TableCell, Button,
  Dropdown, DropdownTrigger, DropdownMenu, DropdownItem,
  Modal, ModalContent, ModalHeader, ModalBody, ModalFooter,
  Input, DatePicker
} from "@heroui/react";
import { CalendarDateTime } from "@internationalized/date";
import { AdjustIcon, DuplicateIcon, TrashIcon } from "./icons";

interface RowData {
  id: string;
  day: string;
  activityType: string;
  from: string; // "YYYY-MM-DDTHH:mm"
  durationMs: number;
  percent: number;
  to: string; // "YYYY-MM-DDTHH:mm"
  remarks: string;
  deductionMs: number;
  hasTimeConflict?: boolean;
}

const pad = (n: number) => n.toString().padStart(2, "0");

// default one hour
const DEFAULT_DURATION_MS = 60 * 60 * 1000;

// format milliseconds to "00d 00:00"
const formatDurationMs = (ms: number): string => {
  if (!ms || ms <= 0) return "00d 00:00";
  const totalMinutes = Math.floor(ms / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes - days * 24 * 60) / 60);
  const minutes = totalMinutes % 60;
  return `${pad(days)}d ${pad(hours)}:${pad(minutes)}`;
};

// parse string like "00d 01:00" or "1:00" into ms
const parseDurationStringToMs = (input: string): number => {
  if (!input) return 0;
  const s = input.trim();
  const fullMatch = s.match(/^(\d+)d\s+(\d{1,2}):(\d{2})$/);
  if (fullMatch) {
    const days = Number(fullMatch[1]);
    const hours = Number(fullMatch[2]);
    const minutes = Number(fullMatch[3]);
    return ((days * 24 + hours) * 60 + minutes) * 60000;
  }
  const shortMatch = s.match(/^(\d{1,2}):(\d{2})$/);
  if (shortMatch) {
    const hours = Number(shortMatch[1]);
    const minutes = Number(shortMatch[2]);
    return (hours * 60 + minutes) * 60000;
  }
  const numeric = Number(s.replace(",", "."));
  if (!isNaN(numeric)) {
    return Math.round(numeric * 3600 * 1000);
  }
  return 0;
};

// conversion helpers between "YYYY-MM-DDTHH:mm" string and CalendarDateTime
const toCalendarDateTime = (s?: string): CalendarDateTime | undefined => {
  if (!s) return undefined;
  const d = new Date(s);
  if (isNaN(d.getTime())) return undefined;
  return new CalendarDateTime(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes());
};

const dateValueToString = (value: any): string => {
  if (!value) return "";
  const year = value.year;
  const month = String(value.month ?? 1).padStart(2, "0");
  const day = String(value.day ?? 1).padStart(2, "0");
  const hour = String(value.hour ?? 0).padStart(2, "0");
  const minute = String(value.minute ?? 0).padStart(2, "0");
  return `${year}-${month}-${day}T${hour}:${minute}`;
};

export default function TableComponent() {
  const [portActivities, setPortActivities] = useState<RowData[][]>(layTimes.map(() => []));
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [adjustId, setAdjustId] = useState<string | null>(null);
  const [selectedLayTime, setSelectedLayTime] = useState<number | null>(null);

  const rows = selectedLayTime !== null ? portActivities[selectedLayTime] : [];

  // create a RowData with sensible defaults; keep names descriptive
  const createRow = (overrides?: Partial<RowData>): RowData => {
    const now = new Date();
    const baseFrom = overrides?.from ?? formatDateTime(now);
    const baseDurationMs = overrides?.durationMs ?? DEFAULT_DURATION_MS;
    const parsedFrom = parseDateTime(baseFrom);
    const computedTo = overrides?.to ?? formatDateTime(new Date(parsedFrom.getTime() + baseDurationMs));
    const percent = overrides?.percent ?? 100;
    const deductionMs = Math.round(baseDurationMs * (percent / 100));
    const dayLabel = overrides?.day ?? parsedFrom.toLocaleDateString("en-US", { weekday: "long" });

    return {
      id: overrides?.id ?? uuidv4(),
      day: dayLabel,
      activityType: overrides?.activityType ?? "Unknown",
      from: baseFrom,
      durationMs: baseDurationMs,
      percent,
      to: computedTo,
      remarks: overrides?.remarks ?? "",
      deductionMs,
      hasTimeConflict: overrides?.hasTimeConflict ?? false,
    };
  };

  // when a Lay Time is selected and no activities yet -> create initial row
  useEffect(() => {
    if (selectedLayTime !== null && portActivities[selectedLayTime].length === 0) {
      const now = new Date();
      const fromStr = formatDateTime(now);
      const toStr = formatDateTime(addHours(now, 1));
      const initialRow = createRow({ from: fromStr, to: toStr, durationMs: DEFAULT_DURATION_MS, day: now.toLocaleDateString("en-US", { weekday: "long" }) });
      setPortActivities((prev) => {
        const newActivities = [...prev];
        newActivities[selectedLayTime] = [initialRow];
        return newActivities;
      });
    }
  }, [selectedLayTime]);

  // helper: check if this candidate overlaps any other row (excluding itself)
  const doesOverlapAny = (candidateRow: RowData, rowList: RowData[]): boolean => {
    if (!candidateRow.from || !candidateRow.to) return false;
    const candidateStart = parseDateTime(candidateRow.from).getTime();
    const candidateEnd = parseDateTime(candidateRow.to).getTime();
    return rowList.some((otherRow) => {
      if (otherRow.id === candidateRow.id) return false;
      if (!otherRow.from || !otherRow.to) return false;
      const otherStart = parseDateTime(otherRow.from).getTime();
      const otherEnd = parseDateTime(otherRow.to).getTime();
      return Math.max(candidateStart, otherStart) < Math.min(candidateEnd, otherEnd);
    });
  };

  // helper: check chain consistency with previous and next rows (by chronological order)
  // chain is ok if previous.to === current.from (or no previous) AND current.to === next.from (or no next)
  const isChainConsistent = (candidateRow: RowData, rowList: RowData[]): boolean => {
    // sort rows by from time (treat missing from as end)
    const sortedRows = [...rowList].sort((a, b) => {
      if (!a.from) return 1;
      if (!b.from) return -1;
      return parseDateTime(a.from).getTime() - parseDateTime(b.from).getTime();
    });
    const index = sortedRows.findIndex((r) => r.id === candidateRow.id);
    if (index === -1) return true; // not found -> can't say it's inconsistent
    const previousRow = sortedRows[index - 1];
    const nextRow = sortedRows[index + 1];

    const previousMatches = !previousRow || (previousRow.to === candidateRow.from);
    const nextMatches = !nextRow || (candidateRow.to === nextRow.from);
    return previousMatches && nextMatches;
  };

  // updateRow: changedField can be "from"|"durationMs"|undefined
  // variable names are descriptive
  const updateRow = (rowId: string, updates: Partial<RowData>, meta?: { changedField?: string }) => {
    if (selectedLayTime === null) return;
    setPortActivities((previousActivities) => {
      const newActivities = [...previousActivities];
      newActivities[selectedLayTime] = newActivities[selectedLayTime].map((existingRow) => {
        if (existingRow.id !== rowId) return existingRow;

        const updatedRow: RowData = { ...existingRow, ...updates };

        // if 'from' changed -> recompute 'to' using durationMs (if available) and then check conflicts
        if (meta?.changedField === "from") {
          if (updatedRow.from) {
            const parsedFrom = parseDateTime(updatedRow.from);
            if (!isNaN(parsedFrom.getTime())) {
              updatedRow.to = formatDateTime(new Date(parsedFrom.getTime() + (updatedRow.durationMs || 0)));
            }
          }
        }

        // if duration changed -> recompute 'to' if from exists
        if (meta?.changedField === "durationMs") {
          if (updatedRow.from) {
            const parsedFrom = parseDateTime(updatedRow.from);
            if (!isNaN(parsedFrom.getTime())) {
              updatedRow.to = formatDateTime(new Date(parsedFrom.getTime() + (updatedRow.durationMs || 0)));
            }
          }
        }

        // recompute deductionMs always
        updatedRow.deductionMs = Math.round((updatedRow.durationMs || 0) * (updatedRow.percent / 100));

        // Determine whether this updated row now needs an Adjust:
        // Need Adjust if either:
        // 1) It overlaps any other row OR
        // 2) It is not chained correctly with previous/next rows
        const overlapDetected = doesOverlapAny(updatedRow, newActivities[selectedLayTime]);
        const chainOk = isChainConsistent(updatedRow, newActivities[selectedLayTime]);
        updatedRow.hasTimeConflict = overlapDetected || !chainOk;

        return updatedRow;
      });
      return newActivities;
    });
  };

  const addRow = () => {
    if (selectedLayTime === null) return;
    setPortActivities((previousActivities) => {
      const newActivities = [...previousActivities];
      const currentRows = newActivities[selectedLayTime];
      const lastRow = currentRows[currentRows.length - 1];
      const nextFrom = lastRow?.to ?? formatDateTime(new Date());
      const nextTo = formatDateTime(addHours(parseDateTime(nextFrom), 1));
      const newRow = createRow({ from: nextFrom, to: nextTo, durationMs: DEFAULT_DURATION_MS });
      newActivities[selectedLayTime] = [...currentRows, newRow];
      return newActivities;
    });
  };

  const cloneRow = (rowId: string) => {
    if (selectedLayTime === null) return;
    setPortActivities((previousActivities) => {
      const newActivities = [...previousActivities];
      const currentRows = newActivities[selectedLayTime];
      const rowIndex = currentRows.findIndex((r) => r.id === rowId);
      if (rowIndex === -1) return previousActivities;
      const sourceRow = currentRows[rowIndex];
      const cloneFrom = sourceRow.to || "";
      const cloneTo = cloneFrom ? formatDateTime(addHours(parseDateTime(cloneFrom), DEFAULT_DURATION_MS / 3600000)) : "";
      const clonedRow = createRow({ ...sourceRow, from: cloneFrom, to: cloneTo });
      newActivities[selectedLayTime] = [...currentRows.slice(0, rowIndex + 1), clonedRow, ...currentRows.slice(rowIndex + 1)];
      return newActivities;
    });
  };

  const deleteRow = (rowId: string) => {
    if (selectedLayTime === null) return;
    setPortActivities((previousActivities) => {
      const newActivities = [...previousActivities];
      newActivities[selectedLayTime] = newActivities[selectedLayTime].filter((r) => r.id !== rowId);
      return newActivities;
    });
    setDeleteId(null);
  };

  const adjustRowPosition = (rowId: string) => {
    if (selectedLayTime === null) return;
    setPortActivities((previousActivities) => {
      const newActivities = [...previousActivities];
      // sort rows by start time and clear conflict only for adjusted row
      const sorted = [...newActivities[selectedLayTime]].sort((a, b) => {
        if (!a.from) return 1;
        if (!b.from) return -1;
        return parseDateTime(a.from).getTime() - parseDateTime(b.from).getTime();
      });
      newActivities[selectedLayTime] = sorted.map((r) => (r.id === rowId ? { ...r, hasTimeConflict: false } : r));
      return newActivities;
    });
    setAdjustId(null);
  };

  return (
    <div className="max-w-7xl flex flex-col gap-4 p-4">
        <div className="max-w-7xl w-full mx-auto bg-white p-4 rounded-lg shadow-small">
            <h2 className="text-lg font-semibold mb-2  pl-3 before:absolute before:left-0 before:inset-y-0 before:my-auto before:w-1 before:h-2/3 before:bg-sky-400 relative inline-block">Lay Times</h2>
            <Table aria-label="Lay Times Table">
                <TableHeader>
                <TableColumn>Port Name</TableColumn>
                <TableColumn>Cargo</TableColumn>
                <TableColumn>F</TableColumn>
                <TableColumn>BL Code</TableColumn>
                <TableColumn>Quantity</TableColumn>
                <TableColumn>U/R Rate</TableColumn>
                <TableColumn>Term</TableColumn>
                <TableColumn>Dem</TableColumn>
                <TableColumn>Des/D Rate</TableColumn>
                <TableColumn>Allowed</TableColumn>
                <TableColumn>Used</TableColumn>
                <TableColumn>Deduction</TableColumn>
                <TableColumn>Balance</TableColumn>
                <TableColumn>Laycan From</TableColumn>
                <TableColumn>Laycan To</TableColumn>
                </TableHeader>
                <TableBody>
                {layTimes.map((lay, index) => (
                    <TableRow
                    key={index}
                    onClick={() => setSelectedLayTime(selectedLayTime === index ? null : index)}
                    className={`${selectedLayTime === index ? "bg-blue-100" : ""} cursor-pointer`}
                    >
                    <TableCell className="flex !min-h-14 items-center gap-2">{lay.portName}<span><lay.flag className="size-6" /></span></TableCell>
                    <TableCell>{lay.cargo}</TableCell>
                    <TableCell>{lay.f}</TableCell>
                    <TableCell>{lay.blCode}</TableCell>
                    <TableCell>{lay.quantity}</TableCell>
                    <TableCell>{lay.urRate}</TableCell>
                    <TableCell>{lay.term}</TableCell>
                    <TableCell>{lay.dem}</TableCell>
                    <TableCell>{lay.desDRate}</TableCell>
                    <TableCell>{lay.allowed}</TableCell>
                    <TableCell>{lay.used}</TableCell>
                    <TableCell>{lay.deduction}</TableCell>
                    <TableCell>{lay.balance}</TableCell>
                    <TableCell>{lay.laycanFrom}</TableCell>
                    <TableCell>{lay.laycanTo}</TableCell>
                    </TableRow>
                ))}
                </TableBody>
            </Table>
        </div>

      {selectedLayTime !== null && (
        <div className="max-w-7xl w-full mx-auto bg-white p-4 rounded-lg shadow-small">
          <div className="flex justify-between mb-4">
            <h2 className="text-lg font-semibold mb-2 pl-3 before:absolute before:left-0 before:inset-y-0 before:my-auto before:w-1 before:h-2/3 before:bg-sky-400 relative inline-block">Port Activity</h2>
            <Button onPress={addRow} isDisabled={selectedLayTime === null}>+ Add New</Button>
          </div>

          <Table aria-label="Port Activity Table">
            <TableHeader>
              <TableColumn>Day</TableColumn>
              <TableColumn>Activity Type</TableColumn>
              <TableColumn>From Date & Time</TableColumn>
              <TableColumn>Duration</TableColumn>
              <TableColumn>%</TableColumn>
              <TableColumn>To Date Time</TableColumn>
              <TableColumn>Remarks</TableColumn>
              <TableColumn>Deductions</TableColumn>
              <TableColumn>Actions</TableColumn>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.id} className={row.hasTimeConflict ? "bg-pink-100" : ""}>
                  <TableCell>{row.day}</TableCell>

                  <TableCell>
                    <Dropdown>
                      <DropdownTrigger>
                        <Button variant="light">{row.activityType}</Button>
                      </DropdownTrigger>
                      <DropdownMenu onAction={(key) => updateRow(row.id, { activityType: key as string })}>
                        {activityTypes.map((type) => <DropdownItem key={type}>{type}</DropdownItem>)}
                      </DropdownMenu>
                    </Dropdown>
                  </TableCell>

                  <TableCell>
                    <DatePicker
                      value={row.from ? (toCalendarDateTime(row.from) as any) : undefined}
                      onChange={(value: any) => {
                        const newFromString = dateValueToString(value);
                        updateRow(row.id, { from: newFromString }, { changedField: "from" });
                      }}
                    />
                  </TableCell>

                  <TableCell className="!pt-6 !pb-0">
                    <Input
                      value={formatDurationMs(row.durationMs)}
                      onChange={(e: any) => {
                        const text = e?.target?.value ?? "";
                        const ms = parseDurationStringToMs(text);
                        updateRow(row.id, { durationMs: ms }, { changedField: "durationMs" });
                      }}
                      className="w-36"
                    />
                    <div className="text-xs text-gray-500 mt-1">{Math.round((row.durationMs / (3600 * 1000)) * 100) / 100} hrs</div>
                  </TableCell>

                  <TableCell>
                    <Dropdown>
                      <DropdownTrigger><Button variant="light">{row.percent}%</Button></DropdownTrigger>
                      <DropdownMenu onAction={(key) => updateRow(row.id, { percent: Number(key) })}>
                        {percentOptions.map((p) => <DropdownItem key={p}>{p}%</DropdownItem>)}
                      </DropdownMenu>
                    </Dropdown>
                  </TableCell>

                  <TableCell>
                    <Input
                      type="datetime-local"
                      value={row.to}
                      readOnly
                      className="w-52 bg-gray-50"
                    />
                  </TableCell>

                  <TableCell>
                    <Input
                      value={row.remarks}
                      onChange={(e: any) => updateRow(row.id, { remarks: e?.target?.value ?? "" })}
                      className="w-64"
                    />
                  </TableCell>

                  <TableCell>{formatDurationMs(row.deductionMs)}</TableCell>

                  <TableCell className="flex !h-20 items-center justify-end gap-2">
                    {row.hasTimeConflict && <Button variant="light" isIconOnly onPress={() => { setAdjustId(row.id); }}><AdjustIcon /></Button>}
                    {index > 0 && <Button variant="light" isIconOnly onPress={() => cloneRow(row.id)}><DuplicateIcon /></Button>}
                    <Button variant="light" color="danger" isIconOnly onPress={() => setDeleteId(row.id)}><TrashIcon /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Modal isOpen={!!deleteId} onClose={() => setDeleteId(null)}>
            <ModalContent>
              <ModalHeader>Sure to delete?</ModalHeader>
              <ModalBody>Are you sure you want to delete this row?</ModalBody>
              <ModalFooter>
                <Button onPress={() => setDeleteId(null)}>Cancel</Button>
                <Button onPress={() => deleteRow(deleteId!)}>Ok</Button>
              </ModalFooter>
            </ModalContent>
          </Modal>

          <Modal isOpen={!!adjustId} onClose={() => setAdjustId(null)}>
            <ModalContent>
              <ModalHeader>Adjust Event Position</ModalHeader>
              <ModalBody>Do you want to automatically adjust this event's position?</ModalBody>
              <ModalFooter>
                <Button onPress={() => setAdjustId(null)}>Cancel</Button>
                <Button onPress={() => adjustRowPosition(adjustId!)}>Ok</Button>
              </ModalFooter>
            </ModalContent>
          </Modal>
        </div>
      )}
    </div>
  );
}