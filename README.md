# 📍 Aplikasi Presensi Pegawai Pro V2

**Sistem Absensi Pegawai Modern Gratis Berbasis Google Sheets & Google Apps Script**

Aplikasi ini memudahkan kantor, sekolah, UMKM, maupun instansi untuk mencatat kehadiran pegawai menggunakan **GPS (Multi-Cabang)**, **Selfie Kamera**, **QR Code**, hingga **Mode Kios Kantor** (absen bersama di 1 perangkat tanpa HP pribadi). Semua data tersimpan otomatis di Google Sheets dan foto tersimpan di Google Drive milik Anda sendiri—**tanpa biaya sewa server/hosting bulanan**.

<div align="center">
  <img src="assets/report.png" width="45%" alt="Export report Absensi Pegawai">
  <img src="assets/multiloc.png" width="45%" alt="Multi lokasi Absensi Pegawai">
  <img src="assets/permits.png" width="45%" alt="izin Absensi Pegawai">
  <img src="assets/shift.png" width="45%" alt="Kelola shift Absensi Pegawai">
  <img src="assets/worktime.png" width="45%" alt="Jam Absensi Pegawai">
  <img src="assets/kiosk.png" width="45%" alt="Absensi Kios">
</div>


---

## 🙌 Dibangun Berdasarkan Request Viewer

Seluruh fitur baru di **Presensi Pegawai V2 (Part 2)** ini dibuat langsung berdasarkan masukan dan permintaan para viewer di kolom komentar. Terima kasih banyak untuk semua yang sudah ikut berkontribusi ide!

| Fitur (Segmen) | Peminta | Username |
|---|---|---|
| **1 — Export laporan PDF/Excel + rekap bulanan** | 8 orang | `@mc_silver_queen6450`, `@ruangbelajarzhian`, `@suospoll5002`, `@GrupIming-Iming`, `@RIKYROBIANSYAH`, `@IrwanSuleika`, `@doni-kei`, `@duaempat2933` |
| **2 — Multi-lokasi GPS** | 4 orang | `@allenelano5635`, `@kynrox_`, `@doni-kei`, `@diasnaufal8586` |
| **3 — Perbaiki izin / sakit / cuti** | 3 orang | `@lolamahero`, `@araskazia`, `@iwansafari999` |
| **4 — Setting jam + status + hari aktif/libur** | 2 orang | `@FebriDahri`, `@RIKYROBIANSYAH` |
| **5 — Multi-shift + lembur** | 2 orang | `@kalpataruyanotama2163`, `@GrupIming-Iming` |
| **6 — QR Code + mode kios** | 2 orang | `@amboappe8545`, `@ruangbelajarzhian` |

---

---

## 🆚 Apa yang Baru di V2 Dibanding V1?

Versi 2 hadir untuk menjawab kebutuhan nyata di lapangan yang belum ada di V1:

| Fitur | Presensi V1 | Presensi V2 |
|---|---|---|
| **Laporan & Export** | Hanya lihat log di layar / cetak sederhana | **Rekap Bulanan per Pegawai**, **Export PDF** (Kop Surat + Rekap + Log + Tanda Tangan), dan **Export Excel (`.xlsx` 3 Sheet)** |
| **Lokasi GPS Kantor** | Hanya 1 titik lokasi kantor | **Multi-Lokasi GPS** — bisa daftarkan banyak cabang/titik kantor dengan radius berbeda |
| **Izin / Sakit / Cuti** | Masih sering error saat pengajuan | **Diperbaiki & Lengkap** — pengajuan Sakit/Izin/Cuti + upload foto bukti ke Drive + menu Approval Admin (Setujui/Tolak) |
| **Jam Kerja & Hari Libur** | Belum ada jam baku & pengaturan hari | **Jam Masuk/Pulang + Toleransi Telat + Hari Aktif Kerja (Sen–Min) + Daftar Tanggal Merah/Libur** (bisa blokir absen saat libur atau catat hadir libur) |
| **Shift & Lembur** | Belum mendukung jadwal bergilir | **Multi-Shift** (assign per pegawai atau deteksi otomatis) + **Hitung Lembur Otomatis** saat absen keluar |
| **Absensi Tanpa HP Pribadi** | Wajib HP pribadi & selfie | **Absensi QR Code Dinamis** + **Mode Kios Kantor** (1 tablet/HP/laptop bersama di kantor dengan **Scan Kartu QR Pegawai** atau input **No HP & Password**) |
| **Folder Foto Google Drive** | Harus copy-paste ID Folder manual | **Otomatis** membuat folder `Presensi_App_Data` di Google Drive Anda |

---

## 🌟 Ringkasan 6 Fitur Unggulan V2

1. **📊 Export PDF/Excel + Rekap Bulanan Siap Serah ke Atasan**
   - Lihat rekap bulanan per pegawai langsung di aplikasi (Total Hadir, Tepat Waktu, Telat, Menit Telat, Sakit, Izin, Cuti, dan Total Lembur).
   - Export ke **PDF** lengkap dengan Kop Surat, logo instansi, rekap per pegawai, log harian, dan kolom tanda tangan pimpinan.
   - Export ke **Excel (`.xlsx`)** otomatis terbagi jadi 3 sheet rapi: `Rekap Bulanan`, `Log Harian`, dan `Izin & Cuti`.
2. **🌍 Multi-Lokasi GPS (Multi-Cabang)**
   - Cocok untuk perusahaan dengan lebih dari 1 cabang/lokasi kerja. Sistem otomatis mendeteksi jarak terdekat pegawai ke seluruh titik kantor yang didaftarkan.
3. **📝 Pengajuan Izin, Sakit, & Cuti + Approval Admin**
   - Pegawai cukup pilih jenis (`Sakit`, `Izin`, `Cuti`), tanggal, alasan, dan unggah foto surat dokter/bukti. Admin dapat menyetujui atau menolak dari tab **Izin**.
4. **📅 Setting Jam Kerja, Status Telat, Hari Aktif & Hari Libur**
   - Atur jam masuk/pulang utama, toleransi keterlambatan (menit), hari operasional kantor (`Sen`–`Min`), serta daftar tanggal merah/cuti bersama.
   - Admin bebas memilih: blokir absensi saat hari libur, atau tetap izinkan dengan status otomatis `Hadir (Libur)` tanpa dihitung terlambat.
5. **🔄 Multi-Shift & Perhitungan Lembur Otomatis**
   - Buat beberapa jadwal shift (misal Shift Pagi, Siang, Malam), tetapkan ke masing-masing pegawai atau biarkan deteksi otomatis. Lembur otomatis tercatat saat absen keluar melewati jam pulang shift.
6. **📱 Absensi QR Code + Mode Kios Kantor**
   - **Mode QR Admin**: Admin menampilkan QR dinamis (berubah otomatis tiap 2 menit) untuk discan pegawai.
   - **Mode Kios Kantor**: Cukup 1 perangkat bersama di pintu masuk kantor. Pegawai yang tidak membawa/punya HP pribadi cukup **scan Kartu QR Pegawai** (bisa dicetak dari menu Pegawai) atau ketik **No HP & Password** di layar kios. Keluar dari mode kios terkunci password admin.


## 🛠️ Panduan Setup dari Nol (Versi Orang Awam — Tanpa Coding)

Anda **tidak perlu paham coding** dan **tidak perlu beli hosting**. Cukup siapkan:
- Laptop/PC dan koneksi internet.
- 1 akun **Google / Gmail** (disarankan akun khusus kantor/admin).

Ikuti 4 langkah mudah di bawah ini secara berurutan:

---

### Langkah 1: Buat Database di Google Sheets

1. Buka [Google Sheets](https://sheets.google.com) lalu klik **Blank spreadsheet (Spreadsheet baru)**.
2. Beri nama file di pojok kiri atas, misalnya: `Database Presensi V2`.
3. Di bagian bawah layar, buat **4 tab (sheet)** dengan nama **persis** (perhatikan huruf besar/kecil):
   - `Users`
   - `Attendance`
   - `Permits`
   - `Settings`
4. Isi **Baris 1 (Header)** pada masing-masing sheet persis seperti tabel berikut:

#### A. Sheet `Users`
| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| `id_user` | `nama` | `jabatan` | `nomor_hp` | `role` | `password` | `shift` | `attendance_mode` |

Lalu isi **Baris 2** sebagai akun Admin pertama Anda (contoh):
| A | B | C | D | E | F | G | H |
|---|---|---|---|---|---|---|---|
| `1` | `Admin Utama` | `Administrator` | `0812345678` | `admin` | `admin123` | *(kosongkan)* | `normal` |

> **Penting:** Pastikan kolom **E** adalah `role` (`admin` atau `pegawai`) dan kolom **F** adalah `password`.

#### B. Sheet `Attendance`
Isi Baris 1 saja (baris 2 dst. akan terisi otomatis oleh aplikasi):
| A | B | C | D | E | F | G | H | I | J | K | L | M | N | O | P | Q |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `id_absen` | `id_user` | `tanggal` | `jam_masuk` | `jam_keluar` | `lat_in` | `lng_in` | `lat_out` | `lng_out` | `status` | `photoIn` | `photoOut` | `shift` | `lembur_menit` | `lembur_label` | `pulang_cepat_menit` | `pulang_cepat_label` |

#### C. Sheet `Permits`
Isi Baris 1 saja:
| A | B | C | D | E | F | G |
|---|---|---|---|---|---|---|
| `id_izin` | `id_user` | `tanggal` | `jenis` | `alasan` | `status_approval` | `lampiran` |

#### D. Sheet `Settings`
Isi Baris 1 sampai Baris 4:
| A | B |
|---|---|
| `key` | `value` |
| `office_lat` | `-6.200000` |
| `office_lng` | `106.816666` |
| `radius` | `100` |

> *Catatan: Koordinat di atas hanya nilai awal. Nanti Anda tinggal geser pin di peta langsung dari dalam aplikasi, tidak perlu edit manual di Sheets. Setting lainnya (jam kerja, shift, hari libur, kop surat, dll.) juga akan otomatis tersimpan di sheet ini.*

---

### Langkah 2: Pasang Kode ke Google Apps Script

1. Dari halaman Google Sheets tadi, klik menu di atas: **Extensions (Ekstensi) → Apps Script**.
2. Akan terbuka tab baru. Klik judul *Untitled project* di kiri atas, ganti menjadi `Aplikasi Presensi V2`.
3. Di panel kiri sudah ada file bernama **`Code.gs`**:
   - Hapus semua tulisan bawaan di dalam `Code.gs`.
   - Buka file [`Code.gs`](Code.gs) dari folder project ini, salin (*Copy*) seluruh isinya, lalu tempel (*Paste*) ke `Code.gs` di Apps Script.
4. Sekarang buat file tampilan HTML:
   - Klik ikon tanda **`+`** di sebelah tulisan *Files* (panel kiri) → pilih **HTML**.
   - Ketik nama persis: **`Index`** (huruf `I` besar, otomatis jadi `Index.html`), lalu tekan Enter.
   - Hapus semua tulisan bawaan di dalam `Index.html`.
   - Buka file [`Index.html`](Index.html) dari folder project ini, salin (*Copy*) seluruh isinya, lalu tempel (*Paste*) ke `Index.html` di Apps Script.
5. Klik ikon **Simpan (💾)** atau tekan `Ctrl + S`.

> **Info Folder Foto:** Anda **tidak perlu** setting ID Folder Google Drive. Saat pertama kali ada pegawai yang selfie atau upload surat izin, sistem otomatis membuat folder bernama **`Presensi_App_Data`** di Google Drive Anda.

---

### Langkah 3: Publikasikan Aplikasi (Deploy Web App)

1. Klik tombol biru **Deploy (Terapkan)** di pojok kanan atas → pilih **New deployment (Deployment baru)**.
2. Klik ikon gerigi ⚙️ di sebelah *Select type* → centang **Web app (Aplikasi web)**.
3. Isi pengaturan persis seperti ini:
   - **Description**: `Presensi V2`
   - **Execute as (Jalankan sebagai)**: **Me (Saya)** *(wajib akun Anda sendiri)*
   - **Who has access (Yang memiliki akses)**: **Anyone (Siapa saja)** *(agar pegawai bisa buka tanpa harus login Google)*
4. Klik tombol **Deploy**.
5. Akan muncul jendela izin akses (**Authorize access**) → klik **Review permissions** → pilih akun Google Anda.
6. Jika muncul layar peringatan *"Google hasn't verified this app"* (ini normal karena aplikasi buatan sendiri):
   - Klik tulisan kecil **Advanced (Lanjutan)** di kiri bawah.
   - Klik **Go to Aplikasi Presensi V2 (unsafe)**.
   - Klik **Allow (Izinkan)**.
7. Selesai! Akan muncul **Web app URL** (berakhiran `/exec`). **Copy link ini** — inilah alamat aplikasi presensi Anda yang bisa dibuka dari HP maupun laptop!

---

### Langkah 4: Pengaturan Awal Setelah Login

1. Buka **Web app URL** yang tadi Anda copy di browser HP/laptop.
2. Login memakai akun Admin yang dibuat di Langkah 1 (contoh: No HP `0812345678`, Password `admin123`).
3. Buka menu **Setting** (ikon gerigi di bawah):
   - **Titik Kantor & Radius**: Klik atau geser pin di peta ke lokasi kantor Anda, isi nama titik & radius (misal `100` meter). Jika punya beberapa cabang, klik **TAMBAH** untuk menambah titik lain, lalu klik **SIMPAN**.
   - **Identitas Kop Surat**: Isi nama instansi/perusahaan, unit, alamat, kota, kontak, dan upload logo (opsional) → klik **SIMPAN KOP SURAT**.
   - **Manajemen Jam Kerja, Hari Aktif, Libur, Shift & Lembur**:
     - Isi Jam Masuk Utama, Jam Pulang Utama, dan Toleransi Keterlambatan.
     - Tambah daftar shift bila ada jadwal bergilir.
     - Pilih **Hari Kerja Aktif** (misal `Sen`–`Jum` atau `Sen`–`Sab`), tentukan apakah absen diblokir saat libur, dan tambahkan **Daftar Hari Libur / Tanggal Merah**.
     - Aktifkan toggle **Fitur Lembur** atau **Mode QR Presensi** bila diperlukan.
     - Klik **SIMPAN JAM KERJA**.
4. Buka menu **Pegawai** → klik **+ Tambah** untuk mendaftarkan akun pegawai Anda.

---

### 🔄 Cara Update Jika Nanti Ada Perubahan Kode

Jika suatu saat Anda mengganti isi `Code.gs` atau `Index.html` di Apps Script:
1. Klik **Save (💾)**.
2. Klik **Deploy → Manage deployments (Kelola deployment)**.
3. Klik ikon **Pensil (Edit)** di pojok kanan atas.
4. Pada bagian **Version**, pilih **New version (Versi baru)**.
5. Klik **Deploy**. *(Link aplikasi Anda tidak akan berubah!)*

---

## 📖 Panduan Penggunaan Singkat

### Untuk Pegawai (Pakai HP Pribadi)
1. Buka link aplikasi di Chrome/Safari HP → login dengan **No HP** dan **Password**.
2. Izinkan akses **Lokasi (GPS)** dan **Kamera** saat diminta browser.
3. Pastikan status lokasi valid (di dalam radius kantor), lalu klik **ABSEN MASUK** (atau **ABSEN KELUAR** saat pulang) → ambil foto selfie (atau scan QR admin jika mode QR aktif).
4. Untuk mengajukan sakit/izin/cuti, klik tombol **IZIN / SAKIT**, isi form, lampirkan foto bukti, lalu klik **Kirim**.

### Untuk Admin (Rekap & Export Laporan)
1. Buka menu **Log** di navigasi bawah.
2. Pilih **Bulan** (dan **Shift** jika ingin memfilter shift tertentu).
3. Gunakan 3 tombol di kanan:
   - **Rekap**: melihat ringkasan kehadiran per pegawai langsung di layar.
   - **PDF**: mencetak / menyimpan PDF resmi lengkap dengan Kop Surat, Rekap Bulanan, Log Harian, dan blok tanda tangan.
   - **Excel**: mengunduh file `.xlsx` berisi 3 sheet (`Rekap Bulanan`, `Log Harian`, `Izin & Cuti`).

### Cara Pakai Mode Kios Kantor (1 Perangkat Bersama Tanpa HP Pribadi)
1. **Cetak Kartu QR Pegawai (opsional)**: Masuk ke menu **Pegawai** → klik ikon **QR** pada pegawai → klik **Cetak Kartu** (bisa dilaminating sebagai ID Card).
2. **Aktifkan Layar Kios**: Login Admin di tablet/HP/laptop kantor → buka menu **Setting** → klik tombol **Mode Kios Kantor**.
3. **Pegawai Absen**: Pilih **ABSEN MASUK** atau **ABSEN KELUAR**, lalu tinggal arahkan **Kartu QR Pegawai** ke kamera kios (atau pindah ke tab **No HP & Password** jika lupa bawa kartu).
4. **Keluar dari Mode Kios**: Klik **Keluar Kios** di kanan atas dan masukkan **Password Admin**.

---

## 📱 Opsional: Deploy Standalone Vercel/Netlify & Bungkus APK Android

- **Custom Domain / Hosting Sendiri (Vercel / Netlify)**: Folder [`frontend/`](frontend/) kini berisi **aplikasi penuh (standalone)** yang berjalan langsung di domain Vercel/Netlify Anda **tanpa redirect ke `script.google.com`**. Cukup pastikan `Code.gs` terbaru sudah di-deploy, isi URL `/exec` di [`frontend/config.js`](frontend/config.js), lalu deploy folder `frontend` ke Vercel/Netlify.
- **Jadi Aplikasi Android (APK)**: Jika ingin membungkus aplikasi ini ke Android via Kodular / App Inventor / Niotron, panduan lengkap perizinan kamera & GPS tersedia di [`APK_DEPLOYMENT.md`](APK_DEPLOYMENT.md).

---

## 🚨 Troubleshooting (Masalah Umum Pemula)

- **Gagal login meski No HP & Password benar**: Cek sheet `Users` — pastikan **Kolom D = `nomor_hp`**, **Kolom E = `role`**, dan **Kolom F = `password`**. Jika nomor HP diawali `0` dan angka `0`-nya hilang di Google Sheets, ketik tanda petik satu di depan (misal `'0812345678`) atau format kolom D menjadi *Plain Text*.
- **Peta tidak muncul / GPS terus invalid**: Pastikan koneksi internet stabil dan GPS HP dalam mode *Akurasi Tinggi (High Accuracy)*. Izinkan akses lokasi di pengaturan browser.
- **Pop-up PDF / Cetak Kartu tidak terbuka**: Browser memblokir pop-up. Klik ikon pop-up terblokir di address bar browser lalu pilih *Always allow*.
- **Perubahan kode tidak muncul di aplikasi**: Pastikan saat update Anda memilih **Manage deployments → Edit → New version** (bukan hanya klik Save).
