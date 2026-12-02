# BAB 2 — Prototyping NgekosAja.com

## Audit sebelum dan sesudah

| Fitur | Sebelum · Demo | Sesudah · Demo | Sebelum · Connected | Sesudah · Connected |
| --- | --- | --- | --- | --- |
| Onboarding | Not Implemented | Fully Implemented. Tiga layar secara berurutan, dengan status lokal dan tombol buka ulang. | Not Implemented | Fully Implemented. Pembukaan otomatis pada beranda anonim. |
| Sign In | Fully Implemented. Pemilihan identitas contoh. | Fully Implemented. Tampilan dan alur lama dipertahankan. | Fully Implemented. Email, kata sandi, verifikasi sesi, dan penjagaan rute. | Fully Implemented. HTTP Auth diuji dengan fixture. |
| Register | Fully Implemented. Profil simulasi dengan persetujuan dan validasi. | Fully Implemented. Registrasi memberi penanda bahwa profil dibuat sendiri. | Fully Implemented. Registrasi publik memberi hak calon penghuni. | Fully Implemented. Pilihan minat pemilik tetap memerlukan persetujuan. |
| Profile / My Account | Partially Implemented. Nama dan preferensi bisa diubah. Email, avatar inisial, peran dan logout tersedia, sementara kontak tidak dapat diedit. | Fully Implemented untuk lingkup Demo. Nama dan nomor kontak bisa diedit. Email dan peran mengikuti identitas yang aktif. | Fully Implemented untuk pengaturan akun. Nama, kontak, avatar inisial, email, hak akses, kata sandi, preferensi, dan logout sudah tersedia. | Fully Implemented untuk pengaturan akun. Akses ke informasi ketersediaan Hapus akun dan Feedback ditambahkan di profil. |
| Delete My Account | Not Implemented. Reset Demo bekerja untuk seluruh state. | Fully Implemented untuk profil baru yang dibuat sendiri dan tanpa keterkaitan bisnis. Akun contoh, profil lama tanpa penanda, dan akun dengan riwayat dilindungi. | Not Implemented. Skema dan izin belum mendukung penghapusan mandiri. | Partially Implemented. Pengguna dapat membuka penjelasan dan diarahkan ke administrator. Operasi mandiri **BLOCKED** hingga backend disetujui. |
| Feedback aplikasi | Not Implemented. Complaint mencatat perawatan fasilitas kos. | Fully Implemented. Feedback pengalaman aplikasi disimpan di browser. | Not Implemented. Belum ada penyimpanan feedback platform. | Partially Implemented. Menu memberi status ketersediaan. Pengiriman **BLOCKED** hingga backend disetujui. |

Audit memeriksa template Auth dan akun, handler formulir, state dan migrasi LocalStorage, guard peran, layanan Supabase, migrasi dan kebijakan RLS, serta suite browser. [Audit onboarding dan keputusan desain](../onboarding/ONBOARDING_DESIGN.md) · [Audit data dan rencana Connected](CONNECTED_ACCOUNT_PLAN.md).

## Desain dan perilaku

- Onboarding memakai foto proyek, Cormorant Garamond, Plus Jakarta Sans, dan palet krem-hijau. Layar kedua memberi label simulasi pembayaran. [Implementasi onboarding](../onboarding/ONBOARDING_IMPLEMENTATION.md).
- Tindakan akun memakai panel dan sidebar profil yang ada. Dialog memakai komponen modal, ikon, tombol, field, radius, dan warna yang sudah dipakai aplikasi. Gaya tambahan terbatas pada tindakan akun dan memakai token warna yang sama untuk keterbacaan.
- Penghapusan Demo memeriksa profil aktif dan riwayat. Pengguna membaca konsekuensi, dapat membatalkan, lalu mengetik **HAPUS**. Profil serta data pribadi Demo terkait dihapus dalam satu penyimpanan state dan sesi kembali ke pengunjung Demo. Halaman masuk memberi status keberhasilan setelah mutasi selesai. Data perjanjian, properti, kamar, tagihan, pembayaran, keluhan, dan percakapan yang terkait memblokir penghapusan.
- Feedback Demo menggunakan kategori, rating 1–5, judul, dan deskripsi. Form menolak input kosong atau di luar batas dan menampilkan pesan bila penyimpanan gagal. Konfirmasi “Feedback demo tersimpan di browser ini” menandakan penyimpanan lokal. Feedback dipisahkan dari Complaint dan disimpan bersama state Demo pada origin yang sama.
- Connected tetap memakai avatar inisial dan aturan edit profil yang ada. Dialog Hapus akun dan Feedback hanya menjelaskan ketersediaan. Rencana persetujuan meliputi verifikasi pemilik, autentikasi ulang, perlindungan relasi dan riwayat data, penyimpanan, dan kebijakan akses. [Rencana backend Connected](CONNECTED_ACCOUNT_PLAN.md).

## File

| Area | Lokasi |
| --- | --- |
| Onboarding yang sudah tersedia | `js/onboarding.js`, `css/onboarding.css`, `tests/onboarding_browser.py`, `tests/onboarding_screenshots.py`, `docs/onboarding/`, dan `screenshots/onboarding/` |
| Ditambah untuk akun | `js/account-actions.js`, `css/account-actions.css` |
| Diperbarui untuk akun | `index.html`, `js/accounts.js`, `js/storage.js`, `js/app.js`, `js/auth/pages.js`, `js/auth/events.js` |
| Pengujian dan tangkapan | `tests/account_support.py`, `tests/account_browser.py`, `tests/account_screenshots.py`, dan fixture bersama di `tests/onboarding_support.py` |
| Dokumentasi dan bukti | `README.md`, `docs/prototype/`, dan `screenshots/account/` |

## Pengujian Playwright

Pengujian menjalankan aplikasi lokal dengan Chromium dan fixture terisolasi. Status **BLOCKED** menandai operasi Connected yang memerlukan persetujuan backend. Pengujian Auth dan profil Connected yang sudah tersedia memakai SDK yang sama dengan aplikasi dan respons HTTP fixture.

| Skenario | Pemeriksaan | Hasil |
| --- | --- | --- |
| ONB-01–13 | Onboarding lengkap serta regresi kedua mode dan rute autentikasi. | PASS |
| AUTH-01 | Halaman masuk pada kedua mode. | PASS |
| AUTH-02 | Halaman daftar pada kedua mode. | PASS |
| AUTH-03 | Validasi pendaftaran dan pilihan peran. | PASS |
| AUTH-04 | Tautan silang Masuk dan Daftar. | PASS |
| AUTH-05 | Daftar, keluar, dan masuk kembali melalui Demo. | PASS |
| AUTH-06 | Masuk, keluar, dan daftar Connected dengan fixture. Hak calon penghuni dipertahankan ketika pemohon memilih minat pemilik. | PASS |
| PROF-01 | Buka Pengaturan profil lewat menu yang tersedia. | PASS |
| PROF-02 | Identitas, avatar, email, nomor kontak, dan hak akses. | PASS |
| PROF-03 | Edit nama dan kontak. | PASS |
| PROF-04 | Simpan dan tampilkan status berhasil pada kedua mode. | PASS |
| PROF-05 | Nama dan kontak tetap tersedia setelah reload. | PASS |
| PROF-06 | Form menolak perubahan hak akses dan penggantian target. Payload pembaruan Connected terbatas pada dua field profil. | PASS |
| DEL-01 | Buka Hapus akun saya. | PASS |
| DEL-02 | Penjelasan dan konfirmasi eksplisit. | PASS |
| DEL-03 | Batal mempertahankan profil dan mengembalikan fokus. | PASS |
| DEL-04 | Teks salah dan target yang diganti ditolak. | PASS |
| DEL-05 | Hapus profil Demo sementara dan tampilkan status. | PASS |
| DEL-06 | Sesi kembali ke pengunjung. Akun hilang dari daftar masuk setelah reload. | PASS |
| DEL-07 | Akun lain dan data bisnis tetap utuh. Akun bawaan dan profil dengan riwayat dilindungi. | PASS |
| DEL-08 | Aksi penghapusan Demo tidak memanggil Supabase. | PASS |
| FB-01 | Buka Feedback aplikasi. | PASS |
| FB-02 | Input kosong ditolak. | PASS |
| FB-03 | Pilih kategori. | PASS |
| FB-04 | Pilih rating. | PASS |
| FB-05 | Simpan feedback valid. | PASS |
| FB-06 | Tampilkan status lokal dan pindahkan fokus. | PASS |
| FB-07 | Verifikasi feedback dan pemiliknya setelah reload. | PASS |
| FB-08 | Error kuota browser mempertahankan catatan lama dan menampilkan kegagalan. | PASS |
| CON-01 | Dialog Connected menjelaskan status dan sesi fixture tetap aktif tanpa permintaan mutasi. | PASS |
| QA-DESKTOP, QA-TABLET, QA-MOBILE | Desktop 1440 × 900, tablet 768 × 1024, dan mobile 390 × 844. Periksa overflow, font, aset, dialog, keyboard, fokus, dan error browser. | PASS |
| Penghapusan dan pengiriman Connected | Operasi nyata membutuhkan persetujuan. | BLOCKED |
| Cloud aktual, browser selain Chromium, pembaca layar | Di luar eksekusi suite lokal. | NOT RUN |

## Regresi fitur lama

| Suite | Hasil | Cakupan |
| --- | --- | --- |
| `browser_check.py` | PASS · 11 kelompok | Beranda, katalog, detail, peran Demo, pembayaran simulasi, keluhan, chat, properti, kamar, Boost dan laporan. |
| `auth_browser.py` | PASS · 51 pemeriksaan | Sign In, Register, pemulihan, sesi, profil dan guard peran. |
| `backend_browser.py` | PASS · 30 pemeriksaan | Connected dengan fixture, termasuk detail kos dan dashboard tiga peran. |
| `phase4_browser.py` | PASS · 18 pemeriksaan | Realtime, media, chat dan perubahan sesi dengan fixture. |
| `payment_browser.py` | PASS · 21 pemeriksaan | Payment Simulator, Boost, pembatasan dan transaksi fixture. |
| `branding_browser.py` dan `visual_check.py` | PASS · 110 dan 360 pemeriksaan | Konten, rute dan viewport dari 320 sampai 1920 px. |
| `upgrade_check.py` | PASS · 5 pemeriksaan pada masing-masing dari dua mode akses | Identitas, favorit, chat dan laporan Demo lewat HTTP dan `file://`. |
| `test:frontend`, `test:backend`, `test:phase4`, `test:payment` | PASS · 60 skenario unit | Domain Demo dan kontrak data, realtime, dan simulator. |

## Screenshot aktual

Enam screenshot onboarding tersedia melalui [indeks bukti onboarding](../onboarding/TESTING.md#screenshot-untuk-bab-2--prototyping). Untuk akun, lebar desktop 1440 px dan mobile 390 px. Playwright memakai viewport 1440 × 900 dan 390 × 844. Halaman yang lebih panjang diambil utuh agar seluruh form terlihat, sedangkan dialog ditangkap pada tinggi viewport. Connected memakai identitas fixture. Form masuk dan daftar ditangkap dalam keadaan kosong.

| Layar atau status | Desktop | Mobile |
| --- | --- | --- |
| Sign In Demo | [PNG](../../screenshots/account/desktop/sign-in-demo.png) | [PNG](../../screenshots/account/mobile/sign-in-demo.png) |
| Register Demo | [PNG](../../screenshots/account/desktop/register-demo.png) | [PNG](../../screenshots/account/mobile/register-demo.png) |
| Sign In Connected | [PNG](../../screenshots/account/desktop/sign-in-connected.png) | [PNG](../../screenshots/account/mobile/sign-in-connected.png) |
| Register Connected | [PNG](../../screenshots/account/desktop/register-connected.png) | [PNG](../../screenshots/account/mobile/register-connected.png) |
| Pengaturan profil Demo | [PNG](../../screenshots/account/desktop/profile-demo.png) | [PNG](../../screenshots/account/mobile/profile-demo.png) |
| Profil Demo berhasil diperbarui | [PNG](../../screenshots/account/desktop/profile-demo-update-success.png) | [PNG](../../screenshots/account/mobile/profile-demo-update-success.png) |
| Profil Connected | [PNG](../../screenshots/account/desktop/profile.png) | [PNG](../../screenshots/account/mobile/profile.png) |
| Edit profil Connected | [PNG](../../screenshots/account/desktop/edit-profile.png) | [PNG](../../screenshots/account/mobile/edit-profile.png) |
| Profil Connected berhasil diperbarui | [PNG](../../screenshots/account/desktop/profile-update-success.png) | [PNG](../../screenshots/account/mobile/profile-update-success.png) |
| Hapus akun Demo, penjelasan | [PNG](../../screenshots/account/desktop/delete-account.png) | [PNG](../../screenshots/account/mobile/delete-account.png) |
| Hapus akun Demo, konfirmasi | [PNG](../../screenshots/account/desktop/delete-account-confirmation.png) | [PNG](../../screenshots/account/mobile/delete-account-confirmation.png) |
| Hapus akun Demo, berhasil | [PNG](../../screenshots/account/desktop/delete-account-success.png) | [PNG](../../screenshots/account/mobile/delete-account-success.png) |
| Form Feedback Demo | [PNG](../../screenshots/account/desktop/feedback-form.png) | [PNG](../../screenshots/account/mobile/feedback-form.png) |
| Feedback Demo terisi | [PNG](../../screenshots/account/desktop/feedback-filled.png) | [PNG](../../screenshots/account/mobile/feedback-filled.png) |
| Feedback Demo tersimpan | [PNG](../../screenshots/account/desktop/feedback-success.png) | [PNG](../../screenshots/account/mobile/feedback-success.png) |

## Menjalankan dan mengulang tangkapan

Jalankan `npm run dev` dari direktori proyek. Gunakan terminal kedua untuk menyiapkan Playwright sekali lalu menjalankan pengujian dan tangkapan.

```powershell
python -m pip install playwright
python -m playwright install chromium
python tests/onboarding_browser.py
python tests/account_browser.py
python tests/account_screenshots.py
```

Suite akun dapat menyimpan hasil JSON dengan opsi `--results PATH`. Skrip akun memakai `http://127.0.0.1:5500` atau origin lokal dari `NGEKOSAJA_TEST_ORIGIN`. Perintah tangkapan akun menulis ke `screenshots/account/`. Untuk memperbarui bukti onboarding secara sengaja, gunakan `python tests/onboarding_screenshots.py`.

## Checklist BAB 2

- [x] Tiga layar onboarding yang dapat didemonstrasikan dan dibuka ulang.
- [x] Sign In dan Register di kedua mode.
- [x] Profile / My Account dengan tampilan, pengeditan, simpan, dan logout.
- [x] Delete My Account pada profil Demo yang memenuhi syarat.
- [x] Feedback aplikasi dengan validasi dan penyimpanan Demo.
- [x] Playwright dan screenshot aktual desktop serta mobile untuk seluruh alur yang tersedia.
- [ ] Penghapusan mandiri dan pengiriman feedback Connected, menunggu persetujuan rancangan backend.
