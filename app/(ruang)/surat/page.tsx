import { LetterList } from "@/components/letter-list";
import Link from "next/link";
export default function Letters() {
  return (
    <>
      <div className="page-heading">
        <h1>Surat</h1>
        <Link className="button-primary" href="/surat/baru">
          Buat surat
        </Link>
      </div>
      <LetterList />
    </>
  );
}
