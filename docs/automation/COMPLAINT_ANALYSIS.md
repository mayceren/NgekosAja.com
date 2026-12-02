# Smart Complaint Analysis

Analisis keluhan **berbasis aturan**, tanpa Generative AI, model eksternal atau API berbayar. Katalog `js/core/complaint-rules.js` versi `indonesian-rules-v3` menjadi sumber aturan; `js/core/complaint-engine.js` menjalankan analisis Demo/frontend. Literal katalog SQL pada migration 16 dibangun oleh `scripts/build-complaint-catalog.mjs`. Setelah applied, perubahan aturan memerlukan migration baru; jangan regenerate migration applied.

Migration16 sudah applied melalui Tahap A. Trigger/table suggestions terverifikasi, tanpa backfill atau fixture; Cloud complaint/suggestion count masih0. Uji bisnis keluhan Cloud/multi-akun belum dijalankan. Generator kini menolak migration yang diketahui applied dari laporan Cloud/deployment. [Bukti](CLOUD_STAGE_A.md).

Kategori: AC, Listrik, Air, Internet, Kebersihan, Keamanan, Furnitur, Lainnya. Normalisasi lowercase/whitespace dan koreksi terbatas seperti wiffi/wiifi, kran, koslet/konslet, bocorr, acnya, nggak/gak/ga/gk. Keyword berbatas kata mengurangi kecocokan potongan kata. Gangguan luas memberi high, gangguan ringan low, default medium. Hasil memiliki ringkasan maksimum 180 karakter, tindakan, dua alasan singkat, versi aturan, dan saran waktu 0/24/48/72 jam sesuai urgent/high/medium/low. Waktu ini rekomendasi, bukan janji layanan atau perubahan ETA otomatis.

Potensi gas bocor/bau gas, kebakaran/asap tebal, sengatan/percikan/kabel terbakar dan ancaman eksplisit mendapat urgent serta pesan segera menjauh dan mencari bantuan yang sesuai. Negasi lokal sederhana seperti “tidak ada kebakaran”, “bukan bau gas”, “tanpa percikan api” menekan emergency false positive. Ini bukan pemahaman bahasa menyeluruh: kalimat kompleks/sarkasme/typo di luar daftar dapat salah. Pengguna harus meninjau; aplikasi bukan saluran penanganan darurat.

## PostgreSQL dan penerimaan manusia

Trigger AFTER INSERT complaint menghasilkan `complaint_suggestions`, memakai private SQL engine dengan katalog sama. Relasi satu complaint -> satu suggestion, RLS sesuai `private.can_read_complaint`. Tidak backfill existing complaint atau mengubah analisis yang sudah diterima. Server tidak membutuhkan browser terbuka untuk menghitung suggestion baru.

Tabel existing `complaint_analyses.accepted_by` wajib berisi pengguna yang menerima. Karena itu rekomendasi otomatis disimpan pada tabel pending terpisah, bukan dipalsukan sebagai accepted analysis. Detail Connected memuat suggestion backend jika tersedia; untuk complaint lama atau migration belum tersedia, hasil aturan lokal dari teks complaint terotorisasi dapat ditinjau. Tombol penerimaan existing tetap melakukan write dengan identitas pengguna asli serta `rule_version`; trigger tidak otomatis menerima rekomendasi atau mengubah prioritas complaint.

Similarity Connected memanggil `public.complaint_similar(target_complaint,suggested_category)`: caller wajib berhak membaca target, hanya properti yang sama dan setiap complaint tetap diperiksa scope baca. Penghuni tidak memperoleh hitungan complaint penghuni lain yang RLS larang. Tanpa migration tersedia fallback hanya memakai daftar agreement yang sudah diizinkan, sehingga bisa lebih sempit daripada seluruh properti. Demo menggunakan properti contoh lokal; tidak memakai data Demo untuk mengisi hasil Connected.

## Bukti dan batas

10 unit test kategori/emergency/negation/version/bounded output; SQL contract membandingkan JS/SQL pada sebelas pasangan teks, termasuk campuran indikasi bahaya dan negasi dalam satu kalimat. Category, priority, emergency, version, reasons, action, summary dan suggested_hours dibandingkan. Browser mock menguji alasan/versi dan review manual. Ini bukan benchmark NLP atau bukti seluruh tata bahasa Indonesia benar. [Hasil terpisah](TESTING.md).
