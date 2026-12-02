# Pengujian Internal Payment Simulator

**Update 2 Desember 2026:** Phase6 B2 mencatat rental Edge403 Prospect/Admin pada invoice development paid existing; [18kelompok B2](../automation/stage-b/live/callback-fixed-results.json), [postflight21checks](../automation/stage-b/live/final-review.json). **Boost denial kedua role kini lulus** pada [7checks suplemen Cloud](boost-denials/results.json): actual login/getUser/profil/role/logout, Edge403 `DEVELOPMENT_ACCOUNT_REQUIRED`, hash transaksi/attempt/campaign dan bisnis identik sebelum/sesudah. Target properti QA archived existing; tidak ada fixture/settlement/email baru. Akun pribadi manual tetap pending. Histori14kelompok utama dan percobaan denial lama di bawah dipertahankan sebagai histori; tidak dijalankan ulang atau ditimpa.

Tiga tes transport `tests/boost-denial-guard.test.mjs` lulus **offline**, memeriksa blokir email, pembayaran sewa, akun lain dan request di luar allowlist sebelum network. Hasil tersebut tidak digabung menjadi Cloud pass. Jangan menjalankan ulang runner suplemen yang sudah sukses.

## Local/mock

| Kelompok | Hasil dan bukti |
| --- | --- |
| Local final verification | 52 unit Node dan 30 domain Demo lulus; [hasil](cloud-e2e/local-checks.json) |
| Guard Cloud runner | 14 unit Python lulus, endpoint email/account mutation diblokir; [hasil](cloud-e2e/local-guard-results.json) |
| Guard denial-only | Lima unit Node lulus; hanya dua dev email, own-profile/role GET, approved-resource negative probes dan logout; [hasil](cloud-e2e/authorization-local-checks.json) |
| SQL historis | [19 fresh](../../tests/phase5-simulator-fresh-results.json), [117 upgrade](../../tests/phase5-simulator-upgrade-results.json); scratch/Auth adapter, bukan GoTrue Cloud |
| Deno/SDK historis | [Tujuh tes](deno-verification-results.json), HTTP diintercept; bukan JWT Cloud |
| Browser pembayaran historis | [21 tes](../../tests/payment-simulator/browser/results.json); DOM/SDK asli dengan HTTP/Realtime mock |
| Regresi historis | Backend 30, Auth 51, Phase 4 18, Demo 11; [ringkasan lokal](local-verification-results.json), tidak seluruhnya rerun pada audit ini |

Perintah lokal: `npm run test:payment`, `npm run test:frontend`, `npm run test:payment-cloud-guard`, `node --test tests/payment-negative-guard.test.mjs`. SQL scratch membutuhkan PostgreSQL loopback; jangan reset remote. Browser mock: `python tests/payment_browser.py`; hasilnya tidak boleh dijadikan bukti Cloud.

## Cloud sungguhan

[Hasil runner utama](cloud-e2e/results.json): 14 kelompok lulus, nol gagal, 20 November 2026 pukul 20:14–20:23 WIB. Empat akun existing Tenant A/B dan Owner A/B login melalui browser, session reload dan logout. Custom checkout dua invoice menghasilkan committed Edge response, paid invoice, transaction is_simulation=true, fee Rp2.000, receipt/history, notifikasi; double submit dan retry tidak menggandakan transaksi. Boost menghasilkan satu campaign/transaction/attempt Rp30.000 selama 30 hari. Owner B/Tenant B ditolak pada fixture pihak A. Empat JWT browser ditolak server-only RPC.

Realtime invoice benar-benar diterima dua JWT pihak A, tidak bocor kepada subscriber Owner B. Storage Canvas WebP upload/finalize/sign/download lulus serta draft-read/foreign-staging denial. Demo context tidak mencoba HTTP Cloud. Tidak ada response Cloud mock, service role, atau password yang disimpan.

[Reconciliation](cloud-e2e/postflight.json) memeriksa hasil persistent dengan SELECT: tepat dua invoice baru paid, tiga transaksi/attempt simulasi, satu campaign aktif 30 hari, satu objek Storage, nol successful duplicates; QA property archived. Tujuh akun/profil tetap tujuh dan marker/role/ID keenam akun cocok. Schema/RLS/grants/functions juga lulus. Tidak mengulang settlement, migration, deploy atau konfigurasi.

## Manual pengguna dan pengujian tertinggal

Percobaan runner tambahan berhenti pada login Prospect (`FIXTURE_LOGIN_FAILED`), Administrator dilewati karena password tidak diisi. Ini kegagalan tahap login untuk tes, bukan bukti bahwa server membolehkan settlement role terlarang. Detail status/kode Auth server tidak dicatat oleh versi runner saat percobaan tersebut; diagnostik tersanitasi ditambahkan untuk upaya mendatang tanpa menjalankan ulang login. [Readiness akun read-only](cloud-e2e/account-readiness.json) lulus untuk keberadaan, konfirmasi email, status tidak diblokir, profil/role/marker dan boolean password configured; tidak membuktikan password input benar.

Prospect/Admin: **BELUM TERVERIFIKASI — runner tambahan berhenti pada login Prospect (FIXTURE_LOGIN_FAILED); password Administrator tidak diisi. Tidak mengklaim password salah karena report tidak menyimpan kode/status Auth server. Tidak ada retry, reset, email atau business writes**. [Bukti tambahan](cloud-e2e/authorization-results.json).

Akun pribadi: **Belum diuji manual (dikonfirmasi pengguna); akun pribadi dikecualikan dari otomatisasi**. Tidak meminta password/token pribadi dan tidak memakai akun tersebut untuk automated testing. UI disabled saja tidak dihitung sebagai penolakan Edge. [Panduan manual terpisah](cloud-e2e/MANUAL_PERSONAL_CHECK.md) memakai fixture existing tanpa menyalin token. Signup/recover/resend/OTP/invite/email sengaja tidak diuji oleh suite ini.

[Matriks lengkap](cloud-e2e/MATRIX.md), [approval](cloud-e2e/approval.json), [plan immutable](cloud-e2e/plan.json), [release state](cloud-e2e/execution-state.json). Pengecualian laporan utama dipertahankan; bukti tambahan tidak mengubah sejarah eksekusi pertama.

## Keamanan eksekusi dan batas

Jangan menjalankan ulang runner `scripts/payment-cloud-e2e.py` atau provisioning accounts: fixture dan ledger telah ada. Runner tambahan hanya menggunakan fixture existing dan private TTY; tidak mengambil service key/Admin API atau melakukan business writes. Password tidak boleh di chat, args, env, repository, trace/HAR atau log. Endpoint Auth email/account update diblokir sebelum network. Tidak ada remote reset, provider berbayar atau git push.

Realtime smoke mencakup invoice pada isolated contexts, Storage smoke mencakup property-images; tidak semua event/lampiran/perangkat fisik. Pending two-tab race masih bukti SQL lokal, sedangkan double-submit/retry sudah terbukti di Cloud. Screenshot [checkout](../../tests/payment-simulator/browser/checkout-desktop.png), [success](../../tests/payment-simulator/browser/success-desktop.png) dan [receipt](../../tests/payment-simulator/browser/receipt-desktop.png) berasal dari mock, bukan eksekusi Cloud. Belum siap production.
