# Penambahan 20 listing pada katalog Connected

Status: **20 listing berhasil di-commit dan diverifikasi di Cloud pada 2 Desember 2026, setelah persetujuan pengguna**. Listing bukan tambahan LocalStorage/Mode Demo. Data mengisi katalog Supabase yang dipakai homepage dan Cari Kos di luar Mode Demo; tidak ada perubahan frontend atau RLS. **Jangan menjalankan apply ulang.**

## Ruang lingkup persetujuan

Target dikunci ke `ngekosaja-development` (`wfmhsbdfdcugxblqsaob`). Tambahkan 20 properti **published** dengan 120 kamar: 100 tersedia dan 20 dalam perawatan, tanpa penghuni/agreement baru. Relasi pendukung: 60 referensi foto lokal, 95 fasilitas, 40 peraturan, 20 keterangan area sekitar. Listing dibagi rata ke akun development Pemilik A dan B yang sudah tersedia, masing-masing 10 properti baru.

Nama, alamat, harga, foto dan ketersediaan adalah ilustrasi untuk project UAS. Deskripsi setiap listing menyatakannya. Foto menggunakan aset project existing; tidak mengunggah file Storage atau memerlukan sumber gambar eksternal. Tidak mengklaim listing milik pengelola dunia nyata atau penawaran sewa terverifikasi.

Tidak membuat akun, mengubah password/role, memanggil Auth/email, menambah invoice/transaksi/boost, mengubah data personal, memodifikasi fixture QA existing, menerapkan migration, mengaktifkan scheduler, atau melakukan deployment/git push. Kamar baru menambah total kamar pada laporan operasional pemilik/platform; pendapatan tidak ditambahkan. Properti baru terlihat publik serta dapat dikelola oleh pemilik development terkait. Akun tersebut tidak boleh dipakai untuk operasi produksi. Persetujuan batch ini bukan persetujuan pembukaan registrasi umum atau penyelesaian gate rilis Phase 7.

## Hasil pemeriksaan aktual

[Plan yang disetujui](plan.json) memuat snapshot sebelum apply dan fingerprint `293c202e2cf70f9757921b919f93b0bba678f26cde72966ec01da5a3d2ca43bc`. Preflight Cloud read-only: 16 migration, dua akun owner development siap, master tujuh fasilitas lengkap, RLS aktif pada enam tabel terkait, belum ada UUID/nama batch yang bertabrakan. Katalog Cloud saat preflight berisi **1 listing published**. Snapshot plan dipertahankan sebagai histori persetujuan, bukan status data setelah commit.

[Receipt apply Cloud](apply-results.json): status `committed-and-verified` pada `2026-12-02T15:31:11.055Z` (22.31 WIB). Transaksi menghasilkan 20 properti published, 120 kamar/100 tersedia, 60 referensi foto, 95 relasi fasilitas, 40 peraturan, dan 20 area sekitar; query postflight read-only mengonfirmasi seluruh jumlah tersebut. Tidak ada agreement atau boost pada batch. RPC anonim mengembalikan HTTP 200 dan seluruh 20 listing baru tanpa identitas privat.

[Verifikasi Cloud read-only terpisah](cloud-catalogue-results.json): **5 kelompok lulus**; total aktual **21 listing published**, termasuk 20 baru. Memeriksa kecocokan data terhadap plan, harga/foto/fasilitas/kamar, empat listing per area, sorting harga, filter harga/AC, pagination 12 + 8 pada batch dan detail berdasarkan ID. Tidak melakukan login, analytics, atau penulisan. [Percobaan awal pagination](cloud-catalogue-range-header-attempt.json) dipertahankan: probe awal memakai header Range pada POST RPC dan tidak memenuhi assertion; verifier diperbaiki menggunakan URL `offset`/`limit` yang sama dengan SDK website. Tidak ada perubahan frontend/server untuk koreksi harness ini.

[Hasil SQL lokal](local-sql-results.json): **6 kelompok pemeriksaan lulus**, pada database PostgreSQL loopback sementara dengan seluruh 16 migration dan adapter Auth/Storage. Meliputi insert dan relasi, data Auth/keuangan/automation yang tetap sama, penolakan pengulangan batch, kegagalan master fasilitas, isolasi Owner A/B, akses prospect, serta proyeksi publik dengan filter/pagination. Hasil ini terpisah dari Cloud di atas; bukan bukti browser E2E atau uji JWT Cloud antar-owner untuk batch baru. Database pengujian sementara dibuang; database remote tidak di-reset. Cluster pengujian lokal yang dinyalakan selama pemeriksaan dihentikan kembali setelah tes.

## Daftar listing

| Nama | Lokasi | Sewa/bulan | Tipe | Pemilik development |
| --- | --- | ---: | --- | --- |
| Kos Taman Tanjung Duren | Tanjung Duren | Rp1.100.000 | Campur | A |
| Kos Anggrek Tanjung Duren | Tanjung Duren | Rp1.600.000 | Putri | B |
| Kos Duren Tanjung Duren | Tanjung Duren | Rp2.050.000 | Putra | A |
| Kos Teduh Tanjung Duren | Tanjung Duren | Rp2.700.000 | Campur | B |
| Kos Cendana Grogol | Grogol | Rp900.000 | Campur | A |
| Kos Ruang Grogol | Grogol | Rp1.400.000 | Putri | B |
| Kos Sahabat Grogol | Grogol | Rp1.850.000 | Putra | A |
| Kos Harmoni Grogol | Grogol | Rp2.500.000 | Campur | B |
| Kos Paviliun Tomang | Tomang | Rp1.200.000 | Campur | A |
| Kos Seroja Tomang | Tomang | Rp1.700.000 | Putri | B |
| Kos Senja Tomang | Tomang | Rp2.150.000 | Putra | A |
| Kos Mentari Tomang | Tomang | Rp2.800.000 | Campur | B |
| Kos Asri Kebon Jeruk | Kebon Jeruk | Rp1.000.000 | Campur | A |
| Kos Beringin Kebon Jeruk | Kebon Jeruk | Rp1.500.000 | Putri | B |
| Kos Rindang Kebon Jeruk | Kebon Jeruk | Rp1.950.000 | Putra | A |
| Kos Nirmala Kebon Jeruk | Kebon Jeruk | Rp2.600.000 | Campur | B |
| Kos Teras Palmerah | Palmerah | Rp950.000 | Campur | A |
| Kos Sakura Palmerah | Palmerah | Rp1.450.000 | Putri | B |
| Kos Loka Palmerah | Palmerah | Rp1.900.000 | Putra | A |
| Kos Puspa Palmerah | Palmerah | Rp2.550.000 | Campur | B |

Setiap listing memiliki enam kamar: lima tersedia, satu dalam perawatan. Tidak ada status terisi fiktif.

## Histori prosedur apply (sudah selesai)

1. Tinjau [data lengkap](listings.json), [SQL insert](insert-listings.sql), [plan](plan.json), dan hasil pengujian lokal.
2. Persetujuan pengguna harus mencakup publikasi listing dan penggunaan dua owner development existing. Jangan menjalankan apply sebelum persetujuan diberikan.
3. Jalankan perintah `apply_command` pada plan yang disetujui. Script memeriksa fingerprint, project remote, kesiapan owner/master/RLS, dan collision sekali lagi. Tidak memerlukan password akun maupun key server di frontend/file project.
4. Seluruh insert dalam satu transaksi dengan advisory lock dan timeouts. UUID stabil dan guard collision membuat pengulangan ditolak, tanpa menimpa data existing. SQL dibaca langsung dari generator yang fingerprint-nya disetujui; file SQL review bukan sumber eksekusi bebas.
5. Setelah commit, script menjalankan query read-only dan RPC katalog dengan publishable key tanpa login untuk memastikan 20 listing terlihat serta tidak membocorkan identitas privat. Hasil baru disimpan sebagai `apply-results.json` hanya setelah verifikasi sukses.
6. Jika muncul `apply-outcome-requires-read-only-review-do-not-rerun`, periksa kondisi aktual melalui SELECT; jangan ulangi insert karena commit mungkin sudah berhasil. Tidak ada rollback destruktif/cleanup remote otomatis.
7. Muat ulang halaman Connected dan periksa homepage, Cari Kos (12 item per halaman), detail, filter lokasi/fasilitas/harga, serta halaman berikutnya. Pemeriksaan manual pengguna/browser batch ini masih belum dilakukan; hasil Cloud di atas memverifikasi data/RPC saja.

Memverifikasi katalog tanpa mengulang insert (RPC read-only, tanpa login/email):

```powershell
node scripts/catalogue-verify.mjs
```

Menyiapkan ulang plan (hanya SELECT remote; akan melaporkan collision batch yang sudah tersedia, **jangan gunakan untuk apply ulang**):

```powershell
node scripts/catalogue-listings.mjs
```

Tes lokal memerlukan cluster khusus project yang sudah berjalan di loopback port 55432:

```powershell
node tests/catalogue-listings-sql.mjs
```

Tidak ada perubahan schema/migration, jadi tidak perlu `supabase db push`.
