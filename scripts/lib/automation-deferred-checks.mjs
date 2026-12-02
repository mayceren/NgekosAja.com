// Pure validation of the REAL server clock and the approved, unchanged complaint.
export function reviewDeferred(m,receipt,s){
 const c=s.confirmation,spec=m.complaints.find(x=>x.kind==='confirmation');
 const reject=reason=>({eligible:false,reason});
 if(!c||c.id!==receipt.fixture_ids.confirmation_complaint||c.agreement_id!==spec.agreement_id||c.title!==spec.title||c.description!==spec.description||c.updated_at!==receipt.deferred_confirmation.transition_updated_at)return reject('CONFIRMATION_IDENTITY_OR_TIMESTAMP_CHANGED');
 if(c.status!=='awaiting_confirmation'||c.confirmed_at!==null||c.priority!==spec.priority||c.urgency!==spec.urgency)return reject('CONFIRMATION_STATE_REQUIRES_REVIEW');
 if(!Array.isArray(s.settings)||s.settings.length!==2||s.settings.some(x=>x.enabled)||!Array.isArray(s.cron)||s.cron.length!==2||s.cron.some(x=>x.active)||s.history!==16)return reject('CLOUD_SAFETY_CONFIGURATION_CHANGED');
 if(s.invoices?.length!==4||s.invoices.some(x=>x.status!=='cancelled')||s.schedule?.active!==false||s.other_complaints?.length!==2||s.other_complaints.some(x=>x.status!=='resolved'))return reject('IMMEDIATE_FIXTURE_CLEANUP_CHANGED');
 const keys=m.controlled_execution.request_keys;
 if(!Array.isArray(s.runs))return reject('IMMEDIATE_RUN_HISTORY_CHANGED');
 if(s.runs.some(x=>[keys.m5,keys.m6].includes(x.request_key))||s.workflow_notifications!==0)return reject('DEFERRED_PARTIAL_EXECUTION_REQUIRES_REVIEW');
 if(s.runs.length!==8||s.runs.some(x=>x.source!=='manual'||x.status!=='succeeded'||x.errors!==0))return reject('IMMEDIATE_RUN_HISTORY_CHANGED');
 const server=Date.parse(s.server_now),updated=Date.parse(c.updated_at),start=updated+48*3600000,end=updated+72*3600000;
 if(!Number.isFinite(server)||!Number.isFinite(updated))return reject('SERVER_TIME_UNAVAILABLE');
 const window={not_before:new Date(start).toISOString(),not_after:new Date(end).toISOString(),server_now:s.server_now};
 if(server<start)return {...reject('WAITING_REAL_48_HOURS'),...window};
 if(server>end)return {...reject('REAL_72_HOUR_WINDOW_EXPIRED'),...window};
 return {eligible:true,reason:'REAL_WINDOW_AND_FIXTURE_VALID',...window};
}

export function deferredTenantFetch({email,userId,complaintId,note,authorized,fetchImpl=fetch}){
 if(email!=='dev-tenant-a@ngekosaja.test'||!userId||!complaintId)throw Error('EXISTING_TENANT_A_CONTEXT_REQUIRED');
 const origin='https://wfmhsbdfdcugxblqsaob.supabase.co';
 return async(input,init)=>{
  const request=new Request(input,init),u=new URL(request.url);let body;try{if(request.method==='POST')body=JSON.parse(await request.clone().text());}catch{}
  let ok=false;
  if(u.origin===origin){
   if(request.method==='GET')ok=u.pathname==='/auth/v1/user'||u.pathname==='/rest/v1/profiles'&&u.searchParams.get('id')==='eq.'+userId||u.pathname==='/rest/v1/user_roles'&&u.searchParams.get('user_id')==='eq.'+userId||u.pathname==='/rest/v1/complaints'&&u.searchParams.get('id')==='eq.'+complaintId||u.pathname==='/rest/v1/notifications'&&u.searchParams.get('user_id')==='eq.'+userId;
   if(request.method==='POST'){
    if(u.pathname==='/auth/v1/token')ok=u.searchParams.get('grant_type')==='password'&&body?.email===email;
    else if(u.pathname==='/auth/v1/logout')ok=u.searchParams.get('scope')==='local';
    else if(u.pathname==='/rest/v1/rpc/transition_complaint')ok=authorized===true&&body&&Object.keys(body).sort().join(',')==='next_status,target_complaint,treatment_note'&&body.target_complaint===complaintId&&body.next_status==='resolved'&&body.treatment_note===note;
   }
  }
  if(!ok)throw Error('DEFERRED_NETWORK_REQUEST_NOT_ALLOWLISTED');
  return fetchImpl(request,{signal:AbortSignal.timeout(30000)});
 };
}
