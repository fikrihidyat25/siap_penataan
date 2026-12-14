"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

type Member = {
  id: string;
  email: string;
  role: string;
  status: string;
  full_name: string | null;
  job_title: string | null;
  total: number;
};
const labels: Record<string, string> = {
  active: "Aktif",
  pending: "Menunggu aktivasi",
  inactive: "Nonaktif",
};
export default function MembersPage() {
  const [editing, setEditing] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [version, reload] = useState(0);
  const [result, setResult] = useState<{
    page: number;
    version: number;
    rows: Member[] | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    let current = true;
    async function load() {
      const { data, error } = await createClient().rpc("member_directory", {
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
  async function remove(member: Member) {
    if (
      !window.confirm(
        `Hapus ${member.email} dari ruang kerja? Akses dan semua penugasan paket akan dicabut. Akun Supabase Auth, dokumen, dan riwayat surat tetap tersimpan. Untuk menghentikan akses sementara, pilih Nonaktifkan.`,
      )
    )
      return;
    setBusy(true);
    setRemoving(member.id);
    setNotice("");
    try {
      const { data, error } = await createClient().rpc("remove_employee", {
        employee_id: member.id,
      });
      if (error) {
        setNotice(
          error.code === "P0002"
            ? "Pengguna sudah dihapus atau perannya berubah. Periksa daftar terbaru."
            : "Pengguna gagal dihapus. Periksa akses admin dan coba lagi.",
        );
      } else {
        setNotice(
          `${member.email} dihapus dari ruang kerja.` +
            (data > 0 ? ` Tetapkan petugas pengganti pada ${data} paket.` : ""),
        );
        if (page > 0 && result?.rows?.length === 1) setPage(page - 1);
      }
      setEditing(null);
      reload((v) => v + 1);
    } catch {
      setNotice(
        "Penghapusan belum dapat dikonfirmasi. Muat ulang daftar pengguna.",
      );
    } finally {
      setRemoving(null);
      setBusy(false);
    }
  }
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
        <div className="overflow-x-auto">
          <p className="mb-3">{result.rows[0]?.total ?? 0} pengguna</p>
          <table className="w-full text-left text-sm bg-surface max-lg:block">
            <thead className="max-lg:sr-only">
              <tr>
                {[
                  "No.",
                  "Nama",
                  "Email",
                  "Jabatan",
                  "Peran",
                  "Status",
                  "Aksi",
                ].map((h) => (
                  <th className="p-3" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="max-lg:block">
              {result.rows.map((m, i) => (
                <tr
                  className="border-t border-line max-lg:grid max-lg:grid-cols-[auto_minmax(0,1fr)] max-lg:gap-x-3 max-lg:gap-y-1 max-lg:p-4"
                  key={m.id}
                >
                  <td className="lg:p-3 max-lg:row-span-6">
                    {page * 25 + i + 1}
                  </td>
                  <td className="lg:p-3 wrap-anywhere">
                    {m.full_name || "Nama belum diisi"}
                  </td>
                  <td className="lg:p-3 wrap-anywhere">{m.email}</td>
                  <td className="lg:p-3 wrap-anywhere">
                    {m.job_title || "Jabatan belum diisi"}
                  </td>
                  <td className="lg:p-3">
                    {m.role === "admin" ? "Admin" : "Pegawai"}
                  </td>
                  <td className="lg:p-3">{labels[m.status]}</td>
                  <td className="lg:p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      {editing === m.id ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            setBusy(true);
                            try {
                              const r = await createClient().rpc(
                                "update_member_profile",
                                {
                                  member_id: m.id,
                                  person_name: f.get("name"),
                                  position_name: f.get("job"),
                                },
                              );
                              if (r.error) {
                                setNotice("Profil gagal disimpan.");
                                return;
                              }
                              setEditing(null);
                              setNotice("Profil disimpan.");
                              reload((v) => v + 1);
                            } finally {
                              setBusy(false);
                            }
                          }}
                        >
                          <label className="label">
                            Nama lengkap
                            <input
                              className="input block"
                              name="name"
                              maxLength={150}
                              defaultValue={m.full_name ?? ""}
                            />
                          </label>
                          <label className="label">
                            Jabatan
                            <input
                              className="input block"
                              name="job"
                              maxLength={150}
                              defaultValue={m.job_title ?? ""}
                            />
                          </label>
                          <button className="button-primary" disabled={busy}>
                            Simpan
                          </button>{" "}
                          <button
                            type="button"
                            className="button-secondary"
                            disabled={busy}
                            onClick={() => setEditing(null)}
                          >
                            Batal
                          </button>
                        </form>
                      ) : (
                        <button
                          className="action-link"
                          disabled={busy}
                          onClick={() => setEditing(m.id)}
                        >
                          Edit profil
                        </button>
                      )}
                      {editing !== m.id &&
                        m.role === "employee" &&
                        m.status === "active" && (
                          <button
                            disabled={busy}
                            className="button-secondary"
                            onClick={() => promote(m)}
                          >
                            Jadikan admin
                          </button>
                        )}
                      {editing !== m.id && m.role === "employee" && (
                        <>
                          <button
                            disabled={busy}
                            className="button-secondary"
                            onClick={() => change(m)}
                          >
                            {m.status === "active" ? "Nonaktifkan" : "Aktifkan"}
                          </button>
                          <button
                            type="button"
                            className="py-2 font-medium text-error disabled:opacity-60"
                            disabled={busy}
                            aria-label={
                              "Hapus " + m.email + " dari ruang kerja"
                            }
                            onClick={() => remove(m)}
                          >
                            {removing === m.id ? "Menghapus…" : "Hapus"}
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="mt-4 flex gap-2">
        {page > 0 && (
          <button
            className="button-secondary"
            disabled={busy}
            onClick={() => setPage((p) => p - 1)}
          >
            Sebelumnya
          </button>
        )}
        {loaded && (result.rows?.[0]?.total ?? 0) > (page + 1) * 25 && (
          <button
            className="button-secondary"
            disabled={busy}
            onClick={() => setPage((p) => p + 1)}
          >
            Berikutnya
          </button>
        )}
      </div>
    </section>
  );
}
