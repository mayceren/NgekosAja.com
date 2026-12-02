# Phase7 — readiness

**GO untuk review persiapan deployment public Demo; belum GO untuk menyatakan website sudah terdeploy atau Connected Mode publik aktif.** Tanggal2Desember2026. Ini melaksanakan revisi hosting pengguna ke GitHub Pages, tanpa mengganti framework/UI atau menutup gate backend Phase6 yang masih tersisa.

Implementasi lokal:

- Explicit static build70source files +2generated menjadi `dist/`, verifier paths/credential/allowlist, local subpath-only preview dan `.gitignore` dist.
- Workflow resmi build/verify/artifact/deploy, Node24, minimum permissions, main/environment/concurrency guards, tanpa backend commands/secret. Belum pernah dijalankan di GitHub pada tahap persiapan ini.
- Public runtime Demo-only, tanpa URL/key backend; mode/callback guard tidak memulihkan Cloud session. Local Connected existing tetap didukung dan51kelompok Auth mock lulus.
- 10 tes build lulus; Chromium subpath/asset/navigation/responsive dan 11 kelompok existing Demo regression lulus pada scope report, tanpa request Cloud/email. [Testing dan bukti aktual](TESTING.md).

Audit akhir: **37 tes Node (termasuk10build),30skenario domain,6kelompok browser subpath,11kelompok UI Demo dan51kelompok Auth mock lulus**. Lima viewport mencakup5public pages dan3dashboard tanpa overflow; syntax47file dan YAML workflow valid. Seluruhnya lokal/mocked, bukan Cloud/deployed Pages. [Evidence](local/local-verification.json).

Tersisa sebelum klaim deployment berhasil:

1. Persetujuan pengguna untuk commit/push dan mengaktifkan GitHub Pages. Tidak ada remote publishing pada persiapan ini.
2. Settings→Pages source GitHub Actions dan successful build/deploy workflow pada commit yang direview.
3. Live HTTPS/subpath smoke dan manual pengguna; URL target belum diverifikasi aktif.

**Connected Mode, konfigurasi Supabase Auth dan settlement publik tidak termasuk GO ini.** Exact Redirect URLs dan localhost yang harus dipertahankan sudah disiapkan pada [setup](GITHUB_PAGES_SETUP.md); jangan mengubah Cloud otomatis. Jangan menambah origin Pages ke payment simulator. Untuk Connected, perlu audit/persetujuan terpisah dan penutupan gate relevan Phase6; saat ini dua jobs Cron tetap tidak diaktifkan oleh Phase7.

Status Phase6 tetap [NO-GO penutupan penuh](../automation/CLOUD_STAGE_B.md): deferred confirmation menunggu4Desember2026 pukul18.29WIB dalam window asli, scheduled worker StageC belum dibuktikan/disetujui, serta manual akun pribadi/Storage lain yang tercatat. Public Demo adalah deployment terpisah sesuai instruksi terbaru, bukan pernyataan backend siap production.

Tidak ada git push, migration/Edge deployment ulang, reset, perubahan akun/password/role, email atau layanan berbayar. [Arsitektur](DEPLOYMENT_ARCHITECTURE.md), [security review](SECURITY_CHECKLIST.md), [langkah operator](GITHUB_PAGES_SETUP.md).
