// Denial-only transport. Importing this module never calls a network endpoint.
const origin='https://wfmhsbdfdcugxblqsaob.supabase.co';
export function boostDenialFetch({email,userId,propertyId,fetchImpl=fetch}){
 if(!['dev-prospect@ngekosaja.test','dev-admin@ngekosaja.test'].includes(email)||!userId||!propertyId)throw Error('EXISTING_DEVELOPMENT_DENIAL_CONTEXT_REQUIRED');
 return async(input,init)=>{
  const request=new Request(input,init),url=new URL(request.url);let body;
  try{if(request.method==='POST')body=JSON.parse(await request.clone().text());}catch{}
  let allowed=false;
  if(url.origin===origin){
   if(request.method==='GET')allowed=url.pathname==='/auth/v1/user'||url.pathname==='/rest/v1/profiles'&&url.searchParams.get('id')==='eq.'+userId||url.pathname==='/rest/v1/user_roles'&&url.searchParams.get('user_id')==='eq.'+userId;
   if(request.method==='POST'){
    if(url.pathname==='/auth/v1/token')allowed=url.searchParams.get('grant_type')==='password'&&body?.email===email;
    else if(url.pathname==='/auth/v1/logout')allowed=url.searchParams.get('scope')==='local';
    else if(url.pathname==='/functions/v1/simulate-boost-payment')allowed=body&&Object.keys(body).sort().join(',')==='idempotency_key,method,property_id'&&body.property_id===propertyId&&body.method==='qris'&&/^[a-f0-9-]{36}$/.test(body.idempotency_key||'');
   }
  }
  if(!allowed)throw Error('DENIAL_NETWORK_REQUEST_NOT_ALLOWLISTED');
  return fetchImpl(request,{signal:AbortSignal.timeout(30000)});
 };
}
