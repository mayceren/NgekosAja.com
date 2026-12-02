# Phase 6 — Actual Testing

Pemeriksaan 2 Desember 2026. **B2 langsung:18kelompok Cloud E2E lulus/0gagal; postflight read-only21checks lulus.** [Receipt actual](stage-b/live/callback-fixed-results.json), [postflight independen](stage-b/live/final-review.json). Local terbaru13guard+4lifecycle unit dan3browser startup checks lulus dengan Cloud diblokir. Fixture Cloud dibuat hanya sesudah approval B2, lalu ditutup sesuai scope; tidak ada email, account/password/role writes atau settlement baru. Manual runs tidak dihitung sebagai scheduled worker; deferred48jam dan StageC masih pending. Histori lokal/metadata/mocks di bawah tidak digabung menjadi Cloud pass.

## Hasil implementasi awal — historis sebelum B1/B2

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
| Cloud Phase 6 bisnis/multi-akun/Realtime | **BELUM DIJALANKAN** | Schema sudah applied; menunggu approval fixture/live testing khusus |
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

## Rencana pasca Tahap A — historis; hasil B2 terbaru di bawah

1. **Tahap A sudah selesai**, jangan apply/install/register ulang. [Postflight read-only](../../supabase/review/phase6-postflight.sql), inventory inactive, RLS/ACL/ownership/security path lulus. Helper `scripts/automation-stage-a.mjs` menolak completed step; `automation:review/plan` untuk recheck read-only.
2. Login development existing via terminal privat/browser; jangan mengirim password di chat/args/file. Plan fixture baru untuk recurring eligible, invoice H-3/H/overdue dan keluhan follow-up; persetujuan sebelum create/update.
3. Review preview, setujui aktivasi/fixture, buktikan **tick scheduler nyata** serta row hasil, amount/recipient/idempotency/retensi/rollback, status scheduler dan application run. Job recurring bulanan tidak boleh diklaim lulus hanya karena manual run.
4. Buka Owner/Tenant dan admin dalam context terpisah: invoice baru, notifikasi, protected monitoring, event RLS, refresh fallback. Uji direct writer browser denial dan cross-owner/tenant secara Cloud.
5. Selesaikan gap Phase 5 Prospect/Admin denial dan akun pribadi manual tanpa reset/tebakan password. Bukti historis 14 kelompok Cloud E2E tetap sah pada lingkupnya, tidak otomatis mencakup migration baru.

## Stage B2 — runner privat yang disetujui

**Hasil terbaru: [18 kelompok Cloud E2E lulus/0 gagal](stage-b/live/callback-fixed-results.json), [postflight read-only terpisah21checks lulus](stage-b/live/final-review.json), [terminal exit0](stage-b/live/terminal-status.json).** Keenam akun development login/profil/role/session/logout. Recurring satu invoice, reminders H-3/H/overdue, waiting/ETA followups, rule suggestions/manual acceptance, A/B RLS/Realtime/complaint Storage, Admin monitoring dan rent Edge denial Prospect/Admin terbukti. Delapan run **manual**, scheduled worker tidak diuji. Empat invoice cancelled/scheduleinactive,2complaints resolved,1confirmation menunggu48jam. [Matriks scope dan row delta](CLOUD_STAGE_B.md).

Hasil lokal terbaru terpisah:13allowlist unit +4lifecycle unit +3startup/browser checks; tidak login/mengirim request Cloud. Hasil B1 95Node/30Demo/5nativeSQL adalah histori, tidak dihitung sebagai Cloud. Dua receipt terhenti sebelum fixture tetap disimpan; root bug callback/account→Request dan JSON serialization sudah diperbaiki. Mapping nama field notification budget pada laporan postflight juga diperbaiki; laporan awal retained, fresh21checks true. Jangan rerun runner/setup yang sudah mempunyai receipt/fixture.

Suplemen terbaru: [7 checks Cloud Boost denial lulus/0 gagal](../payment/boost-denials/results.json), kedua JWT Prospect/Admin menerima HTTP403 `DEVELOPMENT_ACCOUNT_REQUIRED`; hash data bisnis/finansial identik. Login/logout existing saja, tanpa email/fixture/settlement baru. Bukti ini terpisah dari18kelompok B2 dan14kelompok Phase5 historis.

Tambahan lokal:3tes transport Boost +5tes validator/transport deferred lulus, tanpa Cloud. [Runner deferred](stage-b/live/deferred/README.md) dan [review Cloud SELECT-only](stage-b/live/deferred/review.json) tersedia: `eligible=false`, `WAITING_REAL_48_HOURS`; schema/functions/baseline/Cron sesuai. Review bukan eksekusi worker atau tes konfirmasi lulus.

[Audit lokal lanjutan](stage-b/live/continuation-local-check.json):8tes offline lulus/0gagal, syntax6file JavaScript valid,16dokumen beserta tautan lokal valid; manifest/SQL/source approved dan migration16 identik, tanpa diff frontend/config/migrations. Dua wrapper PowerShell juga lolos parser syntax; `git diff --check` lolos (hanya pemberitahuan konversi LF/CRLF). Tidak menjalankan ulang suite SQL/browser historis atau Cloud E2E yang sudah sukses.

Pending: deferred confirmation mulai4Desember2026 18.29WIB dalam window72jam, actual schedulerStageC, manual akun pribadi, Storage/event lain. Akun pribadi tidak diotomasi. [PlanC terpisah](STAGE_C_PLAN.md).

Persetujuan pengguna terikat fingerprint `0c015a23d6140c2adcd32cf4dbbaa851106a9470d7a8b5f357d2e8acdd4dd7d4`, initial window berakhir 2 Desember 2026 23.59.59 WIB. [Catatan pelaksanaan](stage-b/live/APPROVED_EXECUTION.md) menjelaskan scope dan artefak aktual; jangan regenerate manifest, mengulang runner yang sudah mempunyai receipt, atau memakai suite Phase 5 untuk menggantikan tes B2.

- **Lokal:** `python -m unittest discover -s tests -p test_automation_cloud_guard.py -v`: 11 lulus. Memeriksa request allowlist secara offline, tanpa Auth/Cloud; signup/recover/resend/OTP/invite diblokir termasuk OPTIONS, password login hanya identitas fixture yang sesuai context, tidak ada account mutation, settlement hanya probe Prospect/Admin pada invoice paid existing, scope attachment/cancel/transition ketat.
- **Cloud read-only:** preflight B2 cocok B1; query snapshot dicoba read-only. Bukti pada folder `stage-b/live`, tanpa menimpa B1.
- **Cloud E2E:** hanya script `run-automation-stage-b-cloud.ps1` di terminal privat, memakai password existing tanpa echo, dan actual JWT browser. Hasil sah hanya setelah runner menghasilkan `results.json`; provisioning/reset/email/settlement positif tidak dilakukan.
- **Deferred:** reminder konfirmasi setelah 48 jam nyata dan explicit user resume; tidak dibuat timer/job untuk mempercepat. Scheduled worker tetap lingkup Stage C.
- **Manual pengguna:** belum dilaporkan. Jangan mengotomasi akun pribadi.

Saat gagal, suite berhenti dan menyimpan stage serta fixture IDs tanpa secret. Jangan ulangi seluruh suite terhadap fixture parsial; lakukan pemeriksaan read-only lalu perbaikan/penutupan dalam scope yang telah disetujui. Raw CLI stderr, Auth bodies, token, signed URL dan password tidak disimpan. Concurrency yang ditolak advisory lock/serialization dicatat sebagai rejected contender, bukan successful commit.

Percobaan terminal pertama berhenti exit1 dan receipt tidak final. [Inspeksi aktual](stage-b/live/interruption-review.json) membuktikan tidak ada fixture parsial atau perubahan count/hash/Cron; root error lama tidak tersimpan, sehingga tidak diklaim salah password ataupun tes Cloud lulus. [Catatan continuation](stage-b/live/APPROVED_EXECUTION.md) mempertahankan receipt lama dan memakai output `reviewed-startup-resume-results.json` untuk percobaan terbatas yang telah direview. Tiga tes lifecycle lokal tambahan lulus (`python -m unittest discover -s tests -p test_automation_runner_lifecycle.py -v`), serta smoke startup lokal dengan seluruh Cloud diblokir. Keduanya tidak melakukan login atau mengirim email.

Diagnostik continuation mengidentifikasi bug callback Playwright: optional argument akun tertimpa objek Request, sehingga login diblokir dan JSON audit gagal. Factory satu argumen kini diuji dengan **13guard unit +4lifecycle unit +3checks browser lokal**, seluruhnya lulus tanpa Cloud/Auth. [Read-only snapshot](stage-b/live/after-callback-failure.json) tetap tanpa fixture parsial; [review terikat source hashes](stage-b/live/callback-fix-review.json). Hasil continuation setelah perbaikan memakai `stage-b/live/callback-fixed-results.json`; kedua receipt lama dipertahankan. Status `running` pada receipt lama bukan tes lulus dan tidak boleh digunakan sebagai hasil akhir.

## Tambahan Stage B1 — hasil historis tanpa remote mutation pada B1

- [Read-only preflight](stage-b/preflight.json): schema/grants/history/accounts/resources/Cron dan function fingerprints lulus; [repository consistency](stage-b/repository-consistency.json) baseline GitHub/main/local `6e39eb6` cocok. Tidak login atau memanggil runner live.
- [Local audit B1](stage-b/local-audit.json):95 unit Node (85 existing+10planner),30domain Demo,syntax/link/credential-pattern/applied-artifact checks. Bukti audit85unit historis tidak ditimpa.
- [SQL guard scratch](stage-b/local-sql-results.json):5kelompok lulus; native PostgreSQL/Auth/Cron adapters, tanpa worker scheduler. Generation/retry satu invoice;5payment/workflow notifications lokal; settingsfalse/permanent jobsinactive; outside candidate yang commit setelah snapshot tidak diproses; candidate sebelum snapshot abort; deferred date/age guard menolak.
- SQLreview disimpan bersama manifest approval. SQL tersebut diuji native dengan IDfixture lokal, **belum dieksekusi Cloud**. B2 expected counts bukan actual passed tests.
- [Approval plan](stage-b/APPROVAL_PLAN.md) dan [rencana Stage C](STAGE_C_PLAN.md). Waiting/ETA baru dapat diberi timestamp historis saat INSERT; confirmation harus menunggu48jam nyata setelah transition. Tidak disable trigger/RLS atau memalsukan tanggal live.

Command lokal: `npm run test:automation-stage-b`, `npm run test:automation-stage-b-sql` (memerlukan PostgreSQL native loopback). `npm run automation:stage-b-review` hanya read-only Cloud; `npm run automation:stage-b-plan` hanya menghasilkan plan/file SQL lokal dan akan menghasilkan UUID/fingerprint baru. Jangan regenerate manifest yang sudah disetujui atau menimpa preflight yang menjadi bukti; gunakan opsi `--postflight` untuk snapshot sesudahnya. Jangan menjalankan generated SQL di Cloud sebelum approval spesifik.
