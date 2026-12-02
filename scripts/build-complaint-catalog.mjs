// Only generate the NEW, unapplied Phase 6 migration catalog. Refuses known applied history.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
const file='supabase/migrations/20261202000100_smart_automation.sql';
for(const path of ['docs/automation/cloud-preflight.json','docs/automation/cloud-dry-run.json','docs/automation/cloud-stage-a-results.json'])if(existsSync(path)&&readFileSync(path,'utf8').includes('"20261202000100"'))throw Error('Phase 6 is applied; create a new migration instead of editing it.');
const context=vm.createContext({});vm.runInContext(readFileSync('js/core/complaint-rules.js','utf8'),context);
const json=JSON.stringify(context.NKA_COMPLAINT_RULES);
const sql=readFileSync(file,'utf8').replace(/select (?:'\{\}'::jsonb -- CATALOG_PLACEHOLDER \(filled from shared rules before tests\)|\$catalog\$[\s\S]*?\$catalog\$::jsonb)/,()=>`select $catalog$${json}$catalog$::jsonb`);
writeFileSync(file,sql);console.log('Shared complaint rule catalog generated in unapplied migration.');
