"""Real Chromium against local dist at the GitHub Pages subpath. No Cloud requests allowed.
Build first; this harness owns only its loopback preview process and temporary browser profiles.
"""
import json, os, re, socket, subprocess, sys, time
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/deployment/local'
SCRATCH=ROOT/'.database-test/pages-browser'
OUT.mkdir(parents=True,exist_ok=True);SCRATCH.mkdir(parents=True,exist_ok=True)
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
env=dict(os.environ,NGEKOSAJA_PAGES_PORT=str(port))
server=subprocess.Popen(['node',str(ROOT/'scripts/preview-pages.mjs')],cwd=ROOT,env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
base=f'http://127.0.0.1:{port}/NgekosAja.com/'
report={'scope':'local-dist-chromium-subpath-not-live-pages','base_url':base,'passed':[],'failed':[],'javascript_errors':[],'failed_resources':[],'blocked_external':[],'cloud_requests_sent':0,'email_requests_sent':0,'live_pages_tested':False}
def save():
 (OUT/'browser-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
try:
 for _ in range(100):
  if server.poll() is not None:raise RuntimeError('LOCAL_PREVIEW_FAILED')
  try:
   with urlopen(base,timeout=1) as response:
    if response.status==200:break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('LOCAL_PREVIEW_NOT_READY')
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True)
  context=browser.new_context(viewport={'width':1440,'height':900},locale='id-ID',timezone_id='Asia/Jakarta',service_workers='block')
  origin=urlsplit(base)
  def guard(route):
   target=urlsplit(route.request.url)
   if (target.scheme,target.netloc)==(origin.scheme,origin.netloc):route.continue_()
   else:
    report['blocked_external'].append(target.scheme+'://'+target.netloc+target.path);route.abort()
  context.route('**/*',guard)
  context.add_init_script("localStorage.setItem('ngekosaja.mode.v3','connected')")
  page=context.new_page()
  page.on('pageerror',lambda error:report['javascript_errors'].append(str(error)))
  page.on('console',lambda message:report['javascript_errors'].append(message.text) if message.type=='error' else None)
  page.on('response',lambda response:report['failed_resources'].append({'status':response.status,'path':urlsplit(response.url).path}) if response.status>=400 else None)
  def go(path=''):
   page.goto(base+'#/'+path);page.wait_for_function('window.NA?.ready && window.NK?.state()?.version===2');page.wait_for_timeout(100)
  go()
  expect(page.locator('.hero h1')).to_be_visible()
  assert page.evaluate('NA.mode==="demo" && NA.connectedAvailable===false && !NA.client && !NA.config.publishableKey && !NA.config.supabaseUrl')
  assert page.evaluate('NA.setMode("connected")') is False
  assert page.locator('[data-auth-action=connected]').count()==0
  assert "connect-src 'none'" in page.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content')
  assert not re.search(r'\b(UAS|tugas kuliah|project akademik)\b',page.locator('body').inner_text(),re.I)
  report['passed'].append('Fresh browser defaults to public Demo; old connected preference cannot restore Cloud; professional branding retained')
  page.wait_for_function('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)')
  page.evaluate('document.fonts.ready');assert page.evaluate('document.fonts.check("16px Jakarta")')
  assert page.locator('link[rel=stylesheet]').count()==6
  report['passed'].append('Local images, six stylesheets, JavaScript, fonts and icons load under /NgekosAja.com/')
  for path in ['marketplace','property/p1','fitur','tentang','untuk-pemilik','help','privacy','favorites','compare','login','register','forgot']:
   go(path);expect(page.locator('#main')).to_be_visible()
   assert 'Halaman ini tidak dapat dibuka.' not in page.locator('body').inner_text()
   page.reload();page.wait_for_function('window.NA?.ready');assert urlsplit(page.url).path=='/NgekosAja.com/'
  report['passed'].append('Twelve public/hash routes and refresh preserve subpath; demo login/registration/recovery use no email')
  page.goto(base+'index.html?auth_flow=recovery&code=offline-placeholder');page.wait_for_function('window.NA?.ready')
  assert page.evaluate('NA.mode==="demo" && NA.initialCallback.present===false && !NA.client')
  assert urlsplit(page.url).query==''
  report['passed'].append('Real-Auth-shaped callback is cleared without token exchange, session or network')
  responsive=[]
  for width,height in [(1440,900),(1024,768),(768,1024),(390,844),(360,800)]:
   page.set_viewport_size({'width':width,'height':height})
   page.evaluate('NK.setRole("guest","guest")')
   for path in ['', 'marketplace', 'property/p1', 'fitur','tentang']:
    go(path)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'OVERFLOW_{width}_{path}'
   for role,identity in [('owner','o1'),('tenant','t1'),('admin','admin')]:
    if role=='admin':identity=page.evaluate('NK.state().users.find(u=>u.role==="admin").id')
    page.evaluate('(v)=>NK.setRole(v.role,v.identity)',{'role':role,'identity':identity})
    go(role);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),f'DASHBOARD_OVERFLOW_{width}_{role}'
   responsive.append({'width':width,'height':height,'public_routes':5,'dashboards':3,'overflow':False})
  report['responsive']=responsive
  page.evaluate('NK.setRole("guest","guest")');go();page.locator('[data-action=menu]:visible').click();expect(page.locator('.public-nav')).to_be_visible()
  page.locator('.public-nav a[href="#/marketplace"]').click();expect(page.locator('#filter-form')).to_be_attached()
  report['passed'].append('Five desktop/tablet/mobile sizes x five public routes and three dashboards without horizontal overflow; mobile navigation works')
  assert not report['javascript_errors'] and not report['failed_resources'] and not report['blocked_external']
  context.close();browser.close()
 # Full existing UI regression, with its own explicit before-network external block.
 regression=subprocess.run([sys.executable,str(ROOT/'tests/browser_check.py'),'--url',base,'--offline'],cwd=ROOT,env=dict(os.environ,NGEKOSAJA_TEST_OUTPUT=str(SCRATCH)),capture_output=True,text=True,encoding='utf-8',timeout=240)
 if regression.returncode:raise RuntimeError('DEMO_REGRESSION_FAILED_CHECK_LOCAL_CAPTURE')
 demo=json.loads((SCRATCH/'browser-results.json').read_text(encoding='utf-8'))
 assert demo['offline_boundary'] and not demo['blocked_external'] and not demo['javascript_errors'] and not demo['failed_resources']
 report['demo_regression']=demo
 report['receipt_pdf_created']=(SCRATCH/'receipt-demo.pdf').is_file()
 assert report['receipt_pdf_created']
 report['passed'].append('Existing full Demo regression passed on dist subpath, including checkout/owner sync/Boost/complaints/chat/receipt PDF/local persistence/mobile')
 report['status']='passed'
except Exception as error:
 report['status']='failed';report['failed'].append({'type':type(error).__name__,'message':str(error)[:600]});save()
 # Existing Demo capture contains only local synthetic data, no account credentials.
 if 'regression' in locals() and regression.returncode:
  (SCRATCH/'regression-failure.txt').write_text(regression.stdout+'\n'+regression.stderr,encoding='utf-8')
 raise
finally:
 save();server.terminate()
 try:server.wait(timeout=10)
 except subprocess.TimeoutExpired:server.kill();server.wait(timeout=10)
print(json.dumps({'status':report['status'],'scope':report['scope'],'groups':len(report['passed']),'demo_groups':len(report.get('demo_regression',{}).get('passed',[])),'cloud_requests_sent':0,'email_requests_sent':0},ensure_ascii=True))
