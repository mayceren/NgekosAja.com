# Phase 7 revision — testing evidence

Tanggal **2 Desember 2026**. Connected default dan Demo opsional diuji lokal; **login/signup publik di deployment URL belum diuji**. Tidak ada Cloud signup/login/email atau remote write dalam suite revisi ini.

| Kelompok | Bukti dan batas |
| --- | --- |
| Build/verifier |72 allowlisted files,54 HTML/CSS asset references; Connected true, payment false, public-only runtime, credential scan0. `npm run build` / `npm run verify:pages` |
| Build unit/integration |13 tes lokal lulus: input/config/secret validation, output tamper, paths/casing/junction, explicit Demo persistence/migration/callback, public payment pre-transport denial dan workflow/preview boundary |
| Regresi lokal akhir | **54 tes Node lulus/0 gagal**, termasuk 13 build dan backend-core/live-core/complaint-engine/payment Edge mock; **30 skenario domain Demo lulus** terpisah. [Audit revisi](connected/local-verification.json), tanpa Cloud calls |
| Auth artifact mock | **51 kelompok lulus**, SDK/DOM asli pada `/NgekosAja.com/` dengan HTTP mock, [hasil](connected/auth-artifact-mock/auth-browser-results.json), [boundary](connected/auth-artifact-mock/boundary-results.json). Signup session/no-session/duplicate, login/password, profile/role, session reload/logout, PKCE, recovery, email change, denied routes dan signed-in Demo refusal. Bukan Cloud Auth pass |
| Connected/Demo artifact browser | [Hasil terbaru](connected/browser-results.json): default/legacy preference, real forms, signup gagal tidak membuat Demo, empty/error catalogue, explicit role/refresh/reset/exit, responsive, exact-origin CSP mock fetch/image/WebSocket, blocked public payment. Report status harus passed sebelum readiness lokal dianggap lulus |
| Full Demo regression |11 kelompok UI existing dijalankan oleh harness pada artifact setelah explicit Demo setup; receipt PDF dan hasil tersimpan di report browser. Tidak mengirim request backend selama Demo |
| Source localhost Auth |51 kelompok Auth mock juga lulus pada source development, [report](connected/auth-source-mock/auth-browser-results.json), [boundary](connected/auth-source-mock/boundary-results.json); menjaga kompatibilitas alur akun existing tanpa CSP artifact. Tidak dijumlahkan sebagai Cloud pass |
| Cloud read-only aktual | [Review](connected/cloud-readonly-review.json): schema/RLS/role/Storage metadata, GET Auth settings, anonymous catalogue/private-read checks dan payment OPTIONS. **Published fixture check gagal (count1)**; tujuh kontrol lain lulus. Tidak disimpulkan semua security siap publik |
| Live Cloud Auth/Realtime/Storage | **Belum dijalankan dalam revisi**: tidak membuat akun, mengirim email, memakai existing private accounts, upload atau settlement. Mock WebSocket/signing membuktikan CSP compatibility saja, bukan RLS lintas-user live |
| GitHub Actions/Pages live | **Belum dijalankan**. Local Node20.12.0/Windows bukan bukti CI Linux/Node24 atau URL deployment aktif |
| Manual pengguna | Belum dilaporkan untuk revisi ini |

Raw report build Demo-only sebelumnya dalam `local/` dipertahankan sebagai **histori**, bukan hasil revisi Connected. Receipt gagal awal pada `connected/` juga dipertahankan: predicate polling harness berbenturan dengan CSP dan mock capability/route assertion belum sesuai router backend. Perbaikan hanya pada harness/error UI; CSP script-src self tidak dilonggarkan dan tidak ada request yang lolos ke Cloud.

**Hasil final browser: 9 kelompok Connected/Demo + 11 kelompok regresi UI Demo lulus.** Signup duplicate/failure hanya memanggil endpoint mock satu kali, tanpa identitas Demo baru atau recovery/resend otomatis; explicit Demo/refresh/exit dan lima viewport lulus, unexpected JavaScript/Console/resource failures0. CSP mock signing/image/WebSocket lulus; payment publik berhenti sebelum transport. Ini tidak membuktikan login/signup Cloud atau delivery email publik. Audit syntax49file dan seluruh tautan dokumen lokal valid; backend migrations/functions/config dan frozen B2 artifacts tidak berubah.

## Menjalankan QA aman

```powershell
npm run test:pages
npm run build
npm run verify:pages
npm run test:pages-browser
python tests/pages_connected_regression.py --artifact
```

Harness memulai server loopback miliknya, browser profiles baru, mock exact Supabase HTTP origin dan memblokir transport eksternal lainnya; WebSocket mock tidak melakukan connect_to_server. Form email/password memakai nilai sintetis, tidak credential akun Cloud. Mock signup/recover/resend tidak mengirim email. CSP tetap aktif; polling test memakai DevTools function calls agar tidak memerlukan unsafe-eval di produk. Semua server milik harness ditutup pada finally.

Viewport1440×900,1024×768,768×1024,390×844 dan360×800 mencakup login/register Connected, public Demo pages dan Owner/Tenant/Admin dashboards. Console/error yang berasal dari response422/503 yang sengaja dimock dipisahkan dari unexpected script/resource/CSP failures. Tidak menghitung response error yang sengaja diuji sebagai kegagalan aplikasi; tidak mengabaikan error lain.

## Batas dan langkah live setelah approval

SQL migration, server payment functions, RLS/grants/config tidak diubah; remote migration/financial tests tidak diulang. Regresi domain/core/Edge yang relevan dicatat terpisah dalam audit akhir revisi. Phase6 deferred48jam dan scheduled worker tetap [pending](../automation/CLOUD_STAGE_B.md).

Sesudah security gate dan deployment disetujui: verifikasi commit/artifact/HTTPS/subpath, lalu login/logout/session/protected routes memakai akun testing existing melalui terminal privat/browser, dengan plan dan approval tersendiri. Signup/verification/recovery/email change harus mempunyai scope serta penerima email yang disetujui; jangan mengulang kejadian pengiriman email otomatis. Catat hasil live dan manual terpisah dari mock. Jangan membuat ulang akun, reset remote, mengaktifkan Cron atau menambah payment origin sebagai bagian hosting.
