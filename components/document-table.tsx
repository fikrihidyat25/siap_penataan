"use client";

import { useEffect, useRef, useState } from "react";
import { DocumentActionDialog } from "./document-action-dialog";
import { useWorkspaceAdmin } from "./workspace";
import {
  changeDocument,
  canPreview,
  previewDocument,
  downloadDocument,
  type DocumentRecord,
  type DocumentStatus,
} from "@/lib/documents";

type Props = {
  documents: DocumentRecord[];
  loading: boolean;
  filtered: boolean;
  status: DocumentStatus;
  currentUserId: string;
  onChanged: (message?: string) => void;
};

function formatSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.ceil(bytes / 1024)} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function DocumentTable({
  documents,
  loading,
  filtered,
  status,
  currentUserId,
  onChanged,
}: Props) {
  const isAdmin = useWorkspaceAdmin();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<{
    kind: "edit" | "delete";
    doc: DocumentRecord;
  } | null>(null);
  const [preview, setPreview] = useState<{
    url: string;
    doc: DocumentRecord;
  } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!preview) return;
    dialog.current?.showModal();
    return () => URL.revokeObjectURL(preview.url);
  }, [preview]);
  async function open(doc: DocumentRecord) {
    setBusyId(doc.id);
    setError(null);
    try {
      setPreview({ doc, url: await previewDocument(doc) });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Pratinjau gagal dibuka.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function download(document: DocumentRecord) {
    setBusyId(document.id);
    setError(null);
    try {
      await downloadDocument(document);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unduhan gagal.");
    } finally {
      setBusyId(null);
    }
  }

  async function change(document: DocumentRecord, action: "archive" | "share") {
    if (
      !window.confirm(
        action === "share"
          ? `Bagikan "${document.title}" ke semua pegawai aktif?`
          : `Arsipkan "${document.title}"? Dokumen tetap dapat diunduh dari Arsip.`,
      )
    )
      return;
    setBusyId(document.id);
    setError(null);
    try {
      await changeDocument(document.id, action);
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Pengarsipan gagal.");
    } finally {
      setBusyId(null);
    }
  }

  if (loading)
    return (
      <div
        className="mt-5 border border-line bg-surface p-8 text-sm text-muted"
        role="status"
        aria-busy="true"
      >
        Memuat dokumen...
      </div>
    );
  if (documents.length === 0)
    return (
      <div className="mt-5 border border-line bg-surface p-8">
        <h3 className="font-semibold">
          {filtered
            ? "Tidak ada judul yang cocok"
            : status === "active"
              ? "Belum ada dokumen aktif"
              : "Arsip masih kosong"}
        </h3>
        <p className="mt-1 text-sm text-muted">
          {filtered
            ? "Coba kata lain atau hapus pencarian."
            : status === "active"
              ? "Gunakan Unggah dokumen untuk menambahkan berkas pertama."
              : "Dokumen yang diarsipkan akan muncul di sini."}
        </p>
      </div>
    );

  return (
    <div className="mt-5 overflow-x-auto border border-line bg-surface">
      {action && (
        <DocumentActionDialog
          doc={action.doc}
          action={action.kind}
          onClose={(refresh, message) => {
            setAction(null);
            if (refresh) onChanged(message);
          }}
        />
      )}
      {preview && (
        <dialog
          ref={dialog}
          onClose={() => setPreview(null)}
          aria-label="Pratinjau berkas"
          className="m-auto w-[95vw] max-w-5xl border border-line bg-surface p-4 backdrop:bg-black/50"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <strong>{preview.doc.file_name}</strong>
            <button
              autoFocus
              className="button-secondary"
              onClick={() => dialog.current?.close()}
            >
              Tutup
            </button>
          </div>
          <object
            className="h-[70vh] w-full"
            data={preview.url}
            type={preview.doc.mime_type}
          >
            Pratinjau tidak didukung browser ini. Gunakan Unduh.
          </object>
        </dialog>
      )}
      {error && (
        <p
          role="alert"
          className="border-b border-line px-4 py-3 text-sm text-error"
        >
          {error}
        </p>
      )}
      <table
        aria-label={status === "active" ? "Dokumen aktif" : "Dokumen arsip"}
        className="document-table w-full border-collapse text-left text-sm sm:min-w-[600px]"
      >
        <thead className="bg-canvas text-xs font-semibold uppercase tracking-wide text-muted">
          <tr>
            <th className="px-4 py-3">Dokumen</th>
            <th className="px-4 py-3">Diunggah</th>
            <th className="px-4 py-3">Ukuran</th>
            <th className="px-4 py-3 text-right">Tindakan</th>
          </tr>
        </thead>
        <tbody>
          {documents.map((document) => (
            <tr key={document.id} className="border-t border-line align-top">
              <td className="sm:max-w-sm sm:p-4">
                <p className="font-medium">{document.title}</p>
                {document.delete_pending && (
                  <p className="text-xs text-muted">
                    Penghapusan belum selesai
                  </p>
                )}
                {!document.delete_pending && !document.is_shared && (
                  <span className="text-xs text-muted">Pribadi</span>
                )}
                <p
                  className="mt-1 truncate text-xs text-muted"
                  title={document.file_name}
                >
                  {document.file_name}
                </p>
                {document.description && (
                  <p className="mt-2 line-clamp-2 text-muted">
                    {document.description}
                  </p>
                )}
              </td>
              <td className="whitespace-nowrap text-muted sm:p-4">
                <span className="sm:hidden">Diunggah </span>
                {new Intl.DateTimeFormat("id-ID", {
                  dateStyle: "medium",
                }).format(new Date(document.created_at))}
              </td>
              <td className="whitespace-nowrap text-muted sm:p-4">
                {formatSize(document.size_bytes)}
              </td>
              <td className="sm:p-4">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:justify-end">
                  {!document.delete_pending &&
                    canPreview(document.mime_type) && (
                      <button
                        className="action-link"
                        disabled={busyId === document.id}
                        onClick={() => open(document)}
                      >
                        Buka
                      </button>
                    )}
                  {!document.delete_pending && (
                    <button
                      className="py-1 font-medium text-accent hover:underline disabled:opacity-50"
                      disabled={busyId === document.id}
                      onClick={() => download(document)}
                    >
                      Unduh
                    </button>
                  )}
                  {!document.delete_pending &&
                    !document.is_shared &&
                    document.created_by === currentUserId && (
                      <button
                        className="action-link"
                        disabled={busyId === document.id}
                        onClick={() => change(document, "share")}
                      >
                        Bagikan
                      </button>
                    )}
                  {!document.delete_pending &&
                    status === "active" &&
                    document.created_by === currentUserId && (
                      <button
                        className="py-1 font-medium hover:underline disabled:opacity-50"
                        disabled={busyId === document.id}
                        onClick={() => change(document, "archive")}
                      >
                        Arsipkan
                      </button>
                    )}
                  {(document.created_by === currentUserId ||
                    (isAdmin &&
                      (document.is_shared || document.delete_pending))) && (
                    <>
                      {!document.delete_pending && (
                        <button
                          className="action-link"
                          disabled={busyId !== null}
                          onClick={() =>
                            setAction({ kind: "edit", doc: document })
                          }
                        >
                          Edit
                        </button>
                      )}
                      <button
                        className="py-1 font-semibold text-error hover:underline"
                        disabled={busyId !== null}
                        onClick={() =>
                          setAction({ kind: "delete", doc: document })
                        }
                      >
                        {document.delete_pending ? "Lanjutkan hapus" : "Hapus"}
                      </button>
                    </>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
