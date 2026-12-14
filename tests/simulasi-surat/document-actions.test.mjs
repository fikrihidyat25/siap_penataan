import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("Edit dan hapus satu dokumen dengan peran, lampiran, dan Storage terisolasi", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    await readFile(new URL("bootstrap.sql", import.meta.url), "utf8"),
  );
  const migrations = new URL("../../supabase/migrations/", import.meta.url);
  for (const file of (await readdir(migrations))
    .filter((f) => f.endsWith(".sql"))
    .sort()) {
    await db.exec(await readFile(new URL(file, migrations), "utf8"));
  }
  await db.exec(
    "alter table storage.objects enable row level security; grant select, insert, delete on storage.objects to authenticated",
  );
  const [owner, admin, colleague, selected, attached] = Array.from(
    { length: 5 },
    () => randomUUID(),
  );
  const query = async (sql, args = []) => (await db.query(sql, args)).rows;
  const signIn = async (id) => {
    await db.exec("set role authenticated");
    await query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
  };
  const remove = async (id) =>
    (
      await query("select public.request_document_deletion($1) as path", [id])
    )[0].path;
  const edit = (previous, title, description) =>
    query("select public.edit_document_details($1,$2,null,$3,$4)", [
      selected,
      previous,
      title,
      description,
    ]);
  const storageDelete = (id) =>
    query(
      "delete from storage.objects where bucket_id='documents' and name=$1 returning name",
      [owner + "/" + id],
    );

  await query(
    "insert into auth.users(id,email) values($1,'pemilik@example.invalid'),($2,'admin@example.invalid'),($3,'pegawai@example.invalid')",
    [owner, admin, colleague],
  );
  await query(
    "update public.memberships set status='active',role=case when id=$1 then 'admin' else 'employee' end",
    [admin],
  );
  await query("update public.memberships set role='admin' where id=$1", [
    owner,
  ]);
  await signIn(owner);
  const [{ id: pkg }] = await query(
    "insert into public.work_packages(name,code,fiscal_year,status,stage,budget_source) values('Paket uji','PAKET-UJI',2026,'Berjalan','Perencanaan','APBD') returning id",
  );
  const [{ id: folder }] = await query(
    "select id from public.document_folders where package_id=$1 limit 1",
    [pkg],
  );
  for (const id of [selected, attached]) {
    await query(
      "insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by,folder_id) values($1,'Surat','contoh.pdf',$2,'application/pdf',100,$3,$4)",
      [id, owner + "/" + id, owner, folder],
    );
    await db.exec("reset role");
    await query("insert into storage.objects values('documents',$1)", [
      owner + "/" + id,
    ]);
    await signIn(owner);
  }
  await query("select public.change_own_document($1,'archive')", [selected]);
  await signIn(colleague);
  for (const bucket of ["documents", "letter-originals"]) {
    await assert.rejects(
      query("insert into storage.objects values($1,$2)", [
        bucket,
        colleague + "/" + randomUUID(),
      ]),
      { code: "42501" },
    );
  }
  const blockedId = randomUUID();
  await assert.rejects(
    query(
      "insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by) values($1,'Uji','uji.pdf',$2,'application/pdf',100,$3)",
      [blockedId, colleague + "/" + blockedId, colleague],
    ),
    { code: "42501" },
  );
  assert.equal((await query("select id from public.documents")).length, 2);
  await assert.rejects(edit("Surat", "Perubahan", null), { code: "42501" });
  await assert.rejects(remove(selected), { code: "42501" });
  await db.exec("reset role");
  await query("update public.memberships set role='employee' where id=$1", [
    owner,
  ]);
  await signIn(owner);
  await assert.rejects(edit("Surat", "Ganti", null), { code: "42501" });
  await assert.rejects(remove(selected), { code: "42501" });
  await signIn(admin);
  await query("select public.set_employee_status($1,false)", [owner]);
  await signIn(owner);
  await assert.rejects(edit("Surat", "Perubahan", null), { code: "42501" });
  await assert.rejects(remove(selected), { code: "42501" });
  await signIn(admin);
  await query("select public.set_employee_status($1,true)", [owner]);
  await query("select public.promote_employee($1)", [owner]);
  await signIn(owner);
  await assert.rejects(edit("Surat", "  ", null), { code: "22023" });
  await assert.rejects(edit("Surat", "Revisi", "a".repeat(1001)), {
    code: "22023",
  });
  await edit("Surat", " Revisi ", " Keterangan baru ");
  await assert.rejects(edit("Surat", "Judul lama", null), { code: "40001" });
  assert.deepEqual(
    await query(
      "select title, description, file_name,status from public.documents where id=$1",
      [selected],
    ),
    [
      {
        title: "Revisi",
        description: "Keterangan baru",
        file_name: "contoh.pdf",
        status: "archived",
      },
    ],
  );
  await db.exec("reset role");
  await query("insert into storage.objects values('letter-originals',$1)", [
    owner + "/test.pdf",
  ]);
  await signIn(owner);
  const [{ id: letter }] = await query(
    "select public.save_uploaded_letter(null,$1,0,'Surat umum','01','Pengajuan','PPK',array[$2::uuid],auth.uid()::text||'/test.pdf','test.pdf') as id",
    [pkg, attached],
  );
  await assert.rejects(remove(attached), { code: "23503" });
  await db.exec("reset role");
  await query(
    "insert into public.letter_events(letter_id,actor,actor_label,duty,action,note,snapshot) select id,created_by,'Penyusun',1,'advance','',to_jsonb(l) from public.letter_drafts l where id=$1",
    [letter],
  );
  await signIn(owner);
  await query(
    "select public.save_uploaded_letter($1,$2,0,'Surat umum','01','Pengajuan','PPK',array[]::uuid[],auth.uid()::text||'/test.pdf','test.pdf')",
    [letter, pkg],
  );
  await assert.rejects(remove(attached), { code: "23503" });

  assert.deepEqual(await storageDelete(selected), []);
  const path = owner + "/" + selected;
  assert.equal(await remove(selected), path);
  assert.equal(await remove(selected), path);
  await signIn(admin);
  assert.deepEqual(
    await query("select id from public.documents where id=$1", [selected]),
    [],
  );
  assert.deepEqual(await storageDelete(selected), []);
  await signIn(owner);
  assert.deepEqual(
    await query(
      "select is_shared,delete_pending from public.documents where id=$1",
      [selected],
    ),
    [{ is_shared: false, delete_pending: true }],
  );
  await db.exec("reset role");
  await assert.rejects(
    query(
      "update public.letter_drafts set attachments=array[$1::uuid] where id=$2",
      [selected, letter],
    ),
    { code: "23503" },
  );
  await signIn(owner);
  assert.deepEqual(await storageDelete(selected), [{ name: path }]);
  assert.equal(await remove(selected), null);
  assert.equal(await remove(selected), null);
  assert.deepEqual(await query("select id from public.documents"), [
    { id: attached },
  ]);
  assert.deepEqual(
    await query("select name from storage.objects where bucket_id='documents'"),
    [{ name: owner + "/" + attached }],
  );
  await db.exec("reset role");
  assert.deepEqual(
    (
      await query(
        "select action from public.access_events where subject=$1 order by id",
        [selected],
      )
    ).map((e) => e.action),
    ["archive", "edit_document", "request_delete_document", "delete_document"],
  );

  await t.test(
    "Admin mengelola berkas bersama dengan hak Storage yang terbatas",
    async () => {
      const shared = randomUUID(),
        personal = randomUUID();
      await signIn(owner);
      for (const id of [shared, personal]) {
        await query(
          "insert into public.documents(id,title,file_name,file_path,mime_type,size_bytes,created_by,is_shared) values($1,'Berkas','contoh.pdf',$2,'application/pdf',100,$3,$4)",
          [id, owner + "/" + id, owner, id === shared],
        );
        await db.exec("reset role");
        await query("insert into storage.objects values('documents',$1)", [
          owner + "/" + id,
        ]);
        await signIn(owner);
      }
      const editTitle = (id, previous, title) =>
        query("select public.edit_document_details($1,$2,null,$3,null)", [
          id,
          previous,
          title,
        ]);
      const setAdmin = async (status, role) => {
        await db.exec("reset role");
        await query(
          "update public.memberships set status=$1,role=$2 where id=$3",
          [status, role, admin],
        );
        await signIn(admin);
      };
      await setAdmin("inactive", "admin");
      await assert.rejects(editTitle(shared, "Berkas", "Baru"), {
        code: "42501",
      });
      await assert.rejects(remove(shared), { code: "42501" });
      await setAdmin("active", "admin");
      assert.deepEqual(
        await query("select id from public.documents where id=$1", [personal]),
        [],
      );
      await assert.rejects(editTitle(personal, "Berkas", "Baru"), {
        code: "42501",
      });
      await assert.rejects(remove(personal), { code: "42501" });
      await assert.rejects(remove(attached), { code: "23503" });
      assert.deepEqual(await storageDelete(shared), []);
      await editTitle(shared, "Berkas", "Revisi admin");
      await signIn(owner);
      await assert.rejects(editTitle(shared, "Berkas", "Revisi pegawai"), {
        code: "40001",
      });
      await query("select public.change_own_document($1,'archive')", [shared]);
      await signIn(admin);
      await editTitle(shared, "Revisi admin", "Revisi arsip");
      const path = owner + "/" + shared;
      assert.equal(await remove(shared), path);
      assert.deepEqual(
        await query(
          "select is_shared,delete_pending from public.documents where id=$1",
          [shared],
        ),
        [{ is_shared: false, delete_pending: true }],
      );
      await signIn(colleague);
      assert.deepEqual(
        await query("select id from public.documents where id=$1", [shared]),
        [],
      );
      await assert.rejects(remove(shared), { code: "42501" });
      await setAdmin("active", "employee");
      assert.deepEqual(
        await query("select id from public.documents where id=$1", [shared]),
        [],
      );
      await assert.rejects(remove(shared), { code: "42501" });
      assert.deepEqual(await storageDelete(shared), []);
      await setAdmin("active", "admin");
      assert.equal(await remove(shared), path);
      assert.deepEqual(await storageDelete(personal), []);
      assert.deepEqual(await storageDelete(shared), [{ name: path }]);
      assert.equal(await remove(shared), null);
      assert.equal(await remove(shared), null);
      await db.exec("reset role");
      assert.deepEqual(
        await query("select id from public.documents where id=$1", [personal]),
        [{ id: personal }],
      );
      assert.deepEqual(
        (
          await query(
            "select action from public.access_events where actor=$1 and subject=$2 order by id",
            [admin, shared],
          )
        ).map((row) => row.action),
        [
          "edit_document",
          "edit_document",
          "request_delete_document",
          "delete_document",
        ],
      );
    },
  );
});
