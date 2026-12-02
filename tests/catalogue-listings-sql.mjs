// Runs only in a disposable loopback PostgreSQL database, never in Cloud.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {connect,localConfiguration} from '../scripts/local-database.mjs';
import {listings,counts,validateContent,applySQL,verificationSQL} from '../scripts/lib/catalogue-listings.mjs';
let root,db,scratch;
const report={scope:'disposable-local-postgresql-auth-storage-adapters',cloud_calls:0,emails_requested:0,passed:[],failed:[]};
try{
 validateContent();
 const cfg=localConfiguration({native:true}).db;
 root=await connect(cfg);scratch='ngekosaja_test_'+randomUUID().replaceAll('-','');
 await root.query(`create database "${scratch}"`);db=await connect({...cfg,database:scratch});
 await db.query(readFileSync('supabase/tests/bootstrap_native.sql','utf8'));
 for(const f of readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort()){
   if(f.startsWith('20261119000300'))await db.query(readFileSync('supabase/tests/bootstrap_storage_native.sql','utf8'));
   await db.query(readFileSync('supabase/migrations/'+f,'utf8'));
 }
 await db.query(readFileSync('supabase/seed.sql','utf8'));
 await db.query("select set_config('request.jwt.claim.role','service_role',false),set_config('request.jwt.claim.sub','',false)");
 const owners=[randomUUID(),randomUUID()];
 for(const [i,oid] of owners.entries()){
   await db.query('insert into auth.users(id,email,raw_app_meta_data) values($1,$2,$3)',[oid,`dev-owner-${i?'b':'a'}@ngekosaja.test`,JSON.stringify({development_fixture:'ngekosaja-development-auth-v1'})]);
   await db.query("select public.server_grant_role($1,'owner')",[oid]);
 }
 const snapshot=async()=>{
   const result={};
   for(const table of ['auth.users','public.profiles','public.user_roles','public.rental_agreements','public.invoices','public.transactions','public.boost_campaigns','public.complaints','public.automation_settings'])result[table]=(await db.query(`select md5(coalesce(string_agg(to_jsonb(t)::text,',' order by to_jsonb(t)::text),'')) digest from ${table} t`)).rows[0].digest;
   return result;
 };
 await db.query('begin');await db.query("delete from public.facilities where code='wifi'");
 await assert.rejects(db.query(applySQL().replace(/^.*?begin isolation level repeatable read;/s,'')),/FACILITY_MASTER_INCOMPLETE/);await db.query('rollback');
 assert.equal((await db.query('select * from public.properties')).rowCount,0);
 report.passed.push('Missing master facility aborts before any listing is inserted.');
 const before=await snapshot();
 await db.query(applySQL());
 const actual=(await db.query(verificationSQL())).rows[0].catalogue_verification;
 for(const [key,n] of Object.entries(counts))assert.equal(actual[key],n,key);
 assert.equal(actual.published,20);assert.equal(actual.new_agreements,0);assert.equal(actual.promoted,0);
 assert.deepEqual(await snapshot(),before);
 report.passed.push('All 16 migrations: insert 20 published properties, 120 rooms (100 available), all images/facilities/rules; existing Auth/financial/automation rows unchanged.');
 await assert.rejects(db.query(applySQL()),/CATALOGUE_ALREADY_PRESENT_OR_COLLISION_REVIEW_REQUIRED/);await db.query('rollback');
 assert.deepEqual((await db.query(verificationSQL())).rows[0].catalogue_verification,actual);
 report.passed.push('Repeated insertion refuses collisions and leaves counts unchanged.');
 const scope=async(user,fn,role='authenticated')=>{
   await db.query('begin');
   try{await db.query(`set local role ${role}`);await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true)",[user,role]);await fn();}
   finally{await db.query('rollback');}
 };
 for(const [i,oid] of owners.entries())await scope(oid,async()=>{
   assert.equal((await db.query('select * from public.properties')).rowCount,10);
   assert.equal((await db.query('select * from public.rooms')).rowCount,60);
   const other=listings.find(p=>p.owner===(i?'owner-a':'owner-b'));
   assert.equal((await db.query('select * from public.properties where id=$1',[other.id])).rowCount,0);
   await assert.rejects(db.query("update public.properties set name='Disallowed update' where id=$1 returning id",[other.id]).then(r=>{if(r.rowCount===0)throw Error('RLS_DENIED');}),/RLS_DENIED|permission denied/);
 });
 report.passed.push('Owner A and Owner B see exactly their own 10 properties/60 rooms; cross-owner direct access/update denied.');
 await scope('',async()=>{
   const all=(await db.query('select * from public.public_listings()')).rows;
   assert.equal(all.length,20);assert.ok(all.every(p=>!Object.hasOwn(p,'owner_id')&&!Object.hasOwn(p,'email')));
   assert.equal((await db.query("select * from public.public_listings() where location='Tomang'")).rowCount,4);
   assert.equal((await db.query('select * from public.public_listings() order by base_rent,id limit 12 offset 12')).rowCount,8);
   await assert.rejects(db.query('select * from public.properties'),/permission denied/);
 },'anon');
 report.passed.push('Anonymous public catalogue returns 20 safe projections, location filter and second page; base tables denied.');
 const prospect=randomUUID();await db.query('insert into auth.users(id,email) values($1,$2)',[prospect,'local-prospect@example.invalid']);
 await scope(prospect,async()=>{assert.equal((await db.query('select * from public.properties')).rowCount,0);assert.equal((await db.query('select * from public.public_listings()')).rowCount,20);});
 report.passed.push('Authenticated prospect can browse all published listings while direct property ownership data stays hidden.');
}catch(e){report.failed.push({code:e.code||'LOCAL_CONTRACT_FAILED',message:String(e.message).slice(0,180)});process.exitCode=1;}
finally{
 if(db)await db.end();if(root&&scratch)await root.query(`drop database "${scratch}" with (force)`);if(root)await root.end();
 report.checked_at=new Date().toISOString();mkdirSync('docs/catalogue',{recursive:true});writeFileSync('docs/catalogue/local-sql-results.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
}
