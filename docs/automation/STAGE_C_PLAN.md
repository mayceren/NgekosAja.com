# Phase 6 Stage C — Separate Cron Verification & Activation Plan

**Rencana saja; belum disetujui/dibuat/dijalankan.** B2 langsung telah lulus 18 kelompok Cloud E2E dan postflight 21 checks pada 2 Desember 2026; seluruh 8 run **manual**, bukan scheduled tick. Empat invoice cancelled, schedule inactive, dua complaint resolved. Complaint konfirmasi masih menunggu 48 jam nyata (mulai demonstrasi 4 Desember pukul 18.29 WIB; batas window 5 Desember 18.28.39 WIB). Tahap C baru boleh dieksekusi setelah gate deferred B2 dan cleanup direview. Persetujuan A/B tidak berlaku untuk C. [Status B](CLOUD_STAGE_B.md), [postflight aktual](stage-b/live/final-review.json).

Update persiapan: Boost denial Prospect/Admin sudah ditutup oleh [7 checks Cloud](../payment/boost-denials/results.json), tanpa perubahan bisnis. [Runner deferred B2](stage-b/live/deferred/README.md) tersedia; review Cloud read-only masih `WAITING_REAL_48_HOURS`. Belum ada positive deferred result, wrapper/controller C, fixture C approved atau job temporer. Setelah deferred lulus, siapkan dan uji wrapper/controller lokal, lalu fresh Cloud read-only inventory serta manifest C spesifik sebelum meminta approval; jangan memakai persetujuan B untuk C.

## Jadwal permanen tetap

| Job | GMT/UTC yang terverifikasi | Asia/Jakarta |
| --- | --- | --- |
| ngekosaja-generate-recurring-invoices | `0 1 1 * *` | Tanggal1,08.00 WIB |
| ngekosaja-generate-payment-reminders | `15 1 * * *` | Harian,08.15 WIB |

Keduanya sekarang inactive, settingsfalse. Jangan mengedit jadwal ini untuk mempercepat tes, mendaftarkan ulang nama yang sama, atau mengaktifkannya pada B. Periksa timezone efektif lagi sebelum C; jangan mengubah timezone global.

## C1 — Evaluasi satu temporary worker job

Usulan nama unik `ngekosaja-phase6-qa-<approved-run-id>`; database postgres/operator postgres, development ref terkunci. Satu job terpisah dari dua job permanen, interval satu menit, window maksimum5menit dengan deadline server UTC dan maksimum retry terbatas. Nama harus belum ada; collision abort, bukan overwrite. SQL command tidak memuat password/token/HTTP URL atau service key.

Gunakan **runner server-only yang sama**, dengan operator guard, advisory lock, UUID request key tetap, REPEATABLE READ eligibility snapshot, allowlist fixture tepat, statement timeout30detik dan guard retensi seperti B2. Selected enabled hanya di dalam transaksi dan false kembali sebelum commit; dua permanent job tetap inactive. Guard menolak candidate personal/tidak disetujui. Tidak memakai JWT frontend, fabricated auth.uid(), atau payment writer.

Rencana fixture C harus disusun ulang dari data sesudah deferred B, diberi UUID/nominal/recipient/checksum dan approval tersendiri. Tidak ada positive reminder yang dapat diasumsikan tersisa setelah seluruh cleanup B2. Pilihan minimal: satu invoice development baru pada periode kosong dengan due H-3, untuk satu reminder dari tick asli; misalnya kandidat A April2027 (A Januari–Maret sudah cancelled). Semua tanggal/eligibility harus dibaca ulang, bukan persetujuan saat ini. Pertahankan B Januari2027 kosong jika dipakai untuk positive recurring berikutnya; jangan memakai periode itu untuk invoice manual C. Tidak memakai cancelled/paid sebagai kandidat atau menghidupkan kembali histori.

Job sebaiknya menonaktifkan **dirinya sendiri saja** setelah tick yang commit. Bila transaksi gagal, rollback tidak boleh dianggap self-disable berhasil; deadline guard pada tick berikutnya harus menghentikan pekerjaan bisnis dan mematikan job. Controller mengamati maksimum5menit, menghentikan job yang sama jika belum berhenti, dan merekam failure tanpa mengarang success. Desain/SQL serta native tests ini harus diselesaikan dan direview sebelum permintaan approval C; dokumen ini tidak mengklaim wrapper C sudah diimplementasikan.

## Batas pembuktian recurring yang harus jujur

Current-month A sudah paid sebelum B. Current-month B **telah dibuat lalu cancelled**, unique period tetap tersimpan dan schedule inactive/watermark Desember. Temp tick bulan yang sama hanya dapat membuktikan **no duplicate/no-op pada kondisi itu**, bukan positive recurring generation atau klaim telah melewati setiap cabang skip/unique constraint. Invoice kedua bulan yang sama tidak sah.

Pilihan tanpa merusak history: gunakan tick sementara untuk membuktikan worker+positive reminder dan recurring skip, lalu buktikan positive recurring pada bulan kalender berikutnya (B Januari masih kosong). Jika pengguna meminta positive scheduled recurring sebelum pergantian bulan, diperlukan plan relasi testing eligible lain dengan approval tambahan; jangan mengubah kontrak existing, memberi role baru diam-diam, menghapus cancelled invoice, memalsukan business date atau menambah30hari sebagai pengganti bulan kalender. Tidak mengklaim positive recurring scheduled selesai dari hasil skip/manual run.

## Bukti wajib C1

1. Metadata jobID/nama/owner/database/schedule/command hash sebelum tick, deadline dan allowed UUID. Dua permanent job/schedules/settings di luar transaksi tetap sama.
2. `cron.job_run_details` menunjukkan start/end/status tick nyata untuk jobID temporer. Memanggil command manual bukan bukti scheduler.
3. `automation_runs.source=scheduled`, request key, counts, duration dan error summary berkorelasi dengan tick. Scheduler statement success saja tidak membuktikan business success.
4. Notifikasi fixture positif tersimpan dengan recipient/dedupe benar; invoice/history/negatives tidak berubah, tidak ada row luar allowlist. Re-run tidak menduplikasi.
5. Owner/Tenant/Admin melihat persisted result melalui JWT/Realtime dan refresh; actor lain tidak mendapat row/event. Tidak ada pembayaran otomatis.
6. Job temporer inactive sesudah selesai. Ekspor metadata/hash/log ke bukti project sebelum menghapus metadata job jika cleanup disetujui; **jangan menghapus job_run_details, automation_runs atau financial history**. Cleanup invoice baru dengan cancel, bukan DELETE. Log mengikuti retensi yang disetujui; temporary job tidak termasuk dua nama housekeeping permanen sehingga retensinya harus ditangani operator secara eksplisit.

Dasar teknis: Supabase mendukung SQL/function job dan menyimpan run status di `cron.job_run_details`; buat nama terpisah karena nama sama dapat overwrite. Unschedule tidak otomatis menghapus history run. [Cron](https://supabase.com/docs/guides/cron), [quickstart](https://supabase.com/docs/guides/cron/quickstart). Dokumen resmi tersebut dibaca ulang2Desember2026; ini dasar desain, bukan bukti tick project sudah berjalan.

## C2 — Aktivasi permanen, approval tambahan

Sesudah B2 selesai, C1 terverifikasi, gap otorisasi yang relevan ditutup dan seluruh candidate eligible direview, ajukan persetujuan eksplisit aktivasi dua job permanen. Review dampak seluruh schedule/invoice/complaint development, bukan hanya fixture yang telah selesai. Gunakan script aktivasi existing setelah memastikan command/role/database/jadwal tetap benar; jangan install/register ulang. Siapkan disable script dan operator yang memantau run pertama.

Free project yang pause tidak menjamin delivery scheduler; tidak menambah keep-alive berbayar atau layanan luar. Hingga approval C1/C2 dan bukti nyata tersedia: **NO-GO untuk klaim scheduled worker atau automation permanen aktif**.
