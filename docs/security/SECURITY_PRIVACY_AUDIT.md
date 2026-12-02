# Final repository security and privacy audit

Audit: **2 Desember 2026 UTC**. Repository: [mayceren/NgekosAja.com](https://github.com/mayceren/NgekosAja.com).

**Kesimpulan: NO-GO untuk menyatakan GitHub Pages Connected Mode siap digunakan publik.** Deployment sudah ada dan workflow terakhir sukses; ini bukan bukti login dan perlindungan privasi end-to-end sudah aman. Tidak ditemukan credential rahasia yang terkonfirmasi pada cakupan pemindaian. Tidak ada credential dicoba untuk menguji apakah masih aktif.

Risiko tertinggi yang teramati adalah redirect URL GitHub Pages HTTPS ke **HTTP** custom domain dan belum terverifikasinya konten HTTPS domain tersebut. Temuan privasi menengah mencakup kontak contoh pada domain email nyata, email pada metadata commit, dan publikasi identifier/response fixture Cloud yang berlebihan. Tidak ada klaim bahwa semua identifier tersebut adalah data pengguna pribadi: sebagian besar jelas milik fixture development yang memang dibuat untuk pengujian.

Tidak ada file existing dihapus/disanitasi, `.gitignore` diubah, history ditulis ulang, commit/push, revoke/rotate, email, login, atau perubahan Supabase selama audit. File baru berisi laporan dan alat pemeriksaan lokal; raw OCR/log/scanner serta binary unduhan berada di `.database-test/security-audit/` yang diabaikan Git.

## Cakupan dan bukti

| Cakupan aktual | Hasil |
| --- | --- |
| Remote GitHub | Public; satu branch `main`; tidak protected menurut API branch. `git ls-remote --refs` mengiklankan hanya branch ini dan object-nya tersedia lokal. |
| Git history | **21 commit**, clone tidak shallow; semua reachable refs termasuk `origin/main` dan refs lokal dipindai. **866 blob unik / 969 versi path+blob** diperiksa tambahan. |
| Local HEAD | `a05da6f9e03632f0a30044254313731ca79efc07` — 19 commit pada branch lokal. |
| Remote main | `1384f7af2807099516695c49fec135fabf4b660b` — 21 commit, dua commit lebih maju. Remote refs tidak di-fetch/diubah karena object sudah tersedia. |
| Current tracked files | **698 file**: source, konfigurasi, dokumentasi, JSON hasil pengujian, SQL, asset dan tooling. Working copy tracked dipindai terpisah. |
| Scanner history | Gitleaks **8.30.1**, `git --log-opts="--all --full-history"`, `--redact=100`, decode depth 5, tanpa baseline/custom allowlist; inline allow diabaikan. Exit 1 berarti ada kandidat, bukan kegagalan scanner. |
| Gitleaks candidates | History **40**; snapshot tracked **40**; local `dist` **1**; artifact deployment terbaru **1**; sepuluh log job CI **0**. Semua kandidat ditinjau. |
| Triage history | **2 publishable-key occurrences + 38 automation request-key occurrences**, bukan credential autentikasi. Triage tracked sama. Masing-masing artifact hanya memicu publishable key. |
| Metadata commit | Seluruh author/committer contact dan commit message dibaca lokal; dua commit memiliki alamat kontak non-noreply. Nilainya tidak disalin ke laporan. |
| Screenshot/foto historis | **93 blob gambar unik**, seluruh versi historis yang tersedia, di-OCR offline Windows dalam 114 potongan. **0 error OCR**; 79 gambar berisi teks, 14 foto properti tanpa teks; tidak ada EXIF. |
| PDF historis | **8 versi PDF / 16 halaman**, teks dan metadata dibaca dengan pypdf 7.2.0. Tidak ditemukan pola credential pada hasil ekstraksi/OCR. |
| Media/font scanner | Hasil OCR/PDF ditambah name table dan printable strings dua font menjadi **103 file ekstraksi**, dipindai lagi dengan Gitleaks: **0 kandidat**. Ini memperluas cakupan binary tanpa mengunggah media. |
| Kontak visual | Sembilan blob screenshot account mengandung bentuk nomor telepon yang cocok dengan **placeholder formulir Auth**, bukan bukti nomor akun nyata. Tidak ada email yang terdeteksi oleh OCR; keterbatasan OCR tetap berlaku. |
| Artifact aktual | Run **46919263483**, artifact **15626591531**, commit remote main; ZIP SHA-256 `a915810e1e449fffe77246a94a0e774f4f1428c330d4f17dbb1b8f77669966b0` cocok dengan metadata GitHub. ZIP/tar diekstraksi lokal dengan pemeriksaan path/link. |
| File deployment | Artifact unduhan **71 file**, tanpa docs/tests/operator SQL/JSON Cloud; runtime Connected, payment simulation publik false, CSP ada. Local `dist` **72 file** lulus verifier existing; selisih nama `.nojekyll` dan perbedaan byte pada sejumlah file dicatat, sehingga hasil local tidak dianggap bukti artifact remote identik. |
| CI logs | Sepuluh log build/deploy dari lima run push yang tersedia dipindai lokal. Dua run dynamic Pages tidak diperiksa log job-nya. GitHub mungkin sudah mem-mask secret sebelum log diunduh. |
| Live static check | URL Pages mengembalikan **301 ke `http://ngekosaja.com/`**. GET HTTPS domain dan runtime mengembalikan **403**, header server `cloudflare`, tanpa header pemblokiran proxy audit. Tidak cukup untuk memastikan konten aplikasi atau penyebab 403. Tidak ada login/Supabase request. |

Bukti: [inventory per versi/commit, redacted](inventory.json), [triage Gitleaks](gitleaks-triage.json), [media review](media-review.json), [GitHub metadata](github-snapshot.json), [live static GET](live-static-check.json), [.gitignore review](ignore-review.json).

Checksum binary Gitleaks diperiksa terhadap digest ZIP rilis resmi `d29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e`. Ini pemeriksaan checksum rilis, bukan klaim verifikasi tanda tangan release atau audit source scanner.

## Temuan dan tindakan yang disarankan

### H-01 — Tinggi: jalur publik mengarah ke HTTP; HTTPS aplikasi belum terverifikasi

- Lokasi: **remote** `CNAME`, commit `1384f7af2807099516695c49fec135fabf4b660b`; file ini belum ada pada local HEAD. Bukti respons berada di `live-static-check.json`.
- Observasi: redirect awal dari HTTPS Pages menuju HTTP domain. Tidak mengikuti redirect HTTP dengan session/login. Percobaan HTTPS eksplisit menghasilkan 403 Cloudflare; bukan bukti TLS rusak, kebocoran password, kepemilikan domain oleh pihak lain, atau 403 untuk semua pengguna.
- Risiko: jalur login harus berakhir pada origin HTTPS yang benar dan terverifikasi. Keberhasilan workflow tidak cukup; jangan mengajak pengguna memasukkan credential lewat jalur HTTP yang belum dikoreksi/divalidasi.
- Perbaikan **setelah persetujuan**: pastikan kepemilikan/DNS domain, konfigurasi Pages dan HTTPS enforcement, serta alasan 403. Jika domain bukan tujuan deployment, ajukan penghapusan CNAME/konfigurasi custom domain sebagai perubahan terpisah. Selaraskan exact Auth callbacks dengan origin/subpath final sesudah review. Tidak ada perubahan domain/Pages/Supabase dilakukan pada audit ini.

### M-01 — Menengah: kontak demo memakai namespace orang nyata

- Lokasi: `js/schema.js:16–18,24` dan nomor kontak `js/data.js:25`; source yang sama ikut masuk local dan deployed artifact. Commit terkait: `a40d06d71ae4705290eecefa8bf17e05e44e83ae`, `916e26c23fcf46d25652b8142650695d1827ed95`, `2be99a1112d9e48657dc189c7570d6508600bd07`.
- Kategori: privacy/data minimization. Nama/kontak dimaksudkan sebagai seed ilustrasi, tetapi beberapa email menggunakan domain email nyata; tidak dibuktikan bahwa alamat itu milik pengguna project maupun bahwa nomor tersebut tidak dipakai orang lain. Tidak ada pengiriman email atau pencarian pemilik nomor/alamat.
- Perbaikan: gunakan reserved domain `.test`/`.invalid` atau `example.com` untuk seed; nomor demo diberi label/format ilustrasi dan jangan bisa dipakai untuk kontak keluar. Pertahankan hubungan ID seed serta regression tests. Ubah hanya setelah persetujuan; saat ini source dan screenshots tidak diganti.

### M-02 — Menengah: alamat kontak pribadi/eksternal pada metadata Git

- Lokasi: author/committer metadata pada commit **`300baff2ece8b11a5e93b351305501afbb9a735c`** dan **`1384f7af2807099516695c49fec135fabf4b660b`**, keduanya sudah ada pada remote publik.
- Nilai: **[EMAIL REDACTED]**. Alamat non-noreply ditemukan; audit tidak menilai apakah pemilik memang menyetujui publikasinya. Bukan password/API key.
- Perbaikan: konfirmasi preferensi privasi, atur email GitHub noreply untuk commit mendatang. Jika pemilik menghendaki penghapusan alamat lama, rancang rewrite terbatas beserta backup/koordinasi sebelum meminta persetujuan. Tidak mengubah Git config atau commit existing.

### M-03 — Menengah: data internal fixture Cloud dipublikasikan terlalu rinci

- Contoh: `docs/auth/development-account-plan.json:66`, `docs/auth/development-account-apply-results.json:66`, `docs/payment/cloud-e2e/results.json:30`, `docs/automation/stage-b/live/final-review.json:1117` dan laporan pendamping di inventory.
- Commit terkait: `19b1b4441776208240d4ed7acc12232d8e36fa6d`, `73890e511b8d9b66b6a3c2e8089daa97e6554c29`, `916e26c23fcf46d25652b8142650695d1827ed95`, `6e39eb6907a3475c39ed7d1a2afe0a972a9bb781`, `e8d804463202d22fd66e9f6d2eab2f8730f29ee7`.
- Kategori: correlation/minimization. Ada UUID akun Auth development, agreement/resource IDs, snapshot respons operasional, timestamp dan request IDs. UUID/`request_key` **tidak memberikan hak akses sendiri**, dan `request_key` automation bukan token autentikasi. Banyak UUID lain adalah fixture lokal/resource publik, sehingga inventory UUID bukan otomatis daftar PII.
- Perbaikan: publikasi assertion/jumlah/status saja; ubah identifier menjadi alias konsisten pada **salinan laporan publik**, simpan raw receipt/manifest operator di lokasi privat. Jangan mengubah manifest Stage B, controlled SQL, fingerprint atau sumber frozen yang masih diperlukan untuk deferred verification. Rencana migrasi loader/private manifest harus menunggu penutupan pekerjaan frozen dan persetujuan baru. Jangan mengganti semua UUID secara global: sebagian dipakai aplikasi/tests/operator.

### M-04 — Menengah: artifact browser/session berikutnya belum dilindungi .gitignore

- Lokasi: `.gitignore` existing. Tujuh path uji sensitif existing (`.env`, `.env.production`, `.database-test/`, `.local-db/`, CLI temp, credentials JSON, `dist/`) **sudah diabaikan**; tidak ada tracked file yang cocok pola ignored. Riwayat nama file tidak menunjukkan `.env`/private key/HAR yang bukan template.
- Gap: future `storage-state.json`, `playwright/.auth/`, HAR, trace ZIP, serta folder privat operator baru belum otomatis ignored. Ini risiko pencegahan, **bukan bukti file tersebut pernah ter-commit**.
- Perbaikan: tinjau [proposal tambahan](gitignore-proposal.txt) dan tetapkan folder raw evidence privat; jangan mengabaikan seluruh JSON/docs/tests. `.gitignore` tidak menghapus file yang sudah tracked atau blob dalam history.

### M-05 — Menengah: gate rilis dan dokumen deployment tidak menggambarkan keadaan terbaru

- Lokasi: `docs/deployment/PHASE7_READINESS.md`, `README.md`, `.github/workflows/deploy-pages.yml`; commit lokal `d89facdf84526e87ee56df21422b95d26cba53bb` dan remote CNAME `1384f7af2807099516695c49fec135fabf4b660b`.
- Dokumen existing masih menyebut belum ada publikasi, sementara API GitHub membuktikan deployment telah sukses. Workflow memiliki guard build/artifact, tetapi tidak menjalankan scan Git history penuh; branch remote tidak protected. Status environment approval, secret-scanning GitHub, dan ruleset administratif belum diverifikasi.
- Perbaikan: setelah approval, perbarui status deployment berdasarkan bukti tanpa mengubah histori hasil tes. Tambahkan gate scanner full history/PR (fetch-depth 0, redaction penuh, temuan baru gagal CI) serta review konfigurasi domain/Auth/callback/signup yang final. Tidak menjalankan signup/recovery/live login otomatis untuk menutup gap; email memerlukan scope persetujuan tersendiri.

### L-01 — Rendah: path identitas workstation pada hasil pengujian

- Lokasi: `tests/upgrade-results.json:14`; commit `a40d06d71ae4705290eecefa8bf17e05e44e83ae` dan history sesudahnya.
- Kategori: local identity path, bukan credential. Nilai sengaja tidak disalin.
- Perbaikan: gunakan `<WORKSPACE>/index.html` atau URL loopback pada proyeksi hasil publik; simpan konteks browser/environment yang membantu reproduksi.

### I-01 — Informasi: publishable key, placeholder dan ID request bukan secret bocor

- `config/runtime.js`, `config/pages-public.json`, `dist/config/runtime.js` dan runtime artifact deployment berisi **Supabase `sb_publishable_…`** yang memang ditujukan untuk client. Tidak disarankan rotate hanya karena key publik tercantum di frontend. RLS/authorization tetap diperlukan.
- 38 hit history Gitleaks lain berada pada field automation `request_key`, antara lain `after-workers.json:420`, `run-r1-1796210923928.json:15`, `final-review.json:1607`. Itu idempotency/request identifier, bukan JWT, refresh token atau service-role key.
- Regex tambahan menemukan private-key header, database URI, dan password literal pada **unit test negatif/mock** (`tests/pages-build.test.mjs`, `tests/database-tooling.test.mjs`, `tests/payment-negative-guard.test.mjs`, `tests/test_automation_cloud_guard.py`). Context ditinjau; bukan material private key lengkap/credential deployment nyata. Jangan menghapus test keamanan ini untuk membuat scanner hijau.
- Comment contoh `admin_email` pada `supabase/config.toml:117,252` adalah template nonaktif, bukan bukti SMTP account/config credential.

## Credential assessment

Tidak ada secret API key, service-role JWT/key, private key lengkap, access/refresh JWT atau connection string bercredential nyata yang **terkonfirmasi** pada history, tracked snapshot, kedua artifact dan hasil ekstraksi media. Gitleaks/regex tidak membuktikan semua format secret arbitrer terdeteksi. Nilai token/password/key tidak dicoba ke API; status aktif/revoked tidak diasumsikan.

Jika pemeriksaan lanjutan menemukan secret nyata yang aktif atau mungkin masih aktif, klasifikasikan **KRITIS**, hentikan penggunaan/publication yang memperluas paparan, dan ajukan **revoke/rotate lebih dahulu**. Menghapus baris atau rewrite history saja tidak mencabut credential. Setelah persetujuan, lakukan invalidation/rotation melalui pengelola secret, verifikasi konsumen, baru sanitasi history/cache secara terkoordinasi. Jangan otomatis rotate publishable key, account password, atau seluruh JWT signing key berdasarkan false positive.

## Syarat mengubah keputusan menjadi GO

1. Buktikan jalur publik berakhir pada origin HTTPS yang benar, konten sesuai artifact audited, dan masalah 403 telah dipahami/diselesaikan. Tidak menguji login pada HTTP.
2. Setujui dan terapkan minimisasi kontak/metadata/report yang relevan, atau dokumentasikan keputusan pemilik terhadap publikasi data development. Raw evidence privat, ringkasan publik tetap dapat diverifikasi.
3. Review hosted Auth callbacks final domain, signup/verification/abuse/rate limits dan akses RLS/Storage. Bukti hosted lama tidak dianggap audit konfigurasi terkini; audit ini **tidak memeriksa ulang Supabase Cloud**.
4. Lakukan smoke/E2E login/session/authorization pada deployment HTTPS yang benar dengan akun development dan scope yang disetujui, tanpa mengirim email tanpa izin. Tidak ada klaim production-ready dari scanner yang bersih.
5. Pertahankan blocked/pending Phase 6/7 yang masih relevan sebagai temuan terpisah; keberhasilan build dan seed 20 listing bukan penutupan gap tersebut.

## Keterbatasan

Semua commit **reachable dan diiklankan remote saat audit** tercakup; tidak menjamin dangling objects, remote refs yang sudah dihapus, fork, cache pencarian/CDN, reflog clone pihak lain, release attachment atau semua artifact CI lama. Hanya artifact deployment terbaru diunduh. OCR dapat gagal mengenali glyph kecil/terpotong; PDF tidak diklaim mencakup semua embedded attachment atau encoding grafis. Tidak ada DNS/Pages administration access, credential validity probe, active exploitation, real login/session E2E atau pengujian email. Respons 403 diamati dari lingkungan audit, bukan klaim semua pengguna ditolak.

## Referensi primer

- [Gitleaks: full-history scan dan redaction](https://github.com/gitleaks/gitleaks), [rilis scanner](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1).
- [Supabase: publishable vs secret API keys](https://supabase.com/docs/guides/getting-started/api-keys).
- [GitHub Pages: HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https), [custom domain troubleshooting](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/troubleshooting-custom-domains-and-github-pages).

Rencana perubahan yang belum diterapkan: [SANITIZATION_PLAN.md](SANITIZATION_PLAN.md).
