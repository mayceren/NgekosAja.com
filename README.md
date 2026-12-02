# NgekosAja.com

**Phase 7 revisi — Connected sebagai default, Demo opsional.** Target GitHub Pages `https://mayceren.github.io/NgekosAja.com/`; **belum dipublikasikan atau diuji live**. Masuk/Daftar memakai Supabase Auth existing; Coba Mode Demo pada kedua halaman membuka pemilihan peran secara sukarela. Pilihan Demo bertahan saat refresh dalam tab yang sama; Keluar dari Demo kembali ke homepage normal. Preferensi otomatis dari build Demo lama tidak diadopsi. UI/UX existing dipertahankan.

Build `dist/` tetap memakai allowlist 72 file. Runtime dibuat dari [public-only config](config/pages-public.json), berisi Project URL/Publishable Key dan flag yang divalidasi; config development tidak disalin. CSP membatasi koneksi HTTPS/WSS ke exact Supabase project. **Settlement publik dinonaktifkan**; checkout simulasi lengkap tersedia di Demo lokal. Identitas fixture development tidak disertakan dalam artifact.

```powershell
npm run test:pages
npm run build
npm run verify:pages
npm run preview:pages
```

Buka **http://127.0.0.1:5501/NgekosAja.com/**. Ini preview dengan backend existing, sehingga interaksi akun nyata dapat mengubah Cloud/meminta email; automated QA memakai mock terpisah. [Setup dan approval plan](docs/deployment/GITHUB_PAGES_SETUP.md), [arsitektur](docs/deployment/DEPLOYMENT_ARCHITECTURE.md), [security review](docs/deployment/SECURITY_CHECKLIST.md), [testing](docs/deployment/TESTING.md), [readiness](docs/deployment/PHASE7_READINESS.md). **NO-GO publikasi Connected terbuka**: audit read-only menemukan signup aktif/Confirm Email nonaktif, callback Pages belum ada dan satu properti fixture masih published. Tidak ada perubahan Cloud, akun/password, email, Cron, commit atau push pada revisi ini; publikasi dan perubahan hosted config menunggu persetujuan terpisah. Gate Phase 6 berikut tetap berlaku.

Phase 6 menambahkan **Smart Automation & Intelligent Operations**: recurring invoice dan reminder server-only, follow-up keluhan, analisis aturan v3, serta Automation Center administrator read-only. **Cloud:16migration applied, pg_cron1.6.4, dua jobs/settings nonaktif. B2 langsung lulus18kelompok Cloud E2E dan postflight read-only terpisah21checks pada2Desember2026.** Delapan run nyata **manual**, bukan scheduled worker. [Hasil B2](docs/automation/CLOUD_STAGE_B.md), [completion](docs/automation/PHASE6_COMPLETION.md), [testing terpisah](docs/automation/TESTING.md), [Tahap A/ACL](docs/automation/CLOUD_STAGE_A.md). Fixture approved dibuat dan ditutup tanpa DELETE; tidak ada email, perubahan akun/password/role, settlement baru, reset, deploy ulang atau git push.

**Keenam akun development login/profil/role/session/logout lulus; recurring, reminder H-3/H/overdue, waiting/ETA followups, analisis manual, A/B isolation, Realtime dan complaint Storage lulus pada scope fixture.** [Receipt actual](docs/automation/stage-b/live/callback-fixed-results.json), [postflight independen](docs/automation/stage-b/live/final-review.json), [manifest approved](docs/automation/stage-b/APPROVAL_PLAN.md), [jejak retry lokal](docs/automation/stage-b/live/APPROVED_EXECUTION.md). Empat invoice baru cancelled, schedule inactive, dua complaint resolved. Keluhan konfirmasi menunggu48jam nyata: lanjut mulai **4Desember2026 pukul18.29WIB**, dalam window72jam yang didokumentasikan. **B2 belum ditutup penuh; Stage C/aktivasi Cron dan Phase7 tetap NO-GO.** [Rencana C terpisah](docs/automation/STAGE_C_PLAN.md).

Phase5 memakai **Internal Payment Simulator**, custom checkout dan receipt SIMULASI; tidak ada gateway/pemindahan uang. Migration15 dan dua Edge Functions aktif setelah approval. Empat akun lulus14kelompok Cloud E2E historis; B2 membuktikan Prospect/Admin rental Edge403. [Suplemen Boost](docs/payment/boost-denials/results.json) kini lulus7checks: kedua role menerima Edge403 `DEVELOPMENT_ACCOUNT_REQUIRED`, data bisnis/finansial tidak berubah, tanpa email. Akun pribadi manual masih pending. [Status Phase5](docs/payment/PHASE5_COMPLETION.md), [Cloud](docs/payment/CLOUD_VERIFICATION.md), [setup](docs/payment/SIMULATOR_SETUP.md), [API](docs/payment/API_CONTRACTS.md), [testing](docs/payment/TESTING.md), [histori Midtrans](docs/payment/archive/midtrans-phase5/README.md).

[Runner deferred B2](docs/automation/stage-b/live/deferred/README.md) sudah disiapkan dan review Cloud SELECT-only menolak eksekusi sebelum48jam (`WAITING_REAL_48_HOURS`). Belum ada hasil tes deferred. Resume eksplisit mulai4Desember18.29WIB, sebelum5Desember18.28.39WIB; tidak ada timer/job. Tiga tes transport Boost dan lima tes deferred **offline** lulus, terpisah dari hasil Cloud.

Phase4: migration14 applied; property-images dan invoice UPDATE historis lulus. B2 menambah **complaint-attachments upload/finalize/read**, invoice INSERT, notification/complaint/admin-monitor Realtime dengan isolasi JWT. Room/avatar/chat Storage positives dan semua event lain belum seluruhnya diuji. [Status](docs/phase4/PHASE4_COMPLETION.md), [setup](docs/phase4/SETUP_GUIDE.md), [testing](docs/phase4/TESTING.md), [Realtime](docs/realtime/REALTIME_ARCHITECTURE.md), [Storage](docs/storage/STORAGE_ARCHITECTURE.md).

**Cari Kos, Bayar Sewa, Kelola Semua dalam Satu Tempat.**

**Katalog Connected:** 20 listing contoh tambahan sudah dipublikasikan ke Supabase setelah persetujuan pada 2 Desember 2026. Total saat verifikasi 21 listing, dengan 120 kamar baru (100 tersedia). Lima kelompok pemeriksaan Cloud katalog/filter/pagination/detail lulus; enam kelompok SQL lokal lulus terpisah. Data/foto/alamat bersifat ilustrasi UAS, terpisah dari Mode Demo. Tidak mengubah akun/password, menambah pembayaran, atau mengirim email. [Daftar dan hasil aktual](docs/catalogue/README.md). Ini tidak menutup gate publikasi Phase 7 di atas.

## Product Overview

NgekosAja.com merupakan platform digital yang menghubungkan calon penghuni, penghuni, serta pemilik atau pengelola kos melalui layanan pencarian properti, pembayaran sewa, dan pengelolaan operasional dalam satu sistem yang terintegrasi.

Produk menggabungkan **Property Marketplace**, **Integrated Rental Payment**, dan **Property Management**. Phase 3 menambahkan service layer dan antarmuka bisnis terhubung untuk properti, kamar, sewa, tagihan, keluhan, pesan dan laporan. **Migration Phase 3 sudah diterapkan ke Cloud setelah persetujuan dan lulus postflight.** Uji bisnis multi-akun Cloud masih perlu dilakukan terpisah. Pembayaran Connected belum memproses uang sungguhan; Demo tetap terpisah.

[Status dan feature matrix Phase 3](docs/backend/PHASE3_COMPLETION.md), [panduan integrasi](docs/backend/INTEGRATION_GUIDE.md), [kontrak API](docs/backend/API_CONTRACTS.md), dan [bukti pengujian](docs/backend/TESTING.md).

## Key Features

| Area | Akun terhubung | Demo Produk |
| --- | --- | --- |
| Authentication | Supabase Auth, session persistence, profil, pemulihan password, role database, protected routes | Profil dan peran contoh tanpa password |
| Marketplace | Katalog aman, filter/sort/range, grid/list, galeri, favorit, perbandingan dan recent searches; katalog published dari PostgreSQL | 16 listing ilustrasi, filter gabungan, sort, favorit, perbandingan dan galeri |
| Property Management | UI/services/RPC tersedia dan migration Cloud diterapkan; uji bisnis multi-akun Cloud belum selesai | Properti/kamar, check-in/check-out, penghuni, tagihan, jadwal dan laporan |
| Rental Payment | Custom checkout + Internal Payment Simulator Cloud aktif untuk akun development yang diizinkan; fee Rp2.000, ledger/receipt atomik; Cloud E2E Tenant A/B, double-submit/retry dan isolasi invoice lulus | Checkout berhasil/gagal, admin Rp2.000, bukti cetak, reminder H-3, pencegahan pembayaran ganda |
| Maintenance & Chat | B2 menguji keluhan/analisis/notifikasi, attachment dan dua konfirmasi penyelesaian melalui JWT Cloud; konfirmasi48jam dan chat/media lain masih pending | Tracking keluhan, konfirmasi penghuni, analisis aturan teks, lampiran dan chat lokal |
| Boost Listing | Simulator Cloud Rp30.000/30 hari aktif untuk owner fixture; campaign/ledger server-only; Cloud E2E Owner A dan denial Owner B lulus | Simulasi Rp30.000/30 hari, badge Promosi, prioritas rekomendasi dan metrik interaksi lokal |
| Smart Operations | Migration16 applied, B2 UI/multi-akun/Realtime dan8manual runs lulus; dua Cron job nonaktif, deferred48jam dan scheduled run masih pending | Analisis aturan keluhan v3 dan alur invoice/reminder lokal tetap terpisah |

Coba Demo tersedia sebelum login dan memakai penyimpanan terpisah. Pengguna dapat mencoba perspektif calon penghuni, penghuni, pemilik, dan administrator tanpa membuat akun Supabase. Jumlah listing, akun, transaksi dan pendapatan demo bukan klaim pelanggan atau performa bisnis nyata.

## Technology Stack

- HTML5, CSS3, Vanilla JavaScript ES6+, SVG, Grid dan Flexbox; tanpa framework atau build frontend.
- Supabase Auth dan PostgreSQL dengan RLS untuk akun/data terhubung; SDK resmi tersedia lokal.
- LocalStorage untuk data demo; sessionStorage/localStorage untuk session Auth sesuai pilihan Ingat saya.
- Node.js >=20, Supabase CLI dan PostgreSQL native untuk tooling opsional.
- Playwright/Chromium untuk regresi browser; node:test untuk unit test.

Teknologi open-source dan layanan free tier tetap digunakan. Tidak ada layanan email tambahan atau dependency berbayar yang ditambahkan.

## System Architecture

Browser menjalankan hash router dan dua environment yang terpisah:

1. **Akun terhubung:** SDK memvalidasi session melalui Supabase Auth, memuat profil/role dari PostgreSQL, kemudian menerapkan route guard. Query tetap dibatasi RLS di server.
2. **Demo Environment:** alur bisnis berjalan pada sample data lokal. Mode ini tidak memberikan role Supabase atau menulis data bisnis Cloud.

[Arsitektur Auth](docs/auth/AUTH_ARCHITECTURE.md), [navigasi akun](docs/auth/NAVIGATION.md), dan [model data demo](docs/DATA_MODEL.md).

## Database Architecture

Database Cloud saat ini memiliki **16 migrasi, 38 tabel aplikasi dengan RLS, 64 foreign key, 52 policy public, dan 43 fungsi publik**, sesuai postflight 2 Desember 2026. Phase6 menambah dua tabel monitoring pada publication existing; Storage tetap lima bucket private dan tiga policy objek yang terjaga. Fondasi Phase1 sebelumnya memiliki 12 migrasi/31 tabel; dokumentasi historisnya tetap dipertahankan. Model mencakup identitas/role, properti/kamar, perjanjian sewa, tagihan/ledger, keluhan, chat, notifikasi, promosi dan monitoring automation.

Migration Phase3, Phase4, simulator Phase5 dan automation Phase6 sudah diterapkan ke `ngekosaja-development` setelah persetujuan masing-masing. History kini16 dengan nol pending; dua Edge simulator tetap ACTIVE versi3, verify_jwt=true, tanpa redeploy. Lima belas migration lama tidak diulang/diedit. Fingerprint seluruh row pada 35 tabel public lama dan existing schema objects terjaga. [Dry-run Cloud aktual](docs/automation/cloud-dry-run.json), [hasil Tahap A](docs/automation/cloud-stage-a-results.json), [inventaris E2E historis](docs/payment/cloud-e2e/preflight.json), dan [aktivasi simulator historis](docs/payment/cloud-activation-resume-results.json).

Migration16 bersifat aditif: tiga tabel RLS, helper/job server-only, suggestion trigger, RPC monitoring read-only dan dua publication members. Extension dan inactive jobs dipasang lewat langkah operator terpisah, bukan oleh migration. Dua settings tetap false dan tidak ada live automation. Lima provider-owned Cron function ACL masih PUBLIC EXECUTE, tetapi anon/authenticated tidak mempunyai USAGE schema Cron; akses efektif ditolak42501 sebelum eksekusi. [Keamanan](docs/automation/AUTOMATION_SECURITY.md) dan [Cron setup](docs/automation/CRON_SETUP.md).

[Schema](docs/database/DATABASE_SCHEMA.md), [ERD](docs/database/ERD.md), [Data Dictionary](docs/database/DATA_DICTIONARY.md), [RLS policies](docs/database/RLS_POLICIES.md), [migration history](docs/database/MIGRATION_GUIDE.md), [verifikasi fondasi](docs/database/PHASE1_COMPLETION.md).

## Project Structure

```text
index.html              Entry point dan metadata
css/                    Design system dan responsive layout
js/                     Router, UI dan domain Demo Produk
js/auth/                Supabase Auth, profil, role dan route guard
config/                 Konfigurasi publik browser
assets/                 Foto, font, ikon dan SDK lokal
supabase/migrations/    Migrasi PostgreSQL berurutan
supabase/tests/         Kontrak SQL untuk database test sementara
scripts/                Server lokal dan tooling administratif
tests/                 Unit/browser tests dan bukti historis
docs/                  Panduan teknis, produk dan hasil pemeriksaan
docs/archive/          Dokumen arsip; bukan instruksi operasional aktif
```

## Getting Started

```powershell
npm ci
npm run dev
```

Buka **http://127.0.0.1:5500/**. Server hanya melayani file publik dan menolak secret, tooling serta file internal. VS Code Live Server pada port 5500 juga dapat digunakan tanpa build. Membuka index.html melalui file:// hanya mendukung Demo Produk; Supabase Auth memerlukan HTTP dan internet. Gunakan origin yang sama sepanjang sesi.

## Installation & Configuration

config/runtime.js berisi Project URL dan Publishable Key yang memang publik. Untuk checkout baru, ikuti bentuk config/runtime.example.js. Jangan menambahkan service role key, server secret atau password database ke frontend.

Callback login/verifikasi/pemulihan harus masuk allowlist Supabase untuk origin yang dipakai. Workspace terhubung ke **ngekosaja-development**. Jangan melakukan config push penuh, mengubah setting hosted, menerapkan migrasi, atau membuat akun remote tanpa otorisasi yang sesuai. [Setup Auth](docs/auth/AUTH_SETUP.md) dan [setup database](docs/database/SETUP_GUIDE.md).

## Authentication & Authorization

Confirm Email dinonaktifkan pada environment development sesuai hasil pemeriksaan read-only sebelumnya. Jika signup mengembalikan session aktif, identitas/profil/role diverifikasi sebelum pengguna masuk dan menerima notifikasi berhasil. Jika tidak ada session, alur verifikasi tetap tersedia. Signup publik memberi prospect; memilih tujuan pemilik tidak memberi owner/admin.

Login menuju home; pengaturan profil memiliki menu terpisah. Logout berada paling bawah menu akun dan meminta konfirmasi. Recovery tetap memerlukan email Supabase serta callback/session pemulihan yang valid; kuota email tetap berlaku. Menonaktifkan Confirm Email bukan bukti kepemilikan inbox atau konfigurasi siap production.

[Role management](docs/auth/ROLE_MANAGEMENT.md) dan [Development Test Accounts](docs/auth/DEVELOPMENT_ACCOUNTS.md). Provisioning akun development menggunakan Admin API hanya melalui script server administratif. Perintah default membuat plan read-only; pembuatan remote memerlukan persetujuan dan password pribadi melalui terminal tersembunyi. Enam akun development kemudian dibuat setelah persetujuan dan lulus verifikasi Cloud; gunakan akun yang sudah tersedia tanpa apply ulang.

[Finalisasi Phase 2](docs/auth/PHASE2_FINALIZATION.md) mencatat kondisi Cloud terbaru serta syarat lanjut Phase 3. Keenam akun telah lulus login, profil, role, isolasi, pemulihan session SDK dan logout melalui Supabase Cloud. Fondasi development siap untuk Phase 3; akun pribadi dan password/role existing tidak diubah.

## Security

- RLS dan role database tetap menjadi batas akses server; route guard bukan pengganti RLS.
- Metadata pendaftaran tidak dapat memberikan owner/admin. RPC sensitif tidak tersedia bagi JWT pengguna biasa.
- Service key/password tidak masuk frontend, repository atau log. File privat dan receipt administratif diabaikan Git.
- Reset Data Demo hanya memengaruhi state demo di browser, bukan akun atau database Supabase.
- Tidak ada PIN, OTP, kartu atau rekening yang diminta oleh checkout simulasi.

[Audit keamanan terdokumentasi](docs/auth/security-audit-results.json). Secret scan berbasis pola bukan jaminan seluruh Git history bebas credential; jangan menaruh secret pada direktori publik server statis.

## Development Roadmap

1. Fondasi PostgreSQL, constraint, RLS, laporan dan histori migrasi: tersedia dengan bukti pemeriksaan.
2. Authentication, profil, role dan katalog publik: tersedia; enam akun development telah diprovisikan setelah persetujuan dan lulus verifikasi Cloud.
3. Integrasi workspace bisnis terhubung: implementasi lokal tersedia; migration tambahan telah diterapkan setelah persetujuan; verifikasi bisnis Cloud multi-akun masih pending.
4. Realtime, Storage private dan notifikasi aplikasi terimplementasi serta schema Cloud diterapkan; smoke delivery invoice dan upload/akses property-images dengan JWT antar-akun lulus; scope event/lampiran lain belum diverifikasi Cloud.
5. Custom checkout dan Internal Payment Simulator Cloud aktif khusus development. Fixture disetujui dan 14 kelompok Cloud E2E historis lulus; reconciliation sesuai plan. Rental denial Prospect/Admin lulus B2 dan Boost denial lulus pada [report suplemen](docs/payment/boost-denials/results.json). Manual akun pribadi masih pending; [matriks historis](docs/payment/cloud-e2e/MATRIX.md) tetap disimpan.
6. Smart Automation: implementasi lokal recurring/reminder/complaint workflow dan monitoring lulus pengujian. TahapA Cloud verified: migration16, extension, dua inactive jobs, read-only preview dan preservation. Fixture/aktivasi memerlukan approval baru; scheduled run nyata serta Cloud multi-akun Phase6 belum diuji. Gap otorisasi Phase5 tetap harus ditutup sebelum klaim fondasi Phase7 terverifikasi.
7. Kesiapan production: pengujian environment target, gateway sungguhan, pengiriman email, pemantauan, backup/restore dan evaluasi keamanan terpisah.

Roadmap bukan klaim bahwa integrasi yang belum tersedia sudah berfungsi.

## Testing

Pengujian Phase 6 dipisahkan menjadi unit, PostgreSQL scratch, native Cron SQL adapter, browser HTTP/Realtime mock, Cloud metadata, scheduled worker dan manual pengguna. Bukti ada pada [matriks aktual](docs/automation/TESTING.md); Cloud Phase 6 E2E dan scheduled worker belum dijalankan.

```powershell
npm run test:automation-audit
npm run test:automation
npm run test:automation-upgrade
npm run automation:plan
```

SQL tests membutuhkan PostgreSQL native loopback; `automation:plan` hanya review Cloud/dry-run, bukan apply. Jalankan website dengan `npm run dev` pada http://127.0.0.1:5500/. Muat ulang halaman setelah deployment; admin terhubung dapat membuka `#/admin/automation` dengan backend yang telah diterapkan. Verifikasi UI/login Cloud Phase6 masih terpisah; tidak ada tombol privileged run browser.

```powershell
npm run test:frontend
npm run test:auth-provision
npm run test:auth-repair
npm run test:database-tooling
python tests/auth_browser.py
python tests/browser_check.py
```

Tes browser membutuhkan Python, Playwright dan Chromium yang terpasang pada environment development. Website sendiri tidak memerlukan dependency Python. Untuk memisahkan artefak regresi baru dari bukti lama, gunakan NGEKOSAJA_TEST_OUTPUT. Auth browser mendukung NGEKOSAJA_TEST_ORIGIN; browser demo menerima --url.

Dengan cluster PostgreSQL test loopback yang sudah aktif:

```powershell
npm run db:test -- --native --postflight --development-accounts --backend --output=tests/backend-database-upgrade-results.json
```

Runner membuat database acak baru, lalu membersihkannya. Jangan mereset remote. SQL adapter lokal tidak menguji GoTrue/JWT/PostgREST nyata; tes browser Auth menggunakan HTTP mock. Lihat [hasil Auth](docs/auth/AUTH_TESTING.md), [hasil database](docs/database/VERIFICATION.md), dan [audit konten](docs/CONTENT_AUDIT.md). Hasil historis tetap dipertahankan.

## Deployment

Frontend dapat disajikan melalui HTTP static hosting; konfigurasi origin/callback dan akses file publik harus ditinjau untuk environment tujuan. Jangan menerbitkan .env, scripts, node_modules, supabase/.temp atau receipt administratif. Tidak ada deployment frontend atau git push. Migration database Phase 3 telah diterapkan setelah persetujuan; perubahan tersebut tercatat pada laporan backend.

Produk masih dalam pengembangan dan **belum dinyatakan siap production**. Deployment production memerlukan pemeriksaan terpisah atas Auth/email, RLS, integrasi operasional, observability dan pengelolaan secret.

## Current Limitations

- Pembayaran/Boost memakai simulator development. Checkout/receipt/Boost/isolation historis serta rental dan Boost denial Prospect/Admin lulus; pribadi manual belum diverifikasi. Demo terpisah; tidak ada koneksi bank/QRIS/dompet digital.
- Migration Phase 3 sudah diterapkan; QA bisnis Cloud multi-akun belum selesai. Tidak ada fallback ke data demo.
- Chat, notifikasi, jadwal dan analytics demo bersifat lokal, tanpa realtime/scheduler lintas perangkat.
- Analisis keluhan mencocokkan kata kunci teks; tidak menganalisis foto atau menggantikan diagnosis teknis/darurat.
- Foto demo maksimal 1 MB; kapasitas LocalStorage bergantung browser. Simpan PDF memakai dialog cetak browser.
- Booking otomatis, gateway sungguhan, seluruh event/Storage di luar invoice/notification/complaint/admin-monitor serta property/complaint attachments yang diuji, email production dan MFA end-to-end belum diverifikasi. Confirmation48jam dan scheduled worker masih pending; Cron nonaktif.
- Inbound email dan signup Cloud tanpa Confirm Email belum diuji ulang oleh cleanup konten ini.

[Demo Produk](docs/DEMO_GUIDE.md), [kredit aset](assets/CREDITS.md), dan [arsip](docs/archive/README.md).
