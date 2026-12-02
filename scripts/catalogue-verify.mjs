// Anonymous read-only catalogue verification. No Auth, analytics, mutations or email.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {listings,target,fingerprint} from './lib/catalogue-listings.mjs';
import {PUBLIC_CONFIG} from './lib/pages-build.mjs';
const report={checked_at:new Date().toISOString(),scope:'cloud-anonymous-catalogue-read-only',target,fingerprint:fingerprint(),auth_calls:0,emails_requested:0,remote_mutations:false,passed:[],failed:[]};
const expected=new Map(listings.map(p=>[p.id,p]));
async function read(params={}){
  const url=new URL(PUBLIC_CONFIG.supabaseUrl+'/rest/v1/rpc/public_listings');
  assert.equal(url.hostname,target.ref+'.supabase.co');
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
  const response=await fetch(url,{method:'POST',headers:{apikey:PUBLIC_CONFIG.publishableKey,'content-type':'application/json'},body:'{}',signal:AbortSignal.timeout(20000)});
  assert.ok(response.ok);const rows=await response.json();assert.ok(Array.isArray(rows));return rows;
}
try{
  const all=await read(),batch=all.filter(p=>expected.has(p.id));
  assert.equal(batch.length,20);
  for(const p of batch){
    const e=expected.get(p.id);
    for(const field of ['name','location','address','description','base_rent','gender_policy','room_size'])assert.equal(p[field],e[field]);
    assert.equal(p.total_rooms,6);assert.equal(p.available_rooms,5);assert.equal(p.promoted,false);
    assert.deepEqual(p.images.map(im=>im.path),e.images.map(im=>im.image_path));
    assert.ok(p.images.every(im=>im.alt));assert.equal(p.facilities.length,e.facilities.length);assert.equal(p.rules.length,2);assert.equal(p.landmarks.length,1);
    assert.ok(['owner_id','tenant_id','email','phone','room_id'].every(k=>!Object.hasOwn(p,k)));
  }
  report.total_published=all.length;report.batch_published=batch.length;
  report.passed.push('Twenty committed listings match approved names, prices, descriptions, room counts, local image paths and supporting data; no private identity fields.');
  const filter={id:'in.('+listings.map(p=>p.id).join(',')+')'};
  for(const location of ['Tanjung Duren','Grogol','Tomang','Kebon Jeruk','Palmerah'])assert.equal((await read({...filter,location:'eq.'+location})).length,4);
  report.passed.push('Location filters return exactly four new listings in each of five areas.');
  const sorted=await read({...filter,order:'base_rent.asc,id.asc'});
  assert.ok(sorted.every((p,i)=>!i||p.base_rent>=sorted[i-1].base_rent));
  const budget=await read({...filter,base_rent:'lte.1500000'});assert.ok(budget.length>0&&budget.every(p=>p.base_rent<=1500000));
  const ac=await read({...filter,facilities:'cs.["AC"]'});assert.equal(ac.length,15);
  report.passed.push('Ascending rent, maximum-price and AC facility filters work through the actual public RPC.');
  // Match the SDK's .range(): offset/limit URL params, not Range headers on POST.
  const first=await read({...filter,order:'id.asc',offset:'0',limit:'12'}),second=await read({...filter,order:'id.asc',offset:'12',limit:'12'});
  assert.equal(first.length,12);assert.equal(second.length,8);assert.equal(new Set([...first,...second].map(p=>p.id)).size,20);
  report.passed.push('Real PostgREST pagination returns 12 plus 8 new listings without duplicate IDs.');
  assert.equal((await read({id:'eq.'+listings[0].id})).length,1);
  report.passed.push('Property detail lookup resolves a newly published ID.');
  report.status='passed';
}catch{report.status='failed';report.failed.push('Anonymous catalogue verification incomplete; inspect read-only data before any further mutation.');process.exitCode=1;}
writeFileSync('docs/catalogue/cloud-catalogue-results.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
