// Read-only Cloud inventory/dry-run. Never applies migrations, installs Cron or invokes jobs.
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const ref='wfmhsbdfdcugxblqsaob',name='ngekosaja-development',dir='docs/automation';
const objects=v=>Array.isArray(v)?v.flatMap(objects):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(objects)]:[];
const run=args=>JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:55000}));
const report={checked_at:new Date().toISOString(),scope:'actual-cloud-read-only',project:{name,ref},remote_mutations:false};
try{
 if(readFileSync('supabase/.temp/project-ref','utf8').trim()!==ref)throw Error('TARGET_MISMATCH');
 const projects=objects(run(['projects','list','--output-format','json'])),p=projects.find(p=>(p.id===ref||p.ref===ref)&&p.name===name);
 if(!p)throw Error('TARGET_MISMATCH');report.project_status=p.status;
 if(p.status!=='ACTIVE_HEALTHY')throw Error('PROJECT_NOT_ACTIVE_NO_AUTO_RESUME');
 const out=objects(run(['db','query','--remote='+ref,'--read-only','--file','supabase/review/phase6-preflight.sql','--output-format','json'])).find(v=>v.phase6_preflight)?.phase6_preflight;
 report.preflight=typeof out==='string'?JSON.parse(out):out;if(!report.preflight?.history)throw Error('NO_METADATA');
 report.functions=objects(run(['functions','list','--remote='+ref,'--output-format','json'])).filter(x=>x.slug&&x.status).map(x=>({slug:x.slug,status:x.status,version:x.version,verify_jwt:x.verify_jwt}));
 if(report.preflight.cron_installed){
  const rows=run(['db','query','--remote='+ref,'--read-only','--file','supabase/review/phase6-cron-inventory.sql','--output-format','json']);report.cron=objects(rows).find(v=>Object.hasOwn(v,'phase6_cron_inventory'))?.phase6_cron_inventory;
 }
 if(process.argv.includes('--dry-run'))report.dry_run=run(['db','push','--remote='+ref,'--dry-run','--skip-vault','--output-format','json']);
 report.local_migrations=readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort().map(file=>({file,sha256:createHash('sha256').update(readFileSync('supabase/migrations/'+file)).digest('hex')}));
 report.success=true;
}catch(error){report.success=false;report.code=/^[A-Z_]+$/.test(error.message)?error.message:'READ_ONLY_REVIEW_FAILED';process.exitCode=1;}
mkdirSync(dir,{recursive:true});const file=dir+(process.argv.includes('--dry-run')?'/cloud-dry-run.json':'/cloud-preflight.json');writeFileSync(file,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({success:report.success,code:report.code,project_status:report.project_status,history:report.preflight?.history?.length,cron_installed:report.preflight?.cron_installed,remote_mutations:false,report:file}));
