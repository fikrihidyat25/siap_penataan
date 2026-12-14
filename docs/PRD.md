# PRD — Product requirements (draft)

## Purpose and scope
Internal DCKTR Kota Tangerang Selatan Bidang Penataan web app to centralize roughly 100 work packages, documents, correspondence, approval tracking and digital archives. Not a public marketing site or native mobile application.

## Client brief requirements
- R1: Beranda menampilkan jumlah paket dan kartu Perencanaan, Pelaksanaan, dan Pencairan. Kartu dan menu kiri membuka daftar tahap yang sama. APBD dan APBD-P merupakan submenu Pelaksanaan. Tautan antrean surat dan aktivitas membuka rincian pada halaman masing-masing.
- R2: Package list/detail and creation include name, fiscal year, code, work information, status and documents. Search by name/code; filter by fiscal year/status. Use server-side permissions.
- R3: Create the seven standard logical folders: Usulan, Data Survey, Dokumen, RAB, Gambar, RKS, EE. Upload, open/download and manage files subject to authority. Package folder completeness is a proposed feature; define the rule with owner before treating it as formal completion.
- R4: Paket dibuat satu kali di Perencanaan dengan pilihan awal APBD. Ketiga menu menampilkan paket dengan ID, folder, dan surat yang sama. Di Pelaksanaan, APBD mencakup paket biasa dan paket lama tanpa sumber anggaran, sedangkan APBD-P memuat paket yang dipilih sebagai APBD-P. Pencairan menampilkan status pengajuan dari surat terkait. Jenis dokumen wajib menunggu SOP.
- R5: Correspondence has drafts, number, subject, recipient, related package and attachments; submit, review, return for revision, approve, sign and archive. Exact numbering/SOP unresolved.
- R6: Akun admin dan pegawai tersedia. Alur surat yang dipilih pemilik melibatkan Penyedia Jasa, Konsultan Pengawas, Pelaksana Teknis, Tim Teknis Kegiatan, PPTK, dan PPK. Admin aktif mengelola paket, folder, dokumen, surat dan pengguna. Admin mengajukan surat atas nama Penyedia Jasa. Pegawai aktif dapat membaca dan mengunduh berkas sesuai akses. Pemeriksaan, revisi berupa catatan dan persetujuan mengikuti penugasan per paket untuk kedua peran.
- R7: Track action history and document verification by QR after approved finalization. QR is not a certified signature. Public verification exposure and official signature service require approval.

## Additional proposals
Global filename/metadata search across authorized packages; do not promise full-content search/OCR until agreed. Responsive web, accessible UI, audit trail, archive immutability and test coverage. Google Drive integration without migration is a possible approach, not an approved implementation.

## Acceptance
Each feature must trace to R1–R7 or an explicitly approved proposal. Test with synthetic data, permission enforcement and actual persistence. Do not ship fake buttons or count displays. Do not invent missing client business rules.

## Decisions to confirm
Official app name/branding, unique package code rules, detailed permission matrix, required disbursement documents, letter numbering and revision/SOP, Drive structure and access, search scope, certified signature service, public verification fields, hosting and retention/backup.

Source: client brief pages 3–16, 17–18. The mockups are illustrative, not final visual requirements.
