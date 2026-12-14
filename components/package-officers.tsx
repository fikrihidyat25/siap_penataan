"use client";
import { useCallback, useState } from "react";
import { duties, requireData } from "@/lib/letters";
import { createClient } from "@/lib/supabase/browser";
import { useLoad } from "./use-load";
type Member = { id: string; email: string; status: string };
export function PackageOfficers({ pkg }: { pkg: string }) {
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const { data, error, reload } = useLoad(
    useCallback(async () => {
      const db = createClient();
      const members = requireData(
        await db.rpc("employee_directory", { page_number: page }),
      ) as Member[];
      const roles = requireData(
        await db
          .from("package_officers")
          .select("user_id,duty")
          .eq("package_id", pkg),
      );
      return members.map((m) => ({
        ...m,
        duty: roles.find((r) => r.user_id === m.id)?.duty ?? 0,
      }));
    }, [page, pkg]),
  );
  async function save(member: string, duty: number) {
    setBusy(true);
    setMessage("");
    try {
      const { error } = await createClient().rpc("assign_letter_duty", {
        pkg,
        member,
        new_duty: duty,
      });
      if (error) throw error;
      setMessage("Penugasan tersimpan.");
      reload();
    } catch {
      setMessage("Penugasan gagal disimpan. Periksa akses dan status akun.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="my-5 border border-line bg-surface p-4">
      <summary className="cursor-pointer font-semibold">
        Atur petugas surat untuk paket ini
      </summary>
      <p className="section-note">
        Admin mengajukan surat atas nama Penyedia Jasa. Tetapkan pemeriksa mulai
        dari Konsultan Pengawas hingga PPK.
      </p>
      {error ? (
        <p className="notice">
          Daftar gagal dimuat. <button onClick={reload}>Coba lagi</button>
        </p>
      ) : !data ? (
        <p>Memuat akun…</p>
      ) : (
        <ul className="divide-y divide-line">
          {data.map((m) => (
            <li key={m.id}>
              <form
                className="flex flex-wrap items-center gap-2 py-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void save(
                    m.id,
                    Number(new FormData(e.currentTarget).get("duty")),
                  );
                }}
              >
                <label className="grow text-sm">
                  {m.email}
                  <select
                    className="input ml-2"
                    name="duty"
                    defaultValue={m.duty}
                    aria-label={"Penugasan " + m.email}
                  >
                    {duties.map((d, i) => (
                      <option
                        value={i}
                        key={d}
                        disabled={m.status !== "active" && i > 0}
                      >
                        {d}
                      </option>
                    ))}
                  </select>
                </label>
                <button disabled={busy} className="button-secondary">
                  Simpan
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        {page > 0 && (
          <button onClick={() => setPage(page - 1)}>Sebelumnya</button>
        )}
        {data?.length === 25 && (
          <button onClick={() => setPage(page + 1)}>Berikutnya</button>
        )}
      </div>
      <p role="status">{message}</p>
    </details>
  );
}
