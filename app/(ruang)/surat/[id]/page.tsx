import { LetterDetail } from "@/components/letter-detail";
export default async function Page({ params }: PageProps<"/surat/[id]">) {
  const { id } = await params;
  return <LetterDetail key={id} id={id} />;
}
