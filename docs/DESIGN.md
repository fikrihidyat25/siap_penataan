# DESIGN — Proposed design system

Design for busy administrative staff: desktop-first, responsive at tablet/mobile, readable in dense data views, Indonesian UI. Preserve the client's three main work-stage cards. Do not treat illustrative client screenshot values as real data. All tokens below are proposals; confirm against actual agency brand assets before visual freeze.

## Tokens
- Primary/nav: #142B45; action: #0F766E; background: #F4F7FB; surface: #FFFFFF; text: #172B43; secondary text: #475569; border: #DCE3EB. Status colors must be accompanied by text, with contrast tested (not color alone).
- Typography: Inter or approved local font with system fallback. Body 14–16px, headings 20–28px, table labels 12–14px; avoid tiny unreadable text.
- Jarak antarelemen menggunakan kelipatan 4 px. Radius sudut kontrol maksimal 4 px sesuai pilihan pemilik. Panel tahap memakai radius 8 px. Gunakan warna solid untuk latar, teks, tombol, dan keadaan interaktif. Bayangan ringan hanya untuk lapisan yang menutupi konten.
- Icons: Lucide, consistent stroke, label important actions. Avoid emoji in UI. Motion 120–200ms for meaningful transitions; respect reduced motion.
- Pada kartu folder di Detail Paket, gunakan ikon folder dua lapis sesuai referensi pengguna, dengan bagian depan kuning dan bagian belakang oranye.
- Seluruh kartu folder menjadi tautan. Satu klik membuka halaman isi folder di tab yang sama. Breadcrumb menampilkan nama paket sebagai tautan kembali dan nama folder sebagai lokasi saat ini.

## Layout
- Desktop shell: persistent sidebar (~240px), top search/actions, page title/breadcrumbs, work content; collapse navigation on smaller screens. Dashboard shows Perencanaan, Pelaksanaan, Pencairan prominently; APBD/APBD-P are tabs or submenu within Pelaksanaan.
- Beranda menampilkan jumlah paket bersama satu kali di samping judul Tahap pekerjaan. Kartu serta menu kiri membuka Perencanaan, Pelaksanaan, dan Pencairan. Saat Pelaksanaan dibuka, tampilkan submenu APBD dan APBD-P. Berkas dibuka melalui Dokumen aktif atau folder paket, sementara antrean surat dan aktivitas terbaru dibuka melalui tautan masing-masing.
- Package list: functional toolbar, search/filter, semantic table, status text and document counts derived from data, pagination, row detail action. On narrow screens, provide accessible scrolling or a meaningful condensed view, not clipped controls.
- Package detail: identity, seven folders, actual file list with actions and access checks. Correspondence: form plus review history/status; show only permitted actions. Pencairan: package list with status/detail. Verify final UI against the client structure.
- All data views: loading, empty, error, success, disabled/unauthorized states; confirmation for destructive actions; distinguish unavailable feature from working action.

## Accessibility
Target WCAG 2.2 AA. Test contrast, keyboard focus, labels, accessible dialogs, table semantics, form errors and mobile zoom. Review screenshots at 1440, 1024 and 390px (proposed baselines) and real interactions. Never claim visual QA without actual browser evidence.

## Revisi daftar dan formulir

Semua daftar paket menampilkan nomor urut lintas halaman, identitas paket, jumlah dokumen, serta tindakan sesuai izin. Di Perencanaan, pencarian nama/kode, tahun, dan status diterapkan saat nilai berubah. Halaman Buat paket hanya menampilkan formulir. Tahun anggaran empat digit mengikuti tahun berjalan dan dapat diganti.

Folder paket menyediakan pemilih berkas langsung. Daftar surat menampilkan nomor urut, perihal, nomor surat, tujuan, status, waktu perubahan dan aksi Buka. Admin dapat memilih Edit untuk draf dan revisi. Hapus hanya tersedia bagi admin untuk draf yang belum pernah diajukan. Di Arsip, folder arsip admin, dokumen yang diarsipkan, dan surat final memiliki bagian tersendiri. Tabel Pengguna menampilkan nomor, nama, email, jabatan, peran akses, status dan aksi.
