import test from 'node:test';
import assert from 'node:assert/strict';
import {boostDenialFetch} from '../scripts/lib/boost-denial-guard.mjs';
const origin='https://wfmhsbdfdcugxblqsaob.supabase.co',id='00000000-0000-4000-8000-000000000001',property='00000000-0000-4000-8000-000000000002';
const context={email:'dev-admin@ngekosaja.test',userId:id,propertyId:property};
test('Boost denial transport blocks every email endpoint before transport',async()=>{
 let calls=0;const fetcher=boostDenialFetch({...context,fetchImpl:async()=>{calls++;return new Response('{}');}});
 for(const path of ['signup','recover','resend','otp','invite','admin/users'])await assert.rejects(fetcher(origin+'/auth/v1/'+path,{method:'POST',body:'{}'}),/NOT_ALLOWLISTED/);
 assert.equal(calls,0);
});
test('Only fixed archived fixture Boost is allowed; no rent/RPC/table mutation',async()=>{
 let calls=0;const fetcher=boostDenialFetch({...context,fetchImpl:async()=>{calls++;return new Response('{}');}});
 const body={property_id:property,method:'qris',idempotency_key:id};
 await fetcher(origin+'/functions/v1/simulate-boost-payment',{method:'POST',body:JSON.stringify(body)});
 for(const path of ['/functions/v1/simulate-rent-payment','/rest/v1/rpc/server_simulate_payment','/rest/v1/properties'])await assert.rejects(fetcher(origin+path,{method:'POST',body:JSON.stringify(body)}),/NOT_ALLOWLISTED/);
 await assert.rejects(fetcher(origin+'/functions/v1/simulate-boost-payment',{method:'POST',body:JSON.stringify({...body,property_id:id})}),/NOT_ALLOWLISTED/);
 assert.equal(calls,1);
});
test('Login must match development identity; account changes and external hosts denied',async()=>{
 let calls=0;const fetcher=boostDenialFetch({...context,fetchImpl:async()=>{calls++;return new Response('{}');}});
 await assert.rejects(fetcher(origin+'/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email:'personal@example.com'})}),/NOT_ALLOWLISTED/);
 await assert.rejects(fetcher(origin+'/auth/v1/user',{method:'PUT',body:'{}'}),/NOT_ALLOWLISTED/);
 await assert.rejects(fetcher('https://example.com/auth/v1/user'),/NOT_ALLOWLISTED/);
 assert.equal(calls,0);
});
