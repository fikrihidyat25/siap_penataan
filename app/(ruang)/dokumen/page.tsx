import { DocumentList } from "@/components/document-list";

export const metadata = { title: "Dokumen aktif · SIAP Penataan" };

export default async function DocumentsPage({
  searchParams,
}: PageProps<"/dokumen">) {
  const { q, unggah } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 200) : "";
  return (
    <>
      <div className="page-heading">
        <h1>Dokumen aktif</h1>
      </div>
      <DocumentList
        key={JSON.stringify([query, unggah])}
        status="active"
        query={query}
        openUpload={unggah === "1"}
      />
    </>
  );
}
