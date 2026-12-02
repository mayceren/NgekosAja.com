# Deployment architecture

Phase7 mempersiapkan **public product demonstration** melalui GitHub Pages. UI/UX, framework, data model dan Supabase development existing dipertahankan. Branding tetap NgekosAja.com sebagai platform PropTech; tidak menambah label akademik pada interface.

```text
Repository public / main (setelah push disetujui)
    GitHub Actions build: contents:read
      Node24 → unit tests offline → allowlist build → artifact verification
      dist/ → upload-pages-artifact
    GitHub Actions deploy: pages:write + id-token:write
      configure-pages (enablement:false) → deploy-pages
    https://mayceren.github.io/NgekosAja.com/
      Demo role switching → LocalStorage → simulated business flows

Development source / localhost
    config/runtime.js existing → Supabase Auth/PostgreSQL/RLS/Realtime/Storage
    Backend deployment, fixture tests and automation remain separate approvals
```

## Artifact boundary

[Explicit file manifest](../../scripts/pages-public-files.json) berisi 70 file: index, 6 CSS, 42 JS aplikasi dan 21 aset lokal/lisensi yang diperlukan. Dua file generated (`config/runtime.js`, `.nojekyll`) menghasilkan **72 file** dalam dist. File baru di root, js, assets atau directory lainnya tidak otomatis ikut artifact: manifest harus direview untuk menambahnya. Markdown internal, tests/fixtures/results, migration/dumps, logs, `.git`, `.github`, tooling, node_modules dan `.env` tidak disalin.

[Build library](../../scripts/lib/pages-build.mjs) memakai Node standard library; tidak membaca environment secret atau runtime config development. Config browser generated hanya berisi `deploymentMode:public-demo`, `defaultMode:demo`, `connectedEnabled:false`. Tidak ada Supabase URL, publishable key, service key, password atau session di config tersebut. SDK yang sudah lokal tetap tersedia sebagai aset existing, tetapi public demo tidak membuat client atau koneksi Cloud.

Build memvalidasi seluruh source allowlist sebelum mengganti **hanya directory dist yang telah diverifikasi berada langsung di root project**. Symlink input/output ditolak. Verify menolak file output tambahan, runtime config berbeda, pola credential, missing/root-absolute/path-escaping asset dan casing tidak cocok. Tidak menggunakan seluruh root repository sebagai artifact. Dist diabaikan Git; workflow selalu membangunnya ulang.

Hanya index dalam artifact mendapat meta Referrer Policy `no-referrer` dan CSP publik: script/font dari self, gambar self/data/blob, style self/inline untuk UI existing, **connect-src 'none'**, object none, base/form self. Browser menolak HTTP API dan WebSocket dari Demo sebagai lapisan tambahan. Source index dan development Connected tidak diberi CSP ini. CSP/meta bukan pengganti RLS; fitur backend tetap memerlukan persetujuan dan audit tersendiri.

## Routing dan state

Asset HTML relatif (`css/...`, `js/...`, `assets/...`) dan font CSS relatif (`../assets/...`) bekerja pada subpath. Navigasi menggunakan `#/...`; server menerima index yang sama saat refresh, tanpa SPA rewrite atau404 fallback. History Auth mempertahankan `location.pathname`, dan callback builder mempertahankan directory project. Receipt dicetak dari DOM yang sama, tanpa stylesheet root-absolute atau URL backend baru.

Demo memakai namespace LocalStorage existing, dipisahkan dari Auth sessions dan data backend. Public build memaksa Demo meskipun browser menyimpan preferensi connected; callback nyata dibersihkan, mode switch connected ditolak dan tombol terkait diganti pemilih peran dengan komponen existing. Source localhost tanpa flag public tetap berperilaku seperti sebelumnya. Ini kontrol produk; otorisasi backend tetap harus ditegakkan RLS/Edge, bukan mengandalkan flag frontend.

## Workflow privileges dan batas

Build hanya `contents:read`; checkout tidak menyimpan credential Git. Deploy saja mendapat `pages:write` dan `id-token:write`, memakai environment `github-pages` dan hanya branch main. Concurrency tidak membatalkan deployment yang sedang berjalan. Tidak ada Supabase secret, npm install, third-party action, migration, seed, Auth admin, Edge deploy atau Cron activation. Setup Pages tidak otomatis mengaktifkan hosting (`enablement:false`).

Actions resmi yang diverifikasi pada2Desember2026: checkout v6, setup-node v6, configure-pages v5, upload-pages-artifact v4 dan deploy-pages v5. Workflow belum dijalankan di GitHub; kompatibilitas runner/action dan permissions aktual masih harus dibuktikan pada deployment pertama. [Setup](GITHUB_PAGES_SETUP.md).

Phase6 deferred48jam dan scheduled worker yang belum lulus tidak diubah menjadi lulus oleh Phase7. Public Demo dapat dipersiapkan terpisah sesuai keputusan pengguna; deployment Connected dan kesiapan backend penuh tetap mempunyai gate sendiri.
