// Local tests/files only. Never calls Supabase CLI or Cloud endpoints.
import {readFileSync,writeFileSync,mkdirSync,readdirSync,existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {buildPages,PUBLIC_FILES} from './lib/pages-build.mjs';
import {fingerprint} from './lib/automation-stage-b-plan.mjs';
const out='docs/deployment/connected',scratch='.database-test/pages-connected';mkdirSync(out,{recursive:true});mkdirSync(scratch,{recursive:true});
const ensure=(ok,code)=>{if(!ok)throw Error(code);};
const run=(args)=>execFileSync(process.execPath,args,{encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:4*1024*1024});
const report={checked_at:new Date().toISOString(),scope:'local-connected-revision-audit',cloud_calls:0,emails_sent:0,commit_or_push:false};
try{
 const suites=['tests/pages-build.test.mjs','tests/backend-core.test.mjs','tests/live-core.test.mjs','tests/complaint-engine.test.mjs','tests/payment-edge.test.mjs'];
 const tap=run(['--test',...suites]);writeFileSync(scratch+'/node.tap',tap);
 report.node_tests={passed:Number(tap.match(/^# pass (\d+)$/m)?.[1]),failed:Number(tap.match(/^# fail (\d+)$/m)?.[1]),suites};ensure(report.node_tests.passed>0&&report.node_tests.failed===0,'LOCAL_NODE_TEST_FAILED');
 const domain=run(['tests/domain.cjs']);report.demo_domain={passed:Number(domain.match(/(\d+) domain regression scenarios passed/)?.[1])};ensure(report.demo_domain.passed===30,'DOMAIN_REGRESSION_FAILED');
 report.artifact=buildPages(process.cwd());
 const syntax=[...PUBLIC_FILES.filter(p=>p.startsWith('js/')),'scripts/lib/pages-build.mjs','scripts/build-pages.mjs','scripts/verify-pages.mjs','scripts/preview-pages.mjs','scripts/pages-cloud-review.mjs','scripts/pages-local-audit.mjs','tests/pages-build.test.mjs'];
 for(const file of syntax)run(['--check',file]);report.syntax_files=syntax.length;
 const docs=['README.md',...readdirSync('docs/deployment').filter(f=>f.endsWith('.md')).map(f=>'docs/deployment/'+f)];let count=0;const missing=[];
 for(const file of docs)for(const match of readFileSync(file,'utf8').matchAll(/\[[^\]\n]+\]\(([^)\n]+)\)/g)){
  const target=match[1].split('#')[0];if(!target||/^[a-z]+:/i.test(target))continue;count++;
  if(!existsSync(resolve(dirname(file),decodeURIComponent(target))))missing.push({file,target});
 }
 report.local_links={documents:docs.length,checked:count,missing};ensure(!missing.length,'DOCUMENT_LINK_MISSING');
 const protectedPaths=['supabase/migrations','supabase/functions','supabase/config.toml','config/runtime.js','index.html','css'];
 ensure(!execFileSync('git',['diff','--name-only','--',...protectedPaths],{encoding:'utf8'}).trim(),'PROTECTED_BACKEND_OR_DESIGN_CHANGED');
 report.protected_paths_unchanged=protectedPaths;
 const plan=JSON.parse(readFileSync('docs/automation/stage-b/plan.json','utf8'));ensure(fingerprint(plan.manifest)===plan.fingerprint,'FROZEN_B2_MANIFEST_CHANGED');
 for(const a of [...plan.manifest.execution_artifacts.sources,...plan.manifest.execution_artifacts.guarded_sql.map(a=>({...a,file:'docs/automation/stage-b/'+a.file}))])ensure(createHash('sha256').update(readFileSync(a.file)).digest('hex')===a.sha256,'FROZEN_B2_SOURCE_CHANGED');
 ensure(createHash('sha256').update(readFileSync('supabase/migrations/20261202000100_smart_automation.sql')).digest('hex')===plan.manifest.migration_sha256,'APPLIED_MIGRATION_CHANGED');report.frozen_b2_artifacts_unchanged=true;
 const browser=JSON.parse(readFileSync(out+'/browser-results.json','utf8')),auth=JSON.parse(readFileSync(out+'/auth-artifact-mock/boundary-results.json','utf8'));
 ensure(browser.status==='passed'&&!browser.failed.length&&!browser.javascript_errors.length&&!browser.console_errors.length&&!browser.asset_failures.length&&!browser.blocked_unmocked_external.length&&browser.receipt_pdf_created,'BROWSER_REPORT_NOT_PASSED');
 ensure(auth.status==='passed'&&auth.artifact_subpath&&auth.groups===51&&!auth.blocked_external.length,'AUTH_ARTIFACT_REPORT_NOT_PASSED');
 report.browser={connected_demo_groups:browser.passed.length,full_demo_groups:browser.demo_regression.passed.length,auth_artifact_mock_groups:auth.groups,unexpected_errors:0,cloud_requests_sent:0,emails_sent:0,responsive:browser.responsive};
 const sourceReport=out+'/auth-source-mock/boundary-results.json';if(existsSync(sourceReport))report.source_auth=JSON.parse(readFileSync(sourceReport,'utf8'));
 report.cloud_readonly_reference=out+'/cloud-readonly-review.json';const cloud=JSON.parse(readFileSync(report.cloud_readonly_reference,'utf8'));
 report.cloud_readonly_failed_checks=Object.keys(cloud.checks).filter(k=>!cloud.checks[k]);report.public_release='NO-GO: hosted security/data/callback approval and live deployment E2E pending';
 report.status='local-checks-passed-public-release-blocked';
}catch(e){report.status='failed';report.error_code=/^[A-Z_]+$/.test(e.message)?e.message:'LOCAL_AUDIT_FAILED';process.exitCode=1;}
writeFileSync(out+'/local-verification.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,node_tests:report.node_tests,demo_domain:report.demo_domain,browser:report.browser,artifact:report.artifact,cloud_calls:0,emails_sent:0,error_code:report.error_code}));
