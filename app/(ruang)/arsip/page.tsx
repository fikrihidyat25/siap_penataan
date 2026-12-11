import { ArchiveFolders } from "@/components/archive-folders";
import { DocumentList } from "@/components/document-list";
import { LetterList } from "@/components/letter-list";

export const metadata = { title: "Arsip · SIAP Penataan" };

export default async function ArchivePage({
  searchParams,
}: PageProps<"/arsip">) {
  const { q, folder } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 200) : "";
  return (
    <>
      <div className="page-heading">
        <h1>Arsip</h1>
      </div>
      {!query && (
        <ArchiveFolders
          key={String(folder ?? "")}
          folder={typeof folder === "string" ? folder : undefined}
        />
      )}
      {(!folder || query) && (
        <>
          <h2 className="section-title mb-3 mt-8">
            {query
              ? "Hasil pencarian dokumen arsip"
              : "Dokumen yang diarsipkan"}
          </h2>
          <DocumentList
            archiveFolderId={query ? undefined : null}
            key={query}
            status="archived"
            query={query}
          />
          <h2 className="section-title mb-3 mt-8">Surat final</h2>
          <LetterList final />
        </>
      )}
    </>
  );
}
