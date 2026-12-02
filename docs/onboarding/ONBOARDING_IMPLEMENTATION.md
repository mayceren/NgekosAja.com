# Implementasi Onboarding

## Cara membuka

Saat pengunjung anonim membuka beranda pada profil browser baru, aplikasi menampilkan tiga langkah pengenalan. **Selanjutnya** dan **Kembali** berpindah layar. **Lewati** menutup pengenalan dari layar mana pun. **Mulai** selesai di layar ketiga dan menampilkan beranda yang mendasarinya. Jika dibuka manual dari halaman lain, pengguna tetap berada di halaman tersebut.

Untuk demo saat presentasi, buka **Bantuan** dan pilih **Kenali NgekosAja** di footer. Tombol yang sama tersedia di footer beranda dan halaman publik pada Demo maupun Connected. Tur selalu dibuka kembali dari layar pertama.

## Rute, fokus, dan penyimpanan

- `index.html` menyediakan elemen HTML `dialog` di luar akar router. Dengan `showModal()`, isi aplikasi di belakang dialog tidak menerima fokus atau klik. Dialog tidak membuat rute baru.
- Pemunculan otomatis diperiksa sekali saat aplikasi mulai dan, untuk Connected, setelah pemulihan sesi. Kunjungan langsung ke login, daftar, callback, katalog, dan dashboard mengikuti rute aslinya. Sesi yang telah terautentikasi hanya dapat membuka tur secara manual. Perubahan hash menutup dialog dan membiarkan router menyelesaikan navigasi.
- Fokus berpindah ke judul ketika layar ditampilkan. Tab dan Shift+Tab berputar di kontrol dialog. Panah kiri dan kanan berpindah langkah, Enter mengaktifkan tombol yang sedang fokus, dan Escape setara dengan Lewati. Ketika ditutup, fokus dikembalikan ke tombol pembuka atau konten utama.
- LocalStorage memakai satu key, `ngekosaja.onboarding.v1`, dengan nilai `skipped` atau `completed`. Status berlaku untuk kedua mode dalam satu profil browser dan origin. Jika penyimpanan diblokir, penutupan berlaku selama dokumen tersebut terbuka. Profil baru, origin lain, atau penghapusan penyimpanan situs akan membuat pengunjung memenuhi syarat lagi.

## Daftar file

| Perubahan | File |
| --- | --- |
| Komponen | `js/onboarding.js`, `css/onboarding.css` |
| Integrasi | `index.html`, `js/app.js`, `js/shell.js`, `js/auth/pages.js` |
| Suite onboarding dan tangkapan | `tests/onboarding_support.py`, `tests/onboarding_browser.py`, `tests/onboarding_screenshots.py` |
| Penyesuaian fixture regresi untuk kunjungan pertama | `tests/browser_check.py`, `tests/branding_browser.py`, `tests/visual_check.py`, `tests/upgrade_check.py` |
| Dokumentasi | `README.md`, tiga dokumen di `docs/onboarding/` |
| Bukti visual | Enam PNG di `screenshots/onboarding/desktop/` dan `screenshots/onboarding/mobile/` |

Lihat [desain dan hasil audit](ONBOARDING_DESIGN.md) serta [cara menguji dan mengambil tangkapan](TESTING.md).
