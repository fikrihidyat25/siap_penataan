import { VerifyLetter } from "@/components/verify-letter";
import { notFound } from "next/navigation";
export default async function Page({
  params,
}: PageProps<"/verifikasi/[token]">) {
  const { token } = await params;
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)) notFound();
  return <VerifyLetter token={token} />;
}
