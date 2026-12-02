# Final verification Phase 5: fixture approval gate

Status 20 November 2026: **fixture disetujui dan dieksekusi; 14 kelompok Cloud E2E lulus, reconciliation read-only lulus**. [Approval](approval.json), [hasil asli](results.json), [postflight](postflight.json). Plan.json tetap snapshot sebelum persetujuan; jangan menjalankan ulang suite/provisioning/settlement.

## Snapshot read-only sebelum eksekusi (historis)

Target terhubung `ngekosaja-development` (`wfmhsbdfdcugxblqsaob`), 15 migration, dua simulator ACTIVE/JWT wajib. 35 tabel public, 62 FK, 49 policies, 40 fungsi public, 13 anggota publication, lima bucket private dan tiga policy Storage. Semua RLS aktif; tidak ada index/constraint invalid, unsafe definer, grant browser untuk settlement atau pembacaan switch private. Keenam akun development existing memiliki profil, role, dan marker administratif yang sesuai. Ini bukan uji login JWT.

Snapshot sebelum E2E: 7 akun Auth, 7 profil, 1 invoice, 0 transaksi, 0 payment attempts, 0 campaign, 0 objek Storage. [Postflight sesudah E2E](postflight.json) mencatat 3 invoice, 3 transaksi/attempt, 1 campaign dan 1 objek Storage. Tidak ada migration/deploy/config yang diulang. Dry-run sebelum E2E memastikan nol pending.

## Perubahan yang dimintakan persetujuan

| Resource baru | Rencana persis |
| --- | --- |
| Invoice Tenant A | Agreement existing milik Owner A; periode **1 Desember 2026**, sewa **Rp1.500.000**, admin **Rp2.000**, jatuh tempo 28 Desember 2026 |
| Invoice Tenant B | Agreement existing milik Owner B; periode **1 November 2026**, sewa **Rp1.700.000**, admin **Rp2.000**, jatuh tempo 28 November 2026 |
| Properti QA Owner A | `DEVELOPMENT E2E PHASE5 67d79b2a`; draft dahulu, published selama Boost, lalu archived setelah verifikasi berhasil. Tidak menambah kamar/penghuni/agreement. |
| Storage | Satu gambar WebP kecil hasil Canvas pada properti QA baru, satu staging upload dan satu metadata foto; uji akses private sebelum publikasi |
| Settlement sewa | Dua transaksi simulasi, masing-masing satu per invoice baru |
| Settlement Boost | Satu transaksi simulasi Rp30.000, satu campaign tepat 30 hari, satu payment attempt |
| Efek pendukung | Notifikasi dan audit dari trigger existing; tidak ada pengiriman email |

Nama QA pada tabel harus sama dengan `manifest.property.name` di plan.json; fingerprint keseluruhan plan adalah batas persetujuan. Jangan menyetujui nama/ID/periode berdasarkan dokumen ini bila berbeda dari plan terbaru.

Total normal yang diharapkan: **2 invoice baru, 1 properti baru, 1 foto, 3 transaksi simulasi, 3 attempts sukses, 1 campaign**, ditambah notifikasi/audit otomatis. Negative authorization probes menyasar fixture baru yang sama. Bila ditemukan celah, runner berhenti; periksa kemungkinan efek parsial sebelum tindakan lanjutan.

Riwayat invoice lunas, transaksi, attempt, campaign dan gambar tetap disimpan sebagai bukti development. Tidak ada cleanup destruktif otomatis. Hanya properti QA baru yang diarsipkan setelah skenario berhasil. Jika gagal ketika published, runner menyimpan ID/status parsial dan berhenti; publikasi harus ditinjau, jangan menjalankan ulang secara buta.

## Password dan pemisahan pengujian

Empat password existing Tenant A/B dan Owner A/B wajib dimasukkan melalui terminal privat dengan `getpass` (tanpa echo). Dua password development Prospect/Administrator opsional untuk dua skenario JWT penolakan; bila kosong, kasus tersebut dicatat **belum diuji**, bukan lulus. Tidak ada login akun pribadi otomatis.

Runner hanya memakai publishable key dan JWT browser tiap akun. Tidak memakai service role/Admin API, membuat akun, mengubah password/role, menyimpan storage state, trace, HAR, screenshot password, atau menulis password ke file/env/argumen. Session sementara dicabut pada teardown sejauh network memungkinkan. Login/logout tetap membuat/mencabut session dan memperbarui waktu login akun fixture.

Endpoint Auth yang diizinkan hanya token password untuk enam alamat development, refresh, GET user dan logout. **Signup/recover/resend/OTP/verify/invite/admin/user-update selalu diblokir**, termasuk jika UI salah memanggilnya. Cloud tidak pernah diberi response mock (`route.fulfill` tidak dipakai). Request bisnis dibatasi invoice/agreement/periode/properti/upload pada plan; file existing tidak dihapus/ditimpa. WebSocket dipatok ke project yang sama.

## Histori perintah yang sudah dijalankan — jangan diulang

Bagian ini menyimpan mekanisme eksekusi yang telah selesai. Jangan menjalankan perintah ini lagi untuk menutup kasus Prospect/Admin. Gunakan runner denial-only terpisah dan fixture existing; password tetap melalui terminal pribadi tanpa transcript/recording.

```powershell
# Read-only; gunakan untuk meninjau ulang, bukan apply/deploy:
npm run payment:cloud-plan

# Setelah fingerprint plan tersebut disetujui dalam percakapan:
powershell -NoProfile -File scripts/run-payment-cloud-e2e.ps1 -ApproveRemote <fingerprint-plan-yang-disetujui>
```

Runner membaca plan existing, memeriksa fingerprint/expiry, menolak rerun setelah eksekusi dimulai, lalu menjalankan preflight SELECT baru sebelum meminta password. File hasil aktual baru ditulis ke `results.json` setelah tahap interaktif dimulai. File ini belum ada berarti **Cloud E2E belum dijalankan**, bukan lulus.

Login gagal/rate limit: berhenti dan periksa, jangan mengulang password secara otomatis. Gagal/cancel/partial fixture: baca hasil tersanitasi dahulu; jangan re-provision, reset, mengubah password atau menghapus ledger.

## Release gate

**NO-GO Phase 6 saat ini.** Cloud checkout/Boost/idempotency, isolasi A/B, invoice Realtime dan property-image Storage sudah lulus. Cloud JWT Prospect/Admin: belum ada login valid untuk uji penolakan; upaya Prospect berhenti saat login dan password Administrator tidak tersedia. Manual akun pribadi: response Edge settlement belum diverifikasi; hasil UI saja tidak membuktikan guard server. Lihat [matriks aktual](MATRIX.md); jangan menyamakan case skipped dengan passed. Belum siap production.
