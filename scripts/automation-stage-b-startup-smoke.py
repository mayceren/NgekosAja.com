"""Local startup diagnostic only. All external requests blocked; never enters credentials."""
import json
from pathlib import Path
import shutil
import socket
import subprocess
import time
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from automation_cloud_guard import route_handler

root = Path(__file__).resolve().parents[1]
report = {'scope': 'local-browser-startup-all-cloud-blocked', 'cloud_requests_sent': 0,
          'auth_attempts': 0, 'passwords_used': False, 'passed': [], 'failed': []}
server = None
try:
    with socket.socket() as probe:
        if probe.connect_ex(('127.0.0.1', 5500)) == 0:
            raise RuntimeError('LOCAL_PORT_OCCUPIED')
    server = subprocess.Popen([shutil.which('node') or r'C:\Program Files\nodejs\node.exe', 'scripts/serve-auth.mjs'],
                              cwd=root, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(60):
        with socket.socket() as probe:
            if probe.connect_ex(('127.0.0.1', 5500)) == 0:
                break
        time.sleep(.1)
    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            context = browser.new_context(service_workers='block')
            manifest = json.loads((root / 'docs/automation/stage-b/plan.json').read_text())['manifest']
            guard_audit = {'blocked_requests': []}
            context.route('**/*', route_handler('tenant-a', manifest, {}, guard_audit))
            context.route_web_socket('**', lambda ws: ws.close())
            page = context.new_page()
            # Page routes take precedence. No external request can reach the actual
            # production guard's continue_() in this LOCAL diagnostic.
            page.route('**/*', lambda route: route.fallback() if urlparse(route.request.url).netloc == '127.0.0.1:5500' else route.abort())
            page.goto('http://127.0.0.1:5500/#/login')
            page.wait_for_function('window.NA?.ready && NA.mode === "connected"', timeout=30000)
            for selector in ('[name=email]', '[name=password]', '#auth-login-form [type=submit]'):
                page.locator(selector).wait_for(state='visible', timeout=5000)
            report['passed'].append('Local static server, connected login rendering and selectors; no login or Cloud traffic')
            page.evaluate("async()=>{try{await fetch('/__stage_b_guard_probe',{method:'POST'})}catch{}}")
            assert guard_audit['blocked_requests'] == [{'account': 'tenant-a', 'method': 'POST', 'path': '/__stage_b_guard_probe'}], 'REAL_PLAYWRIGHT_CALLBACK_IDENTITY_NOT_CAPTURED'
            json.dumps(guard_audit)  # Regression: a Request object must never enter the receipt.
            report['passed'].append('Real Playwright context route callback keeps fixture identity and JSON-safe audit; local POST blocked')
        finally:
            browser.close()
except Exception as error:
    report['failed'].append({'exception_type': type(error).__name__})
finally:
    if server:
        try:
            server.terminate()
            server.wait(timeout=10)
            report['passed'].append('Owned static server shutdown')
        except Exception as error:
            report['failed'].append({'component': 'owned-local-server', 'exception_type': type(error).__name__})
    (root / 'docs/automation/stage-b/live/local-startup-results.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report))
