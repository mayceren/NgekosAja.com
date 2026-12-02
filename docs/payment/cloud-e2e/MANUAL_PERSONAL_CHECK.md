# Pemeriksaan manual akun pribadi

Kasus ini dikerjakan sendiri oleh pengguna, **bukan automated testing**. Jangan memberikan password/token/session akun pribadi kepada runner atau melalui chat. Tidak perlu registrasi, recovery, resend atau email baru.

1. Buka website pada `http://127.0.0.1:5500` dan login sendiri dengan akun pribadi existing. Jika sesi masih aktif, gunakan sesi itu. Jangan melakukan reset password untuk keperluan pemeriksaan ini.
2. Catat apakah checkout simulasi tidak tersedia untuk akun tersebut. Hasil ini hanya membuktikan UI, bukan penolakan server.
3. Untuk bukti server, pengguna dapat mengirim satu request manual melalui Console browser menggunakan SDK yang sudah terautentikasi. Tidak perlu menyalin JWT, key, atau password. Fixture di bawah sudah lunas/archived dari E2E yang disetujui; jangan menggantinya dengan invoice lain.

Probe sewa manual, di Console browser milik pengguna:

```js
NA.client.functions.invoke('simulate-rent-payment', {
  body: {
    invoice_id: '3c2179ab-7a9c-4d2a-8316-890df6624eeb',
    method: 'qris',
    idempotency_key: crypto.randomUUID()
  }
}).then(async ({data, error}) => console.info({
  kasus: 'personal-rent',
  status: error?.context?.status,
  code: error ? (await error.context?.json())?.code : null,
  adaAttempt: Boolean(data?.attempt)
}));
```

Probe Boost manual, dijalankan sendiri secara terpisah:

```js
NA.client.functions.invoke('simulate-boost-payment', {
  body: {
    property_id: 'c5a40f26-3b9e-4196-ae81-8328fe7fd746',
    method: 'qris',
    idempotency_key: crypto.randomUUID()
  }
}).then(async ({data, error}) => console.info({
  kasus: 'personal-boost',
  status: error?.context?.status,
  code: error ? (await error.context?.json())?.code : null,
  adaAttempt: Boolean(data?.attempt)
}));
```

Gunakan akun pribadi yang sedang login, bukan salah satu alamat development `.test`. Hasil yang diharapkan untuk masing-masing kasus: `status: 403`, `code: "DEVELOPMENT_ACCOUNT_REQUIRED"`, `adaAttempt: false`. Status 401 tanpa sesi tidak membuktikan guard akun pribadi. Jika hasil berbeda, berhenti, jangan mengulang transaksi atau mengganti fixture.

Laporkan hanya tanggal serta objek hasil tersanitasi untuk `personal-rent` dan `personal-boost`. Jangan mengekspor log Network, header, token, session atau password. Hasil dicatat terpisah sebagai **user-reported manual test**, bukan klaim automated Cloud pass. Pemeriksaan ini tidak melibatkan endpoint email.
