# Phase 6 — Review & Approval Plan

Disiapkan 2 Desember 2026. **Tahap A telah disetujui dan selesai diverifikasi pada 2 Desember 2026.** Target tunggal `ngekosaja-development` (`wfmhsbdfdcugxblqsaob`). Aktivasi/live run/fixture belum disetujui. [Hasil aktual Tahap A](CLOUD_STAGE_A.md), [jejak eksekusi](cloud-stage-a-results.json).

## Kondisi aktual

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

**Tahap A selesai; GO untuk menyiapkan plan Tahap B, belum GO untuk aktivasi atau finalisasi Phase 7.** Nol migration pending; extension dan dua inactive job terverifikasi. Preview read-only lulus; permission anon/authenticated pada Cron ditolak lewat schema USAGE. Lima provider-owned function ACL masih PUBLIC EXECUTE, dengan effective access 0; [catatan aktual](CLOUD_STAGE_A.md). Scheduled worker, login Cloud/multi-akun dan business E2E Phase 6 belum diuji. Detail [testing](TESTING.md) dan [completion](PHASE6_COMPLETION.md).
