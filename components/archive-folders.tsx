"use client";
import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";
import { useLoad } from "./use-load";
import { useWorkspaceAdmin } from "./workspace";
import { createClient } from "@/lib/supabase/browser";
import { DocumentList } from "./document-list";
export function ArchiveFolders({ folder }: { folder?: string }) {
  const admin = useWorkspaceAdmin();
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, error, reload } = useLoad(
    useCallback(async () => {
      let req = createClient()
        .from("archive_folders")
        .select("id,name", { count: "exact" })
        .order("name");
      if (folder) req = req.eq("id", folder);
      const result = await req.range(page * 25, page * 25 + 24);
      if (result.error) throw result.error;
      return { rows: result.data, count: result.count ?? 0 };
    }, [folder, page]),
  );
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    try {
      const result = await createClient().rpc("create_archive_folder", {
        folder_name: String(new FormData(form).get("name")).trim(),
      });
      if (result.error) {
        setNotice(
          result.error.code === "23505"
            ? "Nama folder sudah digunakan."
            : "Folder gagal dibuat. Periksa izin dan nama folder.",
        );
        return;
      }
      form.reset();
      setNotice("Folder arsip dibuat.");
      reload();
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <p role="alert">
        Folder arsip gagal dimuat.{" "}
        <button className="action-link" onClick={reload}>
          Coba lagi
        </button>
      </p>
    );
  if (!data) return <p role="status">Memuat folder arsip…</p>;
  if (folder)
    return (
      <>
        <Link className="action-link" href="/arsip">
          Kembali ke Arsip
        </Link>
        {data.rows[0] ? (
          <>
            <h2 className="section-title my-4">{data.rows[0].name}</h2>
            <DocumentList archiveFolderId={folder} status="archived" />
          </>
        ) : (
          <p>Folder tidak ditemukan.</p>
        )}
      </>
    );
  return (
    <section>
      <h2 className="section-title mb-3">Folder arsip</h2>
      {admin && (
        <form onSubmit={create} className="mb-4 flex flex-wrap items-end gap-2">
          <label className="label">
            Nama folder
            <input
              className="input block"
              name="name"
              required
              maxLength={80}
            />
          </label>
          <button disabled={busy} className="button-secondary">
            Buat folder arsip
          </button>
        </form>
      )}
      <p role="status">{notice}</p>
      <ul className="grid gap-2 sm:grid-cols-3">
        {data.rows.map((f) => (
          <li key={f.id}>
            <Link
              className="action-link block border border-line bg-surface p-4"
              href={"/arsip?folder=" + f.id}
            >
              {f.name}
            </Link>
          </li>
        ))}
      </ul>
      {!data.count && <p>Belum ada folder arsip.</p>}
      {data.count > 25 && (
        <div>
          <button disabled={!page} onClick={() => setPage(page - 1)}>
            Sebelumnya
          </button>{" "}
          <button
            disabled={(page + 1) * 25 >= data.count}
            onClick={() => setPage(page + 1)}
          >
            Berikutnya
          </button>
        </div>
      )}
    </section>
  );
}
