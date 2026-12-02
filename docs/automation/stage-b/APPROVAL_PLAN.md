# Stage B — Fixture & Live Testing Approval Plan

**Disetujui pengguna pada 2 Desember 2026; pelaksanaan dan hasil aktual dicatat terpisah pada [receipt B2](live/APPROVED_EXECUTION.md).** Target `ngekosaja-development` / `wfmhsbdfdcugxblqsaob`. Plan fingerprint **`0c015a23d6140c2adcd32cf4dbbaa851106a9470d7a8b5f357d2e8acdd4dd7d4`**. [Manifest B1 lengkap tetap dibekukan, dengan UUID, accounts, dates dan checksum SQL](plan.json). Persetujuan bukan klaim bahwa tes Cloud telah lulus.

Marker seluruh fixture: `DEVELOPMENT PHASE6B e38100f3`, sesuai `manifest.marker`. Initial execution hanya tanggal bisnis **2 Desember 2026**, berakhir **23.59.59 WIB**. Jika belum dimulai sebelum batas itu, lakukan B1 re-plan dan minta approval fingerprint baru; jangan menggeser tanggal plan yang sudah disetujui.

## Akun dan resource existing

Gunakan enam akun existing `dev-owner-a`, `dev-owner-b`, `dev-tenant-a`, `dev-tenant-b`, `dev-admin`, `dev-prospect` pada domain `ngekosaja.test`. Tidak membuat akun, mengganti password atau memberi role baru. Password existing hanya dimasukkan pada terminal interaktif privat atau browser. Satu percobaan dengan password yang diberikan per akun; kegagalan menghentikan bagian terkait, tanpa tebakan/reset/email.

| Relasi | Properti / kamar / agreement | Keputusan |
| --- | --- | --- |
| Owner A → Tenant A | DEVELOPMENT TEST Kos A / A-01 / `2231cc5d-625d-40e6-a641-91d44b5b5eb5` | Tetap draft dan active; Desember sudah paid, sehingga tidak dipakai membuat recurring Desember |
| Owner B → Tenant B | DEVELOPMENT TEST Kos B / B-01 / `ddca09d1-7f2c-4354-ab73-c84c02590332` | Tetap draft dan active; Desember kosong, dipakai recurring positif |

Tidak mengubah properties, rooms, agreements, publikasi, nominal kontrak atau tanggal sewa existing. Unique invoice `(agreement_id,period_start)` tetap berlaku, termasuk cancelled. Tidak menimpa invoice Desember Tenant A yang telah paid.

Operator menyiapkan tiga invoice manual, satu schedule dan dua complaint bertimestamp historis memakai UUID manifest, tanpa impersonation pengguna. Complaint ketiga dibuat Tenant A melalui RPC/UI yang sebenarnya; UUID hasil RPC wajib disimpan pada receipt. Snapshot/role/profile tiap JWT diverifikasi sebelum tindakan. Semua fixture disiapkan sebelum controlled worker dijalankan; browser tidak menekan manual reminder yang dapat mengacaukan bukti asal notifikasi.

## Invoice dan schedule

| Kasus | Pemilik / penghuni | Periode | Jatuh tempo | Sewa / fee | Status sebelum worker → akhir |
| --- | --- | --- | --- | --- | --- |
| Recurring baru | Owner B / Tenant B | 1 Des 2026 | 28 Des 2026 | Rp1.700.000 / Rp2.000 | Dibuat runner pending → cancelled setelah bukti |
| H-3 baru | Owner A / Tenant A | 1 Jan 2027 | 5 Des 2026 | Rp1.500.000 / Rp2.000 | pending → cancelled |
| Hari H baru | Owner A / Tenant A | 1 Feb 2027 | 2 Des 2026 | Rp1.500.000 / Rp2.000 | pending → cancelled |
| Negative cancelled baru | Owner A / Tenant A | 1 Mar 2027 | 1 Des 2026 | Rp1.500.000 / Rp2.000 | Dibuat pending lalu owner cancel sebelum worker; tetap cancelled |

Tiga invoice manual memakai due date advance billing untuk menguji window hari ini; tanggal tersebut diterima schema existing dan periode masih dalam batas agreement. Ini data testing, bukan pembayaran atau klaim sewa nyata. Recurring memakai satu schedule baru aktif, amount Rp1.700.000, payment_day28, start_month Desember. Schedule dinonaktifkan setelah bukti, tanpa menghapus watermark.

**Persetujuan spesifik kandidat existing:** invoice **`060b787e-49b2-41d9-943a-fb82e874755d`**, periode November, due19 November2026, Rp1.500.000, pending, terbukti milik **Tenant A / Owner A development**. Izinkan **satu notifikasi overdue baru ke Tenant A** untuk invoice ini. Tidak mengedit, membatalkan, membayar atau menandai notifikasi lama terbaca. Inilah satu candidate reminder yang ditemukan pada Tahap A; bukan akun pribadi.

Invoice paid existing `3c2179ab-7a9c-4d2a-8316-890df6624eeb` (Tenant A Desember) dan `24aca803-688b-42b9-9797-b8b79c17f65a` (Tenant B November) hanya negative/read-only resources. Tidak ada settlement atau transaksi baru.

**Dampak dashboard:** pending rent sementara bertambah Rp4.700.000, fee tiga pending invoice Rp6.000. Pendapatan/ledger tidak bertambah. Setelah empat invoice baru dibatalkan, tambahan outstanding kembali0; overdue existing Rp1.500.000 tetap utuh. Histori empat invoice cancelled tetap tersimpan dan **periode tersebut tetap terpakai untuk testing berikutnya**. Tidak boleh menghapus cancelled invoice untuk memakai ulang bulan itu.

## Keluhan dan attachment

Tiga complaint baru pada agreement Tenant A. Semua INSERT harus berstatus waiting, mengikuti guard existing:

1. **AC tidak dingin:** fixture baru dengan created_at/updated_at72 jam lalu saat INSERT, priority/urgency low. Membuktikan waiting follow-up ke Owner A dan suggestion AC v3, tanpa auto-priority/acceptance.
2. **Keran bocor:** fixture baru waiting dengan ETA1 Desember dan timestamp72 jam lalu saat INSERT. Membuktikan ETA overdue follow-up ke Owner A, tanpa auto-status.
3. **Lampu kamar rusak:** fixture baru waiting bertimestamp sekarang, dengan teks indikasi percikan api yang jelas berlabel skenario testing. Owner A benar-benar mengubah status lewat JWT menjadi awaiting_confirmation; suggestion urgent tidak boleh otomatis mengubah priority low. Pengingat konfirmasi ke Tenant A **baru boleh diuji setelah 48 jam nyata** dari perubahan status.

Tidak memundurkan timestamp setelah update atau menonaktifkan trigger/RLS. Satu recommendation AC diterima secara manual oleh Owner A; accepted_by harus benar, version `indonesian-rules-v3`. Suggestion otomatis bukan accepted analysis.

Tambahkan **satu WebP private**, maksimum1MB, pada `complaint-attachments` **saat Tenant A membuat complaint lampu/konfirmasi**; sumber foto kamar dari asset repository, tanpa foto pribadi. `begin_media_upload` memakai kind complaint dan **scope agreement A**; `tenant_create_complaint_media` membuat complaint, finalize dan link attachment secara atomik, kemudian mengembalikan UUID complaint. Tidak menempelkan foto ke complaint lama lewat jalur administratif. UUID hasil server diikat ke receipt; SQL guard mensyaratkan tepat satu row dengan agreement/title/description immutable yang disetujui sebelum memakai ID tersebut. Tenant A dan Owner A boleh membaca; Tenant B/Owner B tidak boleh sign/download. File dan metadata dipertahankan sesudah complaint selesai. Bucket lain tanpa fixture positif baru tetap pending, tidak diklaim lulus.

## Cara menjalankan worker yang disetujui

Tidak mengaktifkan Cron permanen dan tidak membuat job temporer. Gunakan database operator sah dengan runner existing `private.run_automation`; browser hanya memakai JWT untuk tindakan bisnis biasa, bukan writer automation.

SQL review siap tersedia: [recurring](controlled-recurring.sql), [reminders](controlled-reminders.sql), [confirmation tertunda](controlled-confirmation.sql). Checksum terikat manifest. SQL belum dijalankan Cloud.

- Transaksi **REPEATABLE READ** menjaga eligibility snapshot yang sama antara scope guard dan worker. Candidate harus berada dalam UUID fixture yang disetujui atau UUID complaint hasil RPC yang diikat receipt dan unique immutable origin di atas; candidate lain menggagalkan transaksi. Predicate concurrent INSERT setelah snapshot tidak terlihat; row yang berubah concurrent dapat memicu rollback serialization. Ini diuji PostgreSQL scratch, bukan dijanjikan tanpa bukti.
- Advisory lock per job dan settings-row lock. Permanent jobs harus inactive; settings harus false sebelum mulai. Selected setting enabled hanya di dalam transaksi dan dikembalikan false **sebelum commit**. Error/timeout rollback juga mengembalikannya; tidak ada aktivasi yang terlihat oleh transaksi pembaca normal.
- Lock timeout5detik, statement timeout30detik. Housekeeping harus tidak menghapus preexisting log. Tidak menggunakan batas batch untuk berpura-pura melakukan filter fixture.
- Same-key replay, key baru, serta eksekusi bersamaan memakai UUID manifest; invoice/notification unik harus tetap satu. Response replay dapat membawa count hasil lama; bukti duplikasi ditentukan dari row database, bukan count JSON saja.
- Error monitoring dibaca dari hasil/run history. Tidak menyuntik kegagalan database, mengarang failed run, atau menjalankan pembayaran otomatis. Partial/fatal failure coverage luas tetap bukti lokal sampai ada skenario Cloud yang disetujui terpisah.

## JWT/UI, Realtime dan regresi

Owner B/Tenant B melihat recurring B; Owner A/Tenant A tidak dapat membaca atau mengubah invoice B. A melihat reminder/complaint A; B ditolak terhadap resource A. Admin development membaca Automation Center dan history, tetapi RPC writer langsung dari browser ditolak. Uji Realtime dengan listener siap sebelum operator commit serta positive delivery yang berpasangan dengan negative subscriber; refresh tetap membaca data persisted. Admin settings events, invoice INSERT, notification INSERT dan complaint events belum otomatis dianggap terbukti oleh smoke invoice UPDATE historis.

Prospect/Admin payment denial memakai JWT asli dan **invoice development yang sudah paid**, expected Edge403. Tidak membuat invoice settlement baru dan tidak memakai akun pribadi; periksa fingerprint financial rows tetap sama setelah probes. Jangan menebak password yang belum tersedia. Tindakan negatif edit hanya menargetkan fixture baru yang disetujui. Tidak menekan mark-all-read atau membuka notifikasi lama; hanya fixture baru boleh ditandai terbaca jika diperlukan.

## Row budget, retensi dan penutupan

| Tabel / resource | Tambahan full flow |
| --- | --- |
| invoices / recurring_invoices | 4 / 1 |
| complaints / complaint_suggestions / complaint_analyses | 3 / 3 / 1 |
| complaint_histories / complaint_notes | Diperkirakan9 / 6, lewat transition sah |
| complaint_attachments / media_uploads / storage.objects | 1 / 1 / 1 |
| notifications | Diperkirakan19 seluruh lifecycle; verify per ID, bukan klaim sebelum run |
| automation_runs / activity_logs | Maksimum10 / batas review80; hitungan aktual dicatat |
| transactions / payment_attempts / boost_campaigns | **0 / 0 / 0** |

Sesudah pengujian langsung, nonaktifkan schedule baru, cancel empat invoice baru, serta Owner A mengajukan penyelesaian dan Tenant A mengonfirmasi complaint AC/ETA. Complaint konfirmasi tetap awaiting_confirmation hingga usia48jam; tidak ada timer atau job yang dibuat. Pengguna melanjutkan kembali dalam jendela48–72jam dari commit transition, dengan read-only revalidation dan UUID yang sama. Setelah reminder sekali dan retry terbukti, Tenant A benar-benar mengonfirmasi resolved.

Semua invoice, complaints, analyses, histories, notes, notifikasi, attachment dan audit dipertahankan. Tidak DELETE/archive properti existing, tidak reset, tidak menghapus histori finansial. Run log mengikuti retensi30hari/maksimum1.000 existing. Kegagalan menghentikan tindakan terkait dan dilaporkan; tidak melakukan destructive repair otomatis.

## Persetujuan yang diminta

Izinkan **hanya manifest fingerprint di atas**: empat invoice baru, satu recurring schedule, tiga complaint, satu attachment private, supporting rows/notifikasi, satu overdue notification pada invoice existing yang disebutkan, login enam akun development dan controlled live/manual verification beserta penutupan fixture non-destruktif. Initial execution harus hari bisnis plan; deferred confirmation tetap membutuhkan pengguna melanjutkan setelah48jam dan revalidation. **Tidak mencakup Stage C, aktivasi permanent job, temporary job, migration, akun/password/role changes, email, settlement, remote reset atau git push.**
