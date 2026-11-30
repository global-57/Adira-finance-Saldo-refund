# Pengembalian Dana Pelanggan

Situs statis (HTML, CSS, JavaScript) dengan Supabase untuk daftar/login dan database.
Tidak ada proses build, jadi bisa langsung di-deploy ke Vercel.

Fitur: daftar dan masuk dengan email, formulir pengajuan (bank, SeaBank, dan e-wallet),
riwayat pengajuan milik pelanggan, serta dashboard admin (statistik, pencarian, filter,
ubah status, hapus, unduh CSV).

## 1. Siapkan Supabase
1. Buat proyek di https://supabase.com.
2. Buka **SQL Editor**, tempel isi `supabase.sql`, lalu **Run**.
3. Buka **Project Settings > API**, salin **Project URL** dan **anon public key**.
4. Isi keduanya di `config.js`. Jangan pakai `service_role` key.

## 2. Atur autentikasi
Di **Authentication > Providers > Email**, tentukan apakah pendaftaran perlu konfirmasi email.
Untuk produksi sebaiknya tetap aktif. Setelah deploy, isi **Authentication > URL Configuration**:
- **Site URL**: alamat Vercel Anda, misalnya `https://nama-proyek.vercel.app`
- **Redirect URLs**: alamat yang sama

Email bawaan Supabase dibatasi jumlah kirimnya. Untuk pelanggan banyak, hubungkan SMTP sendiri.

## 3. Upload ke GitHub
```bash
git init
git add .
git commit -m "Aplikasi pengembalian dana"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main
```

## 4. Deploy ke Vercel
1. Di https://vercel.com pilih **Add New > Project**, lalu impor repo GitHub tadi.
2. **Framework Preset**: Other. Kosongkan Build Command dan Output Directory.
3. Klik **Deploy**.

## 5. Jadikan akun Anda admin
Daftar dulu lewat aplikasi, lalu jalankan di SQL Editor (ganti emailnya):
```sql
update public.profiles set is_admin = true
  where id = (select id from auth.users where email = 'email-anda@contoh.com');
```
Muat ulang aplikasi. Tab **Dashboard admin** akan muncul.

## Uji di komputer sendiri
```bash
npx serve .
```

## Catatan keamanan
- Akses data dijaga oleh aturan RLS di database, bukan oleh tampilan. Pelanggan hanya bisa
  membuat dan membaca pengajuannya sendiri, dan tidak bisa mengubah status atau peran.
- Aplikasi hanya mencatat pengajuan. Pengiriman dana tetap dilakukan manual atau lewat sistem pembayaran lain.
- Nomor rekening tersimpan sebagai teks biasa di database. Pertimbangkan kebijakan privasi
  dan kepatuhan data pribadi (UU PDP) sebelum dipakai untuk pelanggan nyata.
