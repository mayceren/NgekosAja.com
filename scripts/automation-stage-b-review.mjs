// B1 read-only inspection only. No login, secrets, fixture, schema/job mutation or live runner.
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const ref='wfmhsbdfdcugxblqsaob',name='ngekosaja-development',dir='docs/automation/stage-b';
const output=process.argv.includes('--postflight')?'postflight.json':'preflight.json';
const r={checked_at:new Date().toISOString(),scope:'actual-cloud-read-only-stage-b1',remote_mutations:false,login_attempts:0,emails_requested:0,project:{name,ref},checks:{}};
const all=v=>Array.isArray(v)?v.flatMap(all):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(all)]:[];
const cli=args=>JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:55000,maxBuffer:16*1024*1024}));
const ensure=(ok,code)=>{if(!ok)throw Error(code);};
const query=(file,key)=>{let path=file;const sql=readFileSync(file,'utf8'),clean=sql.replace(/^begin read only;\s*$/gim,'').replace(/^commit;\s*$/gim,'');if(clean!==sql){mkdirSync('.database-test/phase6-stage-b',{recursive:true});path='.database-test/phase6-stage-b/readonly-'+file.split('/').at(-1);writeFileSync(path,clean);}const value=all(cli(['db','query','--remote='+ref,'--read-only','--file',path,'--output-format','json'])).find(x=>Object.hasOwn(x,key))?.[key];ensure(value!==undefined,'MISSING_QUERY_RESULT');return typeof value==='string'?JSON.parse(value):value;};
try{
 ensure(readFileSync('supabase/.temp/project-ref','utf8').trim()===ref,'LINK_MISMATCH');
 ensure(all(cli(['projects','list','--output-format','json'])).some(p=>(p.id===ref||p.ref===ref)&&p.name===name&&p.status==='ACTIVE_HEALTHY'),'PROJECT_MISMATCH');
 r.postflight=query('supabase/review/phase6-postflight.sql','phase6_postflight');r.cron=query('supabase/review/phase6-cron-inventory.sql','phase6_cron_inventory');
 r.inventory=query('supabase/review/phase6-stage-b-inventory.sql','phase6_stage_b_inventory');
 const schema=query('supabase/review/phase6-preservation-inventory.sql','phase6_preservation_inventory');
 const stageA=JSON.parse(readFileSync('docs/automation/cloud-stage-a-results.json','utf8'));
 r.function_fingerprints=schema.functions;r.checks.applied_functions_unchanged=stageA.after_inventory.functions.length===schema.functions.length&&stageA.after_inventory.functions.every(f=>schema.functions.some(g=>JSON.stringify(g)===JSON.stringify(f)));
 r.functions=all(cli(['functions','list','--remote='+ref,'--output-format','json'])).filter(f=>f.slug&&f.status).map(f=>({name:f.slug,status:f.status,version:f.version,verify_jwt:f.verify_jwt}));
 r.dry_run=cli(['db','push','--remote='+ref,'--dry-run','--skip-vault','--output-format','json']);
 const p=r.postflight;r.checks.schema=p.history.length===16&&p.public_tables===38&&p.foreign_keys===64&&p.policies===52&&p.rls_disabled===0&&p.invalid_constraints===0&&p.invalid_indexes===0;
 r.checks.safe_functions=p.unsafe_definer_paths===0&&p.public_execute_grants===0&&p.server_writer_anon===false&&p.server_writer_authenticated===false;
 r.checks.kill_switch=p.settings.length===2&&p.settings.every(s=>!s.enabled);
 r.checks.jobs_inactive=r.cron.jobs.length===2&&r.cron.jobs.every(j=>!j.active&&j.username==='postgres'&&j.database==='postgres');
 r.checks.effective_cron_browser_denial=p.cron_anon_schema_usage===false&&p.cron_browser_schema_usage===false&&p.cron_effective_browser_function_access===0;
 r.checks.no_pending=!!r.dry_run.upToDate&&!(r.dry_run.migrations||[]).length;
 r.checks.six_existing_fixture_accounts=r.inventory.accounts.length===6&&r.inventory.accounts.every(a=>a.fixture_owned&&a.run_valid&&a.profile_exists&&a.confirmed&&a.not_deleted&&a.not_banned);
 r.local_migrations=readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort().map(file=>({file,sha256:createHash('sha256').update(readFileSync('supabase/migrations/'+file)).digest('hex')}));
 r.local_head=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
 ensure(Object.values(r.checks).every(v=>v===true),'READ_ONLY_CONTRACT_MISMATCH');r.success=true;
}catch(e){r.success=false;r.code=/^[A-Z_]+$/.test(e.message)?e.message:'READ_ONLY_REVIEW_FAILED';process.exitCode=1;}
mkdirSync(dir,{recursive:true});writeFileSync(dir+'/'+output,JSON.stringify(r,null,2)+'\n');console.log(JSON.stringify({success:r.success,code:r.code,checks:r.checks,remote_mutations:false,report:dir+'/'+output}));
