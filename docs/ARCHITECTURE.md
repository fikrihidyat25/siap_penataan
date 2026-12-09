# Arsitektur MVP

Pemilik proyek menyetujui Next.js App Router, React, TypeScript, dan Tailwind CSS untuk MVP. Supabase menyediakan Auth, PostgreSQL, dan Storage. Gunakan shadcn/ui dan Lucide sesuai kebutuhan antarmuka. Ketentuan ini berlaku untuk P1 dan menjadi dasar fase berikutnya.

## Boundaries
- Supabase Auth menetapkan identitas pengguna. Kebijakan akses baris (RLS), hak akses PostgreSQL, dan kebijakan Storage membatasi operasi data di server. Validasi pada formulir membantu pengguna memperbaiki masukan. Untuk operasi tepercaya yang kelak memerlukan beberapa perubahan data sekaligus, validasi izin, status, dan konsistensi dalam transaksi di server.
- React page components render typed props, reusable components implement shared behavior, styles use tokens. Never implement authoritative permissions, transitions or signature status in UI.
- Private document storage behind authorization and short-lived authorized delivery as appropriate. Store document metadata and storage references in DB. No raw public Drive links for confidential content. Storage interface can accommodate local development and later approved Drive integration.
- Search authorized metadata using indexed queries and server-side pagination. No full-text indexing service until requirements and tradeoffs approved. Avoid N+1 queries and unnecessary fetching.
- Separate development/test/staging/production configuration and credentials. Use environment variables, example env without secrets, backups and monitored jobs where approved. Hosting and actual integration remain TBD.

Rute aplikasi berada di `app/`, komponen yang dipakai bersama di `components/`, akses dokumen di `lib/documents.ts`, dan klien Supabase di `lib/supabase/`. Versi skema dan kebijakan akses disimpan di `supabase/migrations/`. Uji fondasi berada di `tests/`.
