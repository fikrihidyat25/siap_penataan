"use client";
import { useCallback, useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { requireData } from "@/lib/letters";
import { useLoad } from "./use-load";
import { useWorkspaceUser } from "./workspace";
import Link from "next/link";
export function LinkLetter({
  pkg,
  onLinked,
}: {
  pkg: string;
  onLinked: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      id="hubungkan-surat"
      className="my-3 border border-line bg-surface p-4"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary className="cursor-pointer font-medium">Hubungkan surat</summary>
      {open && <Picker pkg={pkg} onLinked={onLinked} />}
    </details>
  );
}
function Picker({ pkg, onLinked }: { pkg: string; onLinked: () => void }) {
  const user = useWorkspaceUser();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const { data, error, reload } = useLoad(
    useCallback(
      async () =>
        requireData(
          await createClient()
            .from("letter_drafts")
            .select("id,version,subject,letter_events!left(id)")
            .eq("created_by", user.id)
            .eq("step", 0)
            .neq("package_id", pkg)
            .eq("attachments", "{}")
            .is("letter_events", null)
            .order("created_at", { ascending: false })
            .limit(1000),
        ),
      [pkg, user.id],
    ),
  );
  return (
    <form
      className="mt-3 flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const id = new FormData(e.currentTarget).get("letter");
        const item = data?.find((l) => l.id === id);
        if (
          !item ||
          !window.confirm("Pindahkan draf ini ke paket yang sedang dibuka?")
        )
          return;
        setBusy(true);
        try {
          const res = await createClient().rpc("link_letter_package", {
            letter: id,
            pkg,
            expected: item.version,
          });
          if (res.error) throw res.error;
          setNotice("Paket draf telah diperbarui.");
          reload();
          onLinked();
        } catch {
          setNotice("Draf gagal dihubungkan. Periksa status draf.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {error ? (
        <button type="button" onClick={reload}>
          Muat ulang pilihan draf
        </button>
      ) : data?.length ? (
        <>
          <label className="label">
            Draf tanpa lampiran dari paket lain
            <select className="input block max-w-full" name="letter" required>
              <option value="">Pilih draf</option>
              {data.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.subject}
                </option>
              ))}
            </select>
          </label>
          <button className="button-secondary" disabled={busy}>
            Hubungkan draf
          </button>
        </>
      ) : (
        <p>
          {data ? "Belum ada draf yang dapat dipindahkan." : "Memuat draf…"}
        </p>
      )}
      <Link className="action-link" href={"/surat/baru?paket=" + pkg}>
        Unggah surat untuk paket ini
      </Link>
      <p role="status">{notice}</p>
    </form>
  );
}
