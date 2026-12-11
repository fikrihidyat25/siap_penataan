"use client";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import {
  packageFiles,
  requireData,
  templates,
  type Letter,
} from "@/lib/letters";
import { useLoad } from "./use-load";

export function LetterEditor({
  initial,
  initialPackage = "",
  onSaved,
}: {
  initial?: Letter;
  initialPackage?: string;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [pkg, setPkg] = useState(initial?.package_id ?? initialPackage);
  const [kind, setKind] = useState(initial?.template ?? templates[0]);
  const [uploaded, setUploaded] = useState(
    initial?.source_path && initial.source_name
      ? { path: initial.source_path, name: initial.source_name }
      : null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const packages = useLoad(
    useCallback(
      async () =>
        requireData(
          await createClient()
            .from("work_packages")
            .select("id,name,code")
            .order("name")
            .limit(1000),
        ),
      [],
    ),
  );
  const docs = useLoad(
    useCallback(() => (pkg ? packageFiles(pkg) : Promise.resolve([])), [pkg]),
  );
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setMessage("");
    try {
      const file = form.get("original");
      let source = uploaded;
      if (file instanceof File && file.size && !source) {
        if (
          file.size > 10 * 1024 * 1024 ||
          !file.name.toLowerCase().endsWith(".pdf") ||
          (await file.slice(0, 5).text()) !== "%PDF-"
        )
          throw new Error("Pilih PDF surat maksimal 10 MB.");
        const { PDFDocument } = await import("pdf-lib");
        try {
          const original = await PDFDocument.load(await file.arrayBuffer());
          if (!original.getPageCount()) throw new Error();
        } catch {
          throw new Error("PDF tidak dapat dibaca. Unggah PDF tanpa sandi.");
        }
        const db = createClient();
        const {
          data: { user },
        } = await db.auth.getUser();
        if (!user) throw new Error("Masuk kembali untuk mengunggah surat.");
        const path = user.id + "/" + crypto.randomUUID() + ".pdf";
        const { error } = await db.storage
          .from("letter-originals")
          .upload(path, file, {
            contentType: "application/pdf",
            upsert: false,
          });
        if (error)
          throw new Error(
            "Unggah gagal. Periksa koneksi dan migrasi penyimpanan surat.",
          );
        source = { path, name: file.name };
        setUploaded(source);
      }
      if (!source) throw new Error("Pilih berkas PDF surat.");
      const id = requireData(
        await createClient().rpc("save_uploaded_letter", {
          letter: initial?.id ?? null,
          pkg,
          expected: initial?.version ?? 0,
          kind,
          num: form.get("number"),
          title: form.get("subject"),
          destination: form.get("recipient"),
          original_path: source.path,
          original_name: source.name,
          files: form.getAll("attachment"),
        }),
      );
      if (onSaved) onSaved();
      else router.replace("/surat/" + id);
    } catch (cause) {
      setMessage(
        cause instanceof Error ? cause.message : "Draf gagal disimpan.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={save}
      className="grid max-w-4xl gap-4 border border-line bg-surface p-5 sm:grid-cols-2"
    >
      <label className="label">
        Paket pekerjaan
        <select
          className="input mt-1 block w-full"
          required
          value={pkg}
          disabled={!!initial}
          onChange={(e) => setPkg(e.target.value)}
        >
          <option value="">Pilih paket</option>
          {packages.data?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.code} · {p.name}
            </option>
          ))}
        </select>
      </label>
      <label className="label">
        Jenis surat
        <select
          className="input mt-1 block w-full"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {templates.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="label">
        Nomor surat
        <input
          className="input mt-1 block w-full"
          name="number"
          required
          maxLength={100}
          defaultValue={initial?.number}
        />
      </label>
      <label className="label">
        Tujuan
        <input
          className="input mt-1 block w-full"
          name="recipient"
          maxLength={200}
          required
          defaultValue={initial?.recipient}
        />
      </label>
      <label className="label sm:col-span-2">
        Perihal
        <input
          className="input mt-1 block w-full"
          name="subject"
          maxLength={200}
          required
          defaultValue={initial?.subject}
        />
      </label>
      <label className="label sm:col-span-2">
        Berkas surat (PDF, maksimal 10 MB)
        {uploaded && (
          <span className="block text-sm">
            Berkas tersimpan ? {uploaded.name}
          </span>
        )}
        <input
          type="file"
          name="original"
          accept=".pdf,application/pdf"
          className="input mt-1 block w-full"
          required={!uploaded}
          disabled={busy}
          onChange={(e) => {
            if (e.target.files?.length) setUploaded(null);
          }}
        />
      </label>
      <fieldset key={pkg} className="sm:col-span-2">
        <legend className="label">Lampiran dari paket</legend>
        {docs.data?.map((d) => (
          <label key={d.id} className="block py-1 text-sm">
            <input
              type="checkbox"
              className="mr-2"
              name="attachment"
              value={d.id}
              defaultChecked={initial?.attachments.includes(d.id)}
            />
            {d.title} · {d.file_name}
          </label>
        ))}
        {docs.data?.length === 0 && (
          <p className="section-note">
            Unggah dokumen bersama di folder paket untuk menambah pilihan
            lampiran.
          </p>
        )}
      </fieldset>
      {(packages.error || docs.error) && (
        <p className="notice" role="alert">
          Pilihan paket atau lampiran gagal dimuat.{" "}
          <button
            type="button"
            onClick={() => {
              packages.reload();
              docs.reload();
            }}
          >
            Coba lagi
          </button>
        </p>
      )}
      {message && (
        <p className="notice sm:col-span-2" role="alert">
          {message}
        </p>
      )}
      <div>
        <button
          className="button-primary"
          disabled={busy || !pkg || !docs.data || !packages.data}
        >
          {busy ? "Menyimpan…" : "Simpan draf"}
        </button>
      </div>
    </form>
  );
}
