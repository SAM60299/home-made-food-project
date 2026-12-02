"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

export function Modal({
  open,
  titleId,
  onClose,
  dismissible = true,
  children,
}: {
  open: boolean;
  titleId: string;
  onClose: () => void;
  dismissible?: boolean;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="modal-card"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
    >
      <button
        type="button"
        className="icon-button modal-close"
        aria-label="Close dialog"
        onClick={onClose}
        disabled={!dismissible}
      >
        <X size={19} aria-hidden="true" />
      </button>
      {children}
    </dialog>
  );
}
