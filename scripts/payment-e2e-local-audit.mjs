// Local repository/documentation audit. Never opens a network connection.
import {readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs';
import {resolve,dirname,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const run=args=>execFileSync('git',args,{encoding:'utf8',stdio:['ignore','pipe','pipe']});
const report={checked_at:new Date().toISOString(),scope:'offline-repository-audit',cloud_requests:0,remote_mutations:false};
try{
 const docs=['README.md','docs/payment/PHASE5_COMPLETION.md','docs/payment/TESTING.md','docs/payment/CLOUD_VERIFICATION.md','docs/phase4/PHASE4_COMPLETION.md','docs/payment/cloud-e2e/APPROVAL_PLAN.md','docs/payment/cloud-e2e/MATRIX.md'];
 let links=0;
 for(const file of docs)for(const [,url]of readFileSync(file,'utf8').matchAll(/\]\(([^)]+)\)/g)){
  if(/^(https?:|#)/.test(url))continue;
  if(!existsSync(resolve(dirname(file),url.split('#')[0])))throw Error('BROKEN_DOCUMENT_LINK');links++;
 }
 report.doc_links_checked=links;
 const changes=run(['diff','--name-only']).trim().split(/\r?\n/);
 if(changes.some(p=>/^(js\/|css\/|index\.html|supabase\/migrations\/|supabase\/functions\/|supabase\/config\.toml)/.test(p)))throw Error('UNEXPECTED_IMPLEMENTATION_CHANGE');
 report.frontend_edge_config_unchanged=true;
 const migrations=readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql'));
 for(const f of migrations){if(readFileSync('supabase/migrations/'+f,'utf8').replaceAll('\r\n','\n')!==run(['show','HEAD:supabase/migrations/'+f]).replaceAll('\r\n','\n'))throw Error('APPLIED_MIGRATION_CHANGED');}
 report.applied_migrations_unchanged=migrations.length;
 const actualHash=createHash('sha256').update(readFileSync('supabase/migrations/20261120000100_internal_payment_simulator.sql')).digest('hex');
 if(actualHash!=='d2cd2c4e11dded89408a46ec86471c7f43663fc6270f4ed3f515f4396044f4b5')throw Error('APPLIED_HASH_MISMATCH');
 report.migration15_sha256_unchanged=true;
 const ignored=run(['check-ignore','.env.local','.database-test/private.json','supabase/.temp/project-ref']).trim().split(/\r?\n/).length;
 if(ignored!==3)throw Error('PRIVATE_PATH_NOT_IGNORED');report.private_paths_ignored=ignored;
 const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(dir,e.name)):[join(dir,e.name)]);
 let findings=0;
 for(const file of ['index.html',...walk('js'),...walk('config')].filter(p=>/\.(js|html)$/.test(p))){
  const text=readFileSync(file,'utf8');
  if(/\b(?:sb_secret_|sbp_)[A-Za-z0-9_-]{16,}|SB-Mid-server-[A-Za-z0-9_-]{10,}/.test(text))findings++;
  for(const token of text.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)||[])try{if(JSON.parse(Buffer.from(token.split('.')[1],'base64url')).role==='service_role')findings++;}catch{}
 }
 if(findings)throw Error('FRONTEND_SECRET_FINDING');report.frontend_secret_pattern_findings=findings;
 report.cloud_e2e_result_exists=existsSync('docs/payment/cloud-e2e/results.json');
 report.success=true;
}catch(error){report.success=false;report.code=error.message;process.exitCode=1;}
writeFileSync('docs/payment/cloud-e2e/repository-audit.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
