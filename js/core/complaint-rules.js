// Shared, local rules. SQL catalog is generated from this source before migration approval.
globalThis.NKA_COMPLAINT_RULES = {
  version:'indonesian-rules-v3',
  corrections:{wiffi:'wifi',wiifi:'wifi',kran:'keran',koslet:'korslet',konslet:'korslet',bocorr:'bocor',acnya:'ac',nggak:'tidak',gak:'tidak',ga:'tidak',gk:'tidak'},
  categories:[
    {name:'AC',pattern:'\\b(ac|air conditioner|pendingin|freon|kompresor)\\b',action:'Catat gejala AC dan jadwalkan pemeriksaan oleh pengelola atau teknisi.'},
    {name:'Listrik',pattern:'\\b(listrik|lampu|kabel|stopkontak|colokan|korslet|percikan|kesetrum|tersetrum)\\b',action:'Hindari menyentuh kabel atau perangkat bermasalah. Minta pemeriksaan teknisi.'},
    {name:'Air',pattern:'\\b(air|keran|pipa|bocor|saluran|wastafel|toilet|banjir)\\b',action:'Sampaikan lokasi gangguan kepada pengelola dan hindari lantai licin.'},
    {name:'Internet',pattern:'\\b(wifi|wi-fi|internet|jaringan|koneksi|router)\\b',action:'Catat waktu gangguan dan perangkat terdampak untuk pemeriksaan jaringan.'},
    {name:'Kebersihan',pattern:'\\b(sampah|kotor|bau|jamur|kecoa|tikus)\\b',action:'Hindari area terkontaminasi dan minta bantuan petugas kebersihan.'},
    {name:'Keamanan',pattern:'\\b(kunci|pintu|maling|pencurian|hilang|keamanan|ancaman|gas|kebakaran)\\b',action:'Pindah ke tempat aman dan hubungi pengelola atau petugas keamanan.'},
    {name:'Furnitur',pattern:'\\b(lemari|meja|kursi|kasur|ranjang|engsel)\\b',action:'Hindari memakai furnitur tidak stabil sampai diperiksa pengelola.'}
  ],
  emergencies:[{pattern:'kebakaran|api menyala|bau gas|gas bocor|asap tebal|ancaman kekerasan|ancaman pembunuhan|orang membawa senjata',category:'Keamanan'},
    {pattern:'kesetrum|tersetrum|percikan api|kabel terbakar',category:'Listrik'}],
  negation:'\\b(tidak|bukan|tanpa|tak|belum)( ada| terjadi| tercium| terlihat)?\\s*$',
  high:'banjir|tidak ada air|mati total|tidak bisa dikunci|seluruh kamar|seharian|semalaman',
  low:'\\b(sedikit|ringan|gores|noda)\\b',
  emergencyAction:'Segera menjauh dari sumber bahaya dan cari bantuan petugas keamanan, pengelola atau layanan darurat setempat. Aplikasi ini bukan saluran penanganan darurat.',
  fallbackAction:'Jelaskan lokasi, waktu kejadian dan gejala kepada pengelola untuk penilaian lebih lanjut.'
};
