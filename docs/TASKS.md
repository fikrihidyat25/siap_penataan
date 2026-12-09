# TASKS — Execution roadmap

Do not assume any implementation exists. The owner approves one task/phase at a time. Do not start a subsequent phase until review. Unresolved business requirements block dependent production features, not unrelated prototypes using synthetic data.

| ID | Scope | Exit evidence | Status |
|---|---|---|---|
| P0 | Audit repositori, lingkungan, dan spesifikasi | Hasil audit disetujui pemilik; Next.js + Supabase dipilih untuk MVP | Disetujui |
| P1 | Siapkan fondasi Next.js App Router, React/TypeScript, Tailwind CSS dan lingkungan pengembangan Supabase | Lint, TypeScript, build produksi, dan uji HTTP lokal lulus. Git mengabaikan berkas konfigurasi lingkungan. | Disetujui |
| P2 | Token desain, navigasi responsif, dashboard tiga tahap, dan keadaan tampilan | Uji Chrome pada build produksi dengan respons Supabase sintetis. Pemeriksaan keyboard, pencarian, daftar kosong, kesalahan dan coba lagi lulus. Bukti visual: [1440 px](qa/p2/beranda-1440.png), [1024 px](qa/p2/beranda-1024.png), [390 px](qa/p2/beranda-390.png). | Disetujui |
| P3 | Akun admin dan pegawai, aktivasi, akses bersama dan arsip pemilik | Uji kebijakan database lokal lulus. Verifikasi Supabase terhubung memerlukan penerapan migrasi dan akun uji. | Menunggu verifikasi integrasi |
| P4 | Paket dan tujuh folder, daftar per tahap, pencarian nama/kode, filter tahun/status, serta detail | Migrasi work_packages dan uji tests/work-packages.sql. Admin dan pegawai aktif dapat membuat paket. | Implementasi lokal; menunggu verifikasi Supabase dan tinjauan pemilik |
| P5 | Private document storage, upload/download, authorized search | file/access tests; no production Drive migration | Pending |
| P6 | Correspondence and approval/revision, after SOP approval | real persistence; state/permission tests; audit history | Pending |
| P7 | Pencairan, archive and QR verification; official TTE only if approved | approved document types, finalization and verification tests | Pending |
| P8 | Integration, accessibility, end-to-end review and security | evidence report; unresolved issues listed; no false pass | Pending |
| P9 | Staging/deployment planning and handover, after authorization | backups, restore, config, acceptance and agency approval | Pending |

Owner decisions required: official name/brand; permission matrix; SOP and numbering; package stage behavior; required disbursement docs; search scope; Drive integration; TTE/verification; hosting and retention. Track approved decisions in Git-controlled docs; do not silently fill gaps.
