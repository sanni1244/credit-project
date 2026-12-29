"use client";

import { Modal } from "../Motion";

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  tone = "danger",
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  tone?: "danger" | "primary";
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal onClose={onCancel} labelledBy="confirm-title" describedBy="confirm-body" role="alertdialog">
      <h2 id="confirm-title" className="text-lg font-bold">
        {title}
      </h2>
      <p id="confirm-body" className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
        {body}
      </p>
      <div className="mt-6 flex gap-2">
        <button type="button" data-autofocus onClick={onCancel} className="btn flex-1 bg-zinc-100 text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-100">
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`btn flex-1 text-white ${tone === "danger" ? "bg-rose-600 hover:bg-rose-500" : "bg-emerald-600 hover:bg-emerald-500"}`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
