# Tutorial APK Presensi dengan Kodular

Panduan ini dibuat untuk tutorial YouTube berbasis gratis, no-code, dan low-code. Aplikasi presensi tetap berjalan di Google Apps Script, sedangkan Kodular digunakan sebagai pembungkus WebView menjadi APK.

> Catatan penting: kemampuan kamera, GPS, dan upload file bergantung pada komponen WebView serta versi Android. Selalu uji APK hasil build di HP Android nyata.

## Hasil akhir

APK dapat membuka aplikasi presensi dengan login, GPS, kamera selfie, scan QR, upload lampiran izin, dan upload logo kop surat.

## Yang dibutuhkan

- Akun Google gratis
- Akun Kodular Creator gratis
- Google Apps Script Web App yang sudah dideploy
- HP Android untuk pengujian
- Koneksi internet

Tidak perlu Android Studio, server VPS, atau coding Kotlin.

## 1. Siapkan URL Web App

1. Buka project Google Apps Script.
2. Klik `Deploy` lalu `New deployment`.
3. Pilih tipe `Web app`.
4. Pilih `Execute as: Me`.
5. Pilih `Who has access: Anyone`.
6. Klik `Deploy` dan salin URL yang berakhiran `/exec`.

Contoh:

`https://script.google.com/macros/s/DEPLOYMENT_ID/exec`

Gunakan URL `/exec`, bukan URL `/dev` dan bukan URL editor Apps Script.

## 2. Buat project Kodular

1. Buka `creator.kodular.io`.
2. Login dengan akun Google.
3. Klik `Create Project`.
4. Beri nama project, misalnya `PresensiPegawai`.
5. Buka `Screen1`.

## 3. Tambahkan komponen Designer

Tambahkan:

- `WebViewer`, beri nama `WebViewer1`
- `Notifier`, beri nama `Notifier1`

Atur `Screen1`:

- `Scrollable`: `false`
- `Sizing`: `Responsive`
- `Title`: `Presensi Pegawai`
- Orientasi: `Portrait` atau `Unspecified`

Atur `WebViewer1` jika property tersedia:

- `Width`: `Fill parent`
- `Height`: `Fill parent`
- `JavaScript Enabled`: aktif
- `Enable Cookies`: aktif
- `Follow Links`: aktif
- `Home URL`: URL Web App `/exec`
- `Zoom Enabled`: nonaktif atau sesuai kebutuhan

Nama property dapat berbeda pada versi Kodular. Pastikan JavaScript, cookies/DOM storage, geolocation, kamera, dan file chooser didukung.

## 4. Buat blok permission

Permission harus diminta saat runtime. Menambahkan permission pada project saja belum cukup.

Alur blok yang disarankan:

`Screen1.Initialize -> Ask CAMERA -> Ask FINE_LOCATION -> Ask COARSE_LOCATION -> Load URL`

Gunakan `AskForPermission` dengan teks berikut:

- `android.permission.CAMERA`
- `android.permission.ACCESS_FINE_LOCATION`
- `android.permission.ACCESS_COARSE_LOCATION`

Jika tersedia event permission, minta permission berikutnya dari event tersebut. Jangan meminta semua permission secara bersamaan karena beberapa perangkat hanya menampilkan satu dialog pada satu waktu.

Setelah permission selesai, isi `WebViewer1.HomeUrl` atau panggil method `GoToUrl` dengan URL Apps Script.

## 5. WebViewer bawaan atau extension

### WebViewer bawaan Kodular

Gunakan untuk demo awal. Halaman dan GPS mungkin berjalan, tetapi kamera, popup kamera, dan upload file dapat berbeda pada setiap perangkat.

### Custom WebView extension

Jika WebViewer bawaan gagal, gunakan extension yang mendukung permission request dan file chooser. Salah satu nama yang dapat diteliti adalah `CustomWebView by vknow360`, tetapi cek dokumentasi dan versi file `.aix` yang digunakan karena property dan blok dapat berubah.

Cari dukungan untuk:

- JavaScript
- DOM storage atau local storage
- Camera permission
- Geolocation permission
- `VIDEO_CAPTURE`
- `GEOLOCATION`
- File chooser atau upload file

Import file `.aix` melalui menu `Extensions` di Kodular. Ikuti nama blok dari dokumentasi extension yang dipilih. Jangan menganggap nama blok dari extension lain pasti sama.

`AUDIO_CAPTURE` tidak diperlukan karena aplikasi tidak merekam suara.

## 6. Atur URL Web App

Masukkan URL berikut ke property atau blok WebView:

`https://script.google.com/macros/s/DEPLOYMENT_ID/exec`

Pastikan:

- URL memakai HTTPS.
- URL berakhiran `/exec`.
- Web App Apps Script sudah dapat dibuka di browser biasa.
- Deployment Apps Script menggunakan versi terbaru.

## 7. Tes sebelum build

Gunakan `Kodular Companion` untuk tes cepat, lalu tes ulang APK hasil build.

Checklist:

- Buka aplikasi di HP Android nyata.
- Izinkan kamera.
- Izinkan lokasi.
- Aktifkan GPS perangkat.
- Login sebagai pegawai.
- Pastikan indikator berubah menjadi `LOKASI VALID`.
- Uji `ABSEN MASUK` dengan kamera selfie.
- Uji `ABSEN KELUAR`.
- Aktifkan dan uji scan QR.
- Ajukan izin dengan upload lampiran.
- Login sebagai admin.
- Upload logo kop surat.
- Jalankan export absensi dan cek logo.

## 8. Build APK gratis

1. Klik menu `Build` di Kodular.
2. Pilih `Android App (.apk)`.
3. Tunggu proses build selesai.
4. Download APK.
5. Install APK pada HP pengujian.
6. Izinkan instalasi dari sumber yang diminta Android.
7. Ulangi tes kamera, GPS, QR, dan upload file.

Untuk pemakaian internal sekolah, APK dapat dibagikan langsung. Publikasi ke Play Store memerlukan proses signing, kebijakan privasi, dan persyaratan Play Console.

## Troubleshooting

### Kamera tidak terbuka

- Buka Android Settings -> Apps -> Presensi -> Permissions.
- Izinkan Camera.
- Pastikan WebView meneruskan `VIDEO_CAPTURE`.
- Pastikan URL Apps Script menggunakan HTTPS.
- Coba APK hasil build, bukan hanya Companion.
- Jika WebViewer bawaan gagal, gunakan Custom WebView extension.

### GPS selalu tidak valid

- Aktifkan Location perangkat.
- Pilih precise location jika tersedia.
- Izinkan `ACCESS_FINE_LOCATION`.
- Pastikan geolocation WebView aktif.
- Uji di luar ruangan.
- Pastikan titik dan radius kantor benar.

### File picker tidak muncul

- Pastikan file chooser/upload didukung WebView.
- Uji input lampiran izin dan upload logo secara terpisah.
- Gunakan extension yang mendukung file chooser jika WebViewer bawaan gagal.

### Login kembali ke halaman awal

- Aktifkan cookies dan DOM storage.
- Jangan hapus data WebView saat Screen dibuka.
- Gunakan URL `/exec`, bukan `/dev`.
- Pastikan deployment Apps Script terbaru sudah dipublikasikan.

## Urutan video YouTube

1. Tunjukkan Web App Apps Script yang sudah berjalan.
2. Copy URL `/exec`.
3. Buat project Kodular.
4. Tambahkan WebViewer dan atur property yang tersedia.
5. Buat blok permission kamera dan GPS.
6. Masukkan URL Web App.
7. Tes dengan Companion.
8. Build APK.
9. Tes APK di HP nyata.
10. Tunjukkan selfie, GPS, QR, izin, dan export.

Setelah mengubah `Code.gs` atau `Index.html`, deploy ulang Apps Script dan gunakan URL `/exec` yang sama.
