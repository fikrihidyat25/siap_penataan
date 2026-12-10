import { notFound } from "next/navigation";
import { PackageDetail } from "@/components/package-detail";
import { readPackageMenu } from "@/lib/packages";
export const metadata = { title: "Detail paket · SIAP Penataan" };
export default async function Detail({
  params,
  searchParams,
}: PageProps<"/paket/[id]">) {
  const { id } = await params;
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) notFound();
  const { tahap, anggaran } = await searchParams;
  return (
    <PackageDetail key={id} id={id} menu={readPackageMenu(tahap, anggaran)} />
  );
}
