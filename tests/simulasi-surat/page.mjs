import { fileName, packageCode, packageName, sampleId } from "./data.mjs";

const roles = [
  "Penyedia Jasa",
  "Konsultan Pengawas",
  "Pelaksana Teknis",
  "Tim Teknis Kegiatan",
  "PPTK",
  "PPK",
];
const actions = [
  "Ajukan surat",
  "Teruskan pemeriksaan",
  "Teruskan pemeriksaan",
  "Teruskan pemeriksaan",
  "Setujui sebagai PPTK",
  "Setujui sebagai PPK",
];
const time = (value) =>
  new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(new Date(value)) + " WIB";
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function page(title, content) {
  return `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} · Simulasi SIAP Penataan</title>
  <link rel="stylesheet" href="/style.css"><header><div><b>SIAP Penataan</b><span>Simulasi lokal</span></div></header>
  <main><h1>${esc(title)}</h1>${content}</main></html>`;
}
export function home() {
  return page(
    "Simulasi surat pencairan",
    `<p>Coba satu surat dari pengajuan sampai PDF dengan QR. Peran uji berganti otomatis setiap kali kamu meneruskan surat.</p>
    <section><h2>${packageName}</h2><p>${packageCode} · Pencairan</p><p>Lampiran di folder RAB: <a href="/rab.pdf">${fileName}</a></p>
    <form method="post" action="/mulai"><button>Mulai simulasi</button> <a class="secondary" href="/surat/${sampleId}">Lihat contoh surat final</a></form></section>`,
  );
}
export function detail({ letter: l, events }) {
  const url = "/surat/" + l.id;
  const done = l.step === 6;
  const final = done
    ? `<div class="actions"><button id="download">Unduh PDF final</button><a class="secondary" href="/verifikasi/${l.verification}">Verifikasi surat</a></div>
    <p role="status" id="pdf-status"></p><script defer src="/pdf.js"></script>`
    : "";
  const form = done
    ? ""
    : `<form method="post" action="${url}"><input type="hidden" name="version" value="${l.version}">
    ${l.step === 0 ? `<label>Isi surat<textarea required maxlength="20000" rows="4" name="body">${esc(l.body)}</textarea></label>` : `<p class="body">${esc(l.body)}</p><label>Catatan pemeriksaan<textarea rows="2" name="note" maxlength="2000" placeholder="Wajib diisi jika surat dikembalikan."></textarea></label>`}
    <div class="actions"><button name="decision" value="advance">${actions[l.step]}</button>${l.step ? '<button class="secondary" name="decision" value="revise">Kembalikan untuk revisi</button>' : ""}</div></form>`;
  const history = events
    .map(
      (e) =>
        `<li><b>${esc(roles[e.duty - 1])}</b> · ${e.action === "revise" ? "Meminta revisi" : e.duty >= 5 ? "Menyetujui" : e.duty === 1 ? "Mengajukan" : "Meneruskan"}<small>${esc(time(e.occurred_at))}</small>${e.note ? `<p>${esc(e.note)}</p>` : ""}</li>`,
    )
    .join("");
  return page(
    l.subject,
    `<a href="/">Kembali ke simulasi</a><div class="columns"><section><h2>${done ? "Surat final" : "Giliran " + roles[l.step]}</h2>
    <dl><dt>Nomor</dt><dd>${esc(l.number)}</dd><dt>Tujuan</dt><dd>${esc(l.recipient)}</dd><dt>Paket</dt><dd>${packageCode} · ${packageName}</dd><dt>Lampiran</dt><dd><a href="/rab.pdf">${fileName}</a></dd></dl>
    ${done ? `<p class="body">${esc(l.body)}</p>` : ""}${form}${final}</section><aside><h2>Tahap persetujuan</h2><ol class="steps">${roles.map((name, i) => `<li ${i === l.step ? 'aria-current="step"' : ""}>${name}<small>${i < l.step ? "Selesai" : i === l.step ? "Giliran sekarang" : "Menunggu"}</small></li>`).join("")}</ol></aside></div>
    <section><h2>Riwayat surat</h2>${history ? `<ol class="history">${history}</ol>` : "<p>Draf siap diajukan.</p>"}</section>`,
  );
}
export function verification(record) {
  if (!record)
    return page(
      "Kode tidak ditemukan",
      "<p>Kode ini tidak terdaftar untuk surat final dalam simulasi.</p>",
    );
  return page(
    "Verifikasi surat simulasi",
    `<section><h2>Persetujuan internal tercatat</h2><dl>
    <dt>Nomor surat</dt><dd>${esc(record.number)}</dd><dt>Perihal</dt><dd>${esc(record.subject)}</dd>
    <dt>Kode paket</dt><dd>${esc(record.package_code)}</dd><dt>Disetujui PPTK dan PPK</dt><dd>${esc(time(record.finalized_at))}</dd></dl></section>`,
  );
}
export const errorPage = (message) =>
  page(
    "Tindakan belum tersimpan",
    `<p>${esc(message)}</p><p>Gunakan tombol kembali di browser untuk membuka surat.</p>`,
  );
