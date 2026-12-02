# Automatic Payment Reminders & Follow-up

Job `reminders` dijadwalkan harian 08.15 WIB setelah approval/aktivasi. Output hanya tabel `notifications`, bukan email, SMS, WhatsApp, push browser atau pembayaran otomatis.

**B2 actual 2 Desember 2026:** controlled manual worker membuat3payment reminders (H-3/H/overdue) dan2workflow followups (waiting/ETA), tepat sekali; replay/new-key/concurrent retries tidak menduplikasi. Paid/cancelled dan fresh awaiting-confirmation tidak mendapat reminder. Recipient dan preserved old notifications lolos [postflight read-only](stage-b/live/final-review.json). Confirmation48jam masih pending; Cron nonaktif, bukan bukti delivery scheduled. [Hasil terpisah](CLOUD_STAGE_B.md).

Tahap A sudah mendaftarkan job **nonaktif**, settings false. Preview Cloud READ ONLY pada 2 Desember menemukan 1 kandidat reminder, tanpa membuat notifikasi: existing notifications tetap 8 dan automation run rows0. B2 kemudian disetujui untuk controlled manual run dan fixture yang spesifik; [status aktual B2](stage-b/live/APPROVED_EXECUTION.md). Aktivasi Cron belum disetujui. [Bukti historis Tahap A](CLOUD_STAGE_A.md).

| Kondisi pending invoice | Dedupe key | Kebijakan |
| --- | --- | --- |
| Jatuh tempo dalam 3 hari | `reminder:<invoice>:h3` | Satu reminder H-3; catch-up H-2/H-1 bila H-3 terlewat |
| Tanggal jatuh tempo | `reminder:<invoice>:due_today` | Sekali hari H |
| Jatuh tempo terlewati | `reminder:<invoice>:overdue` | Sekali per invoice, tidak setiap hari |

Recipient diambil dari agreement invoice, bukan input pengguna. `generate_payment_reminders()` existing menggunakan key sama. Reminder owner manual `manual:<invoice>:<tanggal>` juga dihitung bila berada pada window ekuivalen: H-3 s.d. H-1, tanggal jatuh tempo, atau setelah jatuh tempo untuk overdue. Manual lama sebelum overdue tidak meniadakan reminder overdue mendatang. Eligibility difilter sebelum LIMIT agar item yang sudah diingatkan tidak memenuhi batch dan menghambat item berikutnya.

Lock invoice `FOR UPDATE` dan recheck mencegah reminder baru setelah settlement yang telah commit. Jika reminder menang lock terlebih dahulu, settlement berikutnya memakai trigger existing untuk menandai reminder lama terbaca. Paid/cancelled tidak mendapat reminder baru. Notification Center dan Realtime user-scoped existing tetap digunakan; pembayaran/ledger tidak ditulis oleh worker.

## Bantuan workflow keluhan

Notifikasi keluhan baru/status berubah tetap berasal dari trigger existing. Job ini hanya menambah follow-up bila `complaint_followups=true`:

- `waiting` belum ditangani selama 48 jam -> pemilik.
- `waiting` / `in_progress` dengan tanggal estimasi sebelum tanggal Jakarta hari ini -> pemilik, prioritas di atas waiting follow-up.
- `awaiting_confirmation` selama 48 jam -> penghuni.

Dedupe `workflow:<complaint>:<kind>:<updated_at epoch>` berlaku per siklus revisi keluhan, tidak mengulang harian. Perubahan keluhan dapat membuka siklus baru. Lock row lalu recheck menjaga konsistensi status. `resolved` tidak diproses. Tidak mengubah status, priority, acceptance atau konfirmasi penyelesaian. Penghuni tetap memutuskan konfirmasi; pemilik tetap memutuskan penanganan. Keluhan aktif tetap dihitung melalui summary/dashboard existing.

`created` pada hasil reminders menghitung notifikasi pembayaran dan follow-up yang dibuat; `processed` menggabungkan kedua kelas. Batch default 1.000 per kelas, `deferred` menunjukkan sisa. [Retry/retensi](AUTOMATION_ARCHITECTURE.md) dan [hasil pengujian](TESTING.md).
