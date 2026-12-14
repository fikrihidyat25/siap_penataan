# SIAP Penataan

Aplikasi internal Bidang Penataan menggunakan Next.js App Router, React, TypeScript, Tailwind CSS, dan Supabase. SIAP Penataan adalah nama kerja. Spesifikasi mengacu pada brief `Rancangan_Aplikasi_Website_Bidang_Penataan_v4(1).docx` untuk sekitar 100 paket pekerjaan. SOP, identitas visual resmi, dan integrasi eksternal masih menunggu keputusan pemilik.

## Menjalankan proyek lokal

1. Gunakan Node.js 22 dan npm. Dari folder proyek jalankan `npm ci` untuk memasang versi dependensi dari lockfile.
2. Untuk memakai Supabase, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dengan URL dan **publishable key** proyek pengembangan. Next.js membaca konfigurasi yang sudah ada di `.env`. Pada checkout baru, salin `.env.example` ke `.env.local` dan isi kedua nilai di sana. Variabel `NEXT_PUBLIC_*` masuk ke bundel browser. Simpan kunci rahasia di sisi server.
3. Jalankan `npm run dev`, lalu buka `http://localhost:3000/login`. Setelah mengubah konfigurasi, jalankan ulang server. Jika kedua nilai belum diisi, halaman akan memberi tahu bahwa koneksi perlu dikonfigurasi.
4. Untuk mencoba fitur dokumen, gunakan proyek Supabase khusus pengembangan dan ikuti [setup migrasi dan admin pertama](docs/USULAN_AKSES.md). Gunakan data sintetis. Pengujian dasar P1 di bawah dapat dijalankan tanpa akun atau berkas instansi.

## Mencoba paket pekerjaan

Jalankan migrasi di `supabase/migrations/` sesuai urutan nama pada proyek pengembangan. Jika migrasi folder tambahan sudah terpasang, jalankan [migrasi paket lintas tahap](supabase/migrations/20261210010000_shared_work_packages.sql) satu kali di SQL Editor.

Di **Perencanaan → Buat paket pekerjaan**, isi identitas paket. Sumber anggaran awal adalah **APBD** dan bisa diganti ke **APBD-P** sebelum menyimpan. Paket langsung tersedia di ketiga menu dengan folder dan surat yang sama. Di **Pelaksanaan → APBD**, paket biasa dan paket lama tanpa anggaran muncul otomatis. **APBD-P** menampilkan paket dengan sumber APBD-P. **Semua anggaran** menampilkan seluruh paket. Di **Pencairan**, status pengajuan mengikuti alur surat paket.

Untuk menambahkan folder sendiri pada detail paket, terapkan `supabase/migrations/20261210000000_custom_package_folders.sql` setelah migrasi alur surat. Hanya admin aktif yang dapat memilih **Tambah folder**. Berkas di folder tambahan masuk ke total dokumen paket. Kelengkapan perencanaan dihitung dari tujuh folder standar.

Klik kartu folder untuk membuka daftar berkasnya. Pilih **Unggah dokumen** untuk menambah berkas ke folder itu. Klik nama paket pada breadcrumb untuk kembali ke daftar folder.

## Mengedit dan menghapus dokumen

Setelah migrasi paket lintas tahap, jalankan [migrasi tindakan dokumen](supabase/migrations/20261210020000_document_edit_delete.sql), lalu [migrasi akses admin](supabase/migrations/20261210030000_admin_document_actions.sql) di SQL Editor Supabase. Jika migrasi tindakan dokumen sudah diterapkan, cukup jalankan migrasi akses admin.

Di folder paket, Dokumen aktif, atau Arsip, admin aktif dapat memilih **Edit** untuk mengubah judul dan keterangan. Admin aktif juga dapat mengedit dan menghapus dokumen bersama milik pegawai lain. Untuk menghapus satu berkas, pilih **Hapus**, periksa nama berkas, lalu pilih **Hapus permanen**.

Dokumen yang dipakai dalam surat atau riwayat pengajuan dilindungi dari penghapusan. Jika koneksi terputus selama penghapusan, buka kembali daftar dan pilih **Lanjutkan hapus** pada berkas tersebut.

## Mencoba surat, pencairan dan QR

Pada proyek Supabase pengembangan yang sudah memiliki migrasi paket, terapkan `20261209020000_letter_drafts.sql` lalu `20261209030000_letter_workflow.sql` dari `supabase/migrations` satu kali sesuai urutan. Migrasi kedua membutuhkan tabel draf dari migrasi pertama. Jalankan ulang aplikasi dengan dependensi dari `npm ci`.

1. Sebagai admin, buka detail paket lalu **Atur petugas surat untuk paket ini**. Tetapkan Konsultan Pengawas, Pelaksana Teknis, Tim Teknis Kegiatan, PPTK dan PPK.
2. Sebagai admin yang mewakili Penyedia Jasa, pilih **Unggah surat terkait**, pilih jenis surat, isi nomor, tujuan dan perihal, lalu unggah PDF surat yang sudah jadi (maksimal 10 MB). Lampiran diambil dari dokumen bersama yang aktif dalam folder paket. Simpan lalu ajukan.
3. Petugas berikutnya membuka **Surat menunggu tindakan Anda** di Beranda. Revisi memerlukan catatan, kembali ke penyusun dan melalui seluruh tahap lagi. PPTK dan PPK mencatat persetujuan internal melalui akun yang ditugaskan.
4. PPK menyelesaikan surat. Dari **Arsip → Surat final**, pihak yang memiliki akses dapat mengunduh PDF berisi QR. QR membuka verifikasi terbatas untuk akun aktif. Gunakan alamat aplikasi yang juga dapat diakses perangkat pemindai. QR PDF dari localhost mengarah ke localhost.

Terapkan [migrasi unggah surat](supabase/migrations/20261211010000_uploaded_letters.sql) setelah migrasi sebelumnya. PDF final memuat halaman surat asli dan lembar persetujuan ber-QR. Penomoran diisi manual. Lampiran pencairan mengikuti pilihan petugas sampai daftar dokumen wajib dari instansi tersedia.

## Memeriksa build produksi

```sh
npm run lint
npm run typecheck
npm run build
npm test
```

`npm test` menjalankan hasil build pada alamat loopback dan menghentikan server setelah memeriksa halaman masuk serta respons awal beranda. Untuk menjalankan hasil build secara interaktif, gunakan `npm start`.

## Use with Codex in VS Code
1. Open the project root and review the Git checkpoint before making changes. Keep `AGENTS.md` in root. Place the approved client brief in `references/` only if authorized; keep sensitive references out of public Git and cloud services.
2. Start a new Codex session at the project root. Paste the audit prompt in `PROMPTS.md`. Ask Codex to state its rules, stack, scope and blockers before writing code. Approve the blueprint and phase plan explicitly.
3. Use the implementation prompt for one task/phase. Review code diff, actual checks and rendered browser preview. Approve a checkpoint before advancing. Use the independent review prompt in a fresh session.
4. Keep permissions limited to the workspace and approve risky commands individually. Do not supply live credentials or real agency files for testing.

`AGENTS.md` is automatically discovered by Codex in its working directory hierarchy; other documents are referenced by it. Use Git review, tests and human approval at each phase.

## Pengelolaan paket dan admin

Setelah migrasi sebelumnya, jalankan [migrasi pengelolaan paket](supabase/migrations/20261211000000_package_management.sql). Hanya admin aktif yang dapat membuat paket di Perencanaan. Admin dapat mengedit atau menghapus paket melalui kolom Tindakan di ketiga tahap. Penghapusan berlaku untuk satu paket beserta folder kosong dan penugasannya. Dokumen aktif, arsip, dan surat terkait mencegah penghapusan paket.

Di menu Pengguna, admin aktif dapat memilih **Jadikan admin** pada pegawai aktif. Pendaftaran mandiri selalu menghasilkan akun pegawai.

## Revisi Perencanaan, Arsip, dan Pengguna

Terapkan [migrasi folder arsip dan profil pengguna](supabase/migrations/20261211020000_archive_folders_member_profiles.sql) setelah migrasi surat. Formulir paket dibuka terpisah. Tahun awal mengikuti tahun berjalan dan dapat diubah. Setelah disimpan, aplikasi membuka daftar Pelaksanaan sesuai sumber anggaran. Di dalam folder paket atau folder arsip, memilih berkas langsung mengunggahnya dengan nama berkas sebagai judul.

Admin dapat membuat folder di Arsip dan mengunggah berkas langsung ke folder tersebut. Pegawai aktif dapat membaca arsip bersama. Dokumen lama yang diarsipkan dan surat final tetap tersedia di halaman Arsip. Di Pengguna, admin mengisi nama lengkap dan jabatan melalui Edit profil. Nomor urut mengikuti halaman, dan jumlah pengguna menghitung seluruh akun.

Jika penyimpanan paket Perencanaan dengan APBD-P dan keterangan Paket baru gagal dengan kode 23514, terapkan [migrasi perbaikan anggaran paket](supabase/migrations/20261211030000_reconcile_package_budget.sql) setelah migrasi sebelumnya. Migrasi menyelaraskan aturan anggaran pada tabel paket dan mempertahankan data paket lama.

Terapkan [migrasi hak pengelolaan admin](supabase/migrations/20261214000000_admin_only_management.sql) setelah migrasi sebelumnya. Pegawai aktif dapat membaca dan mengunduh berkas sesuai akses, serta memeriksa dan menyetujui surat sesuai penugasan. Admin mengelola data dan menerima kembali surat revisi di menu Menunggu tindakan Anda.

Lanjutkan dengan [migrasi daftar surat](supabase/migrations/20261214010000_letter_list_and_deletion.sql) sebelum memperbarui aplikasi. Admin dapat menghapus draf yang belum pernah diajukan. Penghapusan mengeluarkan draf dari daftar dan hitungan paket. Salinan draf disimpan di tabel terbatas, PDF asli tetap di Storage, dan lampiran paket tetap tersedia. Surat yang dikembalikan untuk revisi dapat diedit dan diajukan ulang.

Terapkan [migrasi hapus pegawai](supabase/migrations/20261214020000_remove_employee.sql) untuk menu **Pengguna**. Pilih **Nonaktifkan** untuk mencabut akses sementara. **Hapus** mengeluarkan pegawai dari ruang kerja dan melepaskan semua penugasan paket. Tetapkan pengganti agar pemeriksaan surat bisa berlanjut. Identitas Supabase Auth, dokumen dan riwayat persetujuan tetap tersimpan. Akun yang dihapus dari ruang kerja tidak dapat diaktifkan kembali melalui daftar pengguna.
