# Pengujian dan Screenshot Onboarding

## Menjalankan aplikasi dan Playwright

Jalankan server dari direktori proyek dan biarkan terminal tersebut terbuka.

```powershell
npm run dev
```

Pada terminal kedua, siapkan Playwright Python dan Chromium sekali, lalu jalankan suite onboarding dan skrip tangkapan.

```powershell
python -m pip install playwright
python -m playwright install chromium
python tests/onboarding_browser.py
python tests/onboarding_screenshots.py
```

Skrip memakai `http://127.0.0.1:5500` secara default. Untuk server lokal lain, atur `NGEKOSAJA_TEST_ORIGIN`. Tambahkan `--results PATH` pada perintah suite untuk menyimpan hasil JSON. Setiap kasus membuat browser context baru. Supabase dijawab oleh fixture HTTP dan permintaan eksternal lain diblokir. Tidak diperlukan akun untuk mengulang pengujian atau menghasilkan screenshot.

## Hasil aktual Playwright

Pengujian dijalankan pada aplikasi lokal menggunakan Playwright Python 1.65.3 dan Chromium 159.

| ID | Skenario | Hasil |
| --- | --- | --- |
| ONB-01 | Kunjungan pertama menampilkan layar Marketplace dengan fokus pada judul. | PASS |
| ONB-02 | Selanjutnya berpindah ke pembayaran simulasi lalu pengelolaan kos. | PASS |
| ONB-03 | Kembali berpindah dari layar ketiga ke kedua dan pertama. | PASS |
| ONB-04 | Lewati menutup dialog dan menyimpan keputusan. Navigasi dan kunjungan ulang tetap berfungsi. | PASS |
| ONB-05 | Mulai menutup dialog dan beranda dapat digunakan. | PASS |
| ONB-06 | Reload dan tab baru dalam profil yang sama mempertahankan status selesai. | PASS |
| ONB-07 | Footer membuka pengenalan kembali dari layar pertama. Fokus kembali ke tombol pembuka. | PASS |
| ONB-08 | Ketiga layar, aset, font, dan tombol muat pada desktop 1440 × 900. | PASS |
| ONB-09 | Ketiga layar, aset, font, dan tombol muat pada mobile 390 × 844. | PASS |
| ONB-10 | Ketiga layar, aset, font, dan tombol muat pada tablet 768 × 1024. | PASS |
| ONB-11 | Login, daftar, rute pemilik yang dilindungi, dan callback Auth mempertahankan perilaku awal. | PASS |
| ONB-12 | Demo tidak menghubungi Supabase. Connected memakai sesi fixture. Selain key onboarding, penyimpanan dan identitas tetap sama saat tur dibuka dan diselesaikan. | PASS |
| ONB-13 | Klik, Tab, Shift+Tab, Enter, panah, Escape, fokus, reduced motion, perubahan rute, dan pemuatan aset berfungsi tanpa error browser. | PASS |

## Regresi fitur yang sudah ada

| Suite | Hasil aktual | Cakupan |
| --- | --- | --- |
| `python tests/browser_check.py` | PASS · 11 kelompok | Beranda, marketplace, detail, galeri, dashboard, peralihan peran, properti, kamar, chat, keluhan, pembayaran simulasi, Promosi, dan layout mobile. |
| `python tests/auth_browser.py` | PASS · 51 pemeriksaan | Masuk, daftar, pemulihan, profil, sesi, navigasi dan route guard dengan fixture HTTP. |
| `python tests/backend_browser.py` | PASS · 30 pemeriksaan | Katalog, detail, workspace pemilik, penghuni dan administrator, alur operasional serta error state dengan fixture HTTP. |
| `python tests/phase4_browser.py` | PASS · 18 pemeriksaan | Realtime, media, chat, pergantian akun, cleanup dan reconnect dengan fixture. |
| `python tests/payment_browser.py` | PASS · 21 pemeriksaan | Payment Simulator sewa, bukti bayar, kegagalan, Boost Listing dan pembatasan akses dengan fixture. |
| `python tests/branding_browser.py` | PASS · 110 pemeriksaan rute dan viewport | Konten publik, peran Demo, label simulator, desktop dan mobile. |
| `python tests/visual_check.py` | PASS · 360 pemeriksaan rute dan viewport | Delapan lebar layar dari 320 sampai 1920 px tanpa error JavaScript atau aset. |
| `python tests/upgrade_check.py` | PASS · 5 pemeriksaan di masing-masing dari dua mode akses | Demo lewat HTTP dan `file://`, mencakup identitas, favorit, chat, persistensi, laporan dan CSV. |
| `npm run test:frontend` | PASS · 30 skenario | Logika bisnis, penyimpanan Demo, peran, dan simulasi. |
| `node --test tests/backend-core.test.mjs tests/live-core.test.mjs tests/payment-edge.test.mjs` | PASS · 30 skenario | Integrasi data, pengelolaan langganan dan kontrak simulator. |

Hasil regresi sementara disimpan di direktori sementara agar bukti historis repository tetap tersedia.

## Screenshot untuk BAB 2 — Prototyping

Skrip menyimpan PNG viewport penuh setelah font, gambar, dan transisi selesai. Setiap ukuran menggunakan context anonim yang terisolasi. Nominal dan data operasional pada pratinjau sepenuhnya ilustratif.

| Layar | Desktop 1440 × 900 | Mobile 390 × 844 |
| --- | --- | --- |
| 1. Marketplace | [PNG desktop 01](../../screenshots/onboarding/desktop/onboarding-screen-01.png) | [PNG mobile 01](../../screenshots/onboarding/mobile/onboarding-screen-01.png) |
| 2. Pembayaran sewa | [PNG desktop 02](../../screenshots/onboarding/desktop/onboarding-screen-02.png) | [PNG mobile 02](../../screenshots/onboarding/mobile/onboarding-screen-02.png) |
| 3. Pengelolaan kos | [PNG desktop 03](../../screenshots/onboarding/desktop/onboarding-screen-03.png) | [PNG mobile 03](../../screenshots/onboarding/mobile/onboarding-screen-03.png) |

## Batas pengujian

Supabase Cloud, akun sungguhan, dan transaksi keuangan sungguhan berstatus **NOT RUN**. Sesi Connected, Realtime, dan layanan simulator menggunakan fixture. Pengujian otomatis memakai Chromium dan mencakup fokus, keyboard, dan peran semantik dialog. Browser lain serta pembaca layar fisik berstatus **NOT RUN**.

Tiga layar berurutan memenuhi rentang tiga sampai lima layar pada BAB 2. Bukti ini mendokumentasikan prototipe yang dijalankan langsung, dengan navigasi, penyimpanan status, akses ulang, dan desain responsif.
