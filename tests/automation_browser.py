"""Real Chromium/DOM/SDK, explicitly mocked HTTP. NO Cloud writes, Auth emails or Cron worker."""
import json, os, time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
fixture=(ROOT/'tests/backend_browser.py').read_text(encoding='utf-8').split('with sync_playwright() as p:')[0]
exec(compile(fixture,str(ROOT/'tests/backend_browser.py'),'exec'))
OUT=ROOT/'tests/automation/browser';OUT.mkdir(parents=True,exist_ok=True)
base=handle;installed=True;fail=False;refreshes=0;errors=[];passed=[];forbidden=[]
jobs=[{'job_name':'recurring','enabled':False,'schedule_utc':'0 1 1 * *','last_run':None,'last_successful_run':None,'next_planned_at':'2027-01-01T01:00:00Z'},
 {'job_name':'reminders','enabled':False,'schedule_utc':'15 1 * * *','complaint_followups':True,'last_run':None,'last_successful_run':None,'next_planned_at':'2026-12-03T01:15:00Z'}]
def handle_auto(route):
 global refreshes
 req=route.request;path=urlparse(req.url).path
 headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,POST,OPTIONS','content-type':'application/json'}
 if path.endswith('/rpc/automation_capabilities'):
  return route.fulfill(status=200 if installed else 404,headers=headers,body=json.dumps({'version':6} if installed else {'code':'PGRST202'}))
 if path.endswith('/rpc/automation_overview'):
  refreshes+=1
  return route.fulfill(status=503 if fail else 200,headers=headers,body=json.dumps({'code':'NETWORK_DOWN'} if fail else {'version':6,'jobs':jobs,'runs':[],'cron_installed':False,'scheduler_timezone':'GMT','cron_jobs':[],'cron_runs':[]}))
 if path.endswith('/complaint_suggestions'):return route.fulfill(status=200,headers=headers,body='[]')
 if path.endswith('/rpc/complaint_similar'):return route.fulfill(status=200,headers=headers,body='0')
 if '/rpc/run_automation' in path or '/rpc/server_' in path or '/auth/v1/recover' in path or '/auth/v1/signup' in path:forbidden.append(path);route.abort();return
 return base(route)
with sync_playwright() as p:
 browser=p.chromium.launch();context=browser.new_context(viewport={'width':1440,'height':900},locale='id-ID');context.route('https://*.supabase.co/**',handle_auto);page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 def visit(path):
  page.goto(ORIGIN+'/#/'+path);page.wait_for_function('NA.ready')
 def ok(label):passed.append(label)
 def login(role):
  rights[:]=['prospect',role];visit('login');page.locator('[name=email]').fill('test@example.invalid');page.locator('[name=password]').fill(PW);page.locator('#auth-login-form [type=submit]').click();page.wait_for_function('NA.user && NA.profile');page.wait_for_url(ORIGIN+'/#/')
 visit('admin/automation');expect(page.locator('#auth-login-form')).to_be_visible();ok('Anonymous monitoring route requires login')
 login('admin');visit('admin/automation');expect(page.locator('#main')).to_contain_text('Automation Center');expect(page.locator('#main')).to_contain_text('Kill switch');expect(page.locator('#main')).to_contain_text('08.15');expect(page.locator('#main')).to_contain_text('Belum ada data');ok('Admin sees actual-response status cards, schedule, kill switch, empty history and operator-only execution guidance')
 assert page.locator('[data-auto-action]').count()==1;assert page.locator('[data-auto-action=run]').count()==0;ok('Read-only monitoring offers refresh, no privileged execution control')
 count=refreshes;page.locator('[data-auto-action=refresh]').click();page.wait_for_function('true');expect(page.locator('#main')).to_contain_text('Automation Center');page.wait_for_timeout(300);assert refreshes>count;ok('Explicit refresh rereads backend')
 for width in [1440,768,390]:
  page.set_viewport_size({'width':width,'height':900});page.wait_for_timeout(100);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.screenshot(path=str(OUT/f'automation-{width}.png'),full_page=True)
 ok('Desktop/tablet/mobile cards and empty history fit viewport without horizontal overflow')
 page.set_viewport_size({'width':1440,'height':900});fail=True;page.locator('[data-auto-action=refresh]').click();expect(page.locator('#main')).to_contain_text('belum dapat',timeout=15000);ok('Backend failure shows an honest error, not invented execution success');fail=False
 installed=False;page.reload();expect(page.locator('#main')).to_contain_text('Backend otomasi belum diterapkan');ok('Unapplied migration presents safe unavailable state without demo fallback')
 visit('account/profile');page.locator('[data-auth-action=logout]').click();page.locator('[data-auth-action=logout-confirm]').click();page.wait_for_function('!NA.user');login('tenant');visit('admin/automation');expect(page.locator('#main')).to_contain_text('akses',ignore_case=True);ok('Tenant cannot enter admin Automation Center')
 installed=True;visit('tenant/complaints');page.locator('[data-b-action=complaint]').first.click();expect(page.locator('#modal-root')).to_contain_text('indonesian-rules-v3');expect(page.locator('#modal-root')).to_contain_text('Kata kunci');ok('Connected complaint review shows versioned reasons, manual acceptance and scoped similar count')
 assert not forbidden;assert not errors,errors;ok('No privileged job/payment/email request and no uncaught JavaScript error')
 browser.close()
(OUT/'results.json').write_text(json.dumps({'scope':'real-browser-sdk-explicit-http-mock','passed':passed,'errors':errors,'cloud_writes':False,'real_cron_execution':False,'emails_requested':0,'executed_at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())},indent=2),encoding='utf-8')
print(json.dumps({'passed':len(passed),'errors':errors,'report':str(OUT/'results.json')}))
