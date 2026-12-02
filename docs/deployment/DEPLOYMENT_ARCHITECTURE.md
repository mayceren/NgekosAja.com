# Deployment architecture — Connected default, optional Demo

Revisi 2 Desember 2026 menggantikan build Demo-only sebelumnya. Website tetap HTML/CSS/Vanilla JS, GitHub Pages pada `/NgekosAja.com/`, dan Supabase existing sebagai backend. Tidak ada redesign atau migrasi database.

```text
Reviewed main → GitHub Actions build/verify → dist/ → Pages (approval pending)
  Fresh visitor → Connected guest homepage → published catalogue RPC / RLS
  Masuk / Daftar → existing Supabase Auth → PostgreSQL profile / trusted roles
  Coba Mode Demo → explicit tab intent → sample LocalStorage → role selector
  Keluar dari Demo → dispose Demo UI → anonymous Connected home
```

## Safe build

[Allowlist](../../scripts/pages-public-files.json) tetap 70 source files: index, 6 CSS, 42 JS dan 21 aset/lisensi. Runtime dan `.nojekyll` generated menghasilkan **72 file**. Build tidak menyalin root repository, `.env`, config development, docs, tests, fixtures, logs, migration, dumps, node_modules atau administrative scripts.

[pages-public.json](../../config/pages-public.json) adalah input yang sengaja publik. Validator menerima hanya exact Supabase Project URL, `sb_publishable_` key, `deploymentMode:public-connected`, `defaultMode:connected`, `connectedEnabled:true`, `paymentSimulationEnabled:false`. Unknown fields, secret keys, project lain dan flag settlement aktif ditolak. `config/runtime.js` development tidak dievaluasi/disalin; environment secret tidak dibaca. Publishable Key bukan otorisasi admin: RLS dan API server tetap menegakkan akses.

Symlink, traversal, output tambahan, credential patterns, asset root-absolute/missing/case mismatch dan runtime berbeda ditolak verifier. Hanya fixed `dist/` yang telah dicek berada langsung di root project dapat diganti. Dist diabaikan Git. Build publik meredaksi empat alamat fixture dari allowlist UI payment yang hanya relevan lokal; source development dan semua pembatasan server tetap utuh. Verifier menolak identitas fixture literal dalam artifact.

## CSP dan subpath

Index artifact mendapat `no-referrer` serta CSP: scripts/font self; styles self/inline untuk UI existing; images self/data/blob dan exact origin Storage project; object none, base/form self. `connect-src` hanya:

```text
https://wfmhsbdfdcugxblqsaob.supabase.co
wss://wfmhsbdfdcugxblqsaob.supabase.co
```

Tidak ada wildcard jaringan, unsafe-eval, CDN atau origin pembayaran tambahan. CSP memperbolehkan koneksi yang sah; RLS/Storage/Edge masih menentukan otorisasi. Mock browser menguji fetch Auth/REST/signing, signed image dan WebSocket tanpa terhubung ke Cloud. Source localhost tidak diberi CSP artifact ini.

Assets HTML relatif dan fonts CSS relatif bekerja pada subpath. Navigasi hash `#/...` mempertahankan index pada refresh. Callback builder memakai `index.html?auth_flow=...` dalam directory project, membuang hash/query sebelumnya. Receipt memakai DOM/print styles existing.

## Session dan pemisahan Demo

Legacy `localStorage:ngekosaja.mode.v3=demo` diabaikan saat startup. Hanya `sessionStorage:ngekosaja.demo.intent.v1=explicit`, ditulis setelah pilihan Demo, yang mempertahankan mode saat refresh. Tab baru dengan hanya preferensi lama mulai Connected; pilihan satu tab tidak memaksa tab lain berpindah. SessionStorage yang diblokir masih memungkinkan Demo volatil, tanpa jaminan refresh.

Auth callback yang valid selalu memilih Connected dan membersihkan intent Demo. Masuk/Daftar tidak menjalankan `registerDemo`; error Cloud tidak mengubah mode atau membuat identitas lokal. Masuk Demo ditolak ketika identitas Supabase aktif. Entry/exit membersihkan client, subscription, cache, pending payment UI dan percakapan terpilih; data sample tidak dihapus kecuali Reset. Auth persistence/PKCE/profile/role/protected routes existing dipertahankan.

Public `paymentSimulationEnabled:false` menolak capability/settlement sebelum transport dan menyajikan info Demo pada checkout/tagihan/Boost. Demo memakai simulator lokal existing. Flag frontend bukan security boundary server: payment RPC server-only, exact development identities, project/environment checks, JWT dan CORS server tidak dilonggarkan.

## Actions dan publication gate

[Workflow](../../.github/workflows/deploy-pages.yml) hanya menguji build offline, build, verify, upload dist dan deploy resmi. Build `contents:read`; deploy `pages:write`/`id-token:write`, branch main/environment guard; enablement false, checkout credentials tidak disimpan. Tidak ada command Supabase atau secrets backend. Belum ada workflow/deployment live pada revisi ini.

Implementasi lokal tidak memberi persetujuan publikasi. Audit Cloud read-only menemukan risiko Auth dan published fixture; [approval plan](GITHUB_PAGES_SETUP.md) dan [security review](SECURITY_CHECKLIST.md) harus diselesaikan. Phase6 deferred/scheduler belum ditutup; tidak ada Cron activation.
