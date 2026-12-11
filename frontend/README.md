# Frontend Standalone Deployment (Vercel / Netlify)

Folder `frontend/` kini berisi **aplikasi penuh** (`index.html`), bukan sekadar halaman redirect. Aplikasi berjalan langsung di domain Vercel / Netlify Anda sendiri **tanpa redirect ke alamat `script.google.com`**, sementara Google Apps Script (`Code.gs`) bekerja murni sebagai backend API melalui `doPost(e)` dan `gas-bridge.js`.

## Cara Setup

1. **Pastikan `Code.gs` terbaru sudah di-deploy di Google Apps Script**:
   - Copy-paste `Code.gs` terbaru (yang sudah memiliki fungsi `doPost(e)`) ke Apps Script.
   - Klik **Deploy → Manage deployments → Edit → Version: New version → Deploy** (akses: **Anyone**).
   - Salin **Web app URL** yang berakhiran `/exec`.
2. **Atur URL Backend**:
   - Buka `frontend/config.js` (atau copy dari `config.example.js`).
   - Isi `window.PRESENSI_GAS_URL` dengan URL `/exec` Apps Script Anda.
3. **Deploy folder `frontend` ke Vercel atau Netlify**:
   - **Vercel**: Set **Root Directory** ke `frontend`, **Framework Preset** ke `Other`, lalu Deploy.
   - **Netlify**: Set **Publish directory** ke `frontend`, lalu Deploy.

## Keunggulan Mode Standalone

- URL tetap bersih di domain Vercel/Netlify/custom domain Anda (tidak pindah ke `script.google.com`).
- Akses **Kamera (Selfie & QR Scanner)**, **GPS**, **Mode Kios**, **Export PDF**, dan **Export Excel** berjalan native di halaman HTTPS domain Anda tanpa batasan iframe sandbox Apps Script.
