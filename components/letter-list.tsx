"use client";
import Link from "next/link";
import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { formatStep, requireData } from "@/lib/letters";
import { useLoad } from "./use-load";

export function LetterList({
  pkg,
  final = false,
  inbox = false,
}: {
  pkg?: string;
  final?: boolean;
  inbox?: boolean;
}) {
  const [page, setPage] = useState(0);
  const load = useCallback(async () => {
    let req = createClient()
      .from(inbox ? "letter_inbox" : "letter_drafts")
      .select("id,subject,step,updated_at", { count: "exact" })
      .order("updated_at", { ascending: false })
      .order("id");
    if (pkg) req = req.eq("package_id", pkg);
    if (final) req = req.eq("step", 6);
    const res = await req.range(page * 15, page * 15 + 14);
    return { rows: requireData(res), count: res.count ?? 0 };
  }, [page, pkg, final, inbox]);
  const { data, error, reload } = useLoad(load);
  if (error)
    return (
      <p role="alert" className="notice">
        Daftar surat gagal dimuat.{" "}
        <button className="action-link" onClick={reload}>
          Coba lagi
        </button>
      </p>
    );
  if (!data) return <p role="status">Memuat surat…</p>;
  return (
    <div className="border border-line bg-surface">
      <ul className="divide-y divide-line">
        {data.rows.map((l) => (
          <li
            key={l.id}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <Link className="action-link" href={"/surat/" + l.id}>
              {l.subject}
            </Link>
            <span className="text-sm">{formatStep(l.step)}</span>
            <Link
              className="action-link"
              aria-label={"Buka surat " + l.subject}
              href={"/surat/" + l.id}
            >
              Buka
            </Link>
          </li>
        ))}
      </ul>
      {!data.rows.length && (
        <p className="p-4 text-muted">
          {inbox
            ? "Tidak ada surat yang menunggu tindakan Anda."
            : "Belum ada surat yang dapat ditampilkan."}
        </p>
      )}
      {(data.count > 15 || page > 0) && (
        <div className="flex gap-3 p-3">
          <button
            className="button-secondary"
            disabled={!page}
            onClick={() => setPage(page - 1)}
          >
            Sebelumnya
          </button>
          <button
            className="button-secondary"
            disabled={(page + 1) * 15 >= data.count}
            onClick={() => setPage(page + 1)}
          >
            Berikutnya
          </button>
        </div>
      )}
    </div>
  );
}
