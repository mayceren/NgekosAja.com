# Phase 6 — Actual Testing

Pemeriksaan dilakukan 2 Desember 2026. Hasil lokal, browser mock, metadata Cloud, scheduled execution dan pengujian pengguna dipisahkan. Tidak ada email atau fixture/account writes Cloud dalam Phase 6.

## Hasil aktual

| Kelompok | Hasil | Bukti / batas |
| --- | --- | --- |
| Unit Node | 85 lulus, 0 gagal, 9 file suite | [Audit lokal](../../tests/automation/local-audit.json); termasuk 10 complaint-engine, Realtime natural-key dedup, backend, pembayaran dan tooling Auth |
| Demo domain | 30 skenario lulus | Audit lokal yang sama; state lokal saja |
| SQL fresh Phase 6 | 61 kelompok lulus, 0 gagal | [Fresh](../../tests/phase6-fresh-results.json); PostgreSQL 16 native scratch, Auth/Storage/Cron contract adapters |
| SQL upgrade Phase 6 | 62 kelompok lulus, 0 gagal | [Upgrade](../../tests/phase6-upgrade-results.json); hash setiap public row existing sama sebelum/sesudah migration |
| Baseline Phase 1–5 | 117 kelompok lulus, 0 gagal | [Baseline](../../tests/phase6-baseline-regression-results.json); database scratch terpisah, bukan Cloud |
| Automation Center browser | 10 kelompok lulus, 0 JS error | [Hasil](../../tests/automation/browser/results.json), [desktop](../../tests/automation/browser/automation-1440.png), [mobile](../../tests/automation/browser/automation-390.png); Chromium + SDK asli, HTTP mock eksplisit |
| Auth browser regression | 51 kelompok lulus, 0 JS error | [Hasil](../../tests/automation/regression-auth/auth-browser-results.json); signup/recover diintersep mock, bukan pengiriman email |
| Backend browser regression | 30 kelompok lulus, 0 error | [Hasil](../../tests/automation/regression-backend/results.json); HTTP mock |
| Phase 4 browser regression | 18 kelompok lulus, 0 error | [Hasil](../../tests/automation/regression-phase4/results.json); Realtime/Storage HTTP mock + Canvas nyata |
| Payment browser regression | 21 kelompok lulus, 0 error | [Hasil](../../tests/automation/regression-payment/results.json); HTTP mock, bukan Edge Cloud |
| Demo browser regression | 11 kelompok lulus, 0 JS error/resource gagal | [Hasil](../../tests/automation/regression-demo/browser-results.json); Demo lokal |
| Cloud metadata + migration dry-run | Lulus; 16 applied, nol pending, tanpa seed/role apply | [Preflight sebelum apply](cloud-stage-a-initial-preflight.json), [metadata kini](cloud-preflight.json), [dry-run final](cloud-dry-run.json) |
| Cloud Stage A sesudah approval | Lulus schema/RLS/grants/ownership/preservation; pg_cron1.6.4 dan dua inactive job terdaftar | [Actual report](cloud-stage-a-results.json), [penjelasan](CLOUD_STAGE_A.md); 35 existing public table fingerprints identik |
| Cloud operator read-only preview | Lulus, READ ONLY on: recurring0 kandidat, reminders1 kandidat; tidak dibuat | Bukti sama, existing notifications8 dan automation_runs0 |
| Cloud Cron role denial | Anon/authenticated ditolak42501 pada schema cron | EXPLAIN tanpa ANALYZE, fungsi tidak dieksekusi; bukan login JWT/UI E2E. Lima provider-owned function EXECUTE ACL tetap PUBLIC, schema USAGE false/effective0 |
| pg_cron worker nyata | **BELUM DIJALANKAN** | Extension terpasang tetapi jobs/settings nonaktif; Cron logs0. Adapter bukan scheduled tick |
| Cloud Phase 6 bisnis/multi-akun/Realtime | **BELUM DIJALANKAN** | Menunggu schema, plan fixture dan approval khusus |
| Manual pengguna Phase 6 | **BELUM DILAPORKAN** | Screenshot mock bukan laporan pengguna/login Cloud |

Jumlah kelompok tidak disamakan dengan jumlah test case unik: fresh/upgrade dan regresi mengulang beberapa kontrak yang sama.

## Cakupan SQL penting

- Defaults nonaktif, tidak ada job otomatis, dry-run zero writes, null/invalid args ditolak.
- Amount/fee/snapshots/calendar/due day/watermark, cancelled history, disabled schedules, agreement checkout/end-date inklusif.
- Same-key retry, key baru, parallel worker, manual owner race, lock vs payment, double payment dan simulator isolation regression.
- H-3/hari H/overdue/recipient, manual reminder compatibility, paid/cancelled skip, batch maju setelah notifikasi lama.
- Kegagalan per-item lalu retry; kegagalan setelah INSERT invoice membatalkan invoice/notifikasi **dan mengembalikan counter created/skipped**; disconnect membatalkan transaksi.
- JS/SQL category/emergency/negation/version parity; suggestion bukan accepted analysis; similar count property/caller scoped.
- Waiting/ETA terlewati/confirmation follow-up dedup dan recipient tanpa perubahan status otomatis; bukan seluruh kombinasi transisi/tanggal.
- Anon/authenticated/frontend admin ditolak writer dan settings writes; service role/operator dapat menjalankan; admin read-only monitoring.
- Cron SQL adapter: dua inactive job GMT, duplicate registration, conflicting command/unknown TZ abort, unrelated job preservation, activation/disable, hanya log job sendiri dibersihkan. Install/registration kini sudah dieksekusi Cloud sekali setelah approval, dengan catatan provider ACL terdokumentasi; native pg_cron worker tetap belum diuji.

Boundary kalender diuji dengan ekspresi server (leap February, akhir bulan/tahun, UTC/Jakarta). Ini bukan menunggu kalender nyata berganti atau melakukan live backfill. Concurrency memakai koneksi PostgreSQL native, bukan dua perangkat Cloud. Tidak ada benchmark beban besar atau pembuktian durasi maksimum pada data produksi.

## Menjalankan ulang lokal

Tooling existing: Node >=20, dependencies dari `npm ci`, PostgreSQL native test loopback. Port default 55432, user test `ngekosaja_test`, database awal `postgres`. Jangan arahkan variabel PG ke remote; runner menolak host non-loopback dan hanya membuat/menghapus database acak `ngekosaja_test_*`. Gunakan setup native existing pada [panduan database](../database/SETUP_GUIDE.md).

```powershell
npm run test:automation
npm run test:automation-upgrade
npm run test:automation-audit
```

Server browser test pada origin loopback terpisah, seluruh request Supabase diintersep harness:

```powershell
$env:NGEKOSAJA_PORT='5501'
npm run dev
$env:NGEKOSAJA_TEST_ORIGIN='http://127.0.0.1:5501'
python tests/automation_browser.py
```

Server menerima `NGEKOSAJA_PORT` environment (lihat `scripts/serve-auth.mjs`). Jalankan harness di terminal kedua pada origin yang sama. Jangan memakai script `*_cloud*` sebagai pengganti suite mock; script Cloud dapat login/menulis fixture dan memiliki approval berbeda.

Read-only Cloud review/dry-run:

```powershell
npm run automation:review
npm run automation:plan
```

CLI terpasang 3.2.0 menggunakan `db push --remote=<ref> --dry-run --skip-vault --output-format json`. Perintah ini memeriksa daftar migration, **bukan mengeksekusi SQL atau membuktikan schema runtime Cloud Phase 6 benar**.

## Pengujian setelah approval, belum dikerjakan

1. **Tahap A sudah selesai**, jangan apply/install/register ulang. [Postflight read-only](../../supabase/review/phase6-postflight.sql), inventory inactive, RLS/ACL/ownership/security path lulus. Helper `scripts/automation-stage-a.mjs` menolak completed step; `automation:review/plan` untuk recheck read-only.
2. Login development existing via terminal privat/browser; jangan mengirim password di chat/args/file. Plan fixture baru untuk recurring eligible, invoice H-3/H/overdue dan keluhan follow-up; persetujuan sebelum create/update.
3. Review preview, setujui aktivasi/fixture, buktikan **tick scheduler nyata** serta row hasil, amount/recipient/idempotency/retensi/rollback, status scheduler dan application run. Job recurring bulanan tidak boleh diklaim lulus hanya karena manual run.
4. Buka Owner/Tenant dan admin dalam context terpisah: invoice baru, notifikasi, protected monitoring, event RLS, refresh fallback. Uji direct writer browser denial dan cross-owner/tenant secara Cloud.
5. Selesaikan gap Phase 5 Prospect/Admin denial dan akun pribadi manual tanpa reset/tebakan password. Bukti historis 14 kelompok Cloud E2E tetap sah pada lingkupnya, tidak otomatis mencakup migration baru.
