"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { notifyDataChange } from "./use-data-revision";
import {
  savePackage,
  packageDetailUrl,
  type PackageRecord,
} from "@/lib/packages";

export function PackageCreate({
  existing,
  onSaved,
}: {
  existing?: PackageRecord;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [budget, setBudget] = useState(existing?.budget_source ?? "APBD");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    if (budget !== "APBD" && budget !== "APBD-P") {
      setError("Pilih sumber anggaran paket.");
      return;
    }
    if (!value("name") || !value("code") || !value("status")) {
      setError("Isi nama, kode, dan status pekerjaan.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const id = await savePackage(
        {
          stage: "Perencanaan",
          budget_source: budget,
          ...(budget === "APBD-P"
            ? { change_kind: value("change_kind") || null }
            : {}),
          name: value("name"),
          code: value("code"),
          status: value("status"),
          description: value("description"),
          fiscal_year: Number(value("year")),
        },
        existing,
      );
      if (onSaved) {
        setBusy(false);
        onSaved();
        return;
      }
      notifyDataChange();
      router.push(packageDetailUrl(id, { stage: "Perencanaan", budget: null }));
    } catch (cause) {
      setBusy(false);
      setError(
        cause instanceof Error ? cause.message : "Paket gagal disimpan.",
      );
    }
  }
  return (
    <details
      open={existing ? true : undefined}
      className="mb-5 border border-line bg-surface"
    >
      <summary className="cursor-pointer p-4 font-semibold">
        {existing ? "Edit paket pekerjaan" : "Buat paket pekerjaan"}
      </summary>
      <form
        onSubmit={submit}
        className="grid gap-4 border-t border-line p-4 sm:grid-cols-2"
      >
        <p className="text-sm text-muted sm:col-span-2">
          Paket dan tujuh folder dokumennya dapat dibuka dari Perencanaan,
          Pelaksanaan, dan Pencairan.
        </p>
        {(
          [
            ["name", "Nama paket", 200],
            ["code", "Kode paket", 80],
            ["status", "Status pekerjaan", 100],
          ] as const
        ).map(([key, label, max]) => (
          <label key={key} className="label">
            {label}
            <input
              className="input mt-1 w-full"
              name={key}
              defaultValue={existing?.[key]}
              maxLength={max}
              required
            />
          </label>
        ))}
        <label className="label">
          Tahun anggaran
          <input
            className="input mt-1 w-full"
            name="year"
            defaultValue={existing?.fiscal_year}
            type="number"
            min="1000"
            max="9999"
            required
          />
        </label>
        <label className="label">
          Sumber anggaran
          <select
            className="input mt-1 block w-full"
            name="budget_source"
            required
            value={budget}
            onChange={(event) =>
              setBudget(event.target.value === "APBD-P" ? "APBD-P" : "APBD")
            }
          >
            <option>APBD</option>
            <option>APBD-P</option>
          </select>
        </label>
        {budget === "APBD-P" && (
          <label className="label">
            Keterangan APBD-P
            <select
              className="input block w-full"
              name="change_kind"
              defaultValue={existing?.change_kind ?? ""}
            >
              <option value="">Belum ditentukan</option>
              <option>Paket baru</option>
              <option>Perubahan</option>
            </select>
          </label>
        )}
        <label className="label sm:col-span-2">
          Informasi pekerjaan (opsional)
          <textarea
            className="input mt-1 w-full"
            name="description"
            defaultValue={existing?.description}
            maxLength={2000}
          />
        </label>
        {error && (
          <p className="notice sm:col-span-2" role="alert">
            {error}
          </p>
        )}
        <div>
          <button className="button-primary" disabled={busy}>
            {busy ? "Menyimpan…" : "Simpan paket"}
          </button>
        </div>
      </form>
    </details>
  );
}
