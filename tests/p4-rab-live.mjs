// Uji interaktif pada proyek pengembangan. Menyimpan satu paket dan satu PDF uji.
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_CORE_PATH || "playwright-core",
);

function samplePdf(label) {
  const stream = `BT /F1 12 Tf 24 120 Td (RAB uji ${label}) Tj ET`;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 480 180] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = ["0000000000 65535 f "];
  for (const [index, value] of objects.entries()) {
    offsets.push(String(pdf.length).padStart(10, "0") + " 00000 n ");
    pdf += `${index + 1} 0 obj\n${value}\nendobj\n`;
  }
  const start = pdf.length;
  pdf += `xref\n0 6\n${offsets.join("\n")}\ntrailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}

const existingCode = process.argv[2];
if (existingCode !== undefined && !/^UJI-P4-[0-9a-f]{8}$/.test(existingCode)) {
  throw new Error("Gunakan kode paket UJI-P4 dari pengujian sebelumnya.");
}
const browser = await chromium.launch({
  channel: "chrome",
  headless: false,
});
let step = "membuka halaman masuk";
const code = existingCode ?? "UJI-P4-" + randomUUID().slice(0, 8);
try {
  const page = await browser.newPage({ acceptDownloads: true });
  page.setDefaultTimeout(30_000);
  await page.goto("http://localhost:3000/login");
  await page.getByRole("heading", { name: "Masuk ke akun" }).waitFor();
  step = "menunggu login akun uji aktif";
  console.log("Siap. Masuk dengan akun uji aktif di jendela Chrome.");
  await page
    .getByRole("heading", { name: "Beranda", exact: true })
    .waitFor({ timeout: 600_000 });
  const stageCards = page.getByRole("navigation", { name: "Tahap pekerjaan" });
  if (existingCode) {
    await stageCards
      .getByRole("link", { name: "Pelaksanaan", exact: true })
      .click();
    await page
      .getByRole("navigation", { name: "Sumber anggaran" })
      .getByRole("link", { name: "APBD-P", exact: true })
      .click();
    step = "mencari paket uji " + code;
    await page
      .getByRole("searchbox", { name: "Nama atau kode paket", exact: true })
      .fill(code);
    await page
      .getByRole("button", { name: "Terapkan filter", exact: true })
      .click();
    await page
      .getByRole("row")
      .filter({ has: page.getByRole("cell", { name: code, exact: true }) })
      .getByRole("link", { name: "Uji alur RAB " + code, exact: true })
      .click();
  } else {
    await stageCards
      .getByRole("link", { name: "Perencanaan", exact: true })
      .click();
    await page.getByText("Buat paket pekerjaan", { exact: true }).click();
    const form = page
      .locator("form")
      .filter({ has: page.getByRole("button", { name: "Simpan paket" }) });
    await form.getByLabel("Nama paket").fill("Uji alur RAB " + code);
    await form.getByLabel("Kode paket").fill(code);
    await form.getByLabel("Sumber anggaran").selectOption("APBD-P");
    await form
      .getByLabel("Tahun anggaran")
      .fill(String(new Date().getFullYear()));
    await form.getByLabel("Status pekerjaan").fill("Uji integrasi");
    step = "menyimpan paket " + code;
    await form.getByRole("button", { name: "Simpan paket" }).click();
  }
  const folders = page.getByRole("navigation", { name: "Pilih folder" });
  await folders.waitFor();
  const packageUrl = page.url();
  assert.equal(await page.locator("#dokumen-folder").count(), 0);
  const folderNames = await folders
    .getByRole("link")
    .evaluateAll((items) =>
      items.map((item) => item.getAttribute("aria-label")),
    );
  const standardFolders = [
    "Usulan",
    "Data Survey",
    "Dokumen",
    "RAB",
    "Gambar",
    "RKS",
    "EE",
  ];
  assert.deepEqual(
    existingCode ? folderNames.slice(0, 7) : folderNames,
    standardFolders,
  );
  const rabLink = folders.getByRole("link", { name: "RAB", exact: true });
  await rabLink.click();
  const rab = page.getByRole("region", { name: "RAB", exact: true });
  await rab.waitFor();
  assert.ok(
    new URL(page.url()).pathname.startsWith(
      new URL(packageUrl).pathname + "/folder/",
    ),
  );
  const title = "RAB uji " + code;
  const bytes = samplePdf(code);
  await rab
    .getByText("Belum ada dokumen aktif", { exact: true })
    .or(rab.getByRole("table"))
    .waitFor();
  const row = rab
    .getByRole("row")
    .filter({ has: page.getByText(title, { exact: true }) });
  if (!(await row.count())) {
    step = "mengisi formulir unggah RAB";
    await rab.locator("summary").filter({ hasText: "Unggah dokumen" }).click();
    const upload = rab.locator("form").filter({
      has: page.getByRole("button", { name: "Simpan dokumen", exact: true }),
    });
    await upload
      .getByRole("textbox", { name: "Judul dokumen", exact: true })
      .fill(title);
    await upload.getByLabel("Berkas", { exact: true }).setInputFiles({
      name: code + ".pdf",
      mimeType: "application/pdf",
      buffer: bytes,
    });
    step = "menyimpan PDF ke Supabase";
    await upload.getByRole("button", { name: "Simpan dokumen" }).click();
    const success = upload.getByText("Dokumen berhasil diunggah.", {
      exact: true,
    });
    await success.or(upload.getByRole("alert")).waitFor();
    assert.ok(await success.isVisible(), "Aplikasi melaporkan unggahan gagal");
  }
  step = "memeriksa isi folder setelah muat ulang";
  await page.reload();
  await row.waitFor();
  await page.goBack();
  await folders.getByRole("link", { name: "Usulan", exact: true }).click();
  const usulan = page.getByRole("region", { name: "Usulan", exact: true });
  await usulan
    .getByText("Belum ada dokumen aktif", { exact: true })
    .or(usulan.getByRole("table"))
    .waitFor();
  assert.equal(await usulan.getByText(title, { exact: true }).count(), 0);
  await page
    .getByRole("navigation", { name: "Breadcrumb" })
    .getByRole("link", { name: "Uji alur RAB " + code, exact: true })
    .click();
  await rabLink.click();
  await row.waitFor();
  step = "mengunduh dan membandingkan PDF";
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    row.getByRole("button", { name: "Unduh" }).click(),
  ]);
  assert.equal(download.suggestedFilename(), code + ".pdf");
  const saved = await readFile(await download.path());
  assert.ok(saved.equals(bytes));
  step = "memeriksa paket dan berkas yang sama melalui ketiga menu";
  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  const folderPath = new URL(page.url()).pathname;
  for (const stage of ["Perencanaan", "Pelaksanaan", "Pencairan"]) {
    await nav.getByRole("link", { name: stage, exact: true }).click();
    if (stage === "Pelaksanaan") {
      await nav.getByRole("link", { name: "APBD-P", exact: true }).click();
    }
    await page
      .getByRole("searchbox", { name: "Nama atau kode paket" })
      .fill(code);
    await page.getByRole("button", { name: "Terapkan filter" }).click();
    await page
      .getByRole("link", { name: "Uji alur RAB " + code, exact: true })
      .click();
    await rabLink.click();
    await row.waitFor();
    assert.equal(new URL(page.url()).pathname, folderPath);
    assert.equal(new URL(page.url()).searchParams.get("tahap"), stage);
  }
  console.log(
    "LULUS",
    code,
    "PDF",
    saved.length,
    "byte; SHA-256",
    createHash("sha256").update(saved).digest("hex"),
  );
} catch (error) {
  console.error(
    "Uji belum lulus pada langkah",
    step,
    "(" + error.name + "). Kode paket uji:",
    code,
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
