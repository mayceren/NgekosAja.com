// Local-only audit: syntax, immutable migration hashes, unit/domain tests, secret patterns.
import {readFileSync,readdirSync,existsSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const report={scope:'local-static-and-unit',cloud_mutations:false,emails_requested:0,checks:[],failures:[]};
const output=process.argv.find(x=>x.startsWith('--output='))?.slice(9)||'tests/automation/local-audit.json';
if(!['tests/automation/local-audit.json','docs/automation/stage-b/local-audit.json'].includes(output))throw Error('INVALID_LOCAL_AUDIT_OUTPUT');
const text=f=>readFileSync(f,'utf8');
const walk=dir=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(dir+'/'+e.name):[dir+'/'+e.name]);
const check=(name,fn)=>{try{const detail=fn();report.checks.push({name,...detail});}catch(e){report.failures.push({name,message:String(e.message).replace(/eyJ[\w.-]+/g,'[redacted]')});process.exitCode=1;}};
check('first 15 applied migrations match Git HEAD byte-for-byte',()=>{
 const files=readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')&&f<'20261202000100').sort();
 if(files.length!==15)throw Error('Expected exactly 15 previously applied migrations');
 for(const f of files){const path='supabase/migrations/'+f;const old=execFileSync('git',['show','HEAD:'+path]);if(!readFileSync(path).equals(old))throw Error('Applied migration changed: '+f);}
 return {count:files.length};
});
check('Phase 6 migration matches approved Cloud deployment artifact when applied',()=>{
 const evidence='docs/automation/cloud-stage-a-results.json';
 if(!existsSync(evidence))return {status:'not-deployed-by-stage-a'};
 const deployment=JSON.parse(text(evidence));
 if(!deployment.migration_command_completed)return {status:'not-yet-applied'};
 const sha=createHash('sha256').update(readFileSync('supabase/migrations/20261202000100_smart_automation.sql')).digest('hex');
 if(sha!==deployment.approval.migration_sha256||!deployment.after_migration?.history.includes('20261202000100'))throw Error('Applied Phase 6 migration artifact changed');
 return {status:'applied-artifact-unchanged',sha256:sha};
});
check('JavaScript syntax',()=>{
 const files=[...walk('js'),...walk('scripts'),...walk('tests')].filter(f=>/\.(js|mjs|cjs)$/.test(f));
 for(const f of files)execFileSync(process.execPath,['--check',f],{stdio:'pipe'});
 return {files:files.length};
});
check('all Node unit suites',()=>{
 const files=readdirSync('tests').filter(f=>f.endsWith('.test.mjs')).map(f=>'tests/'+f);
 const output=execFileSync(process.execPath,['--test',...files],{encoding:'utf8'});
 const count=k=>Number(output.match(new RegExp('^# '+k+' (\\d+)$','m'))?.[1]||0);
 if(!count('pass')||count('fail'))throw Error('Unit results require inspection');
 return {suites:files.length,passed:count('pass'),failed:count('fail')};
});
check('Demo domain regression',()=>{
 const output=execFileSync(process.execPath,['tests/domain.cjs'],{encoding:'utf8'});
 return {output:output.trim()};
});
check('private files are ignored',()=>{
 for(const p of ['.env','.env.development','.local-db/data/PG_VERSION','.database-test/passwords.json','credentials-local.json'])execFileSync('git',['check-ignore','-q',p]);
 return {paths:5};
});
check('no secret credential patterns in browser source or new automation docs',()=>{
 const files=[...walk('js'),...walk('config'),...walk('docs/automation'),'index.html'];const bad=[];
 for(const f of files){const body=text(f);if(/\bsb_secret_[A-Za-z0-9_-]{15,}|\bsbp_[A-Za-z0-9]{20,}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(body))bad.push(f);
 for(const token of body.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g)||[]){try{if(JSON.parse(Buffer.from(token.split('.')[1],'base64url')).role==='service_role')bad.push(f);}catch{}}
 }
 if(bad.length)throw Error('Secret-like material detected in files: '+[...new Set(bad)].join(', '));
 return {files:files.length,limitation:'Pattern scan only; not an audit of all Git history.'};
});
check('automation documentation local links',()=>{
 const files=walk('docs/automation').filter(f=>f.endsWith('.md'));let links=0;
 for(const f of files)for(const m of text(f).matchAll(/\]\(([^)]+)\)/g)){const target=m[1].split('#')[0];if(!target||/^(https?:|mailto:)/.test(target))continue;const path=f.slice(0,f.lastIndexOf('/')+1)+target;if(!existsSync(path))throw Error('Missing linked file in '+f+': '+target);links++;}
 return {files:files.length,links};
});
report.phase6_migration={file:'20261202000100_smart_automation.sql',sha256:createHash('sha256').update(readFileSync('supabase/migrations/20261202000100_smart_automation.sql')).digest('hex')};
report.executed_at=new Date().toISOString();writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
