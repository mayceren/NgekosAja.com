# Automatic Recurring Invoices

Entry server-only: `private.run_automation('recurring', dry_run, on_date, batch_size, run_key, run_source)`.

Cloud Tahap A sudah applied; setting dan Cron recurring nonaktif. Preview read-only 2 Desember menghasilkan 0 kandidat karena tidak ada schedule Cloud. Tidak membuat fixture atau menjalankan live worker. [Bukti](CLOUD_STAGE_A.md).

Eligibility menggunakan `recurring_invoices.active`, `start_month <= bulan Jakarta saat ini`, serta watermark `last_generated_month` yang belum mencapai periode tersebut. Agreement harus `active`, `start_date <= tanggal bisnis`, dan `end_date >= tanggal bisnis` (akhir sewa inklusif). Checkout, schedule nonaktif dan periode yang belum diizinkan dilewati. Tidak membuat histori bulan tertinggal atau periode masa depan otomatis.

Periode adalah tanggal 1 bulan kalender, bukan tambah 30 hari. Due date `period_start + payment_day - 1`; konfigurasi existing membatasi payment_day 1–28 dan nominal sah. Amount memakai konfigurasi recurring, admin fee memakai default invoice existing Rp2.000. Snapshot nama penghuni, properti dan kamar diambil dari relasi sah saat pembuatan. Status default pending dan trigger invoice existing mengirim notifikasi tenant.

## Pencegahan duplikasi dan penutupan sewa

Lock advisory per job membatasi simultaneous automated/manual-operator execution. Lock agreement `FOR SHARE` kemudian recurring `FOR UPDATE`, recheck setelah lock, dan unique `(agreement_id, period_start)` melindungi dari browser/manual owner writer yang berjalan bersamaan. `INSERT ... ON CONFLICT DO NOTHING` tidak menyentuh invoice existing. Invoice cancelled tetap cancelled; paid tetap paid. Watermark tidak mundur. Penutupan sewa menunggu lock agreement bila generation sedang berlangsung; hasil mengikuti urutan transaksi yang mendapat lock, bukan waktu klik browser.

Manual `owner_generate_recurring(date)` tidak diubah atau dilonggarkan. Race lokal manual owner vs worker menghasilkan satu invoice. Jika manual writer menerima konflik unique karena kalah race, pengguna dapat refresh; otomatisasi tidak menduplikasi invoice atau me-retry manual request atas nama pengguna.

Satu item gagal -> rollback item, error SQLSTATE aman, lanjut item lain, hasil `partial`. Retry dengan key baru memproses item yang masih eligible. Retry dengan key sama membaca hasil run sebelumnya. Disconnect/fatal error membatalkan seluruh transaksi yang belum commit. [Detail reliability](AUTOMATION_ARCHITECTURE.md).

## Verifikasi

Native SQL menguji nominal Rp1.600.000 dari schedule (berbeda dari rent agreement Rp1.500.000), fee, snapshot, due day 28, notifikasi, unique/watermark, schedule disabled, cancellation, current-date guard, concurrency, checkout dan end-date inklusif. Tanggal leap February, akhir bulan/tahun dan boundary Jakarta/UTC diuji lewat ekspresi calendar server. Bukti ini **bukan invoice scheduled Cloud nyata**. [Testing](TESTING.md).
