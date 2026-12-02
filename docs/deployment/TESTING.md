# Phase7 testing — evidence separation

Tanggal **2 Desember 2026**. Target QA adalah artifact lokal pada `/NgekosAja.com/`; **belum ada deployment GitHub Pages yang aktif dan diverifikasi**. Semua pengujian Phase7 tidak memakai credential akun Cloud atau mengirim email.

| Kategori | Hasil aktual / sumber |
| --- | --- |
| Static build |72file,54HTML/CSS asset references valid, config public demo tanpa backend key, secret findings0; `npm run build`, `npm run verify:pages` |
| Safe build unit/integration |10tes lulus: allowlist/private config exclusion, source credential rejection, output/config tamper, root/missing/case paths, junction denial, secret patterns, public mode/callback, connected defaults/callbacks, loopback artifact serving/internal path denial, workflow contract |
| Node / domain regression | **37 tes Node lulus, 0 gagal**, sudah termasuk 10 tes build di atas dan 27 tes backend-core/live-core/complaint-engine. **30 skenario domain Demo lulus** secara terpisah. [Audit final lokal](local/local-verification.json); tidak dijumlahkan sebagai Cloud tests |
| Artifact browser | [Chromium local report](local/browser-results.json): public Demo default, images/fonts/styles/scripts,12hash routes+refresh, callback stripping, responsive/mobile; actual local DOM/SDK, tidak memanggil Cloud |
| Full Demo regression |11kelompok pada dist/subpath; hasil tertanam pada report browser: marketplace/filter/detail/gallery/favorites/compare, pembayaran gagal/berhasil+fee+owner sync+receipt PDF, isolasi demo, invoice/finance, keluhan/attachment/chat, Boost/property/room/tenant workflows, persistence/reset/mobile |
| Existing Auth regression |51kelompok dengan SDK/DOM asli + **mock HTTP Auth/PostgREST**, [report](local/auth-mock/auth-browser-results.json), [transport boundary](local/auth-mock/boundary-results.json). Login/signup/logout/session/role/protected routes/profile/PKCE/recovery diuji sintetis; bukan Cloud signup atau email |
| Cloud tests Phase7 | **Belum dijalankan**: tidak signup/login akun Cloud, CORS/Realtime/Storage live atau remote mutation. Public artifact sengaja disconnected; bukti Phase1–6 terdahulu tidak dihitung sebagai tes Phase7 |
| Live GitHub Pages | **Belum dijalankan**: GitHub metadata sebelum persiapan menunjukkan has_pages=false; web read target tidak memberi bukti halaman aktif. Workflow upload/deploy/HTTPS URL harus diverifikasi setelah approval dan aktivasi |
| Manual pengguna | **Belum dilaporkan** untuk deployment ini; input password dari sesi terdahulu bukan manual test Phase7 |

Responsive browser memeriksa1440×900,1024×768,768×1024,390×844 dan360×800, public pages serta dashboard sesuai rincian JSON terbaru. Report yang gagal tidak boleh diperlakukan sebagai pass; ringkasan readiness mengikuti status report final. Console errors, resource failures dan request eksternal yang dicoba harus0. Browser smoke dan existing11kelompok Demo disimpan terpisah dari51mock Auth; jangan dijumlahkan menjadi Cloud pass.

Hasil akhir: **6 kelompok browser subpath + 11 kelompok existing Demo lulus**, termasuk5ukuran×(5public pages+3dashboard) tanpa document overflow; Console/resource errors0 dan receipt PDF berhasil. CSP `connect-src 'none'` aktif pada artifact yang diuji. Parser YAML memvalidasi workflow/permissions/dist path; syntax47file JavaScript valid dan seluruh tautan dokumen lokal valid. Migration16beserta15migration sebelumnya dan Supabase function/config files tidak berubah; SHA tersimpan di audit final. GitHub Actions/Linux/Node24 belum dijalankan; hasil Node lokal berasal dari20.12.0 dan tidak dianggap hasil CI.

## Reproduksi

```powershell
npm run test:pages
npm run build
npm run verify:pages
npm run test:pages-browser
python tests/pages_connected_regression.py
```

Node unit test hanya file sintetis dan server loopback, tidak network eksternal. QA browser memerlukan Playwright/Chromium pada environment development; website dan CI static build tidak memerlukannya. Tidak ada dependency browser berbayar yang ditambahkan. Source/runtime scripts tidak menginstal Supabase atau menjalankan CLI dari workflow.

PDF lokal di `.database-test/pages-browser/receipt-demo.pdf` membuktikan renderer cetak Chromium menghasilkan dokumen, bukan bukti deployment/payment asli. Temporary browser profiles kosong dan semua proses server milik harness ditutup saat selesai. Jangan membuka private administrative files melalui web server; preview hanya melayani dist.

## Regresi backend yang tidak diulang

SQL migration/functions/RLS/config tidak diubah Phase7, sehingga remote database/migration/E2E finansial tidak diulang. Phase6 tetap memiliki deferred48–72jam, scheduled worker StageC dan gap manual/Storage terdokumentasi. [Status aktual Phase6](../automation/CLOUD_STAGE_B.md). Local Auth mock dan public-demo flags tidak mengubah hasil Cloud historis atau mengizinkan deployment Connected.

## Pengujian setelah deployment — belum dilakukan

Periksa workflow artifact/dist dan deployed commit SHA; buka target HTTPS dan ulangi home/marketplace/detail/hash refresh, role Demo, checkout/receipt/Boost, mobile dan Console/Network. Catat tanggal, URL, commit, hasil dan batas sebagai **live Pages smoke**, terpisah dari hasil lokal. Jika Connected disetujui kemudian, audit exact callback origin/subpath, session persistence, protected routes/RLS/isolation, Realtime, Storage dan CORS terlebih dahulu; pengujian yang dapat mengirim email memerlukan scope/approval tersendiri.
