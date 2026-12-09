"use client";
import { useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { requireData, stamp, duties } from "@/lib/letters";
import { useLoad } from "./use-load";
export function WorkActivity() {
  const { data, error, reload } = useLoad(
    useCallback(
      async () =>
        requireData(
          await createClient()
            .from("work_activity")
            .select("event_key,title,href,action,duty,occurred_at")
            .order("occurred_at", { ascending: false })
            .order("event_key")
            .limit(8),
        ) as unknown as {
          event_key: string;
          href: string;
          duty: number;
          action: string;
          occurred_at: string;
          title: string;
        }[],
      [],
    ),
  );
  if (error)
    return (
      <p role="alert">
        Aktivitas gagal dimuat. <button onClick={reload}>Coba lagi</button>
      </p>
    );
  if (!data) return <p>Memuat aktivitas…</p>;
  return (
    <ul className="divide-y divide-line border border-line bg-surface">
      {data.map((e) => (
        <li className="p-3" key={e.event_key}>
          <Link className="action-link" href={e.href}>
            {e.title}
          </Link>
          <p className="text-sm text-muted">
            {e.duty ? duties[e.duty] + " · " : ""}
            {e.action === "create_package"
              ? "Paket dibuat"
              : e.action === "upload"
                ? "Dokumen diunggah"
                : e.action === "revise"
                  ? "Meminta revisi"
                  : e.duty >= 5
                    ? "Menyetujui"
                    : e.duty === 1
                      ? "Mengajukan"
                      : "Meneruskan"}{" "}
            · {stamp(e.occurred_at)}
          </p>
        </li>
      ))}
      {!data.length && <li className="p-3">Belum ada aktivitas.</li>}
    </ul>
  );
}
export function StageCount({ stage }: { stage: string }) {
  const { data } = useLoad(
    useCallback(async () => {
      const r = await createClient()
        .from("work_packages")
        .select("id", { head: true, count: "exact" })
        .eq("stage", stage);
      if (r.error) throw r.error;
      return r.count;
    }, [stage]),
  );
  return typeof data === "number" ? (
    <span className="text-sm text-muted">{data} paket</span>
  ) : null;
}
