import Link from "next/link";
import { PackageCreate } from "@/components/package-create";
export default function NewPackage() {
  return (
    <>
      <Link className="action-link" href="/paket?tahap=Perencanaan">
        Kembali ke Perencanaan
      </Link>
      <div className="page-heading">
        <h1>Buat paket pekerjaan</h1>
      </div>
      <PackageCreate />
    </>
  );
}
