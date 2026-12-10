# TESTING — Quality gates

Untuk fondasi Next.js, jalankan `npm run lint`, `npm run typecheck`, `npm run build`, lalu `npm test`. Uji dasar menyalakan hasil build pada port lokal sementara, memeriksa respons HTTP halaman masuk dan beranda tanpa sesi, lalu menghentikan server. Pengujian sesi pengguna dan akses dokumen memerlukan proyek Supabase khusus pengujian serta data sintetis. Jalankan `git diff --check` untuk perubahan yang dilacak Git. Catat perintah, hasil, serta batas verifikasi; pertahankan pemeriksaan yang mengungkap kegagalan.

## Uji langsung paket APBD-P dan RAB

Jalankan aplikasi di `http://localhost:3000` dengan konfigurasi Supabase pengembangan. Skrip interaktif `node tests/p4-rab-live.mjs` menggunakan Google Chrome dan `playwright-core`. Jika Playwright terpasang di luar proyek, isi `PLAYWRIGHT_CORE_PATH` dengan lokasi modulnya. Masuk dengan akun uji aktif di jendela yang dibuka skrip.

Skrip membuat satu paket APBD-P berawalan `UJI-P4-` dari Perencanaan, memeriksa tujuh folder, lalu mengunggah PDF sintetis ke RAB. Skrip memeriksa kembali isi RAB setelah muat ulang, memastikan PDF uji hanya muncul di folder tujuannya, lalu membandingkan hasil unduhan dengan berkas awal. Dari ketiga menu, skrip memeriksa bahwa ID paket dan folder RAB sama serta dokumen yang diunggah dapat ditemukan. Paket dan PDF uji tersimpan di proyek pengembangan.

Untuk mengulang pada paket yang sama, tambahkan kode paket ke perintah, misalnya `node tests/p4-rab-live.mjs UJI-P4-c5bb7239`. Skrip mencari paket tersebut di APBD-P dan memakai kembali PDF uji jika judulnya sudah ada di RAB.

## Simulasi surat tanpa Docker

Jalankan `npm ci --prefix tests/simulasi-surat` sekali, lalu `npm run simulasi:surat`. Buka `http://127.0.0.1:3181`. Pilih **Mulai simulasi** untuk mencoba pengajuan dan revisi, atau **Lihat contoh surat final** untuk langsung mengunduh PDF. Surat dan riwayat tersimpan di database PostgreSQL tertanam (PGlite) pada `out/simulasi-surat/database`. Simulasi memakai migrasi, fungsi persetujuan, serta pembuat PDF dari aplikasi. Identitas pemeriksa berupa akun simulasi yang berganti otomatis sesuai tahap.

Untuk memindai QR dari ponsel di Wi-Fi yang sama, mulai server dengan `npm run simulasi:surat -- --wifi=ALAMAT_IPV4_KOMPUTER` dan unduh ulang PDF. Antarmuka Wi-Fi hanya melayani verifikasi data contoh. Formulir dan unduhan berada di alamat loopback komputer.

## Uji langsung dari RAB sampai QR surat

Jalankan aplikasi dengan proyek Supabase pengembangan yang sudah menerima kelima migrasi. Siapkan satu admin aktif dan enam akun uji aktif. Skrip masuk lewat Supabase Auth, membuat paket berawalan `UJI-QR-`, lalu admin menugaskan setiap akun pada paket tersebut. Setiap eksekusi menyimpan satu paket, satu PDF RAB sintetis, satu surat, dan riwayat persetujuannya di database uji.

Simpan kredensial di file lokal `.env.qa-accounts.local` yang diabaikan Git. Gunakan objek JSON dengan tujuh properti bernama `admin`, `penyedia`, `pengawas`, `pelaksana`, `timTeknis`, `pptk`, dan `ppk`. Nilai setiap properti berupa objek dengan kolom `email` dan `password`. Skrip hanya memakai kunci publik proyek dan izin masing-masing akun.

Uji memerlukan Google Chrome, modul `playwright-core` seperti uji RAB di atas, serta Python dengan `PyMuPDF` dan `opencv-python`. Browser membuka akun pemeriksa dalam sesi terpisah. Di PowerShell, isi alamat aplikasi yang akan diuji dan gunakan file lingkungan Supabase yang sama dengan aplikasi.

```powershell
$env:QA_APP_ORIGIN = 'http://localhost:3000'
$env:QA_LETTER_ACCOUNTS_FILE = '.env.qa-accounts.local'
node --env-file=.env tests/surat-live.mjs
```

Uji membandingkan isi unggahan dengan unduhan, mengembalikan surat untuk revisi, memeriksa enam tindakan berurutan, dan mengunduh PDF dari arsip. Pemindai membaca QR dari halaman PDF yang dirender. Browser dengan ukuran layar ponsel membuka alamat itu dari sesi baru, masuk, dan mencocokkan nomor surat serta kode paket. PDF dan tangkapan layar verifikasi tersimpan di `out/qa-surat/<kode paket>/`.

Untuk mencoba dengan kamera ponsel, gunakan alamat aplikasi HTTPS pengembangan yang bisa dibuka ponsel saat mengunduh PDF. QR menggunakan alamat aplikasi saat PDF dibuat. Tautan dengan `localhost` atau `127.0.0.1` hanya bekerja pada perangkat yang menjalankan aplikasi. Setelah memindai, masuk dengan akun aktif untuk melihat hasil verifikasi.

## Kriteria per fitur

Untuk modul surat, jalankan migrasi hingga `20261209030000_letter_workflow.sql` pada database pengujian. `tests/letter-workflow.sql` menjalankan alur enam akun, revisi, dan penguncian dokumen final dalam transaksi yang dibatalkan. `tests/surat-ui.mjs` menguji form, PDF, dan verifikasi melalui Chrome dengan respons API sintetis pada build lokal. Jalankan server di loopback port 3178 atau isi `QA_PORT` dan gunakan `PLAYWRIGHT_CORE_PATH` seperti uji RAB. Pengujian terhubung menggunakan akun Supabase pengembangan merupakan pemeriksaan terpisah.

- R1 Beranda dan menu kiri membuka tiga daftar tahap. Jumlah paket di Beranda dihitung sekali. Pelaksanaan menyediakan filter APBD dan APBD-P.
- R2/R3 package and documents: create standard folders exactly once; validation, authorized search/filter, upload/open/download, inaccessible cross-package file requests, invalid file rejection.
- R4/R5 workflow: correct stage grouping, drafts, required fields, authorized transitions, invalid/out-of-order/duplicate approval denied, revision history preserved.
- R6/R7 security/archive: role and object-level access, final record protection, audit entries, verification disclosure limited to approved fields. QR never falsely claims certified signature.
- UI: inspect real browser at proposed 1440/1024/390 widths, keyboard navigation, focus, loading/empty/error states, table behavior, no dead interactions, no unexpected console errors. Attach screenshots if available; state if browser access missing.

## Review
Compare current diff to AGENTS and approved docs; ensure no unrelated edits, exposed secrets, regressions or real data. A phase passes only with evidence, acknowledged limitations and owner approval. Prefer independent Codex review in a new session; it is not a substitute for human testing and security review.
