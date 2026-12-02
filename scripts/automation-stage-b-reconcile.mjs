// Local comparison of two actual read-only Cloud snapshots; never invokes Cloud APIs.
import {readFileSync,writeFileSync} from 'node:fs';
import {fingerprint} from './lib/automation-stage-b-plan.mjs';
const dir='docs/automation/stage-b',read=f=>JSON.parse(readFileSync(dir+'/'+f,'utf8'));
const before=read('preflight.json'),after=read('postflight.json'),plan=read('plan.json');
const checks={plan_fingerprint_valid:plan.fingerprint===fingerprint(plan.manifest),before_matches_approved_inventory:fingerprint(before.inventory)===plan.manifest.inventory_fingerprint,after_inventory_unchanged:fingerprint(before.inventory)===fingerprint(after.inventory),cron_metadata_unchanged:fingerprint(before.cron)===fingerprint(after.cron),runtime_functions_unchanged:fingerprint(before.function_fingerprints)===fingerprint(after.function_fingerprints),schema_postflight_unchanged:fingerprint(before.postflight)===fingerprint(after.postflight),preflight_passed:before.success===true,postflight_passed:after.success===true};
const report={checked_at:new Date().toISOString(),scope:'local-reconciliation-of-actual-cloud-read-only-snapshots',checks,success:Object.values(checks).every(Boolean),remote_mutations:false,auth_logins:0,scheduled_worker_executed:false,limitation:'Compares returned metadata/counts/fixture invoice states; not a new full-row digest of all business tables.'};
writeFileSync(dir+'/reconciliation.json',JSON.stringify(report,null,2)+'\n');if(!report.success)process.exitCode=1;console.log(JSON.stringify(report));
