"use client";
import Link from "next/link";
import { PackageOfficers } from "./package-officers";
import { PackageFolderCreate } from "./package-folder-create";
import { useWorkspaceAdmin } from "./workspace";
import { LetterList } from "./letter-list";
import { LinkLetter } from "./link-letter";
import { useEffect, useState } from "react";
import { DocumentList } from "@/components/document-list";
import { getPackage, packageListUrl } from "@/lib/packages";

export function PackageDetail({ id }: { id: string }) {
  const admin = useWorkspaceAdmin();
  const [record, setRecord] =
    useState<Awaited<ReturnType<typeof getPackage>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const [selected, select] = useState("");
  const [letterRevision, refreshLetters] = useState(0);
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
        <div className="flex flex-wrap gap-2">
          <a
            href="#dokumen-folder"
            className="button-primary"
            onClick={() => {
              const details = document.querySelector<HTMLDetailsElement>(
                "#dokumen-folder details",
              );
              if (details) details.open = true;
            }}
          >
            Unggah berkas
          </a>
          <Link className="button-secondary" href={"/surat/baru?paket=" + id}>
            Buat surat terkait
          </Link>
        </div>
      </div>
      <dl className="grid gap-4 border-y border-line bg-surface p-4 sm:grid-cols-4">
        {Object.entries({
          "Kode paket": record.code,
          "Tahun anggaran": record.fiscal_year,
          Tahap: [record.stage, record.budget_source]
            .filter(Boolean)
            .join(" · "),
          "Status pekerjaan": record.status,
          "Dokumen aktif": folders.reduce(
            (sum, f) => sum + (f.documents[0]?.count ?? 0),
            0,
          ),
        }).map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="break-words font-medium">{value}</dd>
          </div>
        ))}
        {record.description.trim() && (
          <div className="sm:col-span-4">
            <dt className="text-sm text-muted">Informasi pekerjaan</dt>
            <dd className="whitespace-pre-wrap break-words">
              {record.description}
            </dd>
          </div>
        )}
      </dl>
      <PackageFolderCreate
        packageId={id}
        onCreated={(folderId) => {
          select(folderId);
          retry((value) => value + 1);
        }}
      />
      <div
        className="my-4 grid grid-cols-2 gap-3 md:grid-cols-4"
        role="group"
        aria-label="Pilih folder"
      >
        {folders.map((f) => (
          <button
            key={f.id}
            className={
              "border bg-surface p-4 text-left rounded-control " +
              (f.id === folder?.id
                ? "border-accent ring-1 ring-accent"
                : "border-line")
            }
            aria-pressed={f.id === folder?.id}
            aria-label={f.name}
            onClick={() => select(f.id)}
          >
            <svg
              viewBox="0 0 80 64"
              width="40"
              height="32"
              className="mb-3 block"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="5" y="5" width="75" height="53" rx="6" fill="#FFB328" />
              <path
                fill="#FCD454"
                d="M6 1h20c3 0 4 1 6 3l5 6c1 2 3 3 6 3h31a6 6 0 0 1 6 6v38a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V7a6 6 0 0 1 6-6Z"
              />
            </svg>
            <strong className="break-words">{f.name}</strong>
            <span className="block text-sm text-muted">
              {f.documents[0]?.count ?? 0} berkas
            </span>
          </button>
        ))}
      </div>
      {folder && (
        <section id="dokumen-folder">
          <h3 className="mb-3 break-words font-semibold">
            Dokumen aktif dalam folder {folder.name}
          </h3>
          <DocumentList
            key={folder.id}
            status="active"
            folderId={folder.id}
            onFolderChanged={() => retry((v) => v + 1)}
          />
        </section>
      )}
      <h2 className="section-title mb-3 mt-8">
        {record.stage === "Pencairan"
          ? "Pengajuan dan status pencairan"
          : "Surat terkait"}
      </h2>
      <LinkLetter pkg={id} onLinked={() => refreshLetters((n) => n + 1)} />
      <LetterList key={letterRevision} pkg={id} />
      {admin && <PackageOfficers pkg={id} />}
    </>
  );
}
