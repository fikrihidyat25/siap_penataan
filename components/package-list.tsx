"use client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatStep } from "@/lib/letters";
import { useEffect, useRef, useState } from "react";
import {
  deletePackage,
  type PackageRecord,
  listPackages,
  packageDetailUrl,
  packageListUrl,
  packagePageSize,
  type PackageFilters,
} from "@/lib/packages";
import { PackageCreate } from "@/components/package-create";

import { useWorkspaceAdmin } from "./workspace";
import { useDataRevision, notifyDataChange } from "./use-data-revision";

export function PackageList({ filters }: { filters: PackageFilters }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const filterForm = useRef<HTMLFormElement>(null);
  function syncFilterInputs(params: URLSearchParams) {
    for (const key of ["q", "tahun", "status"]) {
      const input = filterForm.current?.elements.namedItem(key);
      if (input instanceof HTMLInputElement)
        input.value = params.get(key) ?? "";
    }
  }
  useEffect(() => {
    function restore() {
      if (timer.current) clearTimeout(timer.current);
      syncFilterInputs(new URLSearchParams(window.location.search));
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const admin = useWorkspaceAdmin();
  const revision = useDataRevision();
  const [editing, edit] = useState<PackageRecord>();
  const [notice, setNotice] = useState("");
  const [deleting, setDeleting] = useState(false);
  async function remove(row: PackageRecord) {
    if (
      !confirm(
        `Hapus paket ${row.code} ? ${row.name} dari ketiga tahap beserta folder kosong dan penugasannya?`,
      )
    )
      return;
    setDeleting(true);
    try {
      await deletePackage(row.id);
      edit(undefined);
      setNotice("Paket dihapus.");
      notifyDataChange();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Paket gagal dihapus.");
    } finally {
      setDeleting(false);
    }
  }
  const { stage, budget, query, status, year, page } = filters;
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof listPackages>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    listPackages(filters)
      .then((data) => {
        if (active) {
          setResult(data);
          setFailed(false);
        }
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [filters, attempt, revision]);
  function pageUrl(target: number) {
    const params = new URLSearchParams({ tahap: stage, hal: String(target) });
    if (budget) params.set("anggaran", budget);
    if (query) params.set("q", query);
    if (year) params.set("tahun", String(year));
    if (status) params.set("status", status);
    return "/paket?" + params;
  }
  return (
    <>
      <div className="page-heading">
        <h1>Paket {stage.toLowerCase()}</h1>
      </div>
      {stage === "Pelaksanaan" && (
        <nav aria-label="Sumber anggaran" className="mb-5 flex flex-wrap gap-2">
          {([null, "APBD", "APBD-P"] as const).map((b) => (
            <Link
              aria-current={budget === b ? "page" : undefined}
              className={budget === b ? "button-primary" : "button-secondary"}
              href={packageListUrl(stage, b)}
              key={b ?? "semua"}
            >
              {b ?? "Semua anggaran"}
            </Link>
          ))}
        </nav>
      )}
      {editing && admin ? (
        <div>
          <button className="action-link" onClick={() => edit(undefined)}>
            Batal edit
          </button>
          <PackageCreate
            key={editing.id}
            existing={editing}
            onSaved={() => {
              edit(undefined);
              setNotice("Paket diperbarui.");
              notifyDataChange();
            }}
          />
        </div>
      ) : (
        admin &&
        stage === "Perencanaan" && (
          <Link className="button-primary mb-5" href="/paket/baru">
            Buat paket pekerjaan
          </Link>
        )
      )}
      <p role="status">{notice}</p>
      <form
        ref={filterForm}
        action="/paket"
        onChange={(event) => {
          if (stage !== "Perencanaan") return;
          const form = event.currentTarget;
          if (timer.current) clearTimeout(timer.current);
          if (!form.checkValidity()) return;
          const params = new URLSearchParams();
          for (const [key, value] of new FormData(form))
            if (String(value).trim()) params.set(key, String(value).trim());
          timer.current = setTimeout(
            () => router.replace("/paket?" + params, { scroll: false }),
            400,
          );
        }}
        className="mb-4 flex flex-wrap items-end gap-3"
      >
        <input type="hidden" name="tahap" value={stage} />
        {budget && <input type="hidden" name="anggaran" value={budget} />}
        <label className="label grow">
          Nama atau kode paket
          <input
            type="search"
            name="q"
            defaultValue={query}
            maxLength={200}
            className="input mt-1 block w-full"
          />
        </label>
        <label className="label">
          Tahun anggaran
          <input
            type="number"
            name="tahun"
            min="1000"
            max="9999"
            defaultValue={year ?? ""}
            className="input mt-1 block w-28"
          />
        </label>
        <label className="label">
          Status pekerjaan
          <input
            name="status"
            maxLength={100}
            defaultValue={status}
            className="input mt-1 block w-full"
          />
        </label>
        {stage !== "Perencanaan" && (
          <button className="button-secondary">Terapkan filter</button>
        )}
        {(query || year || status) && (
          <Link
            onClick={() => {
              if (timer.current) clearTimeout(timer.current);
              syncFilterInputs(new URLSearchParams());
            }}
            className="action-link py-2"
            href={packageListUrl(stage, budget)}
          >
            Hapus filter
          </Link>
        )}
      </form>
      {failed ? (
        <div className="notice" role="alert">
          Daftar paket gagal dimuat.{" "}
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
      ) : !result ? (
        <p role="status">Memuat paket…</p>
      ) : !result.rows.length ? (
        <p role="status" className="border-y border-line bg-surface p-4">
          {page > 1
            ? "Halaman ini kosong."
            : query || year || status
              ? "Tidak ada paket yang cocok dengan filter."
              : "Belum ada paket di tahap ini."}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-surface">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">Daftar paket {stage}</caption>
            <thead className="border-b border-line bg-canvas">
              <tr>
                {[
                  ...(stage === "Perencanaan" ? ["No."] : []),
                  "Nama paket",
                  "Kode",
                  "Tahun",
                  "Status",
                  ...(stage === "Pelaksanaan" && !budget
                    ? ["Sumber anggaran"]
                    : []),
                  "Dokumen",
                  ...(stage === "Perencanaan" ? [] : ["Surat"]),
                  ...(stage === "Pencairan" ? ["Pengajuan terakhir"] : []),
                  ...(budget === "APBD-P" ? ["Keterangan"] : []),
                  ...(admin ? ["Tindakan"] : []),
                ].map((t) => (
                  <th key={t} scope="col" className="p-3">
                    {t}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, index) => (
                <tr className="border-b border-line last:border-0" key={row.id}>
                  {stage === "Perencanaan" && (
                    <td className="p-3">
                      {(page - 1) * packagePageSize + index + 1}
                    </td>
                  )}
                  <td className="p-3">
                    <Link
                      className="action-link break-words"
                      href={packageDetailUrl(row.id, { stage, budget })}
                    >
                      {row.name}
                    </Link>
                    {budget === "APBD" && row.budget_source === null && (
                      <p className="mt-1 text-sm text-muted">
                        Sumber anggaran belum ditetapkan
                      </p>
                    )}
                  </td>
                  <td className="p-3">{row.code}</td>
                  <td className="p-3">{row.fiscal_year}</td>
                  <td className="p-3">{row.status}</td>
                  {stage === "Pelaksanaan" && !budget && (
                    <td className="p-3">
                      {row.budget_source ?? "Belum ditetapkan"}
                    </td>
                  )}
                  <td className="p-3">{row.file_count}</td>
                  {stage !== "Perencanaan" && (
                    <td className="p-3">{row.letter_count}</td>
                  )}
                  {stage === "Pencairan" && (
                    <td className="p-3">
                      {row.disbursement_step === null
                        ? "Belum ada pengajuan"
                        : formatStep(row.disbursement_step)}
                    </td>
                  )}
                  {budget === "APBD-P" && (
                    <td className="p-3">{row.change_kind ?? "Belum diisi"}</td>
                  )}
                  {admin && (
                    <td className="p-3">
                      <div className="flex gap-3">
                        <button
                          className="action-link"
                          onClick={() => {
                            edit(row);
                            window.scrollTo(0, 0);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          disabled={deleting}
                          className="text-error"
                          onClick={() => remove(row)}
                        >
                          Hapus
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {result && (result.count > 0 || page > 1) && (
        <nav
          aria-label="Halaman paket"
          className="mt-4 flex flex-wrap items-center gap-3 text-sm"
        >
          <span>
            {result.count} paket · Halaman {page}
          </span>
          {page > 1 && (
            <Link className="button-secondary" href={pageUrl(page - 1)}>
              Sebelumnya
            </Link>
          )}
          {page * packagePageSize < result.count && (
            <Link className="button-secondary" href={pageUrl(page + 1)}>
              Berikutnya
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
