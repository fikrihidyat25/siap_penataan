"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { DocumentList } from "@/components/document-list";
import { getPackage, packageListUrl } from "@/lib/packages";

export function PackageDetail({ id }: { id: string }) {
  const [record, setRecord] =
    useState<Awaited<ReturnType<typeof getPackage>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [selected, select] = useState("");
  useEffect(() => {
    let active = true;
    getPackage(id)
      .then((row) => {
        if (active) setRecord(row);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);
  if (failed)
    return (
      <div role="alert" className="notice">
        Detail paket gagal dimuat.{" "}
        <button
          className="action-link"
          onClick={() => {
            setFailed(false);
            retry(attempt + 1);
          }}
        >
          Coba lagi
        </button>
      </div>
    );
  if (record === undefined) return <p role="status">Memuat detail paket…</p>;
  if (!record) return <h1>Paket tidak ditemukan atau akses dibatasi.</h1>;
  const folders = [...record.document_folders].sort(
    (a, b) => a.position - b.position,
  );
  const folder = folders.find((f) => f.id === selected) ?? folders[0];
  return (
    <>
      <Link
        className="action-link"
        href={packageListUrl(record.stage, record.budget_source)}
      >
        Kembali ke daftar {record.stage}
      </Link>
      <div className="page-heading mt-4">
        <h1 className="break-words">{record.name}</h1>
      </div>
      <dl className="grid gap-4 border-y border-line bg-surface p-4 sm:grid-cols-4">
        {Object.entries({
          "Kode paket": record.code,
          "Tahun anggaran": record.fiscal_year,
          Tahap: [record.stage, record.budget_source]
            .filter(Boolean)
            .join(" · "),
          "Status pekerjaan": record.status,
        }).map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="break-words font-medium">{value}</dd>
          </div>
        ))}
      </dl>
      {record.description && (
        <p className="mt-4 whitespace-pre-wrap break-words">
          {record.description}
        </p>
      )}
      <h2 className="section-title mt-7">Folder dokumen</h2>
      <div
        className="my-4 flex flex-wrap gap-2"
        role="group"
        aria-label="Pilih folder"
      >
        {folders.map((f) => (
          <button
            key={f.id}
            className={
              f.id === folder?.id ? "button-primary" : "button-secondary"
            }
            aria-pressed={f.id === folder?.id}
            onClick={() => select(f.id)}
          >
            {f.name}
          </button>
        ))}
      </div>
      {folder && (
        <section>
          <h3 className="mb-3 font-semibold">
            Dokumen aktif dalam folder {folder.name}
          </h3>
          <DocumentList key={folder.id} status="active" folderId={folder.id} />
        </section>
      )}
    </>
  );
}
