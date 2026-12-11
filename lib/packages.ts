import { createClient } from "@/lib/supabase/browser";

export const stageNames = ["Perencanaan", "Pelaksanaan", "Pencairan"] as const;
export type Stage = (typeof stageNames)[number];
export type Budget = "APBD" | "APBD-P";
export type PackageMenu = { stage: Stage; budget: Budget | null };

export function readPackageMenu(
  stage: unknown,
  budget: unknown,
): PackageMenu | null {
  const name = stageNames.find((value) => value === stage);
  if (!name) return null;
  return {
    stage: name,
    budget:
      name === "Pelaksanaan" && (budget === "APBD" || budget === "APBD-P")
        ? budget
        : null,
  };
}
export interface PackageFields {
  name: string;
  code: string;
  fiscal_year: number;
  status: string;
  description: string;
  stage: Stage;
  budget_source: Budget | null;
  change_kind?: string | null;
}
export interface PackageRecord extends PackageFields {
  id: string;
}
export interface Folder {
  id: string;
  name: string;
  position: number;
  documents: { count: number }[];
}
export interface PackageFilters {
  stage: Stage;
  budget: Budget | null;
  query: string;
  year: number | null;
  status: string;
  page: number;
}
export const packagePageSize = 15;
const fields =
  "id,name,code,fiscal_year,status,description,stage,budget_source";
function literalPattern(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
export async function listPackages(filters: PackageFilters) {
  const start = (filters.page - 1) * packagePageSize;
  let request = createClient()
    .from("package_summary")
    .select(`${fields},file_count,letter_count,change_kind,disbursement_step`, {
      count: "exact",
    })
    .order("created_at", { ascending: false })
    .order("id");
  if (filters.budget === "APBD")
    request = request.or("budget_source.eq.APBD,budget_source.is.null");
  else if (filters.budget === "APBD-P")
    request = request.eq("budget_source", "APBD-P");
  if (filters.year) request = request.eq("fiscal_year", filters.year);
  if (filters.query)
    request = request.ilike(
      "search_text",
      "%" + literalPattern(filters.query) + "%",
    );
  if (filters.status) request = request.eq("status", filters.status);
  const { data, error, count } = await request.range(
    start,
    start + packagePageSize - 1,
  );
  if (error) throw error;
  const rows = data as (PackageRecord & {
    file_count: number;
    disbursement_step: number | null;
    letter_count: number;
  })[];
  return { rows, count: count ?? 0 };
}
export function packageListUrl(stage: Stage, budget?: Budget | null) {
  const params = new URLSearchParams({ tahap: stage });
  if (stage === "Pelaksanaan" && budget) params.set("anggaran", budget);
  return "/paket?" + params;
}
export function packageDetailUrl(
  packageId: string,
  menu: PackageMenu | null,
  folderId?: string,
  upload = false,
) {
  const path = `/paket/${packageId}` + (folderId ? `/folder/${folderId}` : "");
  const params = new URLSearchParams();
  if (menu) params.set("tahap", menu.stage);
  if (menu?.budget) params.set("anggaran", menu.budget);
  if (upload) params.set("unggah", "1");
  return params.size ? path + "?" + params : path;
}
export async function getPackageFolder(packageId: string, folderId: string) {
  const { data, error } = await createClient()
    .from("work_packages")
    .select("name,document_folders!inner(name)")
    .eq("id", packageId)
    .eq("document_folders.id", folderId)
    .maybeSingle();
  if (error) throw error;
  const folder = data?.document_folders[0];
  return folder ? { name: folder.name, packageName: data.name } : null;
}
export async function getPackage(id: string) {
  const { data, error } = await createClient()
    .from("work_packages")
    .select(fields + ",document_folders(id,name,position,documents(count))")
    .eq("document_folders.documents.status", "active")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as unknown as
    (PackageRecord & { document_folders: Folder[] }) | null;
}
function packageError(code: string, message = "") {
  if (code === "23514") {
    if (/work_packages_check1?"/.test(message))
      return new Error(
        "Aturan anggaran lama masih aktif. Minta admin menerapkan migrasi perbaikan anggaran paket.",
      );
    if (message.includes("work_packages_fiscal_year_check"))
      return new Error("Isi tahun anggaran dengan empat digit.");
    if (message.includes("work_packages_change_kind_check"))
      return new Error(
        "Keterangan Paket baru atau Perubahan hanya berlaku untuk APBD-P. Jika pilihan sudah sesuai, periksa migrasi anggaran paket.",
      );
  }
  const messages: Record<string, string> = {
    PGRST202: "Migrasi pengelolaan paket belum diterapkan di Supabase.",
    "23514":
      "Data paket ditolak. Periksa tahun dan sumber anggaran serta migrasi paket lintas tahap.",
    "42501": "Akun ini belum memiliki izin untuk tindakan tersebut.",
    "23503":
      "Paket masih memiliki dokumen atau surat. Periksa isi paket dan arsip.",
    "40001": "Data paket berubah. Muat ulang sebelum mengedit kembali.",
  };
  return new Error(
    messages[code] ?? "Permintaan gagal. Periksa koneksi dan coba lagi.",
  );
}
export async function savePackage(
  input: PackageFields,
  existing?: PackageRecord,
) {
  const previous = existing && {
    name: existing.name,
    code: existing.code,
    status: existing.status,
    fiscal_year: existing.fiscal_year,
    description: existing.description,
    budget_source: existing.budget_source,
    change_kind: existing.change_kind ?? null,
  };
  const { data, error } = await createClient().rpc("save_work_package", {
    pkg: existing?.id ?? null,
    details: input,
    previous: previous ?? null,
  });
  if (error) throw packageError(error.code, error.message);
  return String(data);
}
export async function deletePackage(id: string) {
  const { error } = await createClient().rpc("delete_work_package", {
    pkg: id,
  });
  if (error) throw packageError(error.code, error.message);
}

export async function addPackageFolder(packageId: string, name: string) {
  const { data, error } = await createClient().rpc("add_package_folder", {
    pkg: packageId,
    folder_name: name,
  });
  if (error) {
    const messages: Record<string, string> = {
      "23505": "Nama folder sudah dipakai di paket ini. Gunakan nama lain.",
      "22023": "Isi nama folder dengan 1 sampai 80 karakter.",
      "42501": "Akun aktif diperlukan untuk menambah folder.",
      P0002: "Paket tidak ditemukan. Buka kembali daftar paket.",
      PGRST202:
        "Penambahan folder belum diaktifkan di database. Hubungi admin.",
    };
    throw new Error(
      messages[error.code] ??
        "Folder gagal disimpan. Periksa koneksi dan coba lagi.",
    );
  }
  if (typeof data !== "string")
    throw new Error(
      "Hasil penyimpanan folder tidak dapat dibaca. Muat ulang detail paket.",
    );
  return data;
}
