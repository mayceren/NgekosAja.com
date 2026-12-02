// Read-only reconciliation of an ACTUAL completed Cloud runner. No migration/deploy/config/DML.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const dir='docs/payment/cloud-e2e',ref='wfmhsbdfdcugxblqsaob',name='ngekosaja-development';
const objects=v=>Array.isArray(v)?v.flatMap(objects):v&&typeof v==='object'?[v,...Object.values(v).filter(x=>x&&typeof x==='object').flatMap(objects)]:[];
const run=args=>JSON.parse(execFileSync(process.execPath,[resolve('node_modules/supabase/dist/supabase.js'),...args],{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:55000}));
const query=(file,key)=>{const out=run(['db','query','--remote='+ref,'--read-only','--file',file,'--output-format','json']);let value=objects(out).find(o=>Object.hasOwn(o,key))?.[key];if(typeof value==='string')value=JSON.parse(value);if(!value)throw Error('NO_QUERY_RESULT');return value;};
const report={checked_at:new Date().toISOString(),scope:'actual-cloud-read-only-after-approved-e2e',remote_mutations:false,project:{ref,name},success:false};
try{
 const plan=JSON.parse(readFileSync(dir+'/plan.json','utf8')),approval=JSON.parse(readFileSync(dir+'/approval.json','utf8')),result=JSON.parse(readFileSync(dir+'/results.json','utf8')),before=JSON.parse(readFileSync(dir+'/preflight.json','utf8'));
 if(!approval.approved||approval.fingerprint!==plan.fingerprint||result.approval_fingerprint!==plan.fingerprint||createHash('sha256').update(JSON.stringify(plan.manifest)).digest('hex')!==plan.fingerprint)throw Error('APPROVAL_MISMATCH');
 if(readFileSync('supabase/.temp/project-ref','utf8').trim()!==ref||!objects(run(['projects','list','--output-format','json'])).some(p=>(p.id===ref||p.ref===ref)&&p.name===name&&p.status==='ACTIVE_HEALTHY'))throw Error('TARGET_MISMATCH');
 const post=query('supabase/review/phase5-e2e-postflight.sql','phase5_e2e_postflight');report.fixture_state=post;
 const inventory=query('supabase/review/phase5-e2e-inventory.sql','phase5_e2e_inventory');
 report.existing_development_accounts_unchanged=JSON.stringify(inventory.accounts)===JSON.stringify(before.inventory.accounts);
 if(!report.existing_development_accounts_unchanged)throw Error('ACCOUNT_MARKER_OR_ROLE_CHANGED');
 const schema=query('supabase/review/phase5-postflight.sql','phase5_postflight');report.schema=schema;
 if(schema.history?.length!==15||schema.tables!==35||schema.rls_disabled||schema.unsafe_definers||schema.invalid_indexes||schema.invalid_constraints||schema.browser_attempt_write||schema.browser_config_read||schema.server_functions?.length!==3||schema.server_functions.some(f=>f.browser||f.anon||!f.service)||schema.published_tables?.length!==13)throw Error('SCHEMA_REGRESSION');
 if(result.failed?.length||result.blocked_request_count||result.email_requests_sent||result.passwords_saved||result.service_role_used||result.status!=='passed-scoped-cloud-e2e-with-explicit-exclusions')throw Error('RUNNER_NOT_CLEAN');
 const qa=post.properties.find(p=>p.id===result.fixture_ids.property);
 if(post.properties.length!==1||!qa||qa.name!==plan.manifest.property.name||qa.owner_id!==plan.manifest.accounts.find(a=>a.key==='owner-a').id||qa.publication_status!=='archived'||qa.images!==1||qa.successful_boost_transactions!==1||qa.successful_boost_attempts!==1||qa.campaigns?.length!==1||qa.campaigns[0].days!==30||!qa.campaigns[0].active)throw Error('BOOST_RECONCILIATION_FAILED');
 if(post.invoices.length!==2||post.duplicate_successful_invoices)throw Error('INVOICE_COUNT_OR_DUPLICATE');
 for(const spec of plan.manifest.invoices){const actual=post.invoices.find(i=>i.id===result.fixture_ids.invoices[spec.tenant]);if(!actual||actual.agreement_id!==spec.agreement_id||actual.period!==spec.period_start||actual.amount!==spec.amount||actual.admin_fee!==2000||actual.status!=='paid'||actual.successful_transactions!==1||actual.successful_attempts!==1||!actual.simulation_only)throw Error('RENT_RECONCILIATION_FAILED');}
 const delta={auth_users:0,profiles:0,invoices:2,transactions:3,attempts:3,campaigns:1,storage_objects:1};
 for(const [key,amount]of Object.entries(delta))if(post.counts[key]!==before.inventory.counts[key]+amount)throw Error('UNEXPECTED_COUNT_DELTA');
 report.count_deltas_match_approved_plan=true;
 const deployed=objects(run(['functions','list','--remote='+ref,'--output-format','json']));report.functions=['simulate-rent-payment','simulate-boost-payment'].map(slug=>{const f=deployed.find(f=>f.slug===slug);return {slug,status:f?.status,version:f?.version,verify_jwt:f?.verify_jwt};});
 if(report.functions.some(f=>f.status!=='ACTIVE'||!f.verify_jwt))throw Error('FUNCTION_REGRESSION');
 report.scoped_cloud_checks_passed=result.passed.length;report.remaining_cases=result.not_run;
 report.success=true;
}catch(error){report.code=/^[A-Z_]+$/.test(error.message)?error.message:'READ_ONLY_RECONCILIATION_FAILED';process.exitCode=1;}
writeFileSync(dir+'/postflight.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({success:report.success,code:report.code,remote_mutations:false,report:dir+'/postflight.json',checks:report.scoped_cloud_checks_passed,remaining:report.remaining_cases?.length}));
