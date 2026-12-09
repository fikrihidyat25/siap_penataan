# TASKS — Execution roadmap

Do not assume any implementation exists. The owner approves one task/phase at a time. Do not start a subsequent phase until review. Unresolved business requirements block dependent production features, not unrelated prototypes using synthetic data.

| ID | Scope | Exit evidence | Status |
|---|---|---|---|
| P0 | Audit repositori, lingkungan, dan spesifikasi | Hasil audit disetujui pemilik; Next.js + Supabase dipilih untuk MVP | Disetujui |
| P1 | Siapkan fondasi Next.js App Router, React/TypeScript, Tailwind CSS dan lingkungan pengembangan Supabase | Lint, TypeScript, build produksi, dan uji HTTP lokal lulus. Git mengabaikan berkas konfigurasi lingkungan. | Disetujui |
| P2 | Token desain, navigasi responsif, dashboard tiga tahap, dan keadaan tampilan | Uji Chrome pada build produksi dengan respons Supabase sintetis. Pemeriksaan keyboard, pencarian, daftar kosong, kesalahan dan coba lagi lulus. Bukti visual: [1440 px](qa/p2/beranda-1440.png), [1024 px](qa/p2/beranda-1024.png), [390 px](qa/p2/beranda-390.png). | Disetujui |
| P3 | Akun admin dan pegawai, aktivasi, akses bersama dan arsip pemilik | Uji kebijakan database lokal lulus. Verifikasi Supabase terhubung memerlukan penerapan migrasi dan akun uji. | Menunggu verifikasi integrasi |
| P4 | Paket dan tujuh folder, daftar per tahap, pencarian nama/kode, filter tahun/status, serta detail | Migrasi work_packages dan uji tests/work-packages.sql. Admin dan pegawai aktif dapat membuat paket. | Implementasi lokal; menunggu verifikasi Supabase dan tinjauan pemilik |
| P5 | Penyimpanan privat, pratinjau PDF/gambar, unggah/unduh dan pencarian judul/nama berkas | Uji RAB langsung tersedia di tests/p4-rab-live.mjs | Implementasi lokal; uji ulang unggah–unduh pada proyek pengembangan masih diperlukan |
| P6 | Surat, lampiran, penugasan per paket, persetujuan dan revisi mengikuti [alur enam tahap](WORKFLOW.md#alur-ttd--persetujuan-dokumen-dari-arahan-humas) | tests/letter-workflow.sql memeriksa urutan, revisi, persetujuan dan penguncian final | Implementasi dan pengujian lokal; menunggu migrasi dan uji akun pada Supabase pengembangan |
| P7 | Pengajuan pencairan, status, arsip final, PDF dan verifikasi QR internal | tests/surat-ui.mjs serta bukti layar [desktop](qa/surat/final-1440.png) dan [ponsel](qa/surat/final-390.png) | Implementasi lokal; format resmi dan daftar wajib pencairan menunggu SOP |
| P8 | Integration, accessibility, end-to-end review and security | evidence report; unresolved issues listed; no false pass | Pending |
| P9 | Staging/deployment planning and handover, after authorization | backups, restore, config, acceptance and agency approval | Pending |

Owner decisions required: official name/brand; permission matrix; SOP and numbering; package stage behavior; required disbursement docs; search scope; Drive integration; TTE/verification; hosting and retention. Track approved decisions in Git-controlled docs; do not silently fill gaps.
