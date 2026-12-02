# Phase 6 — Automation Architecture

Status 2 Desember 2026: implementasi lokal tersedia; migration 16 applied Cloud setelah approval, pg_cron terpasang dan dua job terdaftar **nonaktif**. Lihat [Tahap A aktual](CLOUD_STAGE_A.md), [hasil keseluruhan](PHASE6_COMPLETION.md) dan [rencana persetujuan berikutnya](DEPLOYMENT_PLAN.md).

## Alur backend

```mermaid
flowchart LR
  CRON[pg_cron: operator database] --> JOB[private.run_automation]
  JOB --> S[automation_settings: default nonaktif]
  JOB --> I[invoices + recurring watermark]
  JOB --> N[notifications + dedupe key]
  JOB --> L[automation_runs]
  C[INSERT complaint yang terotorisasi] --> T[Trigger analisis aturan]
  T --> Q[complaint_suggestions: belum diterima]
  I --> R[Realtime + RLS]
  N --> R
  L --> R
  R --> UI[Dashboard sesuai hak akses]
```

Scheduler memanggil SQL langsung, tanpa HTTP, Edge Function baru, JWT pengguna, SMTP atau service tambahan. Fungsi manual existing `generate_payment_reminders()`, `owner_generate_recurring(date)` dan `owner_send_reminder(uuid)` tetap menggunakan konteks pengguna dan tidak dipanggil oleh scheduler.

## Komponen

| Komponen | Tanggung jawab |
| --- | --- |
| `private.run_automation(text,boolean,date,integer,uuid,text)` | Preview/eksekusi job recurring atau reminders; operator saja |
| `private.require_automation_operator()` | Memeriksa execution role server, bukan role frontend |
| `private.payment_reminder_needed(invoices,date)` | Eligibility dan kompatibilitas deduplikasi manual |
| `private.complaint_followup_needed(complaints,date)` | Eligibility follow-up operasional |
| `private.complaint_rule_catalog()` / `analyze_complaint_text(text,text)` | Katalog aturan dan analisis server |
| `private.suggest_new_complaint()` | Trigger rekomendasi baru tanpa keputusan pengguna |
| `public.automation_capabilities()` | Deteksi migration tersedia; authenticated read-only |
| `public.automation_overview()` | Konfigurasi, riwayat, next planned, ringkasan Cron; DB admin read-only |
| `public.complaint_similar(uuid,text)` | Hitungan keluhan serupa, properti dan RLS yang diizinkan |
| `automation_settings`, `automation_runs`, `complaint_suggestions` | Tiga tabel tambahan dengan RLS |

Migration mempertahankan 15 migration lama dan seluruh financial writer. Lokal dan Cloud setelah Tahap A: **38 tabel dengan RLS, 52 policy public, 64 foreign key, 43 fungsi publik**, history 16. `automation_settings` memakai natural PK `job_name`, `automation_runs` UUID PK + unique request key + FK job, dan `complaint_suggestions` complaint PK/FK. Tidak ada penggantian tabel atau backfill data bisnis existing.

## Reliability

- Advisory transaction lock per job: eksekusi simultan mengembalikan `locked`; tidak membuat run kedua. Status `locked`/`disabled` tidak menambah audit row; scheduler tetap dapat merekam hasil statement.
- Setiap item memakai subtransaction. Kegagalan satu item menghasilkan `partial`, SQLSTATE aman, dan item lain berlanjut. Unique constraint invoice dan dedupe notification tetap menjadi batas akhir.
- Run dan perubahan item yang berhasil commit atomik. Fatal error, cancel atau disconnect membatalkan transaksi, termasuk audit row; periksa `cron.job_run_details` untuk kegagalan tersebut. Tidak ada klaim log aplikasi selalu bertahan setelah rollback.
- UUID request key yang sama mengembalikan hasil tersimpan, bukan mengulang partial item. Untuk retry item gagal gunakan UUID baru setelah penyebab diperbaiki. Key conflict job/tanggal ditolak. Jaminan request key mengikuti retensi log; unique bisnis tetap berlaku setelah log dibersihkan.
- Batch default 1.000 per kelas pekerjaan, maksimum 10.000. Job reminders dapat mengerjakan hingga 1.000 invoice dan 1.000 follow-up. `deferred > 0` berarti masih ada backlog; perlu run operator baru atau jadwal berikutnya. Tidak ada retry loop/aggressive polling.
- Log aplikasi: 30 hari dan maksimum 1.000 run terbaru; housekeeping hanya pada live run yang diizinkan. Log Cron milik dua job ini: hapus yang selesai lebih dari 30 hari. Tidak menyentuh job lain, invoice, ledger, campaign atau histori finansial. Saat jobs nonaktif tidak ada housekeeping otomatis; operator dapat meninjau retensi sebelum aktivasi kembali.

## Integrasi

Invoice otomatis masuk ke tabel dan trigger notifikasi existing, sehingga service dashboard owner/tenant tidak memerlukan data bayangan. Reminder dan follow-up memakai `private.notify()` serta recipient dari relasi sewa/properti. Notification Center memakai subscription berfilter user existing. Publication ditambah dua tabel monitoring; RLS hanya memperlihatkannya kepada admin. Realtime dedup mengenali natural key settings secara terbatas, tanpa mengubah aturan tabel lain.

Admin `#/admin/automation` mempunyai refresh, error/empty states dan tampilan backend belum tersedia. Tidak ada tombol privileged run dengan JWT browser. Jika Realtime tidak tersedia, refresh tetap membaca PostgreSQL; tidak ada fallback ke Demo. Rekomendasi pending dapat dibaca saat detail keluhan dibuka kembali. Demo tetap LocalStorage dan memakai engine aturan yang sama tanpa menulis Cloud.

## Batas layanan

Tidak menambah dependency, layanan AI, email atau infrastruktur berbayar. Implementasi menggunakan SQL Cron yang tersedia di Supabase. Dokumentasi menyarankan paling banyak 8 job concurrent dan durasi di bawah 10 menit; batas tersebut adalah pedoman operasional, bukan benchmark yang telah dibuktikan untuk dataset besar. [Supabase Cron](https://supabase.com/docs/guides/cron).

Free plan yang dinyatakan untuk project memiliki kuota database 500 MB dan dapat pause setelah satu minggu tidak aktif; automation tidak dijamin berjalan saat project pause. Pemeriksaan Cloud menemukan ukuran database sekitar 15,47 MB dan extension tersedia, bukan bukti unlimited scheduler atau billing organisasi. Tidak ditambahkan keep-alive untuk menghindari pause. [Harga Supabase](https://supabase.com/pricing).

Lihat [keamanan](AUTOMATION_SECURITY.md), [Cron setup](CRON_SETUP.md), [recurring](RECURRING_INVOICES.md), [reminder](PAYMENT_REMINDERS.md), dan [complaint](COMPLAINT_ANALYSIS.md).
