"""Existing Auth browser regression on local source, with HTTP mocks and network denial.
Never uses Cloud accounts, passwords, email, or the public Pages deployment.
"""
import json, os, runpy, socket, subprocess, time, sys
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import urlopen
from playwright.sync_api import Browser, Page

ROOT=Path(__file__).resolve().parents[1]
artifact='--artifact' in sys.argv
OUT=ROOT/('docs/deployment/connected/auth-artifact-mock' if artifact else 'docs/deployment/connected/auth-source-mock');OUT.mkdir(parents=True,exist_ok=True)
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
origin=f'http://127.0.0.1:{port}'+('/NgekosAja.com' if artifact else '')
server=subprocess.Popen(['node',str(ROOT/('scripts/preview-pages.mjs' if artifact else 'scripts/serve-auth.mjs'))],cwd=ROOT,env=dict(os.environ,NGEKOSAJA_PORT=str(port),NGEKOSAJA_PAGES_PORT=str(port)),stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
blocked=[];original=Browser.new_context
original_wait=Page.wait_for_function
def csp_safe_wait(self,expression,*,arg=None,timeout=None,polling=None):
 # Poll via DevTools function calls; Playwright's string predicate can use eval
 # inside the page. Never weaken the deployed script-src policy for a test.
 function=expression if '=>' in expression or expression.lstrip().startswith('function') else '() => ('+expression+')'
 end=time.monotonic()+(timeout or 30000)/1000
 while time.monotonic()<end:
  if self.evaluate(function,arg):return self.evaluate_handle('() => true')
  time.sleep(.05)
 raise TimeoutError('LOCAL_MOCK_PREDICATE_TIMEOUT')
def guarded_context(self,*args,**kwargs):
 kwargs['service_workers']='block';context=original(self,*args,**kwargs)
 def guard(route):
  url=urlsplit(route.request.url)
  if url.scheme=='http' and url.netloc==f'127.0.0.1:{port}':route.continue_()
  else:
   blocked.append(url.scheme+'://'+url.netloc+url.path);route.abort()
 # Suite registers more-specific HTTP mock handlers after this deny boundary.
 context.route('**/*',guard)
 context.route_web_socket('**/*',lambda ws:ws.close())
 return context
report={'scope':'local-connected-auth-regression-with-mocked-http','artifact_subpath':artifact,'cloud_requests_sent':0,'email_requests_sent':0,'blocked_external':blocked}
try:
 for _ in range(100):
  if server.poll() is not None:raise RuntimeError('LOCAL_SOURCE_SERVER_FAILED')
  try:
   with urlopen(origin,timeout=1) as response:
    if response.status==200:break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('LOCAL_SOURCE_SERVER_NOT_READY')
 os.environ['NGEKOSAJA_TEST_OUTPUT']=str(OUT);os.environ['NGEKOSAJA_TEST_ORIGIN']=origin
 Browser.new_context=guarded_context
 Page.wait_for_function=csp_safe_wait
 runpy.run_path(str(ROOT/'tests/auth_browser.py'),run_name='__main__')
 assert not blocked, 'UNMOCKED_EXTERNAL_REQUEST_WAS_BLOCKED'
 result=json.loads((OUT/'auth-browser-results.json').read_text(encoding='utf-8'))
 report.update(status='passed',groups=result['count'],javascript_errors=result['javascript_errors'])
except Exception as error:
 report.update(status='failed',error_type=type(error).__name__);raise
finally:
 Browser.new_context=original
 Page.wait_for_function=original_wait
 (OUT/'boundary-results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 server.terminate()
 try:server.wait(timeout=10)
 except subprocess.TimeoutExpired:server.kill();server.wait(timeout=10)
