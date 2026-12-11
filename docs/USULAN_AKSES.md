# Hak akses akun dan dokumen

Model P3 yang disetujui menggunakan dua peran operasional. Akun tersimpan di Supabase Auth. Tabel memberships mencatat status akses ruang kerja.

| Status | Dokumen | Akun |
| --- | --- | --- |
| Menunggu aktivasi atau nonaktif | Tidak dapat membuka ruang dokumen | Dapat masuk untuk memeriksa status |
| Pegawai aktif | Membaca dan mengunduh dokumen bersama serta dokumen privat miliknya. Mengunggah, mengedit judul/keterangan, mengarsipkan, dan menghapus berkas miliknya. Lampiran surat dan riwayat pengajuan dilindungi dari penghapusan. | Melihat status sendiri |
| Admin aktif | Hak pegawai aktif, serta mengedit judul/keterangan dan menghapus dokumen bersama yang diunggah pegawai lain, termasuk di Arsip. Perlindungan lampiran surat juga berlaku untuk admin. | Melihat direktori, mengaktifkan atau menonaktifkan pegawai, dan menjadikan pegawai aktif sebagai admin |

Berkas yang sudah ada sebelum P3 tetap privat sampai pemilik memilih **Bagikan**. Tautan unduhan yang sudah diterbitkan memiliki masa berlaku 60 detik. Perubahan status akses menghentikan permintaan baru.

## Mengaktifkan admin pertama di proyek pengembangan

1. Terapkan migrasi dokumen, kemudian migrasi akses pegawai dari folder `supabase/migrations` melalui SQL Editor proyek pengembangan.
2. Daftarkan akun melalui halaman masuk dan verifikasi email. Di Supabase Authentication → Users, cocokkan alamat email pemilik dengan ID pengguna.
3. Di SQL Editor, ganti penanda di bawah dengan ID yang sudah diverifikasi. Eksekusi oleh pengelola proyek. Hasil harus tepat satu baris.

```sql
update public.memberships m
set role = 'admin', status = 'active'
from auth.users u
where m.id = u.id and u.email_confirmed_at is not null
  and u.id = '<UUID akun admin terverifikasi>'::uuid
returning m.id, m.role, m.status;
```

4. Muat ulang aplikasi. Admin membuka **Pengguna** untuk mengaktifkan pegawai. Pendaftaran publik selalu menghasilkan akun pegawai menunggu aktivasi.
