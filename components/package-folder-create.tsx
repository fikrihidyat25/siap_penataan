"use client";

import { useRef, useState, type FormEvent } from "react";
import { addPackageFolder } from "@/lib/packages";

export function PackageFolderCreate({
  packageId,
  onCreated,
}: {
  packageId: string;
  onCreated: (id: string) => void;
}) {
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function close() {
    setOpen(false);
    toggle.current?.focus();
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "")
      .trim()
      .replace(/\s+/g, " ");
    if (!name) {
      setError("Isi nama folder terlebih dahulu.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const id = await addPackageFolder(packageId, name);
      onCreated(id);
      setNotice(`Folder “${name}” berhasil ditambahkan.`);
      close();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Folder gagal disimpan. Coba lagi.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title">Folder dokumen</h2>
        <button
          ref={toggle}
          type="button"
          className="button-secondary"
          aria-expanded={open}
          aria-controls="form-folder-paket"
          aria-disabled={busy}
          onClick={() => {
            if (busy) return;
            setError("");
            setNotice("");
            setOpen(!open);
          }}
        >
          Tambah folder
        </button>
      </div>
      <div id="form-folder-paket">
        {open && (
          <form
            onSubmit={submit}
            className="mt-3 flex flex-wrap items-end gap-3 border border-line bg-surface p-4"
          >
            <label className="label min-w-0 grow">
              Nama folder
              <input
                name="name"
                className="input mt-1 block w-full"
                maxLength={80}
                required
                autoFocus
                aria-describedby={error ? "folder-error" : undefined}
              />
            </label>
            <button className="button-primary" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan folder"}
            </button>
            <button
              type="button"
              className="button-secondary"
              disabled={busy}
              onClick={close}
            >
              Batal
            </button>
            {error && (
              <p
                id="folder-error"
                role="alert"
                className="basis-full text-sm text-error"
              >
                {error}
              </p>
            )}
          </form>
        )}
      </div>
      <p role="status" className="text-sm text-success empty:hidden mt-2">
        {notice}
      </p>
    </>
  );
}
