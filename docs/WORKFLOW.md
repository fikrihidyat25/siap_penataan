# WORKFLOW — Business rules draft

## Packages
Hanya admin aktif yang dapat membuat paket di Perencanaan. Pilihan awal sumber anggaran adalah APBD. Petugas dapat memilih APBD-P untuk paket yang dibiayai anggaran perubahan. Di Pelaksanaan, tab APBD memuat paket APBD serta paket lama yang sumber anggarannya masih kosong. Tab APBD-P memuat paket dengan sumber APBD-P. Paket yang sama langsung tersedia di Pencairan dengan status awal “Belum ada pengajuan” sampai surat pengajuan tersedia. Semua menu memakai ID paket, folder, berkas dan surat yang sama.

## Correspondence
Keputusan pemilik: seluruh surat mengikuti alur Penyedia Jasa → Konsultan Pengawas → Pelaksana Teknis → Tim Teknis Kegiatan → PPTK → PPK, menggantikan alur Kasi dan Kabid pada rancangan awal. PPTK dan PPK sama-sama memberikan persetujuan internal, dan QR digunakan untuk verifikasi dokumen. Penugasan akun pada setiap tahap, pengembalian revisi, dan penomoran masih perlu dirinci. QR bukan tanda tangan elektronik tersertifikasi.

Validate every transition against role, current state and record access on server. Use transactions/concurrency checks so duplicate clicks or concurrent approvals cannot bypass a stage. Preserve review/revision history. Final records are immutable under normal edit operations; corrections follow approved SOP. Display actor, date, state and relevant notes to authorized roles.

### Alur TTD / Persetujuan Dokumen dari arahan humas

Pada gambar yang disampaikan pemilik, panah dibaca dari bawah ke atas:

Penyedia Jasa → Konsultan Pengawas (laporan progres pekerjaan) → Pelaksana Teknis → Tim Teknis Kegiatan → PPTK (Pak Hanawi pada gambar) → PPK (Pak Hafiz pada gambar).

Pemilik menyetujui alur ini untuk seluruh surat serta tanda tangan PPTK dan PPK. Tindakan empat tahap awal dan tujuan pengembalian revisi masih perlu dirinci. Nama pada gambar adalah rujukan pemangku jabatan; kewenangan aplikasi mengikuti penugasan peran sesuai SOP.

## QR and storage
Implementasi pengembangan menggunakan penugasan satu peran surat per akun per paket oleh admin. Admin mengajukan draf atas nama Penyedia Jasa; tiga pemeriksa berikutnya meneruskan atau meminta revisi. Revisi kembali ke antrean admin dan memulai pemeriksaan dari awal. Setiap pengajuan menyimpan salinan isi dan referensi lampiran. PPTK dan PPK mencatat persetujuan internal pada versi yang sama dari isi surat. Surat final terkunci dan mendapatkan token verifikasi acak. Pemeriksa QR harus login dengan akun aktif; yang ditampilkan nomor, perihal, kode paket dan waktu finalisasi. PDF dapat diunduh oleh pihak dengan akses surat. Ini merupakan aturan kerja implementasi untuk diuji dengan SOP instansi.

QR can link to a scoped verification record after finalization. Never represent QR alone as certified TTE. Do not expose original sensitive documents from public verification. Keep Drive integration read-only or otherwise limited until approved; no migration/deletion of existing files. Actual verification fields, certified TTE provider, and production permissions are unresolved.

Surat baru dimulai dengan unggah PDF yang sudah jadi. Admin mengisi paket, jenis surat, nomor, tujuan dan perihal. Revisi dapat mengganti PDF sebelum pengajuan ulang. Berkas asli dapat diunduh. Untuk surat unggahan, PDF final menambahkan lembar persetujuan ber-QR setelah halaman asli.
