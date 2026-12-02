# Connected public security review

Status **2 Desember 2026: NO-GO untuk membuka Connected/registrasi umum**, meskipun revisi lokal dapat direview. Ini bukan sertifikasi production. [Evidence Cloud read-only](connected/cloud-readonly-review.json); tidak memakai akun/password, service key, email atau data fixture baru.

| Area | Hasil aktual / batas |
| --- | --- |
| Supabase target | Existing ngekosaja-development, health diverifikasi; tidak membuat project lain |
| Auth | GET settings200: signup aktif, email provider aktif, mailer_autoconfirm true. CLI diff juga memastikan Confirm Email false; **blocker review signup umum** |
| Callback | Hosted hanya enam exact localhost callbacks, Site URL localhost. Tiga Pages callbacks perlu approval/manual append; tidak ada perubahan otomatis |
| Email/abuse | Email rate config raw2 dan cooldown1m; sign-in/signups30, refresh150, verification30 tersimpan sebagai raw config. Bukan load/abuse test. CAPTCHA tidak terobservasi pasti; manual review wajib |
| RLS/schema |16 migrations,38 RLS tables,52 policies; invalid constraints/indexes dan unsafe definer paths0 |
| Anonymous access | GET delapan tabel privat: ditolak atau kosong. public_listings RPC200, projection tanpa owner/tenant/email/phone/room identity fields |
| Published fixture | **Satu properti fixture development published**. Marker tidak tampak pada projection, tetapi data testing tetap dapat terlihat. Review/draft/archive memerlukan approval; tidak diubah atau dipakai sebagai properti publik nyata secara diam-diam |
| Role elevation | Signup trigger aktif/default Prospect; server_grant_role tidak executable anon/authenticated. user_roles memiliki SELECT policy, tidak memberi owner/admin lewat metadata form |
| Storage | Lima private buckets dan tiga object policies, MIME/size limits tersimpan. Tidak ada upload/download private live pada revisi ini; cross-user JWT evidence terdahulu tetap historis |
| Payments | Tiga financial server writers tidak executable browser; dua Edge ACTIVE v3/verify_jwt. OPTIONS dari Pages untuk kedua simulator403, tanpa Access-Control-Allow-Origin Pages. Tidak memanggil settlement |
| Public payment UI | Public flag false menolak sebelum capability/Auth/Edge transport; checkout/Boost/tagihan memberi informasi Demo, tidak menandai paid palsu. Pembatasan server tidak diubah |
| CSP | scripts/font self, exact HTTPS/WSS project only, images project/self/data/blob, object none, no-referrer. Tidak memakai wildcard atau unsafe-eval |
| Runtime/artifact |72 file allowlist; hanya URL/key publik dan relevant flags yang divalidasi. Config development/env tidak disalin; server key/CLI/PAT/DB/password patterns ditolak; fixture email literals diredaksi dari artifact |
| Demo isolation | Pilihan eksplisit per tab, no automatic legacy preference, no backend business requests; callback/login tetap Connected. Pengguna terautentikasi harus logout sebelum Demo |
| Scheduler | Dua jobs inactive/settingsfalse pada audit. Phase6 deferred dan scheduled verification tetap terpisah, tanpa activation |
| Publication | Tidak ada commit/push, aktivasi Pages, remote config change, reset, account/password/role change atau layanan berbayar |

Jika memakai email bawaan Supabase, dokumentasi resmi menyebut penerima terbatas pada anggota tim, kuota sangat rendah dan tanpa SLA; ini **tidak cukup untuk menjanjikan recovery/verification bagi pengguna umum**. Konfigurasi SMTP/delivery aktual untuk alamat publik belum diuji. Menonaktifkan Confirm Email tidak membuktikan kepemilikan inbox dan tidak menghilangkan masalah recovery. Jangan mengatasinya dengan reset administratif atau mengubah akun existing. [Dokumentasi email](https://supabase.com/docs/guides/auth/auth-smtp).

Rekomendasi: tutup gate data fixture, email/confirmation/abuse dan callback dengan persetujuan manual sebelum hosting Connected terbuka. Tanpa kapasitas email publik yang layak dalam anggaran Rp0, tunda signup umum atau lakukan preview terbatas yang disepakati; jangan mengklaim production-ready. Tidak otomatis menambah SMTP, CAPTCHA provider, akun atau project baru.

Public flag dan CSP bukan pengganti backend authorization. Repo ini public; dist allowlist tidak menghapus informasi yang pernah dicommit dalam Git history. Review staging/secret findings sebelum push. Scan pola tidak dapat mendeteksi semua bentuk secret; hasil0 harus dibaca sesuai scope.

[Approval plan dan exact URLs](GITHUB_PAGES_SETUP.md), [arsitektur](DEPLOYMENT_ARCHITECTURE.md), [testing](TESTING.md).
