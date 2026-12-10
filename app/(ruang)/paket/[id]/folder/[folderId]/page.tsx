import { notFound } from "next/navigation";
import { PackageFolder } from "@/components/package-folder";
import { readPackageMenu } from "@/lib/packages";

export const metadata = { title: "Folder dokumen · SIAP Penataan" };

export default async function FolderPage({
  params,
  searchParams,
}: PageProps<"/paket/[id]/folder/[folderId]">) {
  const { id, folderId } = await params;
  const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
  if (!uuid.test(id) || !uuid.test(folderId)) notFound();
  const { unggah, tahap, anggaran } = await searchParams;
  return (
    <PackageFolder
      key={folderId}
      packageId={id}
      folderId={folderId}
      menu={readPackageMenu(tahap, anggaran)}
      openUpload={unggah === "1"}
    />
  );
}
