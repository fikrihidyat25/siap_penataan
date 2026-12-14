import { LetterList } from "@/components/letter-list";
import { AdminOnly } from "@/components/workspace";
import Link from "next/link";
export default async function Letters({ searchParams }: PageProps<"/surat">) {
  const inbox = (await searchParams).daftar === "tindakan";
  return (
    <>
      <div className="page-heading">
        <h1>Surat</h1>
        <AdminOnly>
          <Link className="button-primary" href="/surat/baru">
            Unggah surat
          </Link>
        </AdminOnly>
      </div>
      <nav aria-label="Daftar surat" className="mb-5 flex flex-wrap gap-2">
        <Link
          href="/surat"
          aria-current={!inbox ? "page" : undefined}
          className={!inbox ? "button-primary" : "button-secondary"}
        >
          Semua surat
        </Link>
        <Link
          href="/surat?daftar=tindakan"
          aria-current={inbox ? "page" : undefined}
          className={inbox ? "button-primary" : "button-secondary"}
        >
          Menunggu tindakan Anda
        </Link>
      </nav>
      <LetterList key={inbox ? "tindakan" : "semua"} inbox={inbox} />
    </>
  );
}
