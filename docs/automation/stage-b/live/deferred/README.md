# B2 deferred — konfirmasi keluhan setelah 48 jam nyata

Status **2 Desember 2026**: [review Cloud SELECT-only](review.json) berhasil, tetapi `eligible=false`, `WAITING_REAL_48_HOURS`. Tidak ada login, worker, email atau perubahan remote dalam review ini. **Tes deferred belum dijalankan atau dinyatakan lulus.**

Complaint existing `f6af3631-bb10-4761-813d-59aba478ae82` berada pada `awaiting_confirmation` sejak `2026-12-02T11:28:39.266429+00:00`. Jendela persetujuan 48–72 jam adalah **4 Desember 2026 18.28.39,266429 WIB sampai 5 Desember 2026 18.28.39,266429 WIB**. Mulai demonstrasi **4 Desember pukul 18.29 WIB** agar melewati batas awal secara aman. Tidak ada timer/job yang menunggu atau berjalan otomatis.

## Review tanpa perubahan

Jalankan dari root project; tidak meminta password:

```powershell
node scripts/automation-stage-b-deferred.mjs --review-only
```

Runner memeriksa project development, fingerprint manifest asli, checksum source/SQL/migration yang dibekukan, history/schema/RLS/grants/functions, hash data lama, exact complaint/timestamp, cleanup invoice/schedule dan konfigurasi Cron. Keputusan umur memakai **jam database**, tanpa opsi memalsukan tanggal. Pembacaan JavaScript dibulatkan ke milidetik; SQL immutable tetap menegakkan usia database yang sebenarnya.

## Resume hanya dalam jendela yang valid

Setelah pengguna melanjutkan secara eksplisit dalam window tersebut dan fresh review mengizinkan, gunakan terminal interaktif privat:

```powershell
.\scripts\run-automation-deferred-confirmation.ps1 -ApproveRemote 0c015a23d6140c2adcd32cf4dbbaa851106a9470d7a8b5f357d2e8acdd4dd7d4
```

Masukkan hanya password **existing Tenant A** di prompt tersembunyi. Jangan memasukkannya dalam chat, command arguments, file, atau log. Sebelum waktunya runner berhenti tanpa meminta password dan tanpa worker. Setelah batas 72 jam atau bila data berubah, berhenti untuk review; jangan mengedit timestamp, trigger, manifest atau history demi meloloskan tes.

Alur yang masih harus dibuktikan di Cloud:

1. Login/JWT dan role Tenant A existing diverifikasi tanpa signup/recovery/resend.
2. Guard diperiksa lagi sebelum operator menjalankan reminder approved `m5`; replay `m5` dan key baru `m6` harus tidak menggandakan notifikasi. Dua run tambahan, total maksimum 10; semuanya **manual**, bukan scheduled.
3. Tenant A membaca tepat satu notifikasi miliknya dan mengonfirmasi `resolved` melalui RPC terlindungi.
4. Postflight SELECT-only memeriksa resolved/confirmed, penerima/dedupe, delta 2 notifikasi, 1 history dan 1 note, data lama utuh, dua jobs tetap inactive/settings false, Cron logs tetap 0.

Hasil aktual baru akan dibuat di `results.json` setelah eksekusi dimulai. File hasil existing atau jejak eksekusi parsial menolak rerun otomatis; lakukan rekonsiliasi terlebih dahulu. Jangan mengulang runner B2 awal, membuat fixture baru, menjalankan pembayaran, upload ulang atau provisioning. Approval deferred ini tidak mengizinkan Stage C atau aktivasi Cron.

## Bukti lokal, terpisah dari Cloud

Lima tes validator/transport offline lulus: batas waktu, perubahan identity/timestamp/state, cleanup/kill switch, partial run, serta penolakan endpoint email/payment/fixture lain. Tanggal masa depan pada input unit test hanya data sintetis lokal; bukan bukti live 48 jam. [Test source](../../../../../tests/automation-deferred-checks.test.mjs), [status B2](../../../CLOUD_STAGE_B.md), [plan Stage C terpisah](../../../STAGE_C_PLAN.md).
