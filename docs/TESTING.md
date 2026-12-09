# TESTING — Quality gates

Untuk fondasi Next.js, jalankan `npm run lint`, `npm run typecheck`, `npm run build`, lalu `npm test`. Uji dasar menyalakan hasil build pada port lokal sementara, memeriksa respons HTTP halaman masuk dan beranda tanpa sesi, lalu menghentikan server. Pengujian sesi pengguna dan akses dokumen memerlukan proyek Supabase khusus pengujian serta data sintetis. Jalankan `git diff --check` untuk perubahan yang dilacak Git. Catat perintah, hasil, serta batas verifikasi; pertahankan pemeriksaan yang mengungkap kegagalan.

## Uji langsung paket APBD-P dan RAB

Jalankan aplikasi di `http://localhost:3000` dengan konfigurasi Supabase pengembangan. Skrip interaktif `node tests/p4-rab-live.mjs` menggunakan Google Chrome dan `playwright-core`. Jika Playwright terpasang di luar proyek, isi `PLAYWRIGHT_CORE_PATH` dengan lokasi modulnya. Masuk dengan akun uji aktif di jendela yang dibuka skrip.

Skrip membuat satu paket berawalan `UJI-P4-`, memeriksa nama dan urutan tujuh folder, lalu mengunggah PDF sintetis ke RAB. Setelah halaman dimuat ulang, skrip memeriksa folder Usulan kosong, mengunduh berkas dari RAB, dan membandingkan nama serta seluruh byte. Hasil lulus mencantumkan kode paket dan SHA-256. Paket dan PDF uji tersimpan di proyek pengembangan.

Untuk mengulang pada paket yang sama, tambahkan kode paket ke perintah, misalnya `node tests/p4-rab-live.mjs UJI-P4-c5bb7239`. Skrip mencari paket tersebut di APBD-P dan memakai kembali PDF uji jika judulnya sudah ada di RAB.

## Kriteria per fitur

Untuk modul surat, jalankan migrasi hingga `20261209030000_letter_workflow.sql` pada database pengujian. `tests/letter-workflow.sql` menjalankan alur enam akun, revisi, dan penguncian dokumen final dalam transaksi yang dibatalkan. `tests/surat-ui.mjs` menguji form, PDF, dan verifikasi melalui Chrome dengan respons API sintetis pada build lokal. Jalankan server di loopback port 3178 atau isi `QA_PORT` dan gunakan `PLAYWRIGHT_CORE_PATH` seperti uji RAB. Pengujian terhubung menggunakan akun Supabase pengembangan merupakan pemeriksaan terpisah.

- R1 dashboard: correct three primary stages, APBD/APBD-P subordinate, real counts and actionable states.
- R2/R3 package and documents: create standard folders exactly once; validation, authorized search/filter, upload/open/download, inaccessible cross-package file requests, invalid file rejection.
- R4/R5 workflow: correct stage grouping, drafts, required fields, authorized transitions, invalid/out-of-order/duplicate approval denied, revision history preserved.
- R6/R7 security/archive: role and object-level access, final record protection, audit entries, verification disclosure limited to approved fields. QR never falsely claims certified signature.
- UI: inspect real browser at proposed 1440/1024/390 widths, keyboard navigation, focus, loading/empty/error states, table behavior, no dead interactions, no unexpected console errors. Attach screenshots if available; state if browser access missing.

## Review
Compare current diff to AGENTS and approved docs; ensure no unrelated edits, exposed secrets, regressions or real data. A phase passes only with evidence, acknowledged limitations and owner approval. Prefer independent Codex review in a new session; it is not a substitute for human testing and security review.
