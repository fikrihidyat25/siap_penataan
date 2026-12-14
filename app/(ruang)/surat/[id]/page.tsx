import { LetterDetail } from "@/components/letter-detail";
export default async function Page({
  params,
  searchParams,
}: PageProps<"/surat/[id]">) {
  const { id } = await params;
  const edit = (await searchParams).aksi === "edit";
  return <LetterDetail key={id + String(edit)} id={id} edit={edit} />;
}
