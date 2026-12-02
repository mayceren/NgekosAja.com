import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewDeferred,deferredTenantFetch} from '../scripts/lib/automation-deferred-checks.mjs';
const m=JSON.parse(readFileSync('docs/automation/stage-b/plan.json','utf8')).manifest;
const receipt=JSON.parse(readFileSync('docs/automation/stage-b/live/callback-fixed-results.json','utf8'));
const post=JSON.parse(readFileSync('docs/automation/stage-b/live/postflight.json','utf8'));
const confirmation=post.complaints.find(x=>x.id===receipt.fixture_ids.confirmation_complaint);
const input=()=>({server_now:new Date(Date.parse(confirmation.updated_at)+49*3600000).toISOString(),history:16,confirmation:structuredClone(confirmation),settings:structuredClone(post.settings),cron:structuredClone(post.cron),invoices:structuredClone(post.invoices),schedule:structuredClone(post.schedules[0]),other_complaints:structuredClone(post.complaints.filter(c=>c.id!==confirmation.id)),runs:structuredClone(post.runs),workflow_notifications:0});
test('Future test clock validates eligible fixture without impersonation or network',()=>assert.equal(reviewDeferred(m,receipt,input()).eligible,true));
test('Real-age gate rejects early and expired windows and preserves boundaries',()=>{
 for(const [hours,reason] of [[47,'WAITING_REAL_48_HOURS'],[73,'REAL_72_HOUR_WINDOW_EXPIRED']]){const s=input();s.server_now=new Date(Date.parse(confirmation.updated_at)+hours*3600000).toISOString();assert.equal(reviewDeferred(m,receipt,s).reason,reason);}
 for(const hours of [48,72]){const s=input();s.server_now=new Date(Date.parse(confirmation.updated_at)+hours*3600000).toISOString();assert.equal(reviewDeferred(m,receipt,s).eligible,true);}
});
test('Timestamp, identity, human state, kill switch and incomplete cleanup fail closed',()=>{
 for(const mutate of [s=>{s.confirmation.updated_at=new Date().toISOString();},s=>{s.confirmation.id=m.accounts[0].id;},s=>{s.confirmation.status='resolved';},s=>{s.confirmation.priority='urgent';},s=>{s.settings[0].enabled=true;},s=>{s.cron[0].active=true;},s=>{s.invoices[0].status='pending';},s=>{s.schedule.active=true;}]){const s=input();mutate(s);assert.equal(reviewDeferred(m,receipt,s).eligible,false);}
});
test('Partial deferred work cannot be silently repeated',()=>{const s=input();s.runs.push({request_key:m.controlled_execution.request_keys.m5});assert.equal(reviewDeferred(m,receipt,s).reason,'DEFERRED_PARTIAL_EXECUTION_REQUIRES_REVIEW');s.runs.pop();s.workflow_notifications=1;assert.equal(reviewDeferred(m,receipt,s).eligible,false);});
test('Deferred transport forbids email, fixture creation, payment, other identities and early resolution',async()=>{
 let calls=0;const context={email:'dev-tenant-a@ngekosaja.test',userId:m.accounts.find(a=>a.key==='tenant-a').id,complaintId:confirmation.id,note:'offline note',authorized:false,fetchImpl:async()=>{calls++;return new Response('{}');}};
 const fetcher=deferredTenantFetch(context),origin='https://wfmhsbdfdcugxblqsaob.supabase.co';
 const body={target_complaint:confirmation.id,next_status:'resolved',treatment_note:'offline note'};
 for(const path of ['/auth/v1/signup','/auth/v1/recover','/auth/v1/resend','/rest/v1/rpc/tenant_create_complaint_media','/functions/v1/simulate-rent-payment','/rest/v1/rpc/transition_complaint'])await assert.rejects(fetcher(origin+path,{method:'POST',body:JSON.stringify(body)}),/NOT_ALLOWLISTED/);
 assert.equal(calls,0);const permitted=deferredTenantFetch({...context,authorized:true});await permitted(origin+'/rest/v1/rpc/transition_complaint',{method:'POST',body:JSON.stringify(body)});assert.equal(calls,1);
 await assert.rejects(permitted(origin+'/rest/v1/rpc/transition_complaint',{method:'POST',body:JSON.stringify({...body,target_complaint:m.accounts[0].id})}),/NOT_ALLOWLISTED/);
});
