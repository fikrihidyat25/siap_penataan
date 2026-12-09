# SIAP Penataan

Aplikasi internal Bidang Penataan menggunakan Next.js App Router, React, TypeScript, Tailwind CSS, dan Supabase. SIAP Penataan adalah nama kerja. Spesifikasi mengacu pada brief `Rancangan_Aplikasi_Website_Bidang_Penataan_v4(1).docx` untuk sekitar 100 paket pekerjaan. SOP, identitas visual resmi, dan integrasi eksternal masih menunggu keputusan pemilik.

## Menjalankan proyek lokal

1. Gunakan Node.js 22 dan npm. Dari folder proyek jalankan `npm ci` untuk memasang versi dependensi dari lockfile.
2. Untuk memakai Supabase, isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dengan URL dan **publishable key** proyek pengembangan. Next.js membaca konfigurasi yang sudah ada di `.env`. Pada checkout baru, salin `.env.example` ke `.env.local` dan isi kedua nilai di sana. Variabel `NEXT_PUBLIC_*` masuk ke bundel browser. Simpan kunci rahasia di sisi server.
3. Jalankan `npm run dev`, lalu buka `http://localhost:3000/login`. Setelah mengubah konfigurasi, jalankan ulang server. Jika kedua nilai belum diisi, halaman akan memberi tahu bahwa koneksi perlu dikonfigurasi.
4. Untuk mencoba fitur dokumen, gunakan proyek Supabase khusus pengembangan dan ikuti [setup migrasi dan admin pertama](docs/USULAN_AKSES.md). Gunakan data sintetis. Pengujian dasar P1 di bawah dapat dijalankan tanpa akun atau berkas instansi.

## Mencoba paket pekerjaan

Untuk mencoba modul paket (P4), setelah kedua migrasi P3 terpasang jalankan seluruh isi `supabase/migrations/20261209010000_work_packages.sql` sekali di SQL Editor proyek pengembangan. Masuk dengan akun aktif, buka tahap di **Beranda**, lalu pilih daftar paket dan **Buat paket pekerjaan**. Untuk Pelaksanaan, pilih APBD atau APBD-P terlebih dahulu. Setelah paket tersimpan, buka salah satu dari tujuh folder untuk mengunggah dokumen uji.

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
