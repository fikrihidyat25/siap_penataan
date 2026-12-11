"use client";

import { useState, type FormEvent } from "react";
import { uploadDocument, validateFile } from "@/lib/documents";

export function DocumentUpload({
  userId,
  folderId,
  archiveFolderId,
  onUploaded,
  initiallyOpen = false,
}: {
  userId: string;
  folderId?: string;
  archiveFolderId?: string;
  onUploaded: () => void;
  initiallyOpen?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = data.get("file");
    if (!(file instanceof File)) return;
    await save(
      file,
      String(data.get("title") ?? ""),
      String(data.get("description") ?? ""),
      () => form.reset(),
    );
  }
  async function save(
    file: File,
    title: string,
    description: string,
    reset: () => void,
  ) {
    const fileError = validateFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await uploadDocument({
        title,
        description,
        file,
        userId,
        folderId,
        archiveFolderId,
      });
      reset();
      setMessage("Dokumen berhasil diunggah.");
      onUploaded();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Dokumen gagal diunggah.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (folderId || archiveFolderId)
    return (
      <div className="mb-4 border border-line bg-surface p-4">
        <label className="label">
          Unggah berkas
          <input
            disabled={busy}
            type="file"
            className="input mt-2 block w-full"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
            onChange={(e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              input.value = "";
              if (file) void save(file, file.name.slice(0, 200), "", () => {});
            }}
          />
        </label>
        <p className="section-note">
          Pilih berkas untuk langsung mengunggah. Maksimal 10 MB.
        </p>
        <p role="status">{busy ? "Mengunggah..." : message}</p>
        {error && <p role="alert">{error}</p>}
      </div>
    );
  return (
    <details
      open={initiallyOpen}
      className="group border border-line bg-surface"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold marker:hidden">
        <span>Unggah dokumen</span>
        <span aria-hidden="true" className="text-muted group-open:rotate-45">
          +
        </span>
      </summary>
      <form
        onSubmit={submit}
        className="grid gap-4 border-t border-line px-5 py-5 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <label className="label" htmlFor="title">
            Judul dokumen
          </label>
          <input
            className="input mt-1 w-full"
            id="title"
            name="title"
            required
            maxLength={200}
            placeholder="Contoh: Surat tugas survei lapangan"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">
            Keterangan{" "}
            <span className="font-normal text-muted">(opsional)</span>
          </label>
          <textarea
            className="input mt-1 min-h-24 w-full"
            id="description"
            name="description"
            maxLength={1000}
            placeholder="Informasi singkat untuk membantu pencarian"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="file">
            Berkas
          </label>
          <input
            className="input mt-1 w-full file:mr-4 file:border-0 file:bg-transparent file:font-medium"
            id="file"
            name="file"
            type="file"
            accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
            required
          />
          <p className="mt-1 text-xs text-muted">
            PDF, Word, Excel, PNG, atau JPG. Maksimal 10 MB. Setelah diunggah,
            berkas dapat dibaca semua pegawai aktif.
          </p>
        </div>
        {error && (
          <p role="alert" className="text-sm text-error sm:col-span-2">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-sm text-success sm:col-span-2">
            {message}
          </p>
        )}
        <div className="sm:col-span-2">
          <button className="button-primary" disabled={busy} type="submit">
            {busy ? "Mengunggah..." : "Simpan dokumen"}
          </button>
        </div>
      </form>
    </details>
  );
}
