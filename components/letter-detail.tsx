"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/browser";
import { loadLetter, duties, stamp, formatStep } from "@/lib/letters";
import { downloadDocument } from "@/lib/documents";
import { useWorkspaceUser, useWorkspaceAdmin } from "./workspace";
import { LetterEditor } from "./letter-editor";
import { useLoad } from "./use-load";
export function LetterDetail({ id, edit }: { id: string; edit: boolean }) {
  const admin = useWorkspaceAdmin();
  const user = useWorkspaceUser();
  const { data, error, reload } = useLoad(
    useCallback(() => loadLetter(id, user.id), [id, user.id]),
  );
  const [editorOpen, setEditing] = useState(edit);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await action();
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Permintaan gagal.");
    } finally {
      setBusy(false);
    }
  }
  if (error)
    return (
      <p className="notice" role="alert">
        Surat gagal dimuat atau akses dibatasi.{" "}
        <button onClick={reload}>Coba lagi</button>
      </p>
    );
  if (!data) return <p role="status">Memuat surat…</p>;
  const { letter: l, history, duty, pkg, docs } = data;
  const editing = editorOpen && admin && l.step === 0;
  const canAct = l.step === 0 ? admin : l.step < 6 && duty === l.step + 1;
  const label =
    l.step === 0
      ? "Ajukan surat"
      : l.step >= 4
        ? "Setujui sebagai " + duties[duty]
        : "Teruskan pemeriksaan";
  async function act(decision: "advance" | "revise") {
    if (
      !window.confirm(
        decision === "revise"
          ? "Kembalikan surat kepada penyusun untuk revisi?"
          : label + "?",
      )
    )
      return;
    await run(async () => {
      const result = await createClient().rpc("act_on_letter", {
        letter: id,
        expected: l.version,
        decision,
        remarks: note.trim(),
      });
      if (result.error) throw new Error(result.error.message);
      setNote("");
      reload();
    });
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="section-note">
            {l.template} · {formatStep(l.step)}
          </p>
          <h1>{l.subject}</h1>
        </div>
        {admin && l.step === 0 && (
          <button
            className="button-secondary"
            onClick={() => setEditing(!editing)}
          >
            {editing ? "Tutup editor" : "Edit draf"}
          </button>
        )}
      </div>
      {editing ? (
        <LetterEditor
          initial={l}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      ) : (
        <article className="space-y-3 border border-line bg-surface p-5">
          <p>Nomor surat · {l.number || "Belum diisi"}</p>
          <p>Kepada · {l.recipient}</p>
          <Link className="action-link" href={"/paket/" + pkg.id}>
            {pkg.code} · {pkg.name}
          </Link>
          {l.source_path && (
            <button
              disabled={busy}
              className="action-link block"
              onClick={() =>
                run(async () => {
                  const { data, error } = await createClient()
                    .storage.from("letter-originals")
                    .createSignedUrl(l.source_path!, 60, {
                      download: l.source_name || "surat.pdf",
                    });
                  if (error || !data)
                    throw new Error("Surat asli gagal diunduh.");
                  window.location.assign(data.signedUrl);
                })
              }
            >
              Unduh surat asli ? {l.source_name}
            </button>
          )}
          {l.body && (
            <p className="whitespace-pre-wrap break-words border-t border-line pt-4">
              {l.body}
            </p>
          )}
          {docs.map((doc) => (
            <button
              key={doc.id}
              disabled={busy}
              className="action-link block"
              onClick={() => run(() => downloadDocument(doc))}
            >
              Unduh {doc.file_name}
            </button>
          ))}
        </article>
      )}
      {admin && l.step === 0 && !editing && (
        <p className="section-note">
          Anda mengajukan surat atas nama Penyedia Jasa. Akun Anda akan tercatat
          di riwayat.
        </p>
      )}
      {canAct && !editing && (
        <section className="my-5 space-y-3">
          <h2 className="section-title">
            Tindakan {l.step === 0 ? "Penyedia Jasa" : duties[duty]}
          </h2>
          <label className="label">
            Catatan
            <textarea
              className="input mt-1 block w-full"
              maxLength={2000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              className="button-primary"
              onClick={() => act("advance")}
            >
              {label}
            </button>
            {l.step > 0 && (
              <button
                disabled={busy || !note.trim()}
                className="button-secondary"
                onClick={() => act("revise")}
              >
                Kembalikan untuk revisi
              </button>
            )}
          </div>
        </section>
      )}
      {l.step === 0 && !admin && (
        <p className="section-note">Admin dapat mengajukan draf ini.</p>
      )}
      {l.step === 6 && (
        <div className="my-4 flex flex-wrap items-center gap-4">
          <button
            disabled={busy}
            className="button-primary"
            onClick={() =>
              run(async () => {
                const mod = await import("@/lib/letter-pdf");
                await mod.downloadLetter(data);
              })
            }
          >
            Unduh PDF final
          </button>
          <Link className="action-link" href={"/verifikasi/" + l.verification}>
            Verifikasi surat
          </Link>
        </div>
      )}
      {notice && (
        <p className="notice" role="alert">
          {notice}
        </p>
      )}
      <h2 className="section-title mt-6 mb-3">Tahap persetujuan</h2>
      <ol className="grid gap-px border border-line bg-line sm:grid-cols-3">
        {duties.slice(1).map((role, i) => (
          <li className="bg-surface p-3" key={role}>
            <strong>{role}</strong>
            <p className="text-sm text-muted">
              {i < l.step
                ? "Selesai"
                : i === l.step
                  ? i === 0
                    ? "Pengajuan"
                    : "Menunggu tindakan"
                  : "Belum dimulai"}
            </p>
          </li>
        ))}
      </ol>
      <h2 className="section-title mt-6">Riwayat surat</h2>
      <ol className="divide-y divide-line bg-surface">
        {history.map((e) => (
          <li className="p-4" key={e.id}>
            <strong>{duties[e.duty]}</strong> ·{" "}
            {e.action === "revise"
              ? "Meminta revisi"
              : e.duty >= 5
                ? "Memberikan persetujuan internal"
                : e.duty === 1
                  ? "Mengajukan surat"
                  : "Meneruskan pemeriksaan"}
            <p className="text-sm text-muted">
              {e.actor_label} · {stamp(e.occurred_at)}
            </p>
            {e.note && <p>{e.note}</p>}
          </li>
        ))}
      </ol>
      {!history.length && <p className="section-note">Draf belum diajukan.</p>}
    </>
  );
}
