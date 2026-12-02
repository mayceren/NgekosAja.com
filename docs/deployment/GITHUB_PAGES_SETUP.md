# GitHub Pages setup dan approval plan

Target: **https://mayceren.github.io/NgekosAja.com/** pada repository existing [mayceren/NgekosAja.com](https://github.com/mayceren/NgekosAja.com), branch main. **Default Connected, Demo hanya setelah dipilih.** Build tersedia lokal; belum ada bukti deployment live yang lulus. Tidak ada commit/push, aktivasi Pages atau perubahan Supabase dalam revisi ini.

## Build dan preview

```powershell
npm run test:pages
npm run build
npm run verify:pages
npm run preview:pages
```

Buka **http://127.0.0.1:5501/NgekosAja.com/**. Preview hanya melayani dist. **Preview sekarang memakai Supabase existing**: tindakan akun nyata dapat membuat akun/meminta email/mengubah profil. Untuk QA tanpa efek Cloud gunakan harness mock berikut, bukan akun pribadi atau development:

```powershell
npm run test:pages-browser
python tests/pages_connected_regression.py --artifact
```

Browser QA memerlukan Python/Playwright existing; website dan build CI hanya memerlukan Node >=20. Workflow memakai Node24, tanpa npm install atau dependency backend. [Hasil terpisah](TESTING.md).

## Approval A — security/configuration, belum diberikan

Audit [read-only aktual](connected/cloud-readonly-review.json) pada 2 Desember menunjukkan signup aktif, Confirm Email nonaktif/autoconfirm true, Site URL `http://localhost:5500`, hanya enam callback localhost, email limit raw2, dan satu published property milik fixture development. CAPTCHA dan kesiapan delivery email publik belum terverifikasi. Tidak ada email/login/signup sungguhan yang dicoba.

Sebelum deployment Connected terbuka, pengguna harus mereview dan menyetujui scope yang spesifik:

1. **Data publik:** review properti fixture published melalui Dashboard sendiri. Rekomendasi: kembalikan listing pengujian ke draft/arsip, mempertahankan transaksi/relasi/history. Belum ada persetujuan untuk update ini; jangan menghapus akun atau record. Sesudahnya ulangi read-only aggregate sampai fixture published0. Identitas fixture tidak dicantumkan dalam report publik.
2. **Pendaftaran:** review Confirm Email, signup availability, abuse controls/CAPTCHA, rate limits dan penerima email yang didukung. Rekomendasi sebelum signup umum: konfirmasi email dan proteksi abuse yang sesuai, dengan kapasitas delivery yang terverifikasi. Jangan sekadar menyalakan Confirm Email bila email tidak dapat diterima pengguna; pertahankan NO-GO pendaftaran umum sampai ada alur yang layak dan disetujui. Tidak menambah SMTP/provider/project atau layanan berbayar otomatis.
3. **Callback:** append tepat tiga URL berikut via Dashboard → Authentication → URL Configuration → Redirect URLs; pertahankan enam URL localhost existing. Jangan melakukan full config push.

```text
https://mayceren.github.io/NgekosAja.com/index.html?auth_flow=verify
https://mayceren.github.io/NgekosAja.com/index.html?auth_flow=recovery
https://mayceren.github.io/NgekosAja.com/index.html?auth_flow=email-change
```

Enam callback yang terbukti masih existing:

```text
http://127.0.0.1:5500/index.html?auth_flow=verify
http://127.0.0.1:5500/index.html?auth_flow=recovery
http://127.0.0.1:5500/index.html?auth_flow=email-change
http://localhost:5500/index.html?auth_flow=verify
http://localhost:5500/index.html?auth_flow=recovery
http://localhost:5500/index.html?auth_flow=email-change
```

Site URL global tetap localhost sampai ada persetujuan tersendiri; aplikasi selalu menyuplai redirectTo pada signup/recovery/email change. Review email template bila memakai SiteURL sebagai link alih-alih RedirectTo/ConfirmationURL. Tidak memakai wildcard github.io. Origin browser adalah `https://mayceren.github.io`, tanpa subpath. **Jangan menambah origin ini ke PAYMENT_ALLOWED_ORIGINS**; approval Auth bukan approval pembayaran.

Jika tujuan tetap portfolio Rp0 tanpa layanan tambahan, batasi dahulu preview/audience dan tunda pembukaan signup umum sampai kendala email/security selesai; formulir Supabase tetap diimplementasikan. Supabase project terpisah bukan kebutuhan langsung dari audit RLS saat ini; baru pertimbangkan isolasi gratis jika preview terbuka harus berjalan bersamaan dengan fixture/QA development yang masih aktif, setelah persetujuan. Tidak membuat project/akun atau mengubah password existing.

## Approval B — commit/push dan hosting, belum diberikan

Setelah A direview/ditutup dan local checks lulus:

1. Review `git diff` serta untracked files. Stage hanya perubahan yang disetujui: build/verify/preview/public config/allowlist, guard Auth/payment, tests/docs/README dan workflow. Jangan stage env, scratch, dist atau file VS Code yang tidak terkait.
2. Setelah persetujuan: commit, lalu `git push origin main`. Revisi ini belum menjalankan keduanya.
3. Buka [Settings → Pages](https://github.com/mayceren/NgekosAja.com/settings/pages); pilih **GitHub Actions** sebagai source. Workflow tidak mengaktifkan Pages otomatis.
4. Periksa **Deploy NgekosAja to GitHub Pages** pada Actions. Jalankan Run workflow/main bila diperlukan setelah konfigurasi source. Pastikan build/deploy sukses dan commit SHA sesuai review.
5. Buka target HTTPS; uji home/Cari Kos/refresh/login/logout/session/role, Demo opt-in/exit/mobile dan Console/Network. Demo tidak boleh mengirim request bisnis Cloud; Connected harus menggunakan exact project origin dan error/empty state yang jujur.
6. Signup/recovery/email change live memerlukan scope approval test tersendiri karena dapat membuat akun/mengirim email. Password hanya terminal privat/login browser; tidak chat/file/args. Jangan memakai akun pribadi untuk automated test atau membuat ulang akun fixture.

Public live login/signup belum dapat diklaim dari mock atau GET settings. Jangan menjalankan migration/Edge deploy/reset/Cron untuk hosting ini. Push berikutnya ke main otomatis menjalankan workflow yang sama; publikasi tetap harus mengikuti review project.

Referensi resmi yang diperiksa 2 Desember 2026: [GitHub Pages workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages), [Supabase redirects](https://supabase.com/docs/guides/auth/redirect-urls), [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits), [keterbatasan email bawaan](https://supabase.com/docs/guides/auth/auth-smtp). Tidak ada layanan tambahan yang dipasang.
