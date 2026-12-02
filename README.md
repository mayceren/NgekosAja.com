# NgekosAja.com

**Cari kos, bayar sewa, kelola semua dalam satu tempat.**

NgekosAja.com adalah platform PropTech yang mengintegrasikan pencarian kos, pengelolaan properti, dan administrasi sewa dalam satu ekosistem digital.

Dirancang untuk memudahkan calon penghuni menemukan tempat tinggal yang sesuai, sekaligus membantu pemilik kos mengelola properti dan operasionalnya secara lebih efisien.

## Features

- **Property Marketplace** — Pencarian dan filter kos, detail properti, galeri foto, favorit, dan perbandingan listing.
- **Property Management** — Pengelolaan properti, kamar, penghuni, penempatan, dan riwayat sewa.
- **Rental Billing & Payments** — Tagihan sewa, checkout simulasi, riwayat transaksi, bukti pembayaran, dan laporan keuangan.
- **Maintenance & Messaging** — Pelaporan keluhan, pelacakan penanganan, analisis berbasis aturan, dan komunikasi penghuni dengan pemilik.
- **Boost Listing** — Promosi listing dengan prioritas rekomendasi dan statistik interaksi.
- **Smart Operations** — Sistem pengingat, recurring invoice, dan monitoring otomasi operasional.

## Application Modes

| Connected Mode | Demo Mode |
|---|---|
| Menggunakan Supabase Auth dan PostgreSQL | Menggunakan data simulasi lokal |
| Akun dan akses sesuai peran pengguna | Bebas mencoba berbagai peran |
| Data tersimpan di backend | Data tersimpan di browser |
| Untuk pengujian integrasi sistem | Untuk eksplorasi fitur tanpa akun |

Pembayaran pada aplikasi saat ini menggunakan **simulasi**, tanpa pemrosesan uang sungguhan. Fitur settlement Connected dibatasi pada environment development yang diizinkan.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Supabase, Edge Functions |
| Database | PostgreSQL, Row Level Security |
| Authentication | Supabase Auth |
| Realtime & Storage | Supabase Realtime, Supabase Storage |
| Automation | PostgreSQL, pg_cron |
| Tooling & Testing | Node.js, Playwright |
| Hosting | GitHub Pages (planned) |

## Getting Started

**Requirements:** Node.js 20 atau lebih baru.

Clone repository:

```bash
git clone https://github.com/mayceren/NgekosAja.com.git
cd NgekosAja.com
npm ci
```

Jalankan development server:

```bash
npm run dev
```

Buka `http://127.0.0.1:5500/` di browser.

Untuk menggunakan Connected Mode, konfigurasi Supabase perlu disiapkan sesuai [Auth Setup Guide](docs/auth/AUTH_SETUP.md). Demo Mode menggunakan penyimpanan lokal dan tidak memerlukan akun Supabase.

## GitHub Pages Preview

Jalankan build dan preview deployment:

```bash
npm run build
npm run verify:pages
npm run preview:pages
```

Buka `http://127.0.0.1:5501/NgekosAja.com/`.

Build menggunakan allowlist file publik agar konfigurasi sensitif dan tooling internal tidak ikut diterbitkan. Publikasi Connected Mode masih memerlukan penyelesaian pemeriksaan keamanan dan konfigurasi environment.

## Project Structure

```text
NgekosAja.com/
├── assets/       Images, icons, fonts
├── config/       Public runtime configuration
├── css/          Styles and design system
├── js/           Application modules
├── supabase/     Database migrations and backend
├── scripts/      Development and build tooling
├── tests/        Automated tests
├── docs/         Technical documentation
└── index.html    Application entry point
```

## Documentation

- [Demo Guide](docs/DEMO_GUIDE.md)
- [Authentication Setup](docs/auth/AUTH_SETUP.md)
- [Database Architecture](docs/database/DATABASE_SCHEMA.md)
- [Automation Architecture](docs/automation/AUTOMATION_ARCHITECTURE.md)
- [Deployment Guide](docs/deployment/GITHUB_PAGES_SETUP.md)

---

**NgekosAja.com** — A simpler way to find, rent, and manage your space.
