# Desain Onboarding NgekosAja.com

## Hasil audit sebelum implementasi

Audit mencakup entry point `index.html`, hash router di `js/app.js`, shell dan UI di `js/shell.js` dan `js/ui.js`, Auth dan route guard di `js/auth/`, integrasi Connected di `js/backend/`, serta penyimpanan Demo dan sesi Auth. Audit juga mencakup CSS global dan responsif, foto, logo, font lokal, panduan produk, dan suite Playwright di `tests/`.

| Layar atau alur | Temuan sebelum implementasi |
| --- | --- |
| Homepage | Beranda sudah menyediakan pencarian, rekomendasi, navigasi, dan pintu masuk ke fitur. Bagian-bagiannya tampil dalam satu halaman. |
| Landing page | Hero dan bagian pemasaran di beranda memperkenalkan manfaat aplikasi melalui komposisi editorial dan ajakan bertindak. |
| Onboarding | Belum ada tur kunjungan pertama dengan langkah berurutan, tombol untuk melewati atau menyelesaikan tur, maupun penyimpanan progres penyelesaian. |
| Authentication screen | Halaman masuk, daftar, verifikasi, dan pemulihan sudah menangani identitas dan sesi pengguna. |
| Panduan Demo Produk | Dialog yang dibuka dari menu berisi tautan ke skenario praktik. Memilih langkah dapat mengganti peran Demo dan membuka halaman fitur. |

Rujukan audit. [Panduan Demo Produk](../DEMO_GUIDE.md) · [Arsitektur Auth](../auth/AUTH_ARCHITECTURE.md) · [Navigasi Auth](../auth/NAVIGATION.md).

## Sistem desain yang dipakai

- Warna memakai token `--forest`, `--primary`, `--sage`, `--mint`, `--cream`, dan `--border` dari CSS utama. Latar krem dan hijau lembut mengikuti palet beranda.
- Judul memakai Cormorant Garamond lokal dengan alias `Editorial`. Isi dan kontrol memakai Plus Jakarta Sans lokal dengan alias `Jakarta`. Judul memakai bobot 600, jarak huruf rapat, dan ukuran fluida. Isi memakai ukuran 14–17 px dengan tinggi baris 1,65.
- Tombol memakai kelas `.btn-primary`, `.btn-outline`, dan `.text-btn`. Bingkai dan pratinjau mengambil radius, border, dan bayangan dari token yang sudah ada. Logo menggunakan aset dan gaya wordmark yang sama, sementara ikon memakai `NK.icon()`.
- Komposisi dua kolom mengikuti pasangan teks dan foto pada hero. Di lebar hingga 760 px, visual berada di atas teks dan kontrol tetap di bagian bawah. Spasi yang fluida memberi ruang untuk headline, deskripsi, dan target sentuh tombol minimal 44 px.
- Dialog mengikuti pola fokus modal aplikasi. Transisi masuk singkat memakai perubahan opasitas dan posisi. Preferensi pengurangan gerakan meniadakan animasi.

## Tiga layar

| Layar | Headline | Visual dan tujuan |
| --- | --- | --- |
| 1. Marketplace | Temukan tempat pulang. | Foto kamar dari aset beranda (`room-2.jpg`) mendampingi pengenalan pencarian dan perbandingan kos. |
| 2. Pembayaran sewa | Sewa beres, hati tenang. | Pratinjau tagihan memakai nominal contoh, tanggal jatuh tempo dan pengingat H-3. Label dan catatan menjelaskan bahwa pembayaran memakai simulasi tanpa perpindahan uang. |
| 3. Pengelolaan kos | Urusan kos lebih ringan. | Foto interior (`room-12.jpg`) dan ringkasan kamar serta keluhan memperkenalkan workspace pemilik. |

Satu manfaat utama per layar menjaga pengenalan tetap ringkas. Foto dan pratinjau antarmuka memperlihatkan konteks layanan sebelum pengguna mencoba fitur di beranda.
