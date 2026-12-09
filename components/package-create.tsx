"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createPackage, type Budget, type Stage } from "@/lib/packages";

export function PackageCreate({
  stage,
  budget,
}: {
  stage: Stage;
  budget: Budget | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "").trim();
    if (!value("name") || !value("code") || !value("status")) {
      setError("Isi nama, kode, dan status pekerjaan.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const id = await createPackage({
        stage,
        budget_source: budget,
        ...(budget === "APBD-P"
          ? { change_kind: value("change_kind") || null }
          : {}),
        name: value("name"),
        code: value("code"),
        status: value("status"),
        description: value("description"),
        fiscal_year: Number(value("year")),
      });
      router.push("/paket/" + id);
    } catch {
      setBusy(false);
      setError("Paket gagal disimpan. Periksa koneksi dan hak akses Anda.");
    }
  }
  return (
    <details className="mb-5 border border-line bg-surface">
      <summary className="cursor-pointer p-4 font-semibold">
        Buat paket pekerjaan
      </summary>
      <form
        onSubmit={submit}
        className="grid gap-4 border-t border-line p-4 sm:grid-cols-2"
      >
        <p className="text-sm text-muted sm:col-span-2">
          Paket akan disimpan di {stage}
          {budget && " · " + budget} dengan tujuh folder dokumen.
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
            type="number"
            min="1000"
            max="9999"
            required
          />
        </label>
        {budget === "APBD-P" && (
          <label className="label">
            Keterangan APBD-P
            <select className="input block w-full" name="change_kind">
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
