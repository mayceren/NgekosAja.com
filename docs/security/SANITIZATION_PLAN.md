# Rencana sanitasi — belum diterapkan

Rencana ini memerlukan persetujuan sebelum mengubah source/fixtures, dokumen existing, Git config, `.gitignore`, history, Pages/domain, Supabase atau credential. Audit sendiri menambah laporan dan alat read-only saja. Tidak ada permintaan untuk mengirim password/key melalui chat.

## 1. Prioritas jalur HTTPS

Tinjau CNAME remote dan ownership/DNS domain, status Pages HTTPS enforcement, serta respons 403 Cloudflare. Pilih origin publik yang memang dikendalikan project. Ajukan perubahan konfigurasi yang tepat secara terpisah; jangan melakukan full Supabase config push. Setelah origin final, cocokkan exact redirect URLs Auth tanpa menghapus localhost callbacks yang masih dibutuhkan. Uji GET statis terlebih dahulu, baru login development yang disetujui. Tidak perlu mengirim email untuk menguji GET atau login password existing.

## 2. Sanitasi dokumen tanpa merusak hasil tes

| Data | Proyeksi publik | Penyimpanan privat / hal yang dipertahankan |
| --- | --- | --- |
| Auth UUID development | `OWNER_A`, `TENANT_B`, `ADMIN_DEV` | Mapping operator di ignored/private store; role assertions dan isolasi tetap dapat ditinjau. |
| Agreement/invoice/payment IDs | Alias stabil per laporan | Foreign-key consistency, status, simulation flag, counts, boundary assertions dan test scenario tetap ada. |
| Request keys/fingerprint | Label run dan correlation alias jika cukup | Request key bukan secret. Fingerprint artifact/frozen plan tidak diubah diam-diam; raw approved manifest tetap tersedia privat. |
| Email/nomor/nama akun | Reserved fixture labels dan domain `.test`/`.invalid` | Identitas personal tidak dipakai automated tests; jangan mengubah akun Cloud atau password existing. |
| Raw RPC/CLI response | Allowlist field status/count/assertion | Raw response tidak otomatis diterbitkan atau ditulis ke docs tracked. |
| Path workstation | `<WORKSPACE>` / loopback URL | Engine/version/viewport tetap dicatat. |
| Screenshot | Hasil mock/reserved fixture dengan label yang jelas | Crop/redact hanya sesudah approval; tetap simpan versi bukti mentah privat jika diperlukan. |
| Commit contacts | GitHub noreply untuk commit mendatang | Jangan mengubah semua author atau tanggal; rewrite lama opsional setelah keputusan pemilik. |

Jangan blanket-delete `docs/`, `tests/`, JSON atau SQL. Jangan mengganti seluruh UUID dengan regex. Fixture aplikasi, expected test IDs dan approved manifest saling terkait. Data sample 20 listing yang memang publik harus tetap bisa dibaca aplikasi; property ID publik tidak sama dengan Auth/session credential.

**Frozen Phase 6 Stage B:** jangan mengubah `docs/automation/stage-b/plan.json`, controlled SQL, manifest fingerprints, approved source atau migration bytes ketika deferred verification masih memerlukannya. Selesaikan scope frozen terlebih dahulu atau ajukan rencana migrasi operator yang baru. Simpan salinan approved asli di tempat privat dengan checksum dan scope akses; tambahkan loader path privat hanya dalam perubahan terpisah yang diuji. Salinan laporan publik dapat memuat ringkasan dan pemetaan alias, dengan referensi checksum bukti privat, tanpa mengklaim artifact sanitized identik dengan original.

## 3. Kontak demo dan regression checks

Usulkan perubahan kecil pada seed email contoh di `js/schema.js`, format/label kontak di `js/data.js`, dan snapshot yang relevan. Tidak ada penggantian akun Supabase. Pertahankan ID/relasi seed agar LocalStorage upgrade dan domain tests tidak rusak. Verifikasi domain tests, login/register mock, build allowlist dan privacy scan pada artifact hasil build. Screenshot baru hanya dari mock atau akun testing yang disetujui; pastikan field kredensial kosong.

## 4. Pencegahan file baru

Review [gitignore-proposal.txt](gitignore-proposal.txt), lalu tambahkan pola yang sempit setelah persetujuan. Tetapkan `.security-audit-private/`, `private-audit/`, atau `.database-test/` sebagai lokasi operator, Auth storage state, raw HAR/trace dan raw Cloud receipt. Sesuaikan penulis report agar output publik melalui allowlist. Periksa `git check-ignore` serta `git ls-files -ci --exclude-standard`; ignore tidak mengubah file yang sudah tracked.

CI mendatang: history scanner full checkout, redaction 100%, report publik hanya field kategori/file/line/commit, tanpa matched line/value/author email. Jangan membuat allowlist global `generic-api-key`, UUID, Gmail atau semua `docs/`. Jika false positive perlu disupresi, gunakan rule/path/context tepat dan dokumentasikan alasan; tetap jalankan rule khusus server credentials dan JWT roles. Pin third-party Actions ke commit SHA yang ditinjau dalam PR terpisah.

## 5. Keputusan history, terpisah dari sanitasi working tree

Jika tidak ada secret aktif, penghapusan history bukan tindakan otomatis. Catat bahwa data yang sudah publik dapat tersisa di clone/fork/cache. Pemilik dapat memilih mempertahankan history dengan keputusan privasi tertulis, atau menyetujui rewrite terbatas untuk kontak/PII tertentu.

Jika rewrite disetujui: persiapkan mirror/backup privat, daftar object/path dan penggantian yang tepat, uji pada salinan terisolasi, pastikan signed/referenced commits dan frozen checksums dipahami, tampilkan diff statistik, lalu minta persetujuan terakhir untuk force push terkoordinasi. Audit ini **tidak** menjalankan `filter-repo`, BFG, garbage collection, reset, `git rm`, commit atau push.

Secret yang benar-benar aktif harus direvoke/rotate lebih dahulu setelah persetujuan; history cleanup bukan pengganti pencabutan akses. Jangan meminta pengguna menyalin secret ke chat atau menyimpan password di repository untuk verifikasi.

## 6. Pemeriksaan penutupan

Ulangi full-history Gitleaks dengan ref remote terbaru, audit metadata/media, lalu scan artifact **yang akan/benar-benar dideploy**. Pisahkan local/mock, GitHub artifact/HTTP checks, Cloud Auth E2E, dan manual pengguna. GO hanya sesudah jalur HTTPS, keputusan minimisasi, konfigurasi hosted yang relevan dan scope login/authorization deployment final diverifikasi. Tidak ada pengiriman email tanpa izin terpisah.
