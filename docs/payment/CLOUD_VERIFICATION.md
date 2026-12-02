# Verifikasi Cloud Internal Payment Simulator

**Status terbaru 2 Desember 2026:** bukti14kelompok utama20November tetap berlaku pada scope historis. Phase6 B2 membuktikan rental denial Prospect/Admin; [receipt B2](../automation/stage-b/live/callback-fixed-results.json), [postflight independen](../automation/stage-b/live/final-review.json). **Boost denial kedua role kini lulus** pada [report suplemen7checks](boost-denials/results.json): actual JWT login/profil/role/logout, Edge403 `DEVELOPMENT_ACCOUNT_REQUIRED` dan hash bisnis/finansial utuh. Target properti QA archived existing; tanpa fixture/settlement/email baru. Akun pribadi manual belum diuji. Schema sekarang16migration/38tabel RLS; histori15migration/35tabel di bawah berlaku saat20November. Tidak mengulang deploy/migration/provisioning/payment sukses; tidak menyatakan seluruh verification/production readiness selesai.

## Bukti transaksi nyata Cloud

[Runner utama](cloud-e2e/results.json) berjalan 20:14–20:23 WIB dengan empat akun development existing, password melalui terminal privat, browser/JWT/Edge/Realtime/Storage sungguhan. Tidak ada mock, service role, akun pribadi otomatis, screenshot password, trace/HAR atau penyimpanan password.

Tenant A membayar invoice `3c2179ab-7a9c-4d2a-8316-890df6624eeb`: periode Desember 2026, Rp1.500.000 + admin Rp2.000. Tenant B membayar invoice `24aca803-688b-42b9-9797-b8b79c17f65a`: periode November 2026, Rp1.700.000 + admin Rp2.000. Kedua Edge response committed/succeeded terverifikasi oleh runner; kedua invoice paid; masing-masing tepat satu transaction/attempt sukses is_simulation=true. Receipt/reference, riwayat dan notifikasi diuji di UI/API. Double-submit dan retry key baru tidak menggandakan ledger.

Owner A membeli Boost Rp30.000 pada properti QA `c5a40f26-3b9e-4196-ae81-8328fe7fd746`. Satu transaksi/attempt/campaign aktif tepat 30 hari tercatat; badge promoted terverifikasi sebelum properti diarsipkan. Ledger/campaign/foto dipertahankan. Listing QA sekarang tidak publik. Owner B tidak dapat mengedit/Boost/membaca financial data properti tersebut; Tenant B tidak dapat membaca/membayar invoice A.

Realtime UPDATE invoice diterima Owner A dan Tenant A; subscriber Owner B tidak menerima event selama jendela delivery positif. UI owner/tenant dan notification records mencerminkan transaksi baru. Satu WebP asli Canvas diupload, finalized, ditandatangani dan diunduh oleh Owner A; foreign owner/tenant tidak bisa membaca foto draft atau membuat staging milik A. Semua akun yang diuji logout; context Demo tidak mencoba HTTP Cloud.

## Reconciliation read-only sesudah tes

[Postflight aktual](cloud-e2e/postflight.json) lulus. Jumlah sebelum→sesudah: Auth 7→7; profil 7→7; invoice 1→3; transaksi 0→3; attempts 0→3; campaign 0→1; objek Storage 0→1. Nol invoice dengan transaksi sukses ganda. Keenam UUID/profil/role/marker development cocok dengan preflight. Ini bukan fingerprint seluruh row/password existing.

Schema: 15 applied, 35 tabel public ber-RLS, 62 FK, 49 policies public, 40 fungsi public, 13 publication members INSERT/UPDATE; bucket tetap private. Tidak ada index/constraint invalid atau unsafe definer. Browser tidak mempunyai grant writer server-only, write attempt atau read switch private. Dua fungsi ACTIVE **versi 2** dengan verify_jwt=true saat postflight. Versi ini dicatat dari metadata; verification tidak menjalankan deploy/config/migration.

## Kasus yang belum lengkap

Bagian ini menyimpan histori percobaan lama. Update B2 menutup rental denial, kemudian suplemen2Desember menutup Boost denial untuk kedua role. Pernyataan lama bahwa kedua role belum login tidak menggambarkan kondisi terbaru. Original `authorization-results.json` tetap dipertahankan. **Hanya akun pribadi manual dari dua gap otorisasi ini yang masih pending.**

Percobaan tambahan tercatat di [authorization-results.json](cloud-e2e/authorization-results.json): berhenti pada login Prospect dengan `FIXTURE_LOGIN_FAILED`; password Administrator tidak diisi. Status/kode error Auth server tidak tersimpan pada percobaan ini, sehingga penyebabnya tidak dipastikan sebagai password salah. Tes kedua Edge untuk dua role tersebut belum dijalankan dan tidak boleh dianggap lulus.

[Readiness read-only](cloud-e2e/account-readiness.json) memastikan kedua akun existing ada, email terkonfirmasi, password terkonfigurasi (boolean saja), tidak banned/deleted, dan profil/role/marker benar. Pemeriksaan ini tidak memvalidasi password yang dimasukkan. Tidak ada login ulang atau perubahan password. Reconciliation setelah percobaan juga tetap lulus: tidak ada tambahan transaksi/fixture/akun.

- Prospect/Administrator: BELUM TERVERIFIKASI — runner tambahan berhenti pada login Prospect (FIXTURE_LOGIN_FAILED); password Administrator tidak diisi. Tidak mengklaim password salah karena report tidak menyimpan kode/status Auth server. Tidak ada retry, reset, email atau business writes.
- Akun pribadi: Belum diuji manual (dikonfirmasi pengguna); akun pribadi dikecualikan dari otomatisasi; tidak dipakai pada automated testing.

Laporan tambahan denial-only dipisahkan dari laporan asli; fixture/checkout sukses tidak boleh diulang untuk menutup dua kasus ini. [Matriks](cloud-e2e/MATRIX.md) membedakan setiap scope dan hasil manual. Belum siap production.

## Histori aktivasi sebelum E2E

Migration `20261120000100_internal_payment_simulator.sql` diterapkan sekali setelah persetujuan. SHA256 `d2cd2c4e11dded89408a46ec86471c7f43663fc6270f4ed3f515f4396044f4b5`; applied migration tidak diedit. Aktivasi awal mencatat versi 1; postflight terbaru di atas mencatat kondisi runtime versi 2.

Switch DB/Edge development telah aktif sebelum E2E. Origin allowlist localhost/127.0.0.1:5500. HTTP smoke historis: capability 200, CORS 204, unauthenticated 401, origin asing 403, writer anonim ditolak. Fingerprint data existing cocok pada proses aktivasi awal, sebelum fixture E2E dibuat.

Pelaksanaan aktivasi awal berhenti aman karena verifier mengharapkan field digest, sedangkan CLI 3.2.0 memakai field value untuk digest SHA256. Verifier diperbaiki dan dilanjutkan tanpa apply/deploy/secrets set ulang. [Awal](cloud-activation-results.json), [hasil resume](cloud-activation-resume-results.json), [review sebelum E2E](cloud-current-review-results.json), [plan sebelum apply](revision-remote-review-results.json). Bukti ini historis dan tidak ditimpa menjadi hasil checkout baru.

Tidak ada reset, pengiriman email, provider/payment gateway sungguhan, layanan berbayar, perubahan akun/password/role, frontend redesign atau git push oleh suite verifikasi ini.
