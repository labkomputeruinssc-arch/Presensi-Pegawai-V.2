# Frontend Deployment Template

Template ini adalah launcher static untuk aplikasi Google Apps Script. Backend tetap berjalan di Google Apps Script karena `Index.html` utama memakai `google.script.run`.

## Setup

1. Copy `config.example.js` menjadi `config.js`.
2. Isi `window.PRESENSI_GAS_URL` dengan URL Web App Apps Script yang berakhiran `/exec`.
3. Deploy folder `frontend` ke Vercel atau Netlify.

## Vercel

Set Root Directory ke `frontend`, Framework Preset `Other`, lalu deploy.

## Netlify

Set Publish directory ke `frontend` atau deploy folder ini sebagai static site.

## Catatan kamera dan GPS

Launcher membuka URL Apps Script di tab yang sama, bukan iframe. Ini menjaga permission kamera/GPS dan kompatibilitas `google.script.run`.
