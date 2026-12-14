import { createClient } from "@/lib/supabase/browser";

export const duties = [
  "Tanpa penugasan",
  "Penyedia Jasa",
  "Konsultan Pengawas",
  "Pelaksana Teknis",
  "Tim Teknis Kegiatan",
  "PPTK",
  "PPK",
] as const;
export const templates = [
  "Surat umum",
  "Laporan progres",
  "Pengajuan pencairan",
] as const;
export const formatStep = (step: number) =>
  step === 6 ? "Final" : step === 0 ? "Draf" : "Menunggu " + duties[step + 1];
export const stamp = (time: string) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(time)) + " WIB";
export interface Letter {
  source_path?: string | null;
  source_name?: string | null;
  final_record: {
    package_code: string;
    package_name: string;
    template: string;
    subject: string;
    number: string;
    recipient: string;
    body: string;
    files: string[];
    approvals: Pick<LetterEvent, "actor_label" | "duty" | "occurred_at">[];
  } | null;
  id: string;
  package_id: string;
  number: string;
  subject: string;
  recipient: string;
  body: string;
  created_by: string;
  template: string;
  attachments: string[];
  version: number;
  step: number;
  verification: string | null;
  finalized_at: string | null;
}
export interface LetterEvent {
  id: number;
  duty: number;
  actor_label: string;
  note: string;
  action: string;
  occurred_at: string;
}
export interface Attachment {
  id: string;
  title: string;
  file_name: string;
  file_path: string;
}
export function requireData<T>(result: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (result.error) throw new Error(result.error.message);
  if (result.data === null)
    throw new Error("Data tidak tersedia untuk akun ini.");
  return result.data;
}
export const lettersPerPage = 15;
export type LetterRow = Pick<
  Letter,
  "id" | "number" | "subject" | "recipient" | "step" | "version"
> & {
  updated_at: string;
  returned: boolean;
};

export async function listLetters(
  page: number,
  inbox: boolean,
  final: boolean,
  pkg?: string,
) {
  let query = createClient()
    .from("letter_list")
    .select("id,number,subject,recipient,step,version,updated_at,returned", {
      count: "exact",
    })
    .order("updated_at", { ascending: false })
    .order("id");
  if (inbox) query = query.eq("in_inbox", true);
  if (pkg) query = query.eq("package_id", pkg);
  if (final) query = query.eq("step", 6);
  const first = page * lettersPerPage;
  const result = await query.range(first, first + lettersPerPage - 1);
  return { rows: requireData(result) as LetterRow[], count: result.count ?? 0 };
}

export async function deleteDraft(row: LetterRow) {
  const { error } = await createClient().rpc("delete_letter_draft", {
    letter: row.id,
    expected: row.version,
  });
  if (error)
    throw new Error(
      error.code === "P0002"
        ? "Draf berubah, sudah dihapus, atau pernah diajukan. Periksa kembali daftar surat."
        : "Draf gagal dihapus. Periksa koneksi dan hak akses Anda.",
    );
}

export async function loadLetter(id: string, userId: string) {
  const db = createClient();
  const letter = requireData(
    await db.from("letter_drafts").select("*").eq("id", id).single(),
  ) as Letter;
  const [pkg, history, duty, docs] = await Promise.all([
    db
      .from("work_packages")
      .select("id,name,code")
      .eq("id", letter.package_id)
      .single(),
    db
      .from("letter_events")
      .select("id,duty,actor_label,note,action,occurred_at")
      .eq("letter_id", id)
      .order("id"),
    db
      .from("package_officers")
      .select("duty")
      .eq("package_id", letter.package_id)
      .eq("user_id", userId),
    db
      .from("documents")
      .select("id,title,file_name,file_path")
      .in(
        "id",
        letter.attachments.length
          ? letter.attachments
          : ["00000000-0000-0000-0000-000000000000"],
      ),
  ]);
  return {
    letter,
    pkg: requireData(pkg),
    history: requireData(history) as LetterEvent[],
    duty: Number(requireData(duty)[0]?.duty ?? 0),
    docs: requireData(docs) as Attachment[],
  };
}
export async function packageFiles(pkg: string) {
  const result = await createClient()
    .from("documents")
    .select("id,title,file_name,file_path,document_folders!inner(package_id)")
    .eq("document_folders.package_id", pkg)
    .eq("is_shared", true)
    .eq("status", "active")
    .order("title")
    .limit(1000);
  return requireData(result) as Attachment[];
}
