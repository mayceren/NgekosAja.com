// New random loopback database only. Never resets input DB or uses Cloud credentials.
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {connect,localConfiguration,safeError} from './local-database.mjs';
import {runAutomationContracts,seedAutomationFixtures} from '../supabase/tests/automation-contracts.mjs';
const mode=process.argv.includes('--upgrade')?'upgrade':'fresh';
const report={scope:'local-postgresql-auth-storage-contract-adapters',mode,passed:[],failed:[],cloud_mutations:false,real_cron_execution:false};
let root,db,scratch;
try{
 const config=localConfiguration({native:true}).db;root=await connect(config);scratch='ngekosaja_test_'+randomUUID().replaceAll('-','');await root.query(`create database "${scratch}"`);
 const cfg={...config,database:scratch};db=await connect(cfg);await db.query(readFileSync('supabase/tests/bootstrap_native.sql','utf8'));
 const files=readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort();
 for(const f of files.filter(f=>f<'20261202000100')){if(f.startsWith('20261119000300'))await db.query(readFileSync('supabase/tests/bootstrap_storage_native.sql','utf8'));await db.query(readFileSync('supabase/migrations/'+f,'utf8'));}
 let fixture,before;
 const digest=async()=>{const rows=(await db.query("select tablename from pg_tables where schemaname='public' order by tablename")).rows;const result={};for(const {tablename}of rows)result[tablename]=(await db.query(`select md5(coalesce(string_agg(to_jsonb(t)::text,',' order by to_jsonb(t)::text),'')) hash from public."${tablename}" t`)).rows[0].hash;return result;};
 if(mode==='upgrade'){fixture=await seedAutomationFixtures(db);before=await digest();}
 await db.query(readFileSync('supabase/migrations/20261202000100_smart_automation.sql','utf8'));
 if(before){const after=await digest();if(Object.entries(before).some(([k,v])=>after[k]!==v))throw Error('Upgrade changed existing rows');report.passed.push('Upgrade preserves every existing public row, including invoices/analyses/notifications.');}
 if(!fixture)fixture=await seedAutomationFixtures(db);
 await runAutomationContracts(db,cfg,report,fixture);
 const {runBackendContracts}=await import('../supabase/tests/backend-contracts.mjs');await runBackendContracts(db,cfg,report,{tables:38,policies:52,foreign_keys:64,public_functions:43});
 const {runPaymentContracts}=await import('../supabase/tests/payment-contracts.mjs');await runPaymentContracts(db,report,cfg);
 const {runCronContracts}=await import('../supabase/tests/cron-contracts.mjs');await runCronContracts(db,report);
}catch(e){report.failed.push(safeError(e));console.error(safeError(e));process.exitCode=1;}
finally{
 if(db)await db.end();if(root&&scratch)await root.query(`drop database "${scratch}" with (force)`);if(root)await root.end();
 report.executed_at=new Date().toISOString();mkdirSync('tests',{recursive:true});writeFileSync(`tests/phase6-${mode}-results.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({mode,passed:report.passed.length,failed:report.failed.length,cloud_mutations:false}));
}
