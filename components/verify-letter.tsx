"use client";
import { useCallback } from "react";
import { createClient } from "@/lib/supabase/browser";
import { requireData, stamp } from "@/lib/letters";
import { useLoad } from "./use-load";
export function VerifyLetter({ token }: { token: string }) {
  const { data, error, reload } = useLoad(
    useCallback(
      async () =>
        requireData(await createClient().rpc("verify_letter", { token })) as {
          number: string;
          subject: string;
          package_code: string;
          finalized_at: string;
        }[],
      [token],
    ),
  );
  return (
    <>
      <div className="page-heading">
        <h1>Verifikasi surat</h1>
      </div>
      {error ? (
        <p role="alert" className="notice">
          Verifikasi gagal dimuat. <button onClick={reload}>Coba lagi</button>
        </p>
      ) : !data ? (
        <p role="status">Memeriksa surat…</p>
      ) : !data[0] ? (
        <p className="notice">Surat final tidak ditemukan untuk kode ini.</p>
      ) : (
        <section className="max-w-xl space-y-3 border border-line bg-surface p-5">
          <h2 className="section-title">Persetujuan internal tercatat</h2>
          <p>{data[0].subject}</p>
          <p>Nomor surat · {data[0].number}</p>
          <p>Kode paket · {data[0].package_code}</p>
          <p>Disetujui PPTK dan PPK · {stamp(data[0].finalized_at)}</p>
        </section>
      )}
    </>
  );
}
