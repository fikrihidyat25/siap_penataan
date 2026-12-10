# DATABASE — Proposed logical schema, not approved migration

Database MVP menggunakan PostgreSQL di Supabase. Gunakan foreign key, indeks sesuai kueri, timestamp, constraint, dan transaksi. Migrasi di `supabase/migrations/` mendefinisikan skema yang tersedia di kode. Tabel di bawah adalah usulan untuk fase fitur terkait. Periksa skema target sebelum menerapkan migrasi. Migrasi destruktif dan impor data produksi memerlukan persetujuan pemilik.

| Entity | Proposed fields / relations |
|---|---|
| users, roles, permissions | user identity, role assignments and scoped permissions; choose supported authorization approach |
| work_packages | id, code, name, fiscal_year, original entry stage, budget_source, description, status; code uniqueness TBD |
| document_folders | id, package_id, standard folder key/name; unique per package/folder |
| documents | id, folder_id, uploader_id, original_filename, storage_key, MIME, size, checksum where needed, timestamps; versioning TBD |
| letters | id, package_id, number (may be null in draft, official numbering TBD), subject, recipient, author_id, status, draft/final references |
| letter_attachments | letter_id, document_id or private storage reference; freeze final versions according to SOP |
| approval_events | letter_id, actor_id, action, previous/new status, note, timestamp, revision/version reference |
| audit_events | actor, action, subject, correlation id, timestamp, minimal necessary metadata |
| verification_records | final document reference, opaque token/hash, verification state; only approved metadata visible |

Prevent duplicate standard folders. Index common package filters and joins and search fields as appropriate. Do not enforce speculative unique package/letter numbering until validated. Restrict/delete according to retention policy; final archives and audit history cannot be silently overwritten. All three menus share a work package ID. The stage column records the original entry menu. New packages require a budget source. The APBD list includes legacy packages with a null budget source and preserves their stored value. Record file storage and DB changes consistently; handle failed uploads without orphan exposure.
