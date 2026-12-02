# Cron Setup

**Tahap A sudah dijalankan setelah approval; job tetap nonaktif.** Kondisi 2 Desember 2026: project `ngekosaja-development` ACTIVE_HEALTHY, `pg_cron` 1.6.4 terpasang, dua job inactive dan settings false, timezone efektif `cron.timezone=GMT`, database `UTC`. [Bukti Tahap A](CLOUD_STAGE_A.md), [dry-run final nol pending](cloud-dry-run.json).

| Job | Waktu bisnis Asia/Jakarta | Cron pada GMT/UTC |
| --- | --- | --- |
| `ngekosaja-generate-recurring-invoices` | Tanggal 1, 08.00 WIB | `0 1 1 * *` |
| `ngekosaja-generate-payment-reminders` | Setiap hari, 08.15 WIB | `15 1 * * *` |

Registration script memeriksa timezone efektif. Jika scheduler sudah Asia/Jakarta, gunakan `0 8 1 * *` dan `15 8 * * *`; nilai lain ditolak untuk review. Tidak mengubah timezone global. Calendar bisnis selalu dihitung server dalam Asia/Jakarta.

## Urutan operator setelah approval terpisah

Langkah 1–4 di bawah sudah selesai pada environment development ini. **Jangan mengulang apply, install atau registration.** Langkah aktivasi/live run/fixture tetap memerlukan approval baru. Lima provider-owned Cron function ACL tetap PUBLIC EXECUTE, tetapi schema USAGE browser ditolak dan effective access0; lihat catatan keamanan pada bukti Tahap A.

1. Konfirmasi project ref `wfmhsbdfdcugxblqsaob`, history 15, pending hanya migration 16, fingerprint dan backup sesuai kebijakan operator. Jalankan kembali `npm run automation:plan` bila keadaan berubah; ini read-only/dry-run, tidak menerapkan SQL.
2. Terapkan **hanya migration 16 yang disetujui**, lalu postflight tabel/grants/RLS/functions. Defaults `enabled=false`; migration tidak memasang extension atau job.
3. **Jika pemasangan extension disetujui**, tinjau [install-cron.sql](../../supabase/automation/install-cron.sql), jalankan melalui SQL Editor sebagai operator database. Script abort jika sudah terpasang; jangan uninstall/reinstall extension existing.
4. **Jika registration disetujui**, jalankan [register-cron.sql](../../supabase/automation/register-cron.sql). Dua job baru dibuat nonaktif dalam transaksi yang sama. Advisory lock mencegah double registration. Job matching dibiarkan utuh; konflik nama/command/role/database/jadwal menolak seluruh transaksi. Job lain tidak ditimpa.
5. Lakukan preview di bawah, inventory Cron, dan review jumlah/relasi data eligible. Pembuatan fixture, live run, aktivasi dan run terjadwal memerlukan approval berikutnya yang menjelaskan data terdampak. Registration nonaktif tidak memberi izin aktivasi.
6. Setelah disetujui, [activate-cron.sql](../../supabase/automation/activate-cron.sql) memverifikasi dua job/command/schedule/role/database sebelum mengaktifkan job dan settings. Amati run scheduler sungguhan, bukan sekadar `select` manual. Jangan mengubah jadwal Cloud untuk mempercepat tes tanpa approval.

SQL operator read-only setelah migration tersedia:

```sql
begin read only;
select private.run_automation('recurring', true);
select private.run_automation('reminders', true);
select job_name, enabled, schedule_utc, business_timezone from public.automation_settings;
commit;
```

Preview dapat berjalan saat kill switch nonaktif; tidak menulis invoice, notifikasi, watermark atau run log. Parameter `on_date` boleh digunakan untuk preview kalender lain. Live hanya menerima tanggal Jakarta saat ini, tanpa backfill/future billing.

Contoh **live operator saja, bukan instruksi untuk dijalankan sebelum approval**:

```sql
select private.run_automation('recurring', false, null, 1000, gen_random_uuid(), 'manual');
select private.run_automation('reminders', false, null, 1000, gen_random_uuid(), 'manual');
```

Database settings tetap harus enabled; UUID baru untuk retry partial. Tidak perlu session pengguna atau service key dalam browser. SQL Editor menjalankan sebagai database operator, bukan admin frontend.

## Menonaktifkan

Setelah aktivasi, gunakan [disable-cron.sql](../../supabase/automation/disable-cron.sql) untuk mematikan kedua settings dan dua owned jobs saja. Tidak menghapus riwayat atau extension. Kill switch mencegah run berikutnya; tidak membatalkan transaksi yang sudah berjalan. Untuk penghentian insiden transaksi aktif, operator perlu review backend PID secara terpisah; script tidak mengakhiri session lain.

## Monitoring dan retensi

Lihat Automation Center sebagai DB admin, `automation_runs` dan `cron.job_run_details` sebagai operator. Command string scheduler hanya SQL function call, tanpa credential. Scheduler dapat mencatat sukses statement walaupun JSON job `partial`, `locked` atau `disabled`; periksa dua lapisan status. Tidak menampilkan `return_message` mentah ke browser.

Run log aplikasi 30 hari/maksimum 1.000, Cron log dua job saja 30 hari; housekeeping pada live run aktif. Log Cron tidak otomatis dibersihkan oleh Supabase. Pantau backlog/deferred, lock contention dan durasi sebelum menaikkan batch. Registration/extension sudah diverifikasi Cloud; perilaku eksekusi/retensi native memakai adapter. **Belum ada worker pg_cron nyata yang diuji**; log Cron dan automation_runs masih nol.

Dasar resmi: [Cron quickstart](https://supabase.com/docs/guides/cron/quickstart), [installation](https://supabase.com/docs/guides/cron/install), [schedule functions](https://supabase.com/docs/guides/functions/schedule-functions). HTTP/pg_net/Vault tidak diperlukan untuk desain SQL ini. Free project yang pause tidak memiliki jaminan scheduled delivery; tinjau [batas layanan](AUTOMATION_ARCHITECTURE.md).
