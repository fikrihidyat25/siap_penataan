"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import {
  deleteDraft,
  formatStep,
  lettersPerPage,
  listLetters,
  stamp,
  type LetterRow,
} from "@/lib/letters";
import { useLoad } from "./use-load";
import { useWorkspaceAdmin } from "./workspace";
import { notifyDataChange, useDataRevision } from "./use-data-revision";

export function LetterList({
  pkg,
  final = false,
  inbox = false,
}: {
  pkg?: string;
  final?: boolean;
  inbox?: boolean;
}) {
  const admin = useWorkspaceAdmin();
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(
    () => listLetters(page, inbox, final, pkg),
    [page, inbox, final, pkg],
  );
  const { data, error, reload } = useLoad(load, useDataRevision());

  async function remove(row: LetterRow) {
    if (
      !confirm(
        `Hapus draf “${row.subject}” (${row.number || "tanpa nomor"}) dari daftar surat? PDF asli tetap tersimpan dan lampiran paket tidak terhapus.`,
      )
    )
      return;
    setBusy(row.id);
    setNotice("");
    try {
      await deleteDraft(row);
      setNotice(`Draf “${row.subject}” dihapus dari daftar surat.`);
      if (page > 0 && data?.rows.length === 1) setPage(page - 1);
      reload();
      notifyDataChange();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Draf gagal dihapus.");
      reload();
    } finally {
      setBusy("");
    }
  }

  if (error)
    return (
      <p role="alert" className="notice">
        Daftar surat gagal dimuat.{" "}
        <button className="action-link" onClick={reload}>
          Coba lagi
        </button>
      </p>
    );
  if (!data) return <p role="status">Memuat surat…</p>;
  const start = page * lettersPerPage;
  return (
    <>
      {notice && (
        <p className="notice mb-3" role="status">
          {notice}
        </p>
      )}
      {!data.rows.length ? (
        <p className="border border-line bg-surface p-4 text-muted">
          {inbox
            ? "Tidak ada surat yang menunggu tindakan Anda."
            : "Belum ada surat yang dapat ditampilkan."}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-surface">
          <table
            aria-label={
              final
                ? "Surat final"
                : inbox
                  ? "Surat menunggu tindakan"
                  : "Daftar surat"
            }
            className="w-full text-left text-sm max-lg:block"
          >
            <thead className="bg-canvas max-lg:sr-only">
              <tr>
                {[
                  "No.",
                  "Perihal dan nomor surat",
                  "Tujuan",
                  "Status",
                  "Diperbarui",
                  "Aksi",
                ].map((title) => (
                  <th key={title} scope="col" className="p-3 last:text-right">
                    {title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-lg:block">
              {data.rows.map((row, index) => {
                const url = "/surat/" + row.id;
                const editable = admin && row.step === 0;
                const label = row.subject + " " + row.number;
                return (
                  <tr
                    key={row.id}
                    className="border-line lg:border-t max-lg:grid max-lg:grid-cols-[auto_1fr] max-lg:gap-x-3 max-lg:gap-y-1 max-lg:p-4 max-lg:not-first:border-t"
                  >
                    <td className="tabular-nums lg:p-3 max-lg:row-span-5">
                      {start + index + 1}
                    </td>
                    <td className="wrap-anywhere lg:p-3">
                      <Link className="action-link" href={url}>
                        {row.subject}
                      </Link>
                      <span className="block text-muted">
                        {row.number || "Tanpa nomor"}
                      </span>
                    </td>
                    <td className="wrap-anywhere lg:p-3">
                      <span className="lg:hidden">Kepada </span>
                      {row.recipient}
                    </td>
                    <td className="lg:p-3">
                      {row.returned ? "Perlu revisi" : formatStep(row.step)}
                    </td>
                    <td className="text-muted lg:p-3">
                      <time dateTime={row.updated_at}>
                        {stamp(row.updated_at)}
                      </time>
                    </td>
                    <td className="lg:p-3">
                      <div className="flex flex-wrap items-center gap-x-4 lg:justify-end">
                        <Link
                          className="action-link py-2"
                          aria-label={"Buka surat " + label}
                          href={url}
                        >
                          Buka
                        </Link>
                        {editable && (
                          <Link
                            className="action-link py-2"
                            aria-label={"Edit draf " + label}
                            href={url + "?aksi=edit"}
                          >
                            Edit
                          </Link>
                        )}
                        {editable && row.returned === false && (
                          <button
                            className="py-2 font-medium text-error disabled:opacity-60"
                            aria-label={"Hapus draf " + label}
                            disabled={!!busy}
                            onClick={() => remove(row)}
                          >
                            {busy === row.id ? "Menghapus…" : "Hapus"}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {(data.count > 0 || page > 0) && (
        <nav
          aria-label="Halaman surat"
          className="mt-3 flex flex-wrap items-center gap-3 text-sm"
        >
          <span>
            {data.count} surat · Halaman {page + 1}
          </span>
          {page > 0 && (
            <button
              disabled={!!busy}
              className="button-secondary"
              onClick={() => setPage(page - 1)}
            >
              Sebelumnya
            </button>
          )}
          {start + lettersPerPage < data.count && (
            <button
              disabled={!!busy}
              className="button-secondary"
              onClick={() => setPage(page + 1)}
            >
              Berikutnya
            </button>
          )}
        </nav>
      )}
    </>
  );
}
