import { notFound } from "next/navigation";
import { PackageDetail } from "@/components/package-detail";
export const metadata = { title: "Detail paket · SIAP Penataan" };
export default async function Detail({ params }: PageProps<"/paket/[id]">) {
  const { id } = await params;
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) notFound();
  return <PackageDetail key={id} id={id} />;
}
