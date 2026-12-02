# Phase 7 revision readiness

**Implementasi Connected-default tersedia lokal; NO-GO untuk publikasi Connected/registrasi umum sampai gate keamanan dan approval selesai.** Target GitHub Pages tetap `https://mayceren.github.io/NgekosAja.com/`. Tidak ada klaim sudah terdeploy, public login/signup E2E lulus atau production-ready.

Perubahan konkret: build public-only values + allowlist/verifier, exact-origin HTTPS/WSS CSP, Masuk/Daftar Supabase existing, secondary Coba Mode Demo, explicit per-tab intent yang mengabaikan legacy automatic Demo, Keluar dari Demo, public payment disabled/info, redaksi fixture identity pada artifact. UI/UX dipertahankan dan RLS/server restrictions tidak diubah.

**GO untuk implementasi lokal yang telah diuji:**54 tes Node (termasuk13build),30skenario domain,9kelompok Connected/Demo browser dan11kelompok regresi UI Demo lulus. Auth mock51kelompok lulus pada artifact/subpath dan51kelompok terpisah pada source localhost, bukan Cloud pass. Unexpected errors0, lima viewport tanpa overflow, CSP mock HTTP/image/WebSocket dan receipt PDF lulus. [Testing](TESTING.md), [audit final](connected/local-verification.json). Histori Demo-only sebelumnya tidak dihitung untuk revisi ini.

**Temuan Cloud read-only aktual:**38 tabel RLS, signup Prospect dan role writer guards valid,5bucket private/3policies, delapan anonymous private reads denied/empty, public catalogue projection aman, tiga payment server writers browser-denied dan dua payment Edge OPTIONS403 untuk Pages. Namun:

1. Signup aktif dan **Confirm Email false/autoconfirm true** pada project development. Review abuse/CAPTCHA dan email delivery/rate limits sebelum membuka signup umum; CAPTCHA/delivery publik belum terverifikasi.
2. **Satu properti fixture development published**. Review/draft/archive dengan approval; jangan menghapus history atau menyembunyikan fakta dengan data frontend palsu.
3. Tiga exact Pages Auth callbacks **belum ditambahkan**. Append manual sesudah approval, pertahankan enam localhost dan jangan full config push.
4. Commit/push, aktivasi Pages, CI/deployment/live E2E dan manual test belum disetujui/dijalankan.
5. Gate backend Phase6 deferred/scheduler serta gap manual/Storage tetap belum selesai; pembukaan publik pada database development yang sama juga dapat mengubah baseline QA. Jangan mengaktifkan Cron.

[Approval plan dan langkah manual](GITHUB_PAGES_SETUP.md) memisahkan review konfigurasi/data dari persetujuan publishing serta live test yang mungkin mengirim email. [Security review](SECURITY_CHECKLIST.md), [Cloud evidence](connected/cloud-readonly-review.json), [arsitektur](DEPLOYMENT_ARCHITECTURE.md).

Tidak ada akun/project baru, perubahan password/role/Confirm Email/CORS, migration/Edge redeploy, settlement, remote reset, email, layanan berbayar, commit atau git push. Origin Pages tetap tidak diizinkan pada simulator; fitur pembayaran sungguhan belum tersedia.
