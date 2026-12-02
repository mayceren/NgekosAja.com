# Automation Security Review

Review lokal dan Cloud 2 Desember 2026. Tahap A telah disetujui: migration16, extension install dan dua inactive job diterapkan, lalu postflight/read-only preview lulus. Tidak mengubah kredensial, akun, password, role existing atau konfigurasi Auth/email. Tidak ada deployment Edge, remote reset, push, live run atau penulisan fixture Cloud Phase 6. [Bukti aktual](CLOUD_STAGE_A.md).

## Batas akses

| Principal | Monitoring | Suggestion/similarity | Job privileged / settings write |
| --- | --- | --- | --- |
| anon | Ditolak | Ditolak | Ditolak |
| authenticated prospect/tenant/owner | Ditolak oleh DB admin check/RLS | Hanya complaint yang berhak dibaca, similarity scoped properti | Ditolak |
| authenticated admin aplikasi | Read-only | Sesuai scope complaint existing | Ditolak, tidak diberi service key |
| Database operator / trusted service role | Administratif sesuai grants | Server | Diperbolehkan dengan role check dan kill switch |

`private` bukan exposed RPC schema. Execute public/anon/authenticated dicabut pada writer dan helper sensitif. Guard memeriksa execution role PostgreSQL dan `auth.role()`, atau session user operator tanpa auth user; tidak menganggap `current_user` di dalam security definer sebagai caller. User metadata tidak digunakan untuk otorisasi. Browser tidak dapat mengatur database `SET ROLE` melalui payload HTTP.

Security definer memakai `search_path=''` dan object qualification. Semua tiga tabel tambahan memakai `private.secure_table`/RLS; policies hanya SELECT untuk actor yang sah. Settings service role hanya dapat UPDATE kolom `enabled, complaint_followups`, bukan mengganti schedule/retensi/PK. Tidak ada grant write baru untuk authenticated. RLS invoice/notifications/financial existing tidak diubah. Operator/definer tetap mempunyai hak administratif yang harus dijaga di server.

## Cron operator

Extension install dipisah dan sudah dijalankan satu kali di Cloud. Registration/activation memverifikasi current database/current role, exact command, timezone dan schedule; mismatch abort, bukan overwrite. Registration mensyaratkan owner runner sama dengan operator Cron; monitoring dan retensi Cron juga memfilter username serta database. Owner runner dan dua job aktual sama-sama postgres. Dua job nonaktif dan settings false.

Postflight menemukan lima fungsi extension milik `supabase_admin` masih memiliki PUBLIC EXECUTE meskipun script mencoba REVOKE. Jangan menyimpulkan semua function ACL tertutup. Schema USAGE untuk anon/authenticated **false** dan effective function access **0**; EXPLAIN tanpa ANALYZE dalam READ ONLY ditolak `42501` sebelum eksekusi. Fungsi aplikasi public/private tetap PUBLIC EXECUTE0. Tidak mengubah role sistem atau mencoba mengambil ownership provider. Jangan memberikan USAGE schema Cron ke role browser; audit ulang bila provider/privileges berubah. [ACL dan bukti penolakan](cloud-stage-a-results.json). Jangan uninstall/reinstall extension existing.

Kill switch hanya mencegah pekerjaan berikutnya. Worker tidak membuat pembayaran, tidak menandai paid dan tidak memanggil simulator settlement. Histori pembayaran simulasi/nyata dan laporan finansial tetap terpisah. Notification baru berasal dari FK agreement dan owner properti yang sah.

## Audit dan log

Run log menyimpan job/date/count/status/timestamp/request UUID dan maksimum 20 `{scope,code}` SQLSTATE. Tidak menyimpan judul/isi keluhan, password, JWT, service key atau error database mentah. UI tidak membaca `cron.command` atau `return_message`. Nama execution role Cron ditampilkan untuk pemeriksaan operator; tidak memuat credential. Fatal transaction rollback bisa tidak menyisakan audit aplikasi; gunakan scheduler status.

Retensi hanya log automation dan log dua job milik aplikasi, tidak financial rows. Error JS/backend tetap melalui sanitasi existing. Pattern secret scan lokal dan `.gitignore` diverifikasi oleh [audit lokal](../../tests/automation/local-audit.json); ini tidak menjamin seluruh Git history bebas secret.

## Verifikasi dan risiko tersisa

Native scratch test menguji anon, tenant, owner, prospect dan admin JWT tidak dapat menjalankan writer/mengubah settings; monitoring admin read-only; suggestion/similarity isolation; service execution; payment server-only setelah migration. Credentials testing native adalah fixture scratch tanpa email nyata. Browser suite memakai HTTP mock, tidak login Cloud akun pribadi.

Cloud postflight memastikan 38 tabel RLS aktif, writer automation/payment tidak executable browser, tidak ada unsafe definer path/invalid index/constraint, dan existing data/functions/policies terjaga. B2 kemudian menguji enam JWT Cloud admin/tenant/owner/prospect, isolasi A/B, writer denial dan Realtime monitoring. Rental denial Prospect/Admin lulus B2 dan [Boost denial lulus pada report terpisah](../payment/boost-denials/results.json), kedua endpoint403 `DEVELOPMENT_ACCOUNT_REQUIRED` tanpa perubahan finansial. Akun pribadi manual masih pending; tidak memakai password tebakan atau reset akun. Deferred48jam dan scheduler tetap belum dibuktikan. [Status B2](CLOUD_STAGE_B.md).

## Stage B1 scope protection, belum live

Runner produksi existing memproses seluruh eligible rows; LIMIT tidak menyediakan fixture scope. Plan B2 memakai allowlist UUID dan helper eligibility yang sama dalam **REPEATABLE READ** sebelum memanggil runner sebagai operator. Snapshot konsisten mencegah candidate baru dari transaksi lain masuk setelah guard; conflicting row update dapat rollback. Native scratch menguji kedua sisi race (outside candidate sebelum/sesudah snapshot), tanpa menyatakan Cloud race lulus. Selected settings false kembali sebelum commit/error rollback; Cron permanent inactive. Tidak mengubah fungsi applied, tidak membuat schema/RPC privileged baru atau mengirim service key ke browser.

Existing candidate overdue terbukti milik TenantA/OwnerA development tetapi tetap menunggu izin spesifik pada [plan](stage-b/APPROVAL_PLAN.md). Tidak memproses akun pribadi. Hanya fixture baru yang boleh diubah/ditandai terbaca; existing contract, paid invoice, notification read states dan Auth rows tidak menjadi target mutasi. Confirmation48h tidak dipercepat dengan disable trigger atau timestamp override. [Actual B1](CLOUD_STAGE_B.md).
