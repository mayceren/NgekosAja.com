# Phase 6 — Review & Approval Plan

Disiapkan 2 Desember 2026. **Tahap A telah disetujui dan selesai diverifikasi pada 2 Desember 2026.** Target tunggal `ngekosaja-development` (`wfmhsbdfdcugxblqsaob`). B2 kemudian disetujui hanya sesuai manifest fixture yang dibekukan; aktivasi Cron tetap belum disetujui. [Hasil aktual Tahap A](CLOUD_STAGE_A.md), [jejak eksekusi](cloud-stage-a-results.json), [pelaksanaan B2](stage-b/live/APPROVED_EXECUTION.md).

## Kondisi Tahap A — historis sebelum B2

Status terbaru: B2 langsung18kelompok dan postflight21checks lulus, Boost denial Prospect/Admin juga lulus pada report terpisah. Ada4invoice cancelled,1schedule inactive,3complaint dan1attachment baru; data lama terjaga. Deferred48jam belum waktunya, Cron tetap inactive/settingsfalse. [Laporan B2 aktual](CLOUD_STAGE_B.md), [runner deferred](stage-b/live/deferred/README.md). Counts Tahap A di bawah bukan counts Cloud terbaru.

[Dry-run terakhir](cloud-dry-run.json): ACTIVE_HEALTHY, **16 migration applied, 38 tabel RLS aktif, nol pending**, dua simulator Edge ACTIVE v3 dengan verify_jwt=true. Cron 1.6.4 terpasang, dua job nonaktif; effective timezone GMT; DB UTC. Data bisnis tetap: 3 invoice, 8 notification, 0 recurring schedule, 0 complaint. Kondisi sebelum apply disimpan pada [rencana disetujui](cloud-stage-a-approved-plan.json).

Migration [20261202000100_smart_automation.sql](../../supabase/migrations/20261202000100_smart_automation.sql) sudah applied satu kali, fingerprint `c68514ee…154ad2c` sesuai plan. Lima belas migration lama tetap byte-identik dengan Git HEAD. **Jangan mengulang Tahap A atau mengedit migration applied.** Langkah di bawah adalah scope persetujuan historis, bukan daftar apply yang masih pending.

## Tahap A yang disetujui dan selesai

1. Terapkan **hanya migration 16**: tiga tabel tambahan, fungsi/helper/triggers/policies, dua setting `enabled=false`, dan dua tabel monitoring ke Realtime publication. Tidak backfill invoice/keluhan/notifikasi existing dan tidak mengubah akun/role/password.
2. Jalankan [postflight read-only](../../supabase/review/phase6-postflight.sql): history 16, public tables 38/RLS aktif, policies 52, FK64, invalid indexes0, writer anon/authenticated false, trigger suggestion1, monitoring publication2, settings2 enabledfalse.
3. Pasang `pg_cron` via [install-cron.sql](../../supabase/automation/install-cron.sql), **hanya jika masih belum terpasang**. Script abort bila existing; tidak uninstall atau mengganti konfigurasi global. Tutup akses browser ke schema Cron; operator postgres yang mengelola.
4. Jalankan [register-cron.sql](../../supabase/automation/register-cron.sql): dua job **nonaktif**, sesuai timezone aktual. Tidak menyentuh job lain, tidak menjalankan automation atau mendaftarkan HTTP endpoint.
5. Inventory job dan dua preview SQL dalam transaksi read-only; dokumentasikan hasil actual. Bila schema/extension/target/privileges berbeda dari plan, hentikan langkah yang bergantung pada kondisi tersebut dan siapkan review, tanpa reset atau force apply.

Tahap A hanya membuat data konfigurasi minimum (dua settings dan metadata job), bukan fixture bisnis. Extension installation dan tabel/fungsi tambahan tetap merupakan perubahan remote yang memerlukan persetujuan eksplisit. Risiko: extension privilege/setup nyata belum diuji lokal dengan worker, schema locks saat DDL, dan trigger analisis baru berlaku untuk complaint yang dibuat sesudah apply. SQL rule-based bounded text mengikuti panjang input schema existing; tidak ada pemanggilan layanan luar.

## Tidak termasuk persetujuan Tahap A

- Aktivasi job/settings, live manual execution atau scheduled execution.
- Pembuatan/perubahan schedule, agreement, invoice, complaint atau fixture Cloud.
- Provisioning ulang akun, perubahan password/role/akun pribadi, email, Edge redeploy, remote reset, git push atau layanan berbayar.

## Tahap B: persetujuan berikutnya

Setelah postflight Tahap A, siapkan plan fixture dari akun development existing dan property testing yang diizinkan; rincikan row baru, recipient, nominal, retensi dan cleanup non-destruktif. Current Cloud tidak punya recurring schedule/complaint sehingga tick tanpa fixture tidak membuktikan bisnis generation/follow-up. Preview invoice pending existing dapat menunjukkan reminder potensial; jangan menjalankan live terhadap data tersebut tanpa approval.

Aktivasi [activate-cron.sql](../../supabase/automation/activate-cron.sql), live run dan pengamatan scheduled tick memerlukan approval spesifik. Dua default jadwal pada GMT: monthly `0 1 1 * *` (08.00 WIB tanggal 1), daily `15 1 * * *` (08.15 WIB). Pada tanggal audit 2 Desember, rencana monthly berikutnya 1 Januari 2027; perubahan schedule testing perlu approval sendiri, bukan dilakukan diam-diam.

Fallback operasional setelah aktivasi: [disable-cron.sql](../../supabase/automation/disable-cron.sql), tidak menghapus history atau financial data. Belum ada rollback destructive yang disiapkan; jika perlu perbaikan schema setelah applied, buat migration berikutnya.

## Kesimpulan review

**Tahap A selesai; B2 langsung lulus18kelompok Cloud E2E dan postflight21checks.** Keenam login/JWT, controlled recurring/reminders/complaints, Admin monitoring, A/B isolation dan complaint Storage teruji. Seluruh8runs **manual**, Cron tetap nonaktif. Lima provider-owned PUBLIC EXECUTE tetap mempunyai effective browser access0; tidak mengubah privilege provider. **NO-GO aktivasi Cron/Phase7**: deferred confirmation48jam dan scheduled worker masih pending, bersama gap scope lain yang dicatat. [B2 actual](CLOUD_STAGE_B.md), [testing](TESTING.md), [completion](PHASE6_COMPLETION.md).

B2 dijalankan sesuai approval2Desember2026:4invoice baru cancelled,1scheduleinactive,2complaintsresolved dan1awaitingconfirmation;17notifikasi,0settlement. Settings di-enable hanya dalam transaksi guarded operator dan false sebelum commit; dua permanent jobs tetap inactive. Resume deferred mulai4Desember18.29WIB sesuai [window B2](CLOUD_STAGE_B.md), bukan mengulang setup. StageC perlu approval sendiri sesuai [rencana C](STAGE_C_PLAN.md).
