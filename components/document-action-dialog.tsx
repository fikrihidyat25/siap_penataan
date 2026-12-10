"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  deleteDocument,
  editDocument,
  type DocumentRecord,
} from "@/lib/documents";

export function DocumentActionDialog({
  doc,
  action,
  onClose,
}: {
  doc: DocumentRecord;
  action: "edit" | "delete";
  onClose: (refresh: boolean, message?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editing = action === "edit";
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    if (editing && !title) {
      setError("Isi judul dokumen.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      if (editing)
        await editDocument(doc, title, String(form.get("description") ?? ""));
      else await deleteDocument(doc.id);
      onClose(
        true,
        editing
          ? "Perubahan dokumen tersimpan."
          : `Berkas “${doc.file_name}” telah dihapus.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Permintaan gagal. Coba lagi.",
      );
      setBusy(false);
    }
  }

  const dismiss = () => onClose(Boolean(error));
  return (
    <dialog
      ref={dialog}
      aria-labelledby="document-action-title"
      className="m-auto w-[calc(100%_-_2rem)] max-w-md rounded-control border border-line bg-surface p-5 backdrop:bg-black/50"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) dismiss();
      }}
    >
      <h2 id="document-action-title" className="section-title">
        {editing ? "Edit dokumen" : "Hapus berkas ini?"}
      </h2>
      <p className="mt-2 break-words text-sm text-muted">
        {editing ? doc.file_name : `“${doc.title}” · ${doc.file_name}`}
      </p>
      <form onSubmit={submit} className="mt-4 space-y-4">
        {editing ? (
          <>
            <label className="label">
              Judul dokumen
              <input
                autoFocus
                required
                name="title"
                maxLength={200}
                defaultValue={doc.title}
                className="input mt-1 block w-full"
                disabled={busy}
              />
            </label>
            <label className="label">
              Keterangan (opsional)
              <textarea
                name="description"
                maxLength={1000}
                defaultValue={doc.description ?? ""}
                className="input mt-1 block min-h-24 w-full"
                disabled={busy}
              />
            </label>
          </>
        ) : (
          <p className="text-sm">
            Berkas dan data dokumen ini akan dihapus permanen.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            autoFocus={!editing}
            type="button"
            disabled={busy}
            className="button-secondary"
            onClick={dismiss}
          >
            {error ? "Tutup" : "Batal"}
          </button>
          <button
            type="submit"
            disabled={busy}
            className={
              editing
                ? "button-primary"
                : "rounded-control bg-error px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            }
          >
            {editing
              ? busy
                ? "Menyimpan…"
                : "Simpan perubahan"
              : busy
                ? "Menghapus…"
                : "Hapus permanen"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
