# GitHub Pages — NgekosAja.com

Target: **https://mayceren.github.io/NgekosAja.com/**. Repository existing: [mayceren/NgekosAja.com](https://github.com/mayceren/NgekosAja.com), branch `main`, public. Inspeksi metadata GitHub 2 Desember 2026 menunjukkan `has_pages=false`; persiapan lokal tidak mengaktifkan Pages. Belum ada deployment atau pengujian URL publik yang berhasil diverifikasi pada tahap ini.

## Persiapan lokal

Node >=20 cukup untuk build; workflow memakai Node24. Build tidak memerlukan npm install, Supabase CLI, secret atau database. Website mempertahankan HTML/CSS/Vanilla JS dan aset lokal.

```powershell
npm run test:pages
npm run build
npm run verify:pages
npm run preview:pages
```

Buka **http://127.0.0.1:5501/NgekosAja.com/**. Preview hanya melayani allowlist artifact `dist/` pada subpath tersebut. Root repository, dokumen internal, migration, tooling, node_modules dan credentials tidak dilayani. Hentikan preview dengan Ctrl+C.

QA browser opsional pada environment yang sudah memiliki Python dan Playwright/Chromium:

```powershell
npm run test:pages-browser
python tests/pages_connected_regression.py
```

Harness memiliki server lokal dan menutupnya sesudah tes; seluruh request eksternal diblokir sebelum transport. Browser test pertama menggunakan artifact Demo; test kedua memakai SDK dan Auth HTTP mock pada source lokal, bukan login Supabase Cloud. [Hasil dan batas pengujian](TESTING.md).

## Commit, push dan aktifkan — dilakukan setelah pengguna menyetujui publikasi

Persiapan ini **tidak melakukan commit, push atau mengubah Settings Pages**. Review `git diff` dan semua file baru, pastikan tidak ada credential/data pribadi yang akan masuk repository public. `dist/` diabaikan Git dan dibangun ulang oleh Actions. Jangan memakai `git add .` tanpa memeriksa file yang disertakan.

1. Stage file Phase7 yang direview: `.github/workflows/deploy-pages.yml`, script build/verify/preview dan manifest, tiga file guard `js/auth/`, package/.gitignore, tests terkait dan `docs/deployment/` serta README. Gunakan Source Control VS Code untuk memilih file; jangan stage `.env`, scratch atau output `dist`.
2. Commit lalu push ke `main` setelah persetujuan. Contoh setelah staging: `git commit -m "Prepare GitHub Pages public demo"`, lalu `git push origin main`.
3. Buka [Settings → Pages](https://github.com/mayceren/NgekosAja.com/settings/pages); pilih **GitHub Actions** pada Build and deployment → Source. Tidak memilih root branch atau folder docs sebagai publishing directory.
4. Pada **Actions**, periksa workflow **Deploy NgekosAja public demo to GitHub Pages**. Jika push pertama terjadi sebelum Pages diaktifkan, jalankan **Run workflow** pada branch `main` setelah memilih source. Kegagalan konfigurasi pertama bukan alasan mengaktifkan Pages lewat script.
5. Pastikan job `build` dan `deploy` sukses. Buka URL pada environment `github-pages`, harus sama dengan target di atas. Deployment belum boleh dinyatakan lulus hanya dari hasil lokal atau artifact upload.
6. Uji home, Cari Kos, detail, refresh hash route, role Demo, checkout simulasi, receipt, Boost, keluhan/chat dan mobile. Periksa Console/Network; public demo seharusnya tidak mengirim request Supabase.

Push ke `main` berikutnya otomatis membangun dan menerbitkan artifact setelah konfigurasi awal ini. Workflow juga mendukung manual dispatch. Tidak memakai Cloudflare/Vercel/domain berbayar. Workflow hanya memasang Node, menguji build offline, membuat/validasi `dist`, upload Pages artifact dan deploy lewat Actions resmi. Tidak ada npm dependency install atau command Supabase.

## Supabase Auth — hanya bila Connected Mode disetujui terpisah

Artifact sekarang menggunakan `connectedEnabled:false` dan **tidak menyertakan Project URL/key**. Login/daftar/pemulihan di public demo adalah alur ilustrasi lokal tanpa password akun nyata/email. Jangan mencoba callback email sungguhan di versi ini; callback Auth yang masuk dibersihkan tanpa exchange. Development source tetap mendukung Auth existing.

Setelah deployment aktif **dan audit/persetujuan Connected Mode tersendiri**, pengguna dapat menambahkan exact Redirect URLs berikut melalui **Supabase Dashboard → Authentication → URL Configuration**:

```text
https://mayceren.github.io/NgekosAja.com/index.html?auth_flow=verify
https://mayceren.github.io/NgekosAja.com/index.html?auth_flow=recovery
https://mayceren.github.io/NgekosAja.com/index.html?auth_flow=email-change
```

`A.callbackUrl()` menghasilkan tiga URL tersebut dari origin HTTPS/subpath saat ini; hash route dan query sebelumnya dibuang. Pertahankan localhost yang dicatat pada [setup Auth existing](../auth/AUTH_SETUP.md), jangan menggantinya. Hosted Auth configuration tidak dibaca ulang atau diubah pada Phase7; daftar berikut bersumber dari dokumentasi existing, bukan klaim audit Cloud terbaru:

```text
http://127.0.0.1:5500/index.html?auth_flow=verify
http://127.0.0.1:5500/index.html?auth_flow=recovery
http://127.0.0.1:5500/index.html?auth_flow=email-change
http://localhost:5500/index.html?auth_flow=verify
http://localhost:5500/index.html?auth_flow=recovery
http://localhost:5500/index.html?auth_flow=email-change
```

Tidak memakai wildcard `https://mayceren.github.io/**`. Site URL adalah fallback untuk flow tanpa `redirectTo`; perubahan menjadi `https://mayceren.github.io/NgekosAja.com/` harus direview/disetujui tersendiri, bukan dilakukan saat deployment Demo. Pengaturan callback saja belum mengaktifkan Connected Mode: build config, session, RLS, Realtime, Storage, email quota dan CORS perlu audit tersendiri. Tidak mengirim email untuk tahap ini.

Origin browser adalah **`https://mayceren.github.io`**, tanpa subpath. Jangan menambah origin ini ke payment simulator allowlist otomatis; approval Auth tidak memberi izin settlement publik. Simulator tetap development-only dan seluruh RLS/Edge/settings Cloud tidak diubah. Tidak ada migration/deployment Edge/reset/aktivasi Cron.

Referensi yang diperiksa 2 Desember 2026: [GitHub custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [Supabase Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls). Referensi menjelaskan konfigurasi; bukan bukti project sudah terdeploy.
