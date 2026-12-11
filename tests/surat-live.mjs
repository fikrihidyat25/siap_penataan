// Akun uji terpisah. Semua tindakan menggunakan Supabase Auth dan izin aplikasi.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
import { jsPDF } from "jspdf";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_CORE_PATH || "playwright-core",
);
const origin = new URL(process.env.QA_APP_ORIGIN).origin;
const backend = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
const accounts = JSON.parse(
  await readFile(process.env.QA_LETTER_ACCOUNTS_FILE, "utf8").then((s) =>
    s.replace(/^\uFEFF/, ""),
  ),
);
const roles = ["penyedia", "pengawas", "pelaksana", "timTeknis", "pptk", "ppk"];
const credentials = [accounts.admin, ...roles.map((role) => accounts[role])];
assert.ok(
  credentials.every((a) => a?.email && a.password),
  "Isi ketujuh akun uji aktif.",
);
assert.equal(
  new Set(credentials.map((a) => a.email.toLowerCase())).size,
  7,
  "Gunakan tujuh identitas berbeda.",
);
const python =
  process.env.QA_PYTHON || (process.platform === "win32" ? "py" : "python3");
execFileSync(python, ["-c", "import cv2, numpy, pymupdf"]);
const code = "UJI-QR-" + randomUUID().slice(0, 8);
const title = "Simulasi pencairan " + code;
const number = "UJI/" + code;
const attachment = "RAB " + code;
const output = path.resolve("out", "qa-surat", code);
const pdfPath = path.join(output, "surat-final.pdf");
const browser = await chromium.launch({ channel: "chrome", headless: true });
let stage = "memeriksa sesi admin";

async function signedInPage(account) {
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  page.on("dialog", (dialog) => dialog.accept());
  await page.route("**/auth/v1/token*", (route) =>
    new URL(route.request().url()).origin === backend.origin
      ? route.continue()
      : route.abort(),
  );
  await page.goto(origin + "/login");
  await page.getByLabel("Email", { exact: true }).fill(account.email);
  await page.getByLabel("Kata sandi").fill(account.password);
  const response = page.waitForResponse(
    (r) =>
      r.request().method() === "POST" &&
      new URL(r.url()).pathname.endsWith("/auth/v1/token"),
  );
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  const login = await response;
  assert.ok(login.ok(), "Supabase menolak login akun uji.");
  const { user } = await login.json();
  await page.getByRole("heading", { name: "Beranda", exact: true }).waitFor();
  return { page, id: user.id };
}

async function clickRpc(page, button, rpc) {
  const reply = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname.endsWith("/rpc/" + rpc) &&
      r.request().method() === "POST",
  );
  await page.getByRole("button", { name: button, exact: true }).click();
  assert.ok((await reply).ok(), "Supabase menolak " + rpc);
}

try {
  const admin = createClient(
    backend.href,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const login = await admin.auth.signInWithPassword(accounts.admin);
  if (login.error) throw login.error;
  const member = await admin
    .from("memberships")
    .select("role,status")
    .eq("id", login.data.user.id)
    .single()
    .throwOnError();
  assert.deepEqual(member.data, { role: "admin", status: "active" });
  const officers = [];
  for (const role of roles) {
    stage = "login " + role;
    officers.push(await signedInPage(accounts[role]));
  }

  stage = "membuat paket dan menetapkan petugas";
  const { data: pkg } = await admin
    .from("work_packages")
    .insert({
      name: "Paket simulasi " + code,
      code,
      fiscal_year: new Date().getFullYear(),
      status: "Uji internal",
      stage: "Perencanaan",
      budget_source: "APBD",
    })
    .select("id")
    .single()
    .throwOnError();
  for (const [index, officer] of officers.entries()) {
    await admin
      .rpc("assign_letter_duty", {
        pkg: pkg.id,
        member: officer.id,
        new_duty: index + 1,
      })
      .throwOnError();
  }
  const author = officers[0].page;
  stage = "unggah dan unduh RAB";
  await author.goto(origin + "/paket/" + pkg.id);
  await author.getByRole("link", { name: "RAB", exact: true }).click();
  const folder = author.locator("#dokumen-folder");
  await folder.locator("summary").click();
  const rab = new jsPDF();
  rab.text("RAB sintetis untuk pengujian " + code, 20, 30);
  const bytes = Buffer.from(rab.output("arraybuffer"));
  await folder.getByLabel("Judul dokumen").fill(attachment);
  await folder.getByLabel("Berkas", { exact: true }).setInputFiles({
    name: code + ".pdf",
    mimeType: "application/pdf",
    buffer: bytes,
  });
  await folder.getByRole("button", { name: "Simpan dokumen" }).click();
  const row = folder.getByRole("row").filter({ hasText: attachment });
  await row.waitFor();
  await author.reload();
  const download = author.waitForEvent("download");
  await row.getByRole("button", { name: "Unduh", exact: true }).click();
  assert.deepEqual(await readFile(await (await download).path()), bytes);

  stage = "menyusun dan mengajukan draf";
  await author
    .getByRole("navigation", { name: "Breadcrumb" })
    .locator(`a[href="/paket/${pkg.id}"]`)
    .click();
  await author.getByRole("link", { name: "Unggah surat terkait" }).click();
  await author.getByLabel("Jenis surat").selectOption("Pengajuan pencairan");
  await author.getByLabel("Nomor surat").fill(number);
  await author.getByLabel("Tujuan").fill("PPK paket uji");
  await author.getByLabel("Perihal").fill(title);
  await author
    .locator('input[name="original"]')
    .setInputFiles({
      name: "pengajuan.pdf",
      mimeType: "application/pdf",
      buffer: bytes,
    });
  await author.getByRole("checkbox", { name: new RegExp(attachment) }).check();
  await clickRpc(author, "Simpan draf", "save_uploaded_letter");
  await author.waitForURL(/\/surat\/[\da-f-]{36}$/);
  const detail = author.url();
  await clickRpc(author, "Ajukan surat", "act_on_letter");

  stage = "mengembalikan draf dan menyimpan revisi";
  const reviewer = officers[1].page;
  await reviewer.goto(detail);
  await reviewer
    .getByLabel("Catatan")
    .fill("Cantumkan keterangan revisi pada isi surat uji.");
  await clickRpc(reviewer, "Kembalikan untuk revisi", "act_on_letter");
  await author.reload();
  await author.getByRole("button", { name: "Edit draf" }).click();
  const revisedBody =
    "RAB simulasi sudah diperiksa. Surat uji ini telah direvisi.";
  const revised = new jsPDF();
  revised.text(revisedBody, 20, 20);
  await author
    .locator('input[name="original"]')
    .setInputFiles({
      name: "revisi.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from(revised.output("arraybuffer")),
    });
  await clickRpc(author, "Simpan draf", "save_uploaded_letter");
  await author
    .getByRole("article")
    .getByText("Unduh surat asli ? revisi.pdf")
    .waitFor();
  for (const [index, action] of [
    "Ajukan surat",
    "Teruskan pemeriksaan",
    "Teruskan pemeriksaan",
    "Teruskan pemeriksaan",
    "Setujui sebagai PPTK",
    "Setujui sebagai PPK",
  ].entries()) {
    stage = "tindakan " + roles[index];
    const page = officers[index].page;
    await page.goto(detail);
    await page.getByRole("button", { name: action, exact: true }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: "Unduh PDF final" }).count(),
      0,
    );
    await clickRpc(page, action, "act_on_letter");
  }

  stage = "mengunduh PDF dari arsip";
  await author.goto(origin + "/arsip");
  await author.getByRole("link", { name: title, exact: true }).click();
  const verify = await author
    .getByRole("link", { name: "Verifikasi surat" })
    .getAttribute("href");
  assert.match(verify, /^\/verifikasi\/[a-f\d-]{36}$/);
  await mkdir(output, { recursive: true });
  const finalPdf = author.waitForEvent("download");
  await author.getByRole("button", { name: "Unduh PDF final" }).click();
  await (await finalPdf).saveAs(pdfPath);
  const pdf = (await readFile(pdfPath)).toString("latin1");
  for (const expected of [
    number,
    code + ".pdf",
    revisedBody,
    accounts.pptk.email,
    accounts.ppk.email,
  ]) {
    assert.ok(
      pdf.includes(expected),
      "Isi atau pejabat pada PDF final tidak sesuai.",
    );
  }
  stage = "memindai QR dan membuka hasil setelah login";
  const decoder = fileURLToPath(
    new URL("./decode-letter-qr.py", import.meta.url),
  );
  const scanned = execFileSync(python, [decoder, pdfPath], {
    encoding: "utf8",
  }).trim();
  assert.equal(scanned, new URL(verify, origin).href);
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
  });
  await phone.goto(scanned);
  await phone.waitForURL(
    (url) =>
      url.origin === origin &&
      url.pathname === "/login" &&
      url.searchParams.get("kembali") === verify,
  );
  await phone.getByLabel("Email", { exact: true }).fill(accounts.admin.email);
  await phone.getByLabel("Kata sandi").fill(accounts.admin.password);
  await phone.getByRole("button", { name: "Masuk", exact: true }).click();
  await phone
    .getByRole("heading", { name: "Persetujuan internal tercatat" })
    .waitFor();
  await phone.getByText("Nomor surat · " + number, { exact: true }).waitFor();
  await phone.getByText("Kode paket · " + code, { exact: true }).waitFor();
  await phone.screenshot({
    path: path.join(output, "verifikasi.png"),
    fullPage: true,
  });
  console.log(
    "LULUS",
    code,
    "\nSurat:",
    detail,
    "\nVerifikasi:",
    scanned,
    "\nPDF:",
    pdfPath,
  );
} catch (error) {
  console.error(
    "Gagal saat " + stage + " (" + code + "):",
    error.message || error.name,
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
