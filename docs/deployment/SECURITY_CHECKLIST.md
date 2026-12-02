# Public demonstration security review

Pemeriksaan lokal **2 Desember 2026**, bukan sertifikasi keamanan production.

| Area | Hasil / batas |
| --- | --- |
| Artifact | Explicit70file source +2generated; verifier menolak file tambahan, symlink, traversal, asset root-absolute/casing salah |
| Secrets | Scan seluruh text artifact untuk sb_secret, private keys, GitHub tokens, URI database berpassword, service-role assignment/JWT; temuan0 pada build aktual. Pattern scan bukan pembuktian bahwa semua kemungkinan secret format terdeteksi |
| Public runtime | Config generated tidak membaca runtime development/env; tidak ada URL/key Supabase, credential akun, session atau password |
| Demo boundary | connectedEnabled=false; stored preference/callback tidak memulihkan Cloud client; public UI hanya demo lokal, tidak menerima password sungguhan |
| Browser policy | CSP pada index artifact memakai connect-src none, scripts/font self, object none dan Referrer Policy no-referrer. Gambar data/blob dan inline styles existing tetap didukung; source Connected tidak diubah policy-nya |
| Payment safety | Checkout/receipt/Boost hanya state demo; tidak menambah Pages origin pada Edge allowlist atau mengubah development-fixture guard |
| Browser QA | Semua external HTTP diblokir sebelum transport, service workers blocked; Auth regression memakai HTTP mock dan WebSocket denial. Cloud/email requests terkirim0 |
| Workflow | Official actions; build contents:read; deploy pages:write/id-token:write saja; main/environment guard; tidak ada Supabase secrets atau command backend |
| Supabase | Tidak ada perubahan migration, SQL, RLS/grants, functions, Auth users/roles/password, CORS, Realtime publication, Storage bucket/policy, Cron atau hosted config |
| Repository public | Hanya website artifact yang diupload; repository public itu sendiri tetap memperlihatkan semua file yang dicommit. Allowlist dist tidak melindungi secret yang terlanjur masuk Git history. Review staging sebelum push |
| Account privacy | Tidak memakai akun pribadi/development untuk tes Phase7; tidak provisioning/reset/signup/email Cloud. Nama/alamat demo frontend adalah data ilustrasi, bukan credential Auth |
| Logs | Bukti test lokal berisi hasil tersanitasi dan fixture sintetis; PDF/scratch berada dalam .database-test yang diabaikan Git. Tidak ada password/token Cloud yang dimasukkan ke runner |
| Remote actions | Belum ada push, activation Pages, Cloud configuration mutation atau deployment; membutuhkan persetujuan pengguna |

Checklist operator sebelum publikasi: review perubahan/staging, jalankan build/verifier, periksa artifact hanya72file dan hasil tes terbaru. Setelah publikasi: pastikan HTTPS, URL subpath, Console/Network tanpa Cloud request di Demo, responsive dan refresh; catat hasil live terpisah. Untuk menyalakan akun Connected, lakukan audit/persetujuan tersendiri terlebih dahulu. Tetap pertahankan email quota, session security, RLS dan larangan settlement publik.

[Hasil test](TESTING.md), [deployment guide](GITHUB_PAGES_SETUP.md), [arsitektur](DEPLOYMENT_ARCHITECTURE.md).
