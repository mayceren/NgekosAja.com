// LOCAL plan generation only; consumes the read-only preflight and GitHub GET snapshot.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {buildPlan,fingerprint} from './lib/automation-stage-b-plan.mjs';
import {controlledSql} from './lib/automation-controlled-sql.mjs';
const dir='docs/automation/stage-b',review=JSON.parse(readFileSync(dir+'/preflight.json','utf8')),github=JSON.parse(readFileSync(dir+'/github-snapshot.json','utf8'));
const files=github.files.map(f=>{const localBlob=execFileSync('git',['hash-object','--path='+f.path,f.path],{encoding:'utf8'}).trim();return {path:f.path,github_blob:f.sha,local_blob:localBlob,match:f.sha===localBlob};});
const consistency={checked_at:new Date().toISOString(),github_commit:github.commit,local_head:review.local_head,baseline_commit_matches:github.commit===review.local_head,files,all_baseline_files_match:files.every(f=>f.match),critical_source_files_match:files.filter(f=>!f.path.startsWith('docs/')).every(f=>f.match),cloud_runtime_function_fingerprints_match_stage_a:review.checks.applied_functions_unchanged,remote_writes:false};
// Local B1 documentation updates are expected and must not require a git push to re-plan.
if(!consistency.baseline_commit_matches||!consistency.critical_source_files_match)throw Error('GITHUB_WORKSPACE_BASELINE_MISMATCH');
writeFileSync(dir+'/repository-consistency.json',JSON.stringify(consistency,null,2)+'\n');
const plan=buildPlan(review),sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const specs=[['controlled-recurring.sql','recurring','r1',false],['controlled-reminders.sql','reminders','m1',false],['controlled-confirmation.sql','reminders','m5',true]];
plan.manifest.execution_artifacts={guarded_sql:specs.map(([file,job,key,deferred])=>{const sql=controlledSql(plan.manifest,job,key,{deferred});writeFileSync(dir+'/'+file,sql);return {file,sha256:sha(sql)};}),sources:['scripts/automation-stage-b-plan.mjs','scripts/lib/automation-stage-b-plan.mjs','scripts/lib/automation-controlled-sql.mjs'].map(file=>({file,sha256:sha(readFileSync(file))}))};
plan.fingerprint=fingerprint(plan.manifest);writeFileSync(dir+'/plan.json',JSON.stringify(plan,null,2)+'\n');
console.log(JSON.stringify({fingerprint:plan.fingerprint,recurring_owner:plan.manifest.recurring.owner_key,existing_overdue_invoice:plan.manifest.existing_overdue.id,counts:plan.manifest.expected_rows,remote_mutations:false}));
