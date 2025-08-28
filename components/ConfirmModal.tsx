// src/components/ConfirmModal.tsx
"use client";
import React from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  Button,
} from "@heroui/react";

type Props = {
  isOpen: boolean;
  title?: string;
  description?: string;
  onClose: () => void;
  onConfirm: () => void;
  confirmText?: string;
};

export default function ConfirmModal({
  isOpen,
  title = "Sure to delete?",
  description = "Are you sure you want to delete this row?",
  onClose,
  onConfirm,
  confirmText = "Ok",
}: Props) {
  return (
    <Modal isOpen={isOpen} onOpenChange={(open) => { if(!open) onClose(); }}>
      <ModalContent>
        <ModalHeader>
          <h3 className="text-lg font-medium">{title}</h3>
        </ModalHeader>
        <ModalBody>
          <p className="text-sm text-gray-600">{description}</p>
        </ModalBody>
        <ModalFooter className="flex justify-end gap-3">
          <Button variant="ghost" onPress={onClose}>Cancel</Button>
          <Button onPress={onConfirm}>{confirmText}</Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
