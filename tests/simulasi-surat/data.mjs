import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { jsPDF } from "jspdf";

export const folder = new URL("../../out/simulasi-surat/", import.meta.url);
await mkdir(folder, { recursive: true });
const db = await PGlite.create(fileURLToPath(new URL("database", folder)));
const migrations = new URL("../../supabase/migrations/", import.meta.url);
if (
  !(await db.query("select to_regnamespace('auth') as schema")).rows[0].schema
) {
  await db.exec(
    await readFile(new URL("./bootstrap.sql", import.meta.url), "utf8"),
  );
}
await db.exec(
  "create table if not exists demo_migrations (name text primary key)",
);
for (const name of (await readdir(migrations))
  .filter((n) => n.endsWith(".sql"))
  .sort()) {
  if (
    (await db.query("select 1 from demo_migrations where name=$1", [name])).rows
      .length
  )
    continue;
  const sql = await readFile(new URL(name, migrations), "utf8");
  await db.transaction(async (tx) => {
    await tx.exec(
      sql.replace(/^\s*begin;\s*/i, "").replace(/\s*commit;\s*$/i, ""),
    );
    await tx.query("insert into demo_migrations values ($1)", [name]);
  });
}
// This isolated training fixture exercises the historical text-letter workflow.
await db.exec(
  "grant execute on function public.save_letter(uuid,uuid,integer,text,text,text,text,text,uuid[]) to authenticated",
);
const uid = (duty) =>
  "ac000000-0000-4000-8000-" + String(duty).padStart(12, "0");
await db.query(
  "update public.memberships set role='admin' where id=$1 and role='employee'",
  [uid(1)],
);
const pkg = uid(20);
const attachment = uid(21);
const emails = [
  "",
  "penyedia",
  "pengawas",
  "pelaksana",
  "tim-teknis",
  "pptk",
  "ppk",
  "admin",
];
export const packageCode = "SIM-QR-01";
export const packageName = "Penataan Kawasan Contoh A";
export const fileName = "RAB-Kawasan-Contoh.pdf";
const rab = new jsPDF();
rab.text(
  [
    "SIMULASI INTERNAL",
    "Rekapitulasi RAB",
    packageName,
    "Kode paket: " + packageCode,
    "Nilai contoh: Rp12.500.000",
  ],
  20,
  30,
);
export const rabBytes = Buffer.from(rab.output("arraybuffer"));

async function asOfficer(tx, duty) {
  await tx.exec("set local role authenticated");
  await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [
    uid(duty),
  ]);
}
const saveSql =
  "select public.save_letter($1,$2,$3,'Pengajuan pencairan',$4,$5,$6,$7,$8::uuid[]) as id";
const body =
  "Mohon pemeriksaan pengajuan pencairan paket Penataan Kawasan Contoh A. Rekapitulasi RAB terlampir untuk diperiksa sebelum persetujuan PPTK dan PPK. Surat ini menggunakan data simulasi.";
async function newDraft(tx, number) {
  await asOfficer(tx, 1);
  return (
    await tx.query(saveSql, [
      null,
      pkg,
      0,
      number,
      "Simulasi pengajuan pencairan",
      "PPK Bidang Penataan",
      body,
      [attachment],
    ])
  ).rows[0].id;
}
const actionSql = "select public.act_on_letter($1,$2,$3,$4)";
const sampleNumber = "SIM/CONTOH/01";
if (
  !(await db.query("select id from public.work_packages where id=$1", [pkg]))
    .rows.length
) {
  await db.transaction(async (tx) => {
    for (let i = 1; i <= 7; i++) {
      await tx.query("insert into auth.users(id,email) values($1,$2)", [
        uid(i),
        emails[i] + "@simulasi.invalid",
      ]);
      await tx.query(
        "update public.memberships set status='active',role=$2 where id=$1",
        [uid(i), i === 7 || i === 1 ? "admin" : "employee"],
      );
    }
    await tx.query(
      "insert into public.work_packages(id,name,code,fiscal_year,status,stage,budget_source,created_by) values($1,$2,$3,extract(year from now()),'Simulasi','Perencanaan','APBD',$4)",
      [pkg, packageName, packageCode, uid(7)],
    );
    await asOfficer(tx, 7);
    for (let i = 1; i <= 6; i++)
      await tx.query("select public.assign_letter_duty($1,$2,$3)", [
        pkg,
        uid(i),
        i,
      ]);
    await asOfficer(tx, 1);
    await tx.query(
      `insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by,folder_id)
      select $1,'Rekapitulasi RAB',$2,$3,'application/pdf',$4,$5,id from public.document_folders where package_id=$6 and name='RAB'`,
      [
        attachment,
        fileName,
        uid(1) + "/" + attachment,
        rabBytes.length,
        uid(1),
        pkg,
      ],
    );
    const id = await newDraft(tx, sampleNumber);
    for (let i = 1; i <= 6; i++) {
      await asOfficer(tx, i);
      await tx.query(actionSql, [id, i - 1, "advance", ""]);
    }
  });
}
export const sampleId = (
  await db.query(
    "select id from public.letter_drafts where package_id=$1 and number=$2",
    [pkg, sampleNumber],
  )
).rows[0].id;
export const start = () =>
  db.transaction((tx) =>
    newDraft(tx, "SIM/" + randomUUID().slice(0, 8).toUpperCase()),
  );

export function letterDetail(id) {
  return db.transaction(async (tx) => {
    await asOfficer(tx, 1);
    const letter = (
      await tx.query(
        "select * from public.letter_drafts where id=$1 and package_id=$2",
        [id, pkg],
      )
    ).rows[0];
    if (!letter) return null;
    const events = (
      await tx.query(
        "select duty,action,note,occurred_at from public.letter_events where letter_id=$1 order by id",
        [id],
      )
    ).rows;
    return { letter, events };
  });
}
export function act(id, form) {
  return db.transaction(async (tx) => {
    await asOfficer(tx, 1);
    const letter = (
      await tx.query(
        "select * from public.letter_drafts where id=$1 and package_id=$2",
        [id, pkg],
      )
    ).rows[0];
    if (
      !letter ||
      letter.step === 6 ||
      String(letter.version) !== form.get("version")
    )
      throw Error(
        "Surat sudah berubah. Buka kembali untuk melihat tahap terakhir.",
      );
    let version = letter.version;
    if (letter.step === 0 && form.get("body") !== letter.body) {
      await tx.query(saveSql, [
        id,
        pkg,
        version,
        letter.number,
        letter.subject,
        letter.recipient,
        form.get("body"),
        [attachment],
      ]);
      version++;
    }
    await asOfficer(tx, letter.step + 1);
    await tx.query(actionSql, [
      id,
      version,
      form.get("decision"),
      form.get("note") ?? "",
    ]);
  });
}
export function verify(token) {
  return db.transaction(async (tx) => {
    await asOfficer(tx, 7);
    return (await tx.query("select * from public.verify_letter($1)", [token]))
      .rows[0];
  });
}
