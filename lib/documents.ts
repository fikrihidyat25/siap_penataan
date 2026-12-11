import { createClient } from "@/lib/supabase/browser";

export const PAGE_SIZE = 15;
export const MAX_FILE_SIZE = 10 * 1024 * 1024;

export type DocumentStatus = "active" | "archived";

export type DocumentRecord = {
  id: string;
  title: string;
  description: string | null;
  file_name: string;
  file_path: string;
  mime_type: string;
  size_bytes: number;
  status: DocumentStatus;
  is_shared: boolean;
  created_by: string;
  created_at: string;
  archived_at: string | null;
  delete_pending?: boolean;
};

const allowedExtensions = new Set([
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "png",
  "jpg",
  "jpeg",
]);

const allowedMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/png",
  "image/jpeg",
]);

export function validateFile(file: File): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!extension || !allowedExtensions.has(extension)) {
    return "Pilih PDF, Word, Excel, PNG, atau JPG.";
  }
  if (!allowedMimeTypes.has(file.type)) return "Jenis berkas tidak dikenali.";
  if (file.size === 0) return "Berkas tidak boleh kosong.";
  if (file.size > MAX_FILE_SIZE) return "Ukuran berkas maksimal 10 MB.";
  return null;
}

export async function listDocuments(
  status: DocumentStatus,
  query: string,
  page: number,
  pageSize = PAGE_SIZE,
  folderId?: string,
  archiveFolderId?: string | null,
) {
  const supabase = createClient();
  let request = supabase
    .from("documents")
    .select("*", { count: "exact" })
    .eq("status", status)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);

  if (archiveFolderId === null) request = request.is("archive_folder_id", null);
  else if (archiveFolderId)
    request = request.eq("archive_folder_id", archiveFolderId);
  if (folderId) request = request.eq("folder_id", folderId);
  if (query.trim()) {
    const literal = query.trim().replace(/[\\%_]/g, "\\$&");
    const pattern = JSON.stringify("%" + literal + "%");
    request = request.or(
      "title.ilike." + pattern + ",file_name.ilike." + pattern,
    );
  }

  const { data, error, count } = await request;
  if (error) throw new Error(error.message);
  return { documents: (data ?? []) as DocumentRecord[], count: count ?? 0 };
}

export async function uploadDocument(input: {
  title: string;
  description: string;
  file: File;
  userId: string;
  folderId?: string;
  archiveFolderId?: string;
}) {
  const fileError = validateFile(input.file);
  if (fileError) throw new Error(fileError);
  const title = input.title.trim();
  if (!title || title.length > 200)
    throw new Error("Judul wajib diisi, maksimal 200 karakter.");

  const supabase = createClient();
  const id = crypto.randomUUID();
  const filePath = `${input.userId}/${id}`;
  const { error: uploadError } = await supabase.storage
    .from("documents")
    .upload(filePath, input.file, {
      contentType: input.file.type,
      upsert: false,
    });
  if (uploadError) throw new Error(uploadError.message);

  const { error: insertError } = await supabase.from("documents").insert({
    id,
    title,
    description: input.description.trim() || null,
    file_name: input.file.name,
    file_path: filePath,
    mime_type: input.file.type,
    size_bytes: input.file.size,
    created_by: input.userId,
    ...(input.archiveFolderId && {
      archive_folder_id: input.archiveFolderId,
      status: "archived",
      archived_at: new Date().toISOString(),
    }),
    ...(input.folderId && { folder_id: input.folderId }),
  });
  if (insertError) {
    await supabase.storage.from("documents").remove([filePath]);
    throw new Error(insertError.message);
  }
}

export async function downloadDocument(
  document: Pick<DocumentRecord, "file_path" | "file_name">,
) {
  const { data, error } = await createClient()
    .storage.from("documents")
    .createSignedUrl(document.file_path, 60, { download: document.file_name });
  if (error || !data?.signedUrl)
    throw new Error(error?.message ?? "Tautan unduhan gagal dibuat.");
  window.location.assign(data.signedUrl);
}

export function canPreview(mime: string) {
  return ["application/pdf", "image/png", "image/jpeg"].includes(mime);
}
export async function previewDocument(doc: DocumentRecord) {
  if (!canPreview(doc.mime_type))
    throw new Error("Jenis berkas belum mendukung pratinjau.");
  const { data, error } = await createClient()
    .storage.from("documents")
    .download(doc.file_path);
  if (error || !data)
    throw new Error("Gagal membuka berkas. Periksa akses Anda.");
  const prefix = new Uint8Array(await data.slice(0, 8).arrayBuffer());
  const signature =
    doc.mime_type === "image/jpeg"
      ? [255, 216, 255]
      : doc.mime_type === "image/png"
        ? [137, 80, 78, 71, 13, 10, 26, 10]
        : [37, 80, 68, 70, 45];
  if (!signature.every((byte, i) => prefix[i] === byte))
    throw new Error("Isi berkas tidak sesuai dengan jenis yang tercatat.");
  return URL.createObjectURL(data.slice(0, data.size, doc.mime_type));
}

export async function changeDocument(
  id: string,
  operation: "archive" | "share",
) {
  const { error } = await createClient().rpc("change_own_document", {
    document_id: id,
    operation,
  });
  if (error)
    throw new Error("Dokumen gagal diubah. Periksa akses dan coba lagi.");
}

function documentActionError(code: string, fallback: string) {
  switch (code) {
    case "PGRST202":
      return new Error(
        "Fitur ini belum aktif di database. Hubungi pengelola untuk menerapkan migrasi dokumen.",
      );
    case "42501":
      return new Error("Akun Anda tidak dapat mengubah dokumen ini.");
    case "23503":
      return new Error(
        "Dokumen masih digunakan dalam surat atau riwayat pengajuannya.",
      );
    case "40001":
      return new Error(
        "Data dokumen sudah berubah. Tutup formulir, muat ulang, lalu coba lagi.",
      );
    case "22023":
      return new Error(
        "Isi judul dengan 1–200 karakter dan keterangan maksimal 1.000 karakter.",
      );
    default:
      return new Error(fallback);
  }
}

export async function editDocument(
  doc: DocumentRecord,
  title: string,
  description: string,
) {
  const { error } = await createClient().rpc("edit_document_details", {
    document_id: doc.id,
    original_title: doc.title,
    original_description: doc.description,
    new_title: title.trim(),
    new_description: description.trim() || null,
  });
  if (error)
    throw documentActionError(
      error.code,
      "Perubahan gagal disimpan. Coba lagi.",
    );
}

export async function deleteDocument(id: string) {
  const db = createClient();
  const retry =
    "Penghapusan belum selesai. Pilih Hapus lagi untuk melanjutkan.";
  const advance = async () => {
    const { data, error } = await db.rpc("request_document_deletion", {
      document_id: id,
    });
    if (error) throw documentActionError(error.code, retry);
    if (data !== null && (typeof data !== "string" || !data))
      throw new Error(retry);
    return data as string | null;
  };
  // The RPC returns the verified storage path until the object is gone.
  const path = await advance();
  if (path === null) return;
  const { error } = await db.storage.from("documents").remove([path]);
  if (error || (await advance()) !== null) throw new Error(retry);
}
