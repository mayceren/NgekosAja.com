(function(A,B){
 'use strict';
 const S=window.NAuto={installed:false,scope:'',capability:null};
 S.check=async()=>{
  if(A.mode!=='connected'||!A.user)return false;
  const scope=B.scope();if(S.scope!==scope){S.scope=scope;S.capability=null;S.installed=false;}
  if(!S.capability)S.capability=B.rpc('automation_capabilities').then(c=>{if(scope!==B.scope())return false;return S.installed=c?.version===6;}).catch(e=>{S.capability=null;if(['PGRST202','42883','42P01'].includes(e.code))return false;throw e;});
  return S.capability;
 };
 S.overview=signal=>B.rpc('automation_overview',{},signal);
 S.similar=(id,category)=>B.rpc('complaint_similar',{target_complaint:id,suggested_category:category});
 const clear=A.clearIdentity;A.clearIdentity=()=>{S.capability=null;S.installed=false;S.scope='';clear();};
})(window.NA,window.NB);
