import { BrazilFlag, SingaporeFlag, USAFlag } from '../components/icons';
export const activityTypes = ["Loading", "Unloading", "Waiting", "Berthing", "Unberthing", "Inspection", "Bunkering", "Maintenance"];
export const percentOptions = [0, 50, 100];
export const layTimes = [
  {
    flag: USAFlag,
    portName: "USA",
    cargo: "Crude Oil",
    f: "FOB",
    blCode: "BL001",
    quantity: "100,000",
    urRate: "5,000",
    term: "CIF",
    dem: "15.000",
    desDRate: "12.000",
    allowed: "5",
    used: "05d 00:00",
    deduction: "01d 00:00",
    balance: "01d 00:00",
    laycanFrom: "Sun, 01/05/30",
    laycanTo: "Sat, 02/05/05"
  },
  {
    flag: BrazilFlag,
    portName: "Brazil",
    cargo: "Soybeans",
    f: "CIF",
    blCode: "BL002",
    quantity: "80,000",
    urRate: "4,000",
    term: "FOB",
    dem: "12.000",
    desDRate: "9.000",
    allowed: "6",
    used: "06d 00:00",
    deduction: "01d 00:00",
    balance: "01d 00:00",
    laycanFrom: "Thu, 02/05/08",
    laycanTo: "Mon, 02/05/12"
  },
  {
    flag: SingaporeFlag,
    portName: "Singapore",
    cargo: "Chemicals",
    f: "FOB",
    blCode: "BL003",
    quantity: "60,000",
    urRate: "4,500",
    term: "CFR",
    dem: "10.000",
    desDRate: "8.000",
    allowed: "4",
    used: "04d 00:00",
    deduction: "00d 12:00",
    balance: "01d 00:00",
    laycanFrom: "Fri, 02/05/30",
    laycanTo: "Tue, 02/06/03"
  },
];