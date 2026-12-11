import { LetterEditor } from "@/components/letter-editor";
export default async function NewLetter({
  searchParams,
}: PageProps<"/surat/baru">) {
  const { paket } = await searchParams;
  return (
    <>
      <div className="page-heading">
        <h1>Unggah surat</h1>
      </div>
      <LetterEditor initialPackage={typeof paket === "string" ? paket : ""} />
    </>
  );
}
