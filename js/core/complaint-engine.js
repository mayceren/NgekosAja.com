(function(root){
 'use strict';
 const R=root.NKA_COMPLAINT_RULES;
 const normalize=text=>String(text||'').toLowerCase().replace(/\b[a-z]+\b/g,w=>R.corrections[w]||w).replace(/\s+/g,' ').trim();
 root.NKA_COMPLAINT_ENGINE={normalize,analyze(title,description){
  const text=normalize(title+' '+description),scores=R.categories.map((r,index)=>({...r,index,score:[...text.matchAll(new RegExp(r.pattern,'g'))].length}));
  scores.sort((a,b)=>b.score-a.score||a.index-b.index);let best=scores[0],emergency=null;
  for(const r of R.emergencies)for(const m of text.matchAll(new RegExp(r.pattern,'g'))){if(!new RegExp(R.negation).test(text.slice(Math.max(0,m.index-50),m.index))){emergency={category:r.category,phrase:m[0]};break;}}
  const category=emergency?.category||(best.score?best.name:'Lainnya'),priority=emergency?'Mendesak':new RegExp(R.high).test(text)?'Tinggi':new RegExp(R.low).test(text)?'Rendah':'Sedang';
  return {rule_version:R.version,category,priority,summary:String(description||title||'Tuliskan detail kendala untuk memulai analisis.').trim().replace(/\s+/g,' ').slice(0,180),action:emergency?R.emergencyAction:best.score?best.action:R.fallbackAction,emergency:!!emergency,keywords:scores.filter(r=>r.score).map(r=>r.name),reasons:[emergency?'Indikasi bahaya: '+emergency.phrase:best.score?'Kata kunci terkait '+category+' ditemukan.':'Belum ada kata kunci kategori yang cukup.',emergency?'Prioritas mendesak perlu penilaian dan bantuan segera.':priority==='Tinggi'?'Gangguan luas atau fungsi utama tidak tersedia.':priority==='Rendah'?'Teks menyebut gangguan ringan.':'Prioritas sedang menunggu penilaian pengelola.'],suggested_hours:emergency?0:priority==='Tinggi'?24:priority==='Rendah'?72:48};
 }};
})(globalThis);
