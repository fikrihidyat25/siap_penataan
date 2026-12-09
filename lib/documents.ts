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
) {
  const supabase = createClient();
  let request = supabase
    .from("documents")
    .select(
      "id,title,description,file_name,file_path,mime_type,size_bytes,status,created_by,created_at,archived_at,is_shared",
      { count: "exact" },
    )
    .eq("status", status)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);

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
