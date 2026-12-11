"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

type Member = { id: string; email: string; role: string; status: string };
const labels: Record<string, string> = {
  active: "Aktif",
  pending: "Menunggu aktivasi",
  inactive: "Nonaktif",
};
export default function MembersPage() {
  const [page, setPage] = useState(0);
  const [version, reload] = useState(0);
  const [result, setResult] = useState<{
    page: number;
    version: number;
    rows: Member[] | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let current = true;
    async function load() {
      const { data, error } = await createClient().rpc("employee_directory", {
        page_number: page,
      });
      if (current) setResult({ page, version, rows: error ? null : data });
    }
    void load();
    return () => {
      current = false;
    };
  }, [page, version]);
  async function promote(member: Member) {
    if (!confirm("Jadikan " + member.email + " sebagai admin?")) return;
    setBusy(true);
    try {
      const { error } = await createClient().rpc("promote_employee", {
        employee_id: member.id,
      });
      setNotice(
        error
          ? "Peran gagal diubah. Periksa akses admin dan migrasi database."
          : "Pegawai menjadi admin.",
      );
      reload((v) => v + 1);
    } finally {
      setBusy(false);
    }
  }
  async function change(member: Member) {
    const enable = member.status !== "active";
    if (
      !enable &&
      !window.confirm(
        "Nonaktifkan akses ruang kerja untuk " + member.email + "?",
      )
    )
      return;
    setBusy(true);
    try {
      const { error } = await createClient().rpc("set_employee_status", {
        employee_id: member.id,
        enable_account: enable,
      });
      if (error) throw error;
      setNotice("Status akun diperbarui.");
      reload((v) => v + 1);
    } catch {
      setNotice("Status gagal diubah. Periksa akses dan coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  const loaded = result?.page === page && result.version === version;
  return (
    <section>
      <div className="page-heading">
        <h1>Pengguna</h1>
      </div>
      <p role="status">{notice}</p>
      {!loaded ? (
        <p role="status">Memuat pengguna…</p>
      ) : !result.rows ? (
        <p role="alert">
          Daftar pengguna gagal dimuat.{" "}
          <button className="action-link" onClick={() => reload((v) => v + 1)}>
            Coba lagi
          </button>
        </p>
      ) : result.rows.length === 0 ? (
        <p>Tidak ada pengguna pada halaman ini.</p>
      ) : (
        <ul className="divide-y divide-line border border-line bg-surface">
          {result.rows.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 p-4"
            >
              <div className="min-w-0">
                <p className="break-all font-medium">{m.email}</p>
                <p className="text-sm text-muted">
                  {m.role === "admin" ? "Admin" : "Pegawai"} ·{" "}
                  {labels[m.status]}
                </p>
              </div>
              {m.role === "employee" && m.status === "active" && (
                <button
                  disabled={busy}
                  className="button-secondary"
                  onClick={() => promote(m)}
                >
                  Jadikan admin
                </button>
              )}
              {m.role === "employee" && (
                <button
                  disabled={busy}
                  className="button-secondary"
                  onClick={() => change(m)}
                >
                  {m.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4 flex gap-2">
        {page > 0 && (
          <button
            className="button-secondary"
            onClick={() => setPage((p) => p - 1)}
          >
            Sebelumnya
          </button>
        )}
        {loaded && result.rows?.length === 25 && (
          <button
            className="button-secondary"
            onClick={() => setPage((p) => p + 1)}
          >
            Berikutnya
          </button>
        )}
      </div>
    </section>
  );
}
