import { jsPDF } from "jspdf";
import { PDFDocument } from "pdf-lib";
// UI test on a local production build with isolated Auth and REST responses.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
const { chromium } = createRequire(import.meta.url)(
  process.env.PLAYWRIGHT_CORE_PATH || "playwright-core",
);
const origin = "http://127.0.0.1:" + Number(process.env.QA_PORT || 3178);
const user = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "pegawai@example.invalid",
  aud: "authenticated",
  role: "authenticated",
  user_metadata: {},
  app_metadata: {},
};
const pkg = {
  id: "00000000-0000-4000-8000-000000000002",
  code: "UJI-01",
  name: "Pemeriksaan bangunan",
};
const packageRows = [
  { ...pkg, budget_source: null },
  {
    ...pkg,
    id: "00000000-0000-4000-8000-000000000006",
    name: "Paket induk",
    budget_source: "APBD",
  },
  {
    ...pkg,
    id: "00000000-0000-4000-8000-000000000007",
    name: "Paket perubahan",
    budget_source: "APBD-P",
  },
];
const id = "00000000-0000-4000-8000-000000000003",
  token = "00000000-0000-4000-8000-000000000004";
const doc = {
  id: "00000000-0000-4000-8000-000000000005",
  title: "RAB uji",
  file_name: "rab.pdf",
  file_path: "fixture/rab",
  created_at: "2026-12-09T05:00:00Z",
  created_by: user.id,
  is_shared: true,
  mime_type: "application/pdf",
  size_bytes: 1024,
  status: "active",
};
const original = new jsPDF();
original.text("Surat asli uji", 20, 20);
original.addPage();
original.text("Halaman kedua", 20, 20);
const bytes = Buffer.from(original.output("arraybuffer"));
let letter;
let duplicate = true;
const history = [];
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: "block",
  });
  const errors = [];
  const detailRequests = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("dialog", (dialog) => dialog.accept());
  await page.route("**/*", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.origin === origin || url.protocol === "blob:")
      return route.continue();
    const headers = {
      "access-control-allow-origin": origin,
      "access-control-allow-headers": "*",
      "access-control-expose-headers": "Content-Range",
      "cache-control": "no-store",
    };
    const send = (data, status = 200) =>
      route.fulfill({
        status,
        headers,
        contentType: "application/json",
        body: JSON.stringify(data),
      });
    if (req.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers });
    if (url.pathname === "/auth/v1/token") {
      const exp = Math.floor(Date.now() / 1000) + 3600;
      const encode = (x) =>
        Buffer.from(JSON.stringify(x)).toString("base64url");
      return send({
        user,
        access_token: [
          encode({ alg: "HS256", typ: "JWT" }),
          encode({ exp, sub: user.id }),
          "dGVzdA",
        ].join("."),
        refresh_token: "fixture",
        expires_at: exp,
        expires_in: 3600,
        token_type: "bearer",
      });
    }
    if (url.pathname === "/auth/v1/user") return send(user);
    if (url.pathname.includes("/letter-originals/")) {
      if (req.method() === "POST")
        return send({ Key: "letter-originals/test" });
      return route.fulfill({
        status: 200,
        headers,
        contentType: "application/pdf",
        body: bytes,
      });
    }
    const resource = url.pathname.split("/").at(-1);
    if (
      [
        "documents",
        "letter_inbox",
        "letter_list",
        "work_activity",
        "letter_drafts",
      ].includes(resource)
    )
      detailRequests.push(resource);
    switch (resource) {
      case "memberships":
        return send({ role: "admin", status: "active" });
      case "package_summary": {
        const budget = url.searchParams.get("budget_source");
        const or = url.searchParams.get("or");
        if (or) {
          assert.equal(or, "(budget_source.eq.APBD,budget_source.is.null)");
          return send(
            packageRows.filter(
              (row) =>
                row.budget_source === "APBD" || row.budget_source === null,
            ),
          );
        }
        return send(
          budget
            ? packageRows.filter((row) => budget === "eq." + row.budget_source)
            : packageRows,
        );
      }
      case "work_packages":
        if (req.method() === "HEAD") {
          return route.fulfill({
            status: 200,
            headers: { ...headers, "content-range": "0-2/3" },
          });
        }
        return send(url.searchParams.has("id") ? pkg : [pkg]);
      case "documents":
        return send([doc]);
      case "package_officers":
        return send([{ duty: (letter?.step ?? 0) + 1 }]);
      case "letter_events":
        return send(history);
      case "letter_inbox":
        return send([]);
      case "letter_list": {
        if (!letter) return send([]);
        const item = {
          ...letter,
          returned: false,
          updated_at: "2026-12-14T03:00:00Z",
        };
        const items = duplicate
          ? [item, { ...item, id: "duplicate", number: "UJI/02" }]
          : [item];
        headers["content-range"] =
          "0-" + (items.length - 1) + "/" + items.length;
        return send(items);
      }
      case "delete_letter_draft":
        assert.deepEqual(req.postDataJSON(), {
          letter: "duplicate",
          expected: 0,
        });
        duplicate = false;
        return send(null);
      case "work_activity":
        return send([]);
      case "save_uploaded_letter": {
        const args = req.postDataJSON();
        assert.deepEqual(args.files, [doc.id]);
        letter = {
          id,
          package_id: pkg.id,
          created_by: user.id,
          subject: args.title,
          recipient: args.destination,
          number: args.num,
          body: "",
          source_name: args.original_name,
          source_path: args.original_path,
          template: args.kind,
          step: 0,
          version: 0,
          attachments: args.files,
          verification: null,
          finalized_at: null,
        };
        return send(id);
      }
      case "act_on_letter": {
        const args = req.postDataJSON();
        assert.equal(args.expected, letter.version);
        letter.version++;
        letter.step++;
        history.push({
          id: letter.step,
          duty: letter.step,
          action: "advance",
          note: "",
          actor_label: "peran" + letter.step + "@example.invalid",
          occurred_at: "2026-12-09T05:00:00Z",
        });
        if (letter.step === 6) {
          letter.finalized_at = history.at(-1).occurred_at;
          letter.verification = token;
          letter.final_record = {
            ...letter,
            package_code: pkg.code,
            package_name: pkg.name,
            files: [doc.file_name],
            approvals: history.slice(-2),
          };
        }
        return send(null);
      }
      case "letter_drafts":
        return send(
          url.searchParams.has("id") ? letter : letter ? [letter] : [],
        );
      case "verify_letter":
        assert.equal(req.postDataJSON().token, token);
        return send([
          {
            subject: letter.subject,
            number: letter.number,
            package_code: pkg.code,
            finalized_at: letter.finalized_at,
          },
        ]);
      default:
        return route.abort();
    }
  });
  await page.goto(origin + "/login");
  await page.getByLabel("Email", { exact: true }).fill(user.email);
  await page.getByLabel("Kata sandi").fill("fixture-only");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  const stages = page.getByRole("navigation", { name: "Tahap pekerjaan" });
  await stages.getByText("3 paket", { exact: true }).waitFor();
  assert.equal(await stages.getByRole("link").count(), 3);
  assert.deepEqual(detailRequests, []);
  await stages.getByRole("link", { name: "Pelaksanaan" }).click();
  const budgets = page.getByRole("navigation", { name: "Sumber anggaran" });
  const rows = page.getByRole("table").getByRole("link");
  await budgets.getByRole("link", { name: "APBD", exact: true }).click();
  await page
    .getByText("Sumber anggaran belum ditetapkan", { exact: true })
    .waitFor();
  assert.deepEqual(await rows.allTextContents(), [pkg.name, "Paket induk"]);
  await budgets.getByRole("link", { name: "APBD-P", exact: true }).click();
  await rows.filter({ hasText: "Paket perubahan" }).waitFor();
  assert.deepEqual(await rows.allTextContents(), ["Paket perubahan"]);
  await budgets
    .getByRole("link", { name: "Semua anggaran", exact: true })
    .click();
  await rows.nth(2).waitFor();
  assert.deepEqual(
    await rows.allTextContents(),
    packageRows.map((row) => row.name),
  );
  await page.getByRole("link", { name: "Beranda", exact: true }).click();
  await page.getByRole("link", { name: "Aktivitas terbaru" }).click();
  await page.getByText("Belum ada aktivitas.", { exact: true }).waitFor();
  await page.goBack();
  await page
    .getByRole("link", { name: "Surat menunggu tindakan Anda" })
    .click();
  await page
    .getByText("Tidak ada surat yang menunggu tindakan Anda.", { exact: true })
    .waitFor();
  await page.getByRole("link", { name: "Semua surat" }).click();
  await page
    .getByText("Belum ada surat yang dapat ditampilkan.", { exact: true })
    .waitFor();
  await page.getByRole("link", { name: "Unggah surat" }).click();
  await page.getByLabel("Paket pekerjaan").selectOption(pkg.id);
  await page.getByLabel("Jenis surat").selectOption("Pengajuan pencairan");
  await page.getByLabel("Tujuan").fill("PPK");
  await page.getByLabel("Nomor surat").fill("UJI/01");
  await page.getByLabel("Perihal").fill("Pengajuan pencairan pekerjaan");
  await page.locator('input[name="original"]').setInputFiles({
    name: "surat-uji.pdf",
    mimeType: "application/pdf",
    buffer: bytes,
  });
  await page.getByRole("checkbox", { name: /RAB uji/ }).check();
  await page.getByRole("button", { name: "Simpan draf" }).click();
  await page.getByRole("button", { name: "Ajukan surat" }).waitFor();
  await page.goto(origin + "/surat");
  await page.getByText("UJI/02", { exact: true }).waitFor();
  await mkdir("docs/qa/surat", { recursive: true });
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: "docs/qa/surat/daftar-" + width + ".png" });
  }
  await page.getByRole("button", { name: /Hapus draf .*UJI\/02/ }).click();
  await page.getByText(/dihapus dari daftar surat/).waitFor();
  assert.equal(await page.getByText("UJI/02", { exact: true }).count(), 0);
  await page.getByRole("link", { name: /Edit draf .*UJI\/01/ }).click();
  assert.equal(await page.getByLabel("Nomor surat").inputValue(), "UJI/01");
  await page.getByRole("button", { name: "Tutup editor" }).click();
  for (const [index, action] of [
    "Ajukan surat",
    "Teruskan pemeriksaan",
    "Teruskan pemeriksaan",
    "Teruskan pemeriksaan",
    "Setujui sebagai PPTK",
    "Setujui sebagai PPK",
  ].entries()) {
    await page
      .getByRole("heading", {
        name:
          "Tindakan " +
          [
            "Penyedia Jasa",
            "Konsultan Pengawas",
            "Pelaksana Teknis",
            "Tim Teknis Kegiatan",
            "PPTK",
            "PPK",
          ][index],
        exact: true,
      })
      .waitFor();
    await page.getByRole("button", { name: action, exact: true }).click();
  }
  await mkdir("docs/qa/surat", { recursive: true });
  const pdfButton = page.getByRole("button", { name: "Unduh PDF final" });
  await pdfButton.waitFor();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({
      path: "docs/qa/surat/final-" + width + ".png",
      fullPage: true,
    });
  }
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    pdfButton.click(),
  ]);
  if (process.env.QA_PDF_OUTPUT)
    await download.saveAs(process.env.QA_PDF_OUTPUT);
  assert.equal(download.suggestedFilename(), "Final-surat-uji.pdf");
  const output = await PDFDocument.load(await readFile(await download.path()));
  assert.equal(output.getPageCount(), 3);
  await page.getByRole("link", { name: "Verifikasi surat" }).click();
  await page.getByText("Persetujuan internal tercatat").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS form, lampiran, enam tindakan, PDF bergambar QR, verifikasi, desktop dan ponsel (API sintetis).",
  );
} finally {
  await browser.close();
}
