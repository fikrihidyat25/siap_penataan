"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PackageOfficers } from "./package-officers";
import { PackageFolderCreate } from "./package-folder-create";
import { useWorkspaceAdmin } from "./workspace";
import { LetterList } from "./letter-list";
import { LinkLetter } from "./link-letter";
import { useCallback, useRef, useState } from "react";
import {
  getPackage,
  packageDetailUrl,
  packageListUrl,
  type PackageMenu,
} from "@/lib/packages";
import { useDataRevision } from "./use-data-revision";
import { useLoad } from "./use-load";

export function PackageDetail({
  id,
  menu,
}: {
  id: string;
  menu: PackageMenu | null;
}) {
  const revision = useDataRevision();
  const admin = useWorkspaceAdmin();
  const router = useRouter();
  const {
    data: record,
    error,
    reload,
  } = useLoad(
    useCallback(() => getPackage(id), [id]),
    revision,
  );
  const firstFolder = useRef<HTMLAnchorElement>(null);
  const [choosingUpload, setChoosingUpload] = useState(false);
  const [letterRevision, refreshLetters] = useState(0);
  if (error)
    return (
      <div role="alert" className="notice">
        Detail paket gagal dimuat.{" "}
        <button className="action-link" onClick={reload}>
          Coba lagi
        </button>
      </div>
    );
  if (record === undefined) return <p role="status">Memuat detail paket…</p>;
  if (!record) return <h1>Paket tidak ditemukan atau akses dibatasi.</h1>;
  const currentMenu = menu ?? {
    stage: record.stage,
    budget: record.stage === "Pelaksanaan" ? record.budget_source : null,
  };
  const folders = [...record.document_folders].sort(
    (a, b) => a.position - b.position,
  );
  return (
    <>
      <Link
        className="action-link"
        href={packageListUrl(currentMenu.stage, currentMenu.budget)}
      >
        Kembali ke daftar {currentMenu.stage}
      </Link>
      <div className="page-heading mt-4">
        <h1 className="break-words">{record.name}</h1>
        {admin && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="button-primary"
              disabled={!folders.length}
              onClick={() => {
                setChoosingUpload(true);
                firstFolder.current?.focus();
              }}
            >
              Unggah berkas
            </button>
            <Link className="button-secondary" href={"/surat/baru?paket=" + id}>
              Unggah surat terkait
            </Link>
          </div>
        )}
      </div>
      <dl className="grid gap-4 border-y border-line bg-surface p-4 sm:grid-cols-4">
        {Object.entries({
          "Kode paket": record.code,
          "Tahun anggaran": record.fiscal_year,
          "Sumber anggaran": record.budget_source ?? "Belum ditetapkan",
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
      {admin && (
        <PackageFolderCreate
          packageId={id}
          onCreated={(folderId) =>
            router.push(packageDetailUrl(id, menu, folderId))
          }
        />
      )}
      {choosingUpload && (
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          <p role="status">Pilih folder tujuan unggahan.</p>
          <button
            className="action-link"
            onClick={() => {
              setChoosingUpload(false);
              firstFolder.current?.focus();
            }}
          >
            Batal
          </button>
        </div>
      )}
      <nav
        className="my-4 grid grid-cols-2 gap-3 md:grid-cols-4"
        aria-label="Pilih folder"
      >
        {folders.map((f, index) => (
          <Link
            key={f.id}
            ref={index === 0 ? firstFolder : undefined}
            href={packageDetailUrl(id, menu, f.id, choosingUpload)}
            className="min-w-0 rounded-control border border-line bg-surface p-4 hover:border-accent"
            aria-label={f.name}
            aria-describedby={`jumlah-${f.id}`}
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
            <span id={`jumlah-${f.id}`} className="block text-sm text-muted">
              {f.documents[0]?.count ?? 0} berkas
            </span>
          </Link>
        ))}
      </nav>
      <h2 className="section-title mb-3 mt-8">
        {currentMenu.stage === "Pencairan"
          ? "Pengajuan dan status pencairan"
          : "Surat terkait"}
      </h2>
      {admin && (
        <LinkLetter pkg={id} onLinked={() => refreshLetters((n) => n + 1)} />
      )}
      <LetterList key={letterRevision} pkg={id} />
      {admin && <PackageOfficers pkg={id} />}
    </>
  );
}
