import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const ctx=vm.createContext({});for(const f of ['complaint-rules.js','complaint-engine.js'])vm.runInContext(readFileSync('js/core/'+f,'utf8'),ctx);
const analyze=ctx.NKA_COMPLAINT_ENGINE.analyze;
for(const [title,detail,category]of [['AC berisik','AC tidak dingin sejak kemarin','AC'],['Lampu rusak','Colokan listrik korslet','Listrik'],['Kran bocorr','Pipa air tidak berhenti bocorr','Air'],['Wiffi putus','Koneksi router tidak tersedia','Internet'],['Sampah kotor','Ada tikus di area sampah','Kebersihan'],['Kunci rusak','Pintu tidak bisa dikunci','Keamanan'],['Kursi gores','Kursi sedikit gores','Furnitur'],['Chair problem','Detail kendala belum diketahui','Lainnya']])test('category and Indonesian normalization: '+category,()=>assert.equal(analyze(title,detail).category,category));
test('emergency safeguards distinguish negation, urgency and explicit hazards',()=>{
 for(const phrase of ['gas bocor','bau gas','kabel terbakar','tersetrum','ancaman kekerasan']){const a=analyze(phrase,'Ada '+phrase+' di area kamar');assert.equal(a.emergency,true);assert.equal(a.priority,'Mendesak');assert.match(a.action,/bukan saluran penanganan darurat/);}
 for(const phrase of ['tidak ada kebakaran','bukan bau gas','tanpa percikan api'])assert.equal(analyze('Catatan pemeriksaan',phrase).emergency,false,phrase);
 assert.equal(analyze('Catatan','Ada kebakaran di dapur tetapi tidak ada kebakaran di kamar').emergency,true);
 assert.equal(analyze('Catatan','Tidak ada kebakaran di kamar tetapi ada kebakaran di dapur').emergency,true);
});
test('analysis is bounded, explains recommendation, versioned and never changes input',()=>{
 const text='AC tidak dingin '.repeat(1000),a=analyze('AC rusak',text);assert.equal(a.rule_version,'indonesian-rules-v3');assert.ok(a.summary.length<=180);assert.equal(a.reasons.length,2);assert.equal(a.suggested_hours,48);assert.equal(text,'AC tidak dingin '.repeat(1000));
});
