// Security boundary for the TWO remaining development JWT denial checks.
// No business writes; no Auth Admin or service key; no email-related Auth API.
const origin='https://wfmhsbdfdcugxblqsaob.supabase.co';
const emails=['dev-prospect@ngekosaja.test','dev-admin@ngekosaja.test'];
export function negativeFetch({email,userId,invoiceId,propertyId,fetchImpl=fetch}){
 if(!emails.includes(email))throw Error('DEVELOPMENT_EMAIL_REQUIRED');
 return async(input,init)=>{
  const request=new Request(input,init),url=new URL(request.url),path=url.pathname;
  let body;try{if(request.method==='POST')body=JSON.parse(await request.clone().text());}catch{}
  let allowed=false;
  if(url.origin===origin){
   if(request.method==='GET')allowed=path==='/auth/v1/user'||path==='/rest/v1/profiles'&&url.searchParams.get('id')==='eq.'+userId||path==='/rest/v1/user_roles'&&url.searchParams.get('user_id')==='eq.'+userId;
   if(request.method==='POST'){
    if(path==='/auth/v1/token')allowed=url.searchParams.get('grant_type')==='password'&&body?.email===email;
    else if(path==='/auth/v1/logout')allowed=true;
    else if(path==='/rest/v1/rpc/server_simulate_payment')allowed=body?.actor===null&&body?.resource_id===null;
    else if(['/functions/v1/simulate-rent-payment','/functions/v1/simulate-boost-payment'].includes(path)){
     const field=path.endsWith('rent-payment')?'invoice_id':'property_id',id=field==='invoice_id'?invoiceId:propertyId;
     allowed=body&&Object.keys(body).sort().join(',')===[field,'method','idempotency_key'].sort().join(',')&&body[field]===id&&body.method==='qris'&&/^[a-f0-9-]{36}$/.test(body.idempotency_key||'');
    }
   }
  }
  if(!allowed)throw Error('NETWORK_REQUEST_NOT_ALLOWLISTED');
  return fetchImpl(request,{signal:AbortSignal.timeout(30000)});
 };
}
