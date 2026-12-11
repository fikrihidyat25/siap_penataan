import type { loadLetter } from "./letters";
import { duties, stamp } from "./letters";

export async function downloadLetter(
  record: Awaited<ReturnType<typeof loadLetter>>,
  verificationOrigin = window.location.origin,
) {
  const { letter } = record;
  const final = letter.final_record;
  if (
    letter.step !== 6 ||
    !letter.verification ||
    !letter.finalized_at ||
    !final
  )
    throw new Error("Surat belum final.");
  const [{ jsPDF }, { default: qr }] = await Promise.all([
    import("jspdf"),
    import("qrcode"),
  ]);
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  pdf.setCreationDate(new Date(letter.finalized_at));
  pdf.setFileId(letter.verification.replaceAll("-", ""));
  const verifyUrl = new URL(
    "/verifikasi/" + letter.verification,
    verificationOrigin,
  ).href;
  let y = 24;
  function reserve(height: number) {
    if (y + height > 276) {
      pdf.addPage();
      y = 24;
    }
  }
  function paragraph(value: string, size = 11) {
    pdf.setFontSize(size);
    const lines: string[] = pdf.splitTextToSize(value, 165);
    for (const line of lines) {
      reserve(6);
      pdf.text(line, 22, y);
      y += 6;
    }
    y += 3;
  }
  paragraph("Dinas Cipta Karya dan Tata Ruang", 16);
  paragraph("Bidang Penataan | Kota Tangerang Selatan");
  pdf.line(22, y, 188, y);
  y += 10;
  paragraph(
    letter.source_path ? "Lembar persetujuan surat" : final.template,
    14,
  );
  paragraph("Nomor: " + final.number);
  paragraph("Perihal: " + final.subject);
  paragraph("Kepada: " + final.recipient);
  paragraph("Paket: " + final.package_code + " - " + final.package_name);
  paragraph(final.body);
  if (final.files.length) {
    paragraph("Lampiran");
    for (const name of final.files) paragraph(name);
  }
  for (const e of final.approvals) {
    paragraph(
      "Disetujui secara internal oleh " +
        duties[e.duty] +
        " · " +
        e.actor_label +
        " · " +
        stamp(e.occurred_at),
    );
  }
  reserve(46);
  const image = await qr.toDataURL(verifyUrl, {
    width: 280,
    margin: 4,
    errorCorrectionLevel: "M",
  });
  pdf.addImage(image, "PNG", 22, y, 34, 34);
  y += 39;
  paragraph("Pindai untuk memeriksa surat final di SIAP Penataan.", 9);
  if (letter.source_path) {
    const { createClient } = await import("@/lib/supabase/browser");
    const { data, error } = await createClient()
      .storage.from("letter-originals")
      .download(letter.source_path);
    if (error || !data)
      throw new Error("Berkas asli gagal dimuat. Coba unduh kembali.");
    const { PDFDocument } = await import("pdf-lib");
    const original = await PDFDocument.load(await data.arrayBuffer());
    const receipt = await PDFDocument.load(pdf.output("arraybuffer"));
    for (const page of await original.copyPages(
      receipt,
      receipt.getPageIndices(),
    ))
      original.addPage(page);
    const bytes = await original.save({ useObjectStreams: false });
    const url = URL.createObjectURL(
      new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "Final-" + (letter.source_name || "surat.pdf");
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return;
  }
  pdf.save("Surat-" + letter.number.replace(/[^\w.-]/g, "-") + ".pdf");
}
