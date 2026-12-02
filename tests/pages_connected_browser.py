"""Local dist Connected/Demo browser QA; all Supabase endpoints are mocked.
Other external requests are denied. No real accounts, email or Cloud writes.
"""
import base64,json,os,socket,subprocess,sys,time
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'docs/deployment/connected';OUT.mkdir(parents=True,exist_ok=True)
SCRATCH=ROOT/'.database-test/pages-browser';SCRATCH.mkdir(parents=True,exist_ok=True)
config=json.loads((ROOT/'config/pages-public.json').read_text(encoding='utf-8'));supabase=config['supabaseUrl']
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
server=subprocess.Popen(['node',str(ROOT/'scripts/preview-pages.mjs')],cwd=ROOT,env=dict(os.environ,NGEKOSAJA_PAGES_PORT=str(port)),stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
base=f'http://127.0.0.1:{port}/NgekosAja.com/';local_origin=urlsplit(base).netloc
report={'scope':'local-connected-artifact-with-mocked-supabase','passed':[],'failed':[],'javascript_errors':[],'console_errors':[],'asset_failures':[],'blocked_unmocked_external':[],'cloud_requests_sent':0,'emails_sent':0,'live_pages_tested':False}
calls=[];catalogue_mode='empty';ws_count=0
listing={'id':'11111111-2222-4333-8444-555555555555','name':'Kos Ilustrasi QA','location':'Grogol','description':'Listing sintetis untuk QA lokal.','base_rent':1500000,'gender_policy':'mixed','facilities':['AC','WiFi'],'available_rooms':2,'total_rooms':4,'images':[{'path':'assets/images/room-1.jpg'}],'promoted':False}
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a4WQAAAAASUVORK5CYII=')
def until(page,expression,timeout=30):
 end=time.monotonic()+timeout
 while time.monotonic()<end:
  if page.evaluate('() => ('+expression+')'):return
  time.sleep(.04)
 raise TimeoutError('LOCAL_BROWSER_PREDICATE_TIMEOUT')
try:
 for _ in range(100):
  if server.poll() is not None:raise RuntimeError('PREVIEW_START_FAILED')
  try:
   with urlopen(base,timeout=1) as r:
    if r.status==200:break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('PREVIEW_NOT_READY')
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True)
  context=browser.new_context(viewport={'width':1440,'height':900},locale='id-ID',timezone_id='Asia/Jakarta',service_workers='block')
  def guard(route):
   req=route.request;url=urlsplit(req.url)
   if url.scheme=='http' and url.netloc==local_origin:return route.continue_()
   if url.scheme+'://'+url.netloc!=supabase:
    report['blocked_unmocked_external'].append(url.scheme+'://'+url.netloc+url.path);return route.abort()
   calls.append({'method':req.method,'path':url.path})
   headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS','content-type':'application/json'}
   if req.method=='OPTIONS':return route.fulfill(status=204,headers=headers)
   if url.path=='/rest/v1/rpc/public_listings':return route.fulfill(status=503 if catalogue_mode=='error' else 200,headers=headers,body=json.dumps({'message':'Mock catalogue unavailable'} if catalogue_mode=='error' else [listing] if catalogue_mode=='published' else []))
   if url.path=='/rest/v1/rpc/phase4_capabilities':return route.fulfill(status=200,headers=headers,body='null')
   if url.path=='/auth/v1/settings':return route.fulfill(status=200,headers=headers,body='{"disable_signup":false}')
   if url.path=='/auth/v1/signup':return route.fulfill(status=422,headers=headers,body='{"error_code":"user_already_exists","msg":"User already registered"}')
   if url.path.startswith('/storage/v1/object/sign/') and req.method=='POST':return route.fulfill(status=200,headers=headers,body='{"signedURL":"/object/sign/mock"}')
   if url.path.startswith('/storage/v1/') and req.method=='GET':return route.fulfill(status=200,content_type='image/png',headers={'access-control-allow-origin':'*'},body=PNG)
   report['blocked_unmocked_external'].append('UNEXPECTED_MOCK_ENDPOINT:'+req.method+' '+url.path);return route.fulfill(status=403,headers=headers,body='{}')
  context.route('**/*',guard)
  def websocket(route):
   global ws_count
   ws_count+=1;route.send('mock-ready') # never connects to a real server
  context.route_web_socket(supabase.replace('https:','wss:')+'/**',websocket)
  context.add_init_script("localStorage.setItem('ngekosaja.mode.v3','demo')")
  page=context.new_page();page.on('pageerror',lambda e:report['javascript_errors'].append(str(e)))
  page.on('console',lambda m:report['console_errors'].append(m.text) if m.type=='error' and not any('the server responded with a status of '+str(s) in m.text for s in [503,422]) else None)
  page.on('response',lambda r:report['asset_failures'].append({'path':urlsplit(r.url).path,'status':r.status}) if r.status>=400 and urlsplit(r.url).netloc==local_origin else None)
  def go(path=''):
   page.goto(base+'#/'+path);page.reload();until(page,'window.NA?.ready');time.sleep(.08)
  go();until(page,'!NA.loadingListings && Array.isArray(NA.catalogue)')
  assert page.evaluate('NA.mode==="connected" && NA.connectedAvailable && !NA.user')
  assert page.locator('.demo-mode-bar,.modal-overlay,.property-card').count()==0
  expect(page.locator('.public-header a[href="#/login"]')).to_be_visible();expect(page.locator('.public-header a[href="#/register"]')).to_be_visible()
  report['passed'].append('Fresh visitor and legacy Demo preference open Connected guest home; empty catalogue has no sample fallback or role selector')
  page.locator('.public-header a[href="#/login"]').click();expect(page.locator('#auth-login-form [name=email]')).to_be_visible();expect(page.locator('#auth-login-form [name=password]')).to_be_visible()
  expect(page.get_by_role('button',name='Coba Mode Demo',exact=True)).to_be_visible();assert page.locator('#login-account').count()==0
  go('register');expect(page.locator('#auth-register-form')).to_be_visible();expect(page.get_by_role('button',name='Coba Mode Demo',exact=True)).to_be_visible();assert page.locator('#register-form').count()==0
  report['passed'].append('Navbar routes to genuine Supabase forms with secondary Demo actions and no local identity selector')
  original_users=page.evaluate('NK.state().users.map(u=>u.id)');signup_start=len(calls)
  for name,value in [('name','Browser QA'),('email','synthetic@example.invalid'),('password','SyntheticQa2026!'),('confirmation','SyntheticQa2026!')]:page.locator(f'#auth-register-form [name={name}]').fill(value)
  page.locator('#auth-register-form [name=intent]').select_option('owner-request');page.locator('#auth-register-form [name=consent]').check();page.locator('#auth-register-form [type=submit]').click();expect(page.locator('.auth-form-error')).not_to_be_empty()
  assert page.evaluate('NK.state().users.map(u=>u.id)')==original_users and page.evaluate('NA.mode==="connected" && !NA.user')
  assert sum(c['path']=='/auth/v1/signup' and c['method']=='POST' for c in calls[signup_start:])==1 and not any(c['path'].endswith(('/recover','/resend')) for c in calls[signup_start:])
  report['passed'].append('Failed/duplicate real signup calls one mocked Supabase signup, never creates a Demo identity or sends recovery/resend')
  catalogue_mode='error';go('marketplace');expect(page.locator('#main')).to_contain_text('Data belum dapat dimuat');assert page.evaluate('NA.mode==="connected"');assert page.locator('.property-card,.demo-mode-bar').count()==0
  expect(page.get_by_role('button',name='Coba Mode Demo',exact=True)).to_be_visible()
  report['passed'].append('Mock catalogue failure shows clear error and voluntary Demo action; no automatic fallback')
  for entry,role in [('login','owner'),('register','tenant')]:
   go(entry);page.get_by_role('button',name='Coba Mode Demo',exact=True).click();expect(page.locator('.demo-role-grid')).to_be_visible();start=len(calls)
   page.locator(f'[data-action=role][data-role={role}]').click();assert page.evaluate('NA.mode==="demo" && NA.client===null')
   page.reload();until(page,'window.NA?.ready && NA.mode==="demo"');time.sleep(.1);assert len(calls)==start
   catalogue_mode='empty';page.locator('[data-auth-action=connected]').first.click();until(page,'NA.mode==="connected" && NA.ready')
   assert page.evaluate('NA.user===null && !sessionStorage.getItem(NA.demoIntentKey) && location.hash==="#/"')
  report['passed'].append('Explicit Demo from Login/Register selects roles, survives refresh without Cloud calls, and exits to anonymous Connected home')
  go('login');page.get_by_role('button',name='Coba Mode Demo',exact=True).click();page.locator('[data-action=role][data-role=guest]').click();demo_start=len(calls)
  page.evaluate('NK.toggleFavorite("p1")');page.reload();until(page,'window.NA?.ready');assert page.evaluate('NK.favoriteIds().includes("p1")')
  page.locator('[data-action=reset]').first.click();page.locator('[data-action=reset-confirm]').click();assert page.evaluate('NK.favoriteIds().length===0')
  for path in ['marketplace','property/p1','fitur','tentang','help','privacy','login','register','forgot']:
   go(path);expect(page.locator('#main')).to_be_visible();assert page.evaluate('NA.mode==="demo"')
  responsive=[]
  for width,height in [(1440,900),(1024,768),(768,1024),(390,844),(360,800)]:
   page.set_viewport_size({'width':width,'height':height});page.evaluate('NK.setRole("guest","guest")')
   for path in ['','marketplace','property/p1']:
    go(path);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   for role,identity in [('owner','o1'),('tenant','t1'),('admin','admin')]:
    if role=='admin':identity=page.evaluate('NK.state().users.find(u=>u.role==="admin").id')
    page.evaluate('(v)=>NK.setRole(v[0],v[1])',[role,identity]);go(role);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   responsive.append({'width':width,'height':height,'demo_public_routes':3,'demo_dashboards':3,'overflow':False})
  assert len(calls)==demo_start
  page.locator('[data-auth-action=connected]').first.click();until(page,'NA.mode==="connected" && NA.ready')
  report['passed'].append('Demo reset/persistence, public pages and three role dashboards pass at five sizes with no backend calls')
  for item in responsive:
   page.set_viewport_size({'width':item['width'],'height':item['height']})
   for path in ['login','register']:
    go(path);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
   item['connected_auth_forms']=2
  report['responsive']=responsive
  go();until(page,'!NA.loadingListings');page.evaluate('document.fonts.ready');assert page.evaluate('document.fonts.check("16px Jakarta")')
  for flow in ['verify','recovery','email-change']:assert page.evaluate('(f)=>NA.callbackUrl(f)',flow)==base+'index.html?auth_flow='+flow
  policy=page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content');assert 'connect-src '+supabase+' '+supabase.replace('https:','wss:')+';' in policy and '*' not in policy
  assert page.evaluate('async (origin)=>{for(const [path,method] of [["/auth/v1/settings","GET"],["/rest/v1/rpc/public_listings","POST"],["/storage/v1/object/sign/mock/file","POST"]]){const r=await fetch(origin+path,{method,headers:{"Content-Type":"application/json"},...(method==="POST"?{body:"{}"}:{})});if(!r.ok)return false;}return true;}',supabase)
  assert page.evaluate('(origin)=>new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(true);image.onerror=()=>resolve(false);image.src=origin+"/storage/v1/object/sign/mock/image?token=synthetic";})',supabase)
  assert page.evaluate('(origin)=>new Promise(resolve=>{const ws=new WebSocket(origin+"/realtime/v1/websocket");ws.onmessage=()=>{ws.close();resolve(true)};ws.onerror=()=>resolve(false);setTimeout(()=>resolve(false),5000);})',supabase.replace('https:','wss:'))
  report['mock_websockets']=ws_count;report['passed'].append('Exact-origin CSP permits mock Auth/REST/Storage/image/WebSocket requests; Auth callbacks retain subpath')
  before=len(calls);assert page.evaluate('async()=>await NPay.check()') is False
  message=page.evaluate('async()=>{try{await NPay.invoke("simulate-rent-payment",{});return "unexpected"}catch(e){return e.message}}');assert 'Mode Demo' in message
  html=page.evaluate('async()=>await NB.checkoutPage("synthetic")');assert 'Mode Demo' in html and 'data-payment-form' not in html and 'pay-confirm' not in html;assert len(calls)==before
  report['passed'].append('Public payment capability/settlement blocked before transport; checkout shows voluntary Demo information without false paid state')
  assert not report['javascript_errors'] and not report['console_errors'] and not report['asset_failures'] and not report['blocked_unmocked_external']
  context.close();browser.close()
 regression=subprocess.run([sys.executable,str(ROOT/'tests/browser_check.py'),'--url',base,'--offline'],cwd=ROOT,env=dict(os.environ,NGEKOSAJA_TEST_OUTPUT=str(SCRATCH)),capture_output=True,text=True,encoding='utf-8',timeout=240)
 if regression.returncode:
  (SCRATCH/'regression-failure.txt').write_text(regression.stdout+'\n'+regression.stderr,encoding='utf-8');raise RuntimeError('LOCAL_DEMO_REGRESSION_FAILED')
 demo=json.loads((SCRATCH/'browser-results.json').read_text(encoding='utf-8'));assert demo['offline_boundary'] and not demo['blocked_external'] and not demo['javascript_errors'] and not demo['failed_resources']
 report['demo_regression']=demo;report['receipt_pdf_created']=(SCRATCH/'receipt-demo.pdf').is_file();assert report['receipt_pdf_created']
 report['passed'].append('Existing 11-group Demo UI regression and receipt PDF pass on revised artifact after explicit selection')
 report['status']='passed'
except Exception as error:
 report['status']='failed';report['failed'].append({'type':type(error).__name__,'message':str(error)[:500]});raise
finally:
 (OUT/'browser-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');server.terminate()
 try:server.wait(timeout=10)
 except subprocess.TimeoutExpired:server.kill();server.wait(timeout=10)
print(json.dumps({'status':report['status'],'groups':len(report['passed']),'demo_groups':len(report.get('demo_regression',{}).get('passed',[])),'mock_only':True,'cloud_requests_sent':0,'emails_sent':0}))
