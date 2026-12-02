# Matriks bukti final Phase 5

**Update2Desember2026:** matriks di bawah adalah histori20November. Rental denial Prospect/Admin kini lulus pada [B2](../../automation/stage-b/live/callback-fixed-results.json); Boost denial keduanya lulus pada [suplemen7checks](../boost-denials/results.json), Edge403 `DEVELOPMENT_ACCOUNT_REQUIRED`, hash bisnis/finansial identik. Manual akun pribadi masih belum dilaporkan. Receipt lama tidak diubah atau dijalankan ulang. [Status terbaru](../CLOUD_VERIFICATION.md).

Status 20 November 2026: **NO-GO untuk Phase 6**. Hasil runner Cloud utama: **14 kelompok lulus, nol gagal**, 20:14–20:23 WIB. Postflight database read-only lulus dan sesuai fixture yang disetujui. Blocker: Cloud JWT Prospect/Admin: belum ada login valid untuk uji penolakan; upaya Prospect berhenti saat login dan password Administrator tidak tersedia. Manual akun pribadi: response Edge settlement belum diverifikasi; hasil UI saja tidak membuktikan guard server.

## Pemisahan sumber bukti

| Kelompok | Hasil aktual | Bukti dan batas |
| --- | --- | --- |
| Local/mock historis | Lulus sesuai laporan sebelumnya; tidak seluruhnya rerun | [Laporan lokal historis](../local-verification-results.json); SQL scratch/Auth adapter, HTTP/Realtime mock, Deno SDK intercept. Bukan JWT Cloud. |
| Local terbaru | 52 unit, 30 domain Demo, 14 guard runner; seluruhnya lulus | [Local checks](local-checks.json), [guard Python](local-guard-results.json); nol request Cloud dari suite ini |
| Local tambahan | Lima unit guard runner denial-only lulus; syntax Node diperiksa | [Bukti](authorization-local-checks.json); bukan hasil login/denial Cloud Prospect/Admin |
| Cloud read-only | Preflight dan reconciliation setelah E2E lulus | [Sebelum](preflight.json), [sesudah](postflight.json); query tidak melakukan DML |
| Cloud HTTP historis | Capability/CORS/unauthenticated/origin/writer denial lulus | [Aktivasi](../cloud-activation-resume-results.json); terpisah dari login E2E |
| Cloud E2E utama | 14 kelompok lulus, nol gagal, tiga pengecualian dicatat pada laporan asli | [Hasil actual browser/JWT](results.json); response Cloud tidak dimock |
| Cloud denial-only tambahan | BELUM TERVERIFIKASI — runner tambahan berhenti pada login Prospect (FIXTURE_LOGIN_FAILED); password Administrator tidak diisi. Tidak mengklaim password salah karena report tidak menyimpan kode/status Auth server. Tidak ada retry, reset, email atau business writes | [Hasil terpisah](authorization-results.json); tidak mengulang fixture/settlement |
| Manual pengguna | Belum diuji manual (dikonfirmasi pengguna); akun pribadi dikecualikan dari otomatisasi | [Laporan pengguna](manual-results.json) |

## Kasus wajib

| Kasus | Hasil aktual | Batas |
| --- | --- | --- |
| A. Login/invoice/checkout | Lulus Tenant A/B dan Owner A/B; UUID, profil, role, reload session, checkout UI | Empat akun development existing; password privat |
| A. Settlement | Dua response Edge nyata committed/succeeded dengan transaction ID/timestamp; kedua invoice paid, is_simulation=true | Tidak ada uang sungguhan |
| A. Receipt/history/fee | Receipt UI/reference, riwayat SIMULASI, notifikasi tenant/owner; nominal DB dan fee Rp2.000 cocok | Receipt Cloud tidak disamakan dengan screenshot mock |
| A. Duplikasi | Double-submit UI serta request ulang dengan key baru mengembalikan attempt existing; satu sukses per invoice | Race dua tab saat masih pending hanya terbukti pada SQL lokal historis |
| B. Boost | UI Rp30.000; satu attempt/ledger/campaign, aktif tepat 30 hari; promoted pada katalog | Properti QA dipublikasikan sementara sesuai approval lalu archived |
| B/C. Owner B vs A | Edit properti dan Edge Boost ditolak; campaign/ledger/attempt kosong; financial RPC ditolak | Nama/foto properti published memang boleh publik |
| C. Tenant B vs A | Invoice A tidak terbaca Tenant B/Owner B; Edge pembayaran B terhadap invoice A ditolak sebelum A membayar | Fixture baru yang disetujui |
| C. Prospect/Admin | BELUM TERVERIFIKASI — runner tambahan berhenti pada login Prospect (FIXTURE_LOGIN_FAILED); password Administrator tidak diisi. Tidak mengklaim password salah karena report tidak menyimpan kode/status Auth server. Tidak ada retry, reset, email atau business writes | Pengecualian runner utama tetap dipertahankan; bukti tambahan tersendiri |
| C. Akun pribadi | Belum diuji manual (dikonfirmasi pengguna); akun pribadi dikecualikan dari otomatisasi | Tidak memakai akun pribadi pada automated testing |
| C. Server-only RPC | Empat JWT browser ditolak; probe null actor/resource tidak bisa settlement; metadata ketiga writer service-only lulus | Tidak mengeksekusi writer sebagai service role |
| D. Notifikasi/dashboard | Notifikasi tenant/owner ada; owner list diperbarui live; dashboard tenant menampilkan transaksi baru | Berdasarkan IDs transaksi fixture |
| D. Realtime | Owner A dan Tenant A menerima UPDATE invoice nyata; subscriber Owner B tidak menerima event selama jendela delivery positif | Isolated browser contexts, bukan dua perangkat fisik atau semua jenis event |
| D. Storage | WebP Canvas diupload/finalize/sign/download; Owner B/Tenant B tidak dapat sign ketika draft; foreign staging ditolak | Smoke property-images; bukan semua bucket/lampiran |
| D. Demo/logout | Empat akun logout melalui konfirmasi; context Demo tidak mencoba HTTP Cloud | State browser terpisah |

## Reconciliation dan retensi

Upaya tambahan: satu kegagalan tahap login Prospect, Administrator tanpa password; nol business writes/email. Bukan kegagalan assertion otorisasi karena JWT valid belum diperoleh. [Readiness akun](account-readiness.json) secara read-only menyatakan kedua akun existing terkonfirmasi, tidak diblokir/dihapus dan memiliki profil/role/marker serta password configured; nilai/hash password tidak dikembalikan. Penyebab error login tidak dapat disimpulkan tanpa status/kode Auth server yang belum direkam. Tidak ada penebakan, retry otomatis atau reset password.

Snapshot sebelum/sesudah: akun Auth 7→7, profil 7→7, invoice 1→3, transaksi 0→3, attempt 0→3, campaign 0→1, objek Storage 0→1. Kedua invoice baru paid; masing-masing tepat satu transaksi dan attempt sukses; nol invoice dengan pembayaran sukses ganda. Nominal sewa Rp1.500.000 dan Rp1.700.000; fee masing-masing Rp2.000. Boost Rp30.000, satu campaign aktif dengan durasi 30 hari.

Properti `DEVELOPMENT E2E PHASE5 67d79b2a` sudah archived dan tidak muncul pada katalog. Riwayat keuangan, campaign dan foto dipertahankan. Keenam UUID/role/marker fixture cocok dengan preflight. Tidak mengklaim fingerprint seluruh row/password akun pribadi: endpoint perubahan akun/password tidak dipanggil dan jumlah akun/profil tidak berubah.

Runtime Cloud saat postflight: dua function ACTIVE versi 2, verify_jwt=true. Metadata tersebut adalah kondisi aktual; runner verifikasi tidak menjalankan deployment. Seluruh migration applied tetap sama. Tidak ada reset, email, provider berbayar, git push, atau frontend redesign.

Jangan menjalankan ulang runner utama atau provisioning. Kasus yang tertinggal harus memakai fixture existing dan runner denial-only, tanpa transaksi baru. Untuk akun pribadi, pengguna melakukan pemeriksaan manual sendiri; catat terpisah apakah hanya UI atau response Edge 403. Jangan merekam token/password. **Belum siap production.**
