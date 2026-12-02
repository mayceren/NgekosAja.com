import {test} from 'node:test';
import assert from 'node:assert/strict';
import {negativeFetch} from '../scripts/lib/payment-negative-checks.mjs';
const base='https://wfmhsbdfdcugxblqsaob.supabase.co',email='dev-admin@ngekosaja.test',userId='admin-id',invoiceId='invoice',propertyId='property';
const setup=()=>{let calls=0;return {fetch:negativeFetch({email,userId,invoiceId,propertyId,fetchImpl:async()=>{calls++;return new Response('{}');}}),calls:()=>calls};};
test('email endpoints, user updates and all admin API are blocked before network',async()=>{
 const s=setup();for(const path of ['signup','recover','resend','otp','verify','invite','admin/users','user'])for(const method of ['POST','PUT','PATCH','DELETE'])await assert.rejects(s.fetch(base+'/auth/v1/'+path,{method,body:'{}'}),/NOT_ALLOWLISTED/);assert.equal(s.calls(),0);
});
test('password login is pinned to the selected development account and project',async()=>{
 const s=setup();await s.fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password:'offline-test-only'})});assert.equal(s.calls(),1);
 for(const addr of ['personal@example.invalid','dev-owner-a@ngekosaja.test'])await assert.rejects(s.fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:addr})}),/NOT_ALLOWLISTED/);
 await assert.rejects(s.fetch('https://other.supabase.co/auth/v1/user'),/NOT_ALLOWLISTED/);assert.equal(s.calls(),1);
});
test('only own profile/role reads and user validation are permitted',async()=>{
 const s=setup();await s.fetch(base+'/rest/v1/profiles?id=eq.admin-id');await s.fetch(base+'/rest/v1/user_roles?user_id=eq.admin-id');await s.fetch(base+'/auth/v1/user');
 await assert.rejects(s.fetch(base+'/rest/v1/profiles?id=eq.other'),/NOT_ALLOWLISTED/);await assert.rejects(s.fetch(base+'/rest/v1/invoices'),/NOT_ALLOWLISTED/);assert.equal(s.calls(),3);
});
test('negative Edge payload pinned to existing approved resource and no client price',async()=>{
 const s=setup(),body={invoice_id:invoiceId,method:'qris',idempotency_key:'a'.repeat(36)};
 await s.fetch(base+'/functions/v1/simulate-rent-payment',{method:'POST',body:JSON.stringify(body)});
 await assert.rejects(s.fetch(base+'/functions/v1/simulate-rent-payment',{method:'POST',body:JSON.stringify({...body,invoice_id:'other'})}),/NOT_ALLOWLISTED/);
 await assert.rejects(s.fetch(base+'/functions/v1/simulate-rent-payment',{method:'POST',body:JSON.stringify({...body,amount:1})}),/NOT_ALLOWLISTED/);assert.equal(s.calls(),1);
});
test('business creation, upload and non-null privileged settlement never reach network',async()=>{
 const s=setup();for(const path of ['/rest/v1/rpc/owner_create_invoice','/rest/v1/rpc/owner_save_property','/rest/v1/rpc/begin_media_upload','/storage/v1/object/property-images/file'])await assert.rejects(s.fetch(base+path,{method:'POST',body:'{}'}),/NOT_ALLOWLISTED/);
 await assert.rejects(s.fetch(base+'/rest/v1/rpc/server_simulate_payment',{method:'POST',body:JSON.stringify({actor:userId,resource_id:invoiceId})}),/NOT_ALLOWLISTED/);assert.equal(s.calls(),0);
});
