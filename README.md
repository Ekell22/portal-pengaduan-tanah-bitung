# Portal Pengaduan Tanah Kota Bitung

Aplikasi pelaporan lokasi pertanahan berbasis React + Vite, Leaflet/OpenStreetMap, Supabase, dan Vercel.

## Fitur

- Peta publik Kota Bitung dengan marker laporan dan warna berdasarkan status.
- Pengiriman laporan tanpa akun, dengan pemilihan koordinat langsung di peta.
- Form nama, nomor WhatsApp, kecamatan, alamat, kategori, judul, deskripsi, dan foto opsional.
- Nomor laporan otomatis untuk pelacakan status oleh warga.
- Login pegawai menggunakan Supabase Auth.
- Dashboard ringkasan, notifikasi laporan baru via Supabase Realtime, filter kecamatan/status, peta internal, dan detail laporan.
- Role `admin` dan `petugas`; admin dapat mengelola profil pegawai melalui Supabase.
- RLS membatasi data pribadi agar tidak dapat dibaca publik.

## 1. Persiapan Supabase

1. Buat project di https://supabase.com.
2. Buka **SQL Editor** lalu jalankan seluruh isi `supabase/schema.sql`.
3. Buka **Authentication → Providers → Email** dan aktifkan Email provider.
4. Untuk keamanan, nonaktifkan public sign-ups di Authentication settings. Akun pegawai dibuat oleh administrator melalui Authentication → Users → Add user.
5. Buat minimal satu user pegawai. Setelah dibuat, salin UUID user dari Authentication → Users.
6. Jalankan SQL berikut untuk menjadikan akun pertama sebagai admin:

```sql
update public.profiles
set role = 'admin', full_name = 'Administrator'
where id = 'UUID-AKUN-ANDA';
```

7. Pastikan bucket `report-photos` dibuat oleh script SQL dan berstatus private.
8. Ambil **Project URL** dan **anon/publishable key** dari Project Settings → API.

## 2. Jalankan di komputer

Pastikan Node.js 20 atau lebih baru sudah terpasang.

```bash
npm install
```

Salin `.env.example` menjadi `.env.local`, kemudian isi:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

Jalankan server pengembangan:

```bash
npm run dev
```

Buka URL yang ditampilkan Vite (umumnya http://localhost:5173).

Periksa build produksi:

```bash
npm run build
npm run preview
```

## 3. Deploy ke Vercel

1. Push folder proyek ini ke repository GitHub.
2. Di Vercel pilih **Add New → Project**, lalu import repository.
3. Framework preset: **Vite**. Build command `npm run build`; output directory `dist`.
4. Tambahkan environment variables `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` dengan nilai dari Supabase.
5. Deploy. File `vercel.json` sudah mengatur rewrite agar React Router bekerja saat halaman dibuka langsung.
6. Di Supabase → Authentication → URL Configuration, masukkan domain Vercel ke Site URL / Redirect URLs. Tambahkan juga `http://localhost:5173/**` untuk pengembangan lokal.

## 4. Role pegawai

- `admin`: akses dashboard, baca dan ubah laporan, serta mengelola profil pegawai melalui Supabase.
- `petugas`: akses dashboard, membaca laporan, dan memperbarui status/tanggapan.
- Pembuatan akun dilakukan oleh admin di Supabase Authentication. Trigger database otomatis membuat profil baru dengan role `petugas`. Ubah role menjadi `admin` hanya untuk akun yang dipercaya.

## 5. Alur laporan

1. Warga membuka halaman utama dan memilih **Buat laporan**.
2. Warga mengklik peta untuk memilih koordinat, kemudian melengkapi formulir.
3. Foto (jika ada) diunggah ke bucket privat. Laporan dikirim melalui RPC `submit_public_report`.
4. Data masuk ke tabel `reports`. Dashboard pegawai menerima event INSERT secara realtime.
5. Pegawai membuka detail, mengubah status, dan mengisi tanggapan.
6. Warga memasukkan nomor laporan di halaman **Cek laporan**. RPC `track_public_report` hanya mengembalikan informasi non-sensitif.

## 6. Catatan penting sebelum operasional

- Peta menggunakan tile standar OpenStreetMap. Tampilkan atribusi (sudah disertakan) dan patuhi kebijakan penggunaan tile: https://operations.osmfoundation.org/policies/tiles/ . Untuk penggunaan intensif/produksi, pertimbangkan penyedia tile yang memiliki SLA.
- Supabase Free memiliki batas kuota dan kebijakan jeda proyek tidak aktif. Periksa ketentuan terbaru sebelum digunakan sebagai layanan operasional kantor.
- Vercel Hobby ditujukan untuk penggunaan personal/nonkomersial. Pastikan paket dan ketentuan Vercel sesuai dengan penggunaan institusi.
- Form publik saat ini tidak menggunakan CAPTCHA/rate-limit. Sebelum dibuka untuk umum, tambahkan proteksi spam (mis. Cloudflare Turnstile + validasi server) dan pantau penggunaan Storage/database.
- Nomor laporan adalah token pelacakan. Jangan membagikannya kepada pihak lain. Untuk kebutuhan layanan resmi, pertimbangkan verifikasi tambahan saat pelacakan.
- Pastikan dasar hukum, persetujuan pemrosesan data, retensi, dan SOP tindak lanjut laporan ditetapkan oleh instansi. Data nama dan nomor WhatsApp merupakan data pribadi.
- Foto laporan hanya dapat dibaca pegawai terautentikasi melalui signed URL. Jangan ubah bucket menjadi public.
- Peta publik menampilkan titik koordinat persis dan judul laporan. Jika lokasi bidang atau laporan sensitif, lakukan generalisasi/geser koordinat publik sebelum operasional.

## Struktur folder

```text
src/
  components/MapView.jsx
  lib/constants.js
  lib/supabase.js
  App.jsx
  main.jsx
  styles.css
supabase/schema.sql
.env.example
vercel.json
```

## Plotting / digitasi bidang tanah dan GPS

Formulir laporan menyediakan tombol **Gunakan GPS saya** untuk meminta posisi perangkat melalui Geolocation API. Setelah izin lokasi diberikan, peta berpindah ke posisi GPS dan menampilkan lingkaran perkiraan akurasi. Warga kemudian menekan **Mulai digitasi** dan mengklik minimal tiga sudut bidang tanah. Tombol Undo menghapus titik terakhir; Hapus mengosongkan sketsa. Setelah minimal tiga titik dibuat, nonaktifkan mode digitasi untuk melihat poligon tertutup dan perkiraan luas.

Saat laporan dikirim, bentuk bidang disimpan sebagai GeoJSON `Polygon` pada kolom `reports.geometry` (JSONB). Peta publik dan peta pegawai menampilkan poligon sesuai warna status laporan. Koordinat pusat laporan menggunakan titik pertama poligon.

**Penting:** GPS hanya membantu menemukan posisi perangkat, bukan mengukur batas bidang secara otomatis. Titik sudut tetap dipilih warga secara manual. Luas merupakan estimasi dari koordinat yang digambar dan bukan hasil ukur kadastral atau bukti batas hak atas tanah. Geolocation memerlukan izin pengguna dan konteks aman HTTPS (localhost dapat digunakan saat pengembangan).

### Pembaruan database untuk fitur digitasi

Jika database Supabase sudah dibuat menggunakan versi schema sebelumnya, jalankan ulang file `supabase/schema.sql` yang terbaru di SQL Editor. Skrip menambahkan kolom `geometry` dan memperbarui RPC `submit_public_report` agar menerima GeoJSON poligon.
