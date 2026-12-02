# Phase 6 — Cloud Stage A Actual Verification

**Tahap A berhasil pada 2 Desember 2026, verifikasi akhir 16.23.48 WIB.** Pengguna menyetujui Tahap A melalui pesan “iya setuju”. Persetujuan hanya mencakup migration 16, postflight, pemasangan extension bila belum ada, registration dua job nonaktif, dan preview read-only. Aktivasi, live run dan fixture tidak termasuk.

Target terverifikasi: `ngekosaja-development`, ref `wfmhsbdfdcugxblqsaob`, ACTIVE_HEALTHY. Label environment `production` pada output CLI merujuk main branch project; nama/ref tetap development yang disetujui. Ini bukan klaim kesiapan production.

## Bukti

- [Rencana dry-run yang disetujui](cloud-stage-a-approved-plan.json), [preflight awal](cloud-stage-a-initial-preflight.json).
- [Jejak eksekusi dan pemeriksaan lengkap](cloud-stage-a-results.json): langkah bertimestamp, baseline, fingerprint, postflight, ACL, jobs dan preview. Tidak menyimpan password, key, token atau isi row bisnis.
- [Metadata Cloud terkini](cloud-preflight.json), [dry-run final: nol pending](cloud-dry-run.json).

## Migration dan preservation

Migration `20261202000100_smart_automation.sql` diterapkan **sekali**, SHA-256 `c68514ee1dc4054d8d95c0fc67cde55916ed309f1831ec5a8f95d411a154ad2c`. History menjadi 16; tidak mengulang 15 migration lama. Tidak ada seed, role file, Vault update, Edge redeploy atau perubahan Auth.

| Pemeriksaan aktual | Hasil |
| --- | --- |
| Tabel aplikasi / RLS disabled | 38 / 0 |
| Foreign key / public policies / public functions | 64 / 52 / 43 |
| Invalid indexes / constraints | 0 / 0 |
| Definer tanpa pinned safe path | 0 |
| PUBLIC EXECUTE pada fungsi public/private aplikasi | 0 |
| Writer automation executable anon/authenticated | Tidak / Tidak |
| Direct browser write pada tiga tabel baru | Tidak |
| Owner runner / operator Cron | postgres / postgres |
| Suggestion trigger / tambahan monitoring publication | 1 / 2 |
| Automation run rows / suggestion rows | 0 / 0 |

Fingerprint agregat count+MD5 untuk seluruh baris pada **35 tabel public existing** identik sebelum/sesudah, termasuk profil, role, invoice, transaksi, notifikasi dan histories. Fungsi existing, policy public/Storage, constraints, indexes, triggers dan view definitions juga terjaga. Auth users tetap 7 dan Storage objects tetap 1. Password/hash Auth tidak dibaca atau difingerprint; tidak ada Auth Admin/user/password endpoint yang dipanggil. Tidak mengklaim full-row digest tabel `auth.users`.

Data bisnis tetap: 3 invoice, 8 notifikasi, 0 recurring schedule dan 0 complaint. Tidak ada fixture baru atau transaksi pembayaran.

## Cron aktual

`pg_cron` **1.6.4** dipasang sekali. Scheduler timezone GMT dan database UTC; business date Asia/Jakarta. Registration memverifikasi owner/function, exact command, jadwal dan database.

| ID | Job | Jadwal GMT | WIB | Status |
| --- | --- | --- | --- | --- |
| 1 | ngekosaja-generate-recurring-invoices | `0 1 1 * *` | Tanggal 1, 08.00 | inactive |
| 2 | ngekosaja-generate-payment-reminders | `15 1 * * *` | Harian, 08.15 | inactive |

Username/database kedua job: postgres/postgres. Kedua `automation_settings.enabled=false`. Job lain 0; `cron.job_run_details` tetap 0. **Belum ada scheduled run ataupun live manual run**. Tidak menjalankan `activate-cron.sql`.

## Catatan ACL extension yang benar-benar ditemukan

Lima fungsi bawaan extension milik `supabase_admin` masih memiliki PUBLIC EXECUTE ACL setelah script REVOKE oleh operator postgres. Jangan menganggap seluruh ACL extension berhasil dicabut hanya karena command selesai. Batas akses efektif tetap tertutup: anon dan authenticated **tidak memiliki USAGE schema cron**; effective function access count 0.

Ini diverifikasi melalui `EXPLAIN` **tanpa ANALYZE**, dalam transaksi READ ONLY dan database role anon/authenticated. Keduanya ditolak sebelum eksekusi dengan SQLSTATE `42501`, “permission denied for schema cron”. Tidak memanggil fungsi Cron, tidak membuat job probe, tidak memalsukan JWT/auth.uid pengguna dan tidak menggunakan akun pribadi. ACL fungsi aplikasi public/private tetap PUBLIC EXECUTE 0; writer automation anon/authenticated false.

Tidak mencoba menjadi `supabase_admin`, mengubah role sistem, mengubah default privilege provider, atau melonggarkan schema usage. Retained provider ACL dan bukti penolakan dicatat pada `cron_acl`, `cron_acl_note`, `cron_denial_probes` dalam laporan. Jika schema Cron kelak dibuka kepada role browser, akses harus diaudit ulang; perubahan itu tidak termasuk tahap ini.

## Preview read-only

Preview sebagai postgres memakai explicit `BEGIN READ ONLY`; parameter kedua job `dry_run=true`:

- Recurring: 0 diproses, 0 kandidat invoice baru, 0 error.
- Reminders: 1 diproses, **1 calon notifikasi**, 0 error. Nilai `created=1` pada JSON preview adalah proyeksi, bukan notifikasi yang dibuat.
- `transaction_read_only=on`; fingerprint seluruh data lama tetap identik sesudah preview, automation_runs0, Cron logs0.

Supabase CLI 3.2.0 `--read-only` menolak statement BEGIN, meskipun BEGIN READ ONLY. Awal prepare berhenti pada pemeriksaan ini **sebelum perubahan remote**. Helper kini menyerahkan transaksi query SELECT kepada CLI; preview privileged memakai SQL explicit READ ONLY sebagai operator, tanpa flag CLI yang mengganti execution role. Tidak ada migration/install/registration yang diulang untuk memperbaiki query review.

## Setelah Tahap A

GO untuk menyusun plan fixture/verifikasi berikutnya; **belum GO untuk aktivasi atau klaim Phase 6 berjalan otomatis**. Cloud E2E JWT/multi-akun/UI/Realtime baru belum dijalankan; Admin Automation Center perlu diuji dengan login development existing pada tahap berikutnya. Gap Phase 5 Prospect/Admin denial dan manual akun pribadi tetap tercatat, tanpa mencoba password atau mengirim email.

Cloud saat ini tidak punya schedule recurring atau complaint, sehingga perlu plan fixture terpisah dengan relasi/nominal/recipient/retensi yang jelas sebelum bisnis scheduled run dapat dibuktikan. Aktivasi atau mengubah jadwal untuk pengujian perlu persetujuan baru. Lihat [deployment plan](DEPLOYMENT_PLAN.md) dan [testing](TESTING.md).

`scripts/automation-stage-a.mjs` mencatat completed step dan menolak pengulangan langkah. Jangan menjalankan apply/install/register lagi. Gunakan `npm run automation:review` atau `automation:plan` untuk pemeriksaan read-only berikutnya. Applied migration tidak boleh diregenerate; perubahan aturan/schema harus migration baru.
