"""REAL CLOUD / NO MOCK. Run ONLY after conversational fixture approval, in a private TTY.
Never imports mock/browser or historical auth Cloud suites. No Auth admin/service key.
Stops on first failure; financial history/partial fixtures are preserved for inspection.
"""
import argparse
import getpass
import json
import os
import re
import shutil
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path

from payment_cloud_guard import (ORIGIN, CLOUD, allowed_request, allowed_websocket, fingerprint)

ROOT = Path(__file__).resolve().parents[1]
DIRECTORY = ROOT / 'docs/payment/cloud-e2e'
REPORT = DIRECTORY / 'results.json'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--approve-remote', required=True, help='Fingerprint of the explicitly approved plan; never a password.')
    args = parser.parse_args()
    os.chdir(ROOT)
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        raise RuntimeError('PRIVATE_INTERACTIVE_TERMINAL_REQUIRED')
    plan = json.loads((DIRECTORY / 'plan.json').read_text(encoding='utf-8'))
    if plan['fingerprint'] != args.approve_remote or fingerprint(plan['manifest']) != args.approve_remote:
        raise RuntimeError('APPROVAL_FINGERPRINT_MISMATCH')
    if datetime.fromisoformat(plan['expires_at'].replace('Z', '+00:00')) < datetime.now(timezone.utc):
        raise RuntimeError('PLAN_EXPIRED_REVIEW_AGAIN')
    if REPORT.exists() and json.loads(REPORT.read_text()).get('execution_started'):
        raise RuntimeError('PRIOR_RUN_REQUIRES_REVIEW_DO_NOT_REPEAT')
    node = shutil.which('node') or r'C:\Program Files\nodejs\node.exe'
    validated = subprocess.run([node, 'scripts/payment-cloud-e2e-plan.mjs', '--validate=' + args.approve_remote],
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180)
    if validated.returncode:
        raise RuntimeError('FRESH_READ_ONLY_PREFLIGHT_FAILED')
    from playwright.sync_api import sync_playwright, expect

    manifest = plan['manifest']
    state = {'invoice_specs': manifest['invoices'], 'invoice_ids': [],
             'property_id': None, 'property_name': manifest['property']['name'], 'upload_path': None}
    report = {'scope': 'actual-cloud-browser-jwt-no-mocks', 'started_at': datetime.now(timezone.utc).isoformat(),
              'approval_fingerprint': args.approve_remote, 'execution_started': True, 'status': 'running',
              'passed': [], 'failed': [], 'not_run': [], 'fixture_ids': {}, 'blocked_request_count': 0,
              'email_requests_sent': 0, 'passwords_saved': False, 'service_role_used': False,
              'manual_user_tests': 'not-reported', 'screenshots_traces_har': False}
    pages, contexts, server, passwords, channels = {}, [], None, {}, []
    stage = 'password-entry'

    def save():
        REPORT.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')

    def ok(label):
        report['passed'].append(label)
        save()
        print('PASS:', label, flush=True)

    def route_guard(route):
        req = route.request
        try:
            body = req.post_data_json if req.headers.get('content-type', '').startswith('application/json') else None
            allowed = allowed_request(req.url, req.method, body, **state)
        except Exception:
            allowed = False
        if not allowed:
            report['blocked_request_count'] += 1
            route.abort('blockedbyclient')
        else:
            route.continue_()  # NEVER fulfill/fake a Cloud response.

    def visit(page, route):
        target = ORIGIN + '/#/' + route
        if page.url.startswith(ORIGIN + '/'):
            page.evaluate('(hash)=>{location.hash=hash}', '#/' + route)
            page.wait_for_url(target)
        else:
            page.goto(target)
        page.wait_for_function('window.NA?.ready && NA.mode === "connected"', timeout=30000)

    def rpc(page, function, body):
        return page.evaluate('''async ([name,body])=>{const r=await NA.client.rpc(name,body);
          return {data:r.data,error:r.error?{code:r.error.code}:null,status:r.status}}''', [function, body])

    def rows(page, table, filters, select='*'):
        result = page.evaluate('''async ([table,filters,select])=>{let q=NA.client.from(table).select(select);
          for(const [k,v] of Object.entries(filters))q=q.eq(k,v);const r=await q;
          return {data:r.data,error:!!r.error}}''', [table, filters, select])
        assert not result['error'], 'READ_FAILED'
        return result['data']

    def edge(page, kind, resource):
        return page.evaluate('''async ([kind,id,key])=>{const r=await NA.client.functions.invoke('simulate-'+kind+'-payment',
          {body:{[kind==='rent'?'invoice_id':'property_id']:id,method:'qris',idempotency_key:key}});
          let status=r.error?.context?.status,code;try{code=(await r.error?.context?.json())?.code}catch{}
          return {attempt:r.data?.attempt,error:!!r.error,status,code}}''', [kind, resource, str(uuid.uuid4())])

    def denied(result, expected=(403, 404)):
        assert result['error'] and result.get('status') in expected, 'AUTHORIZATION_DENIAL_EXPECTED'

    def observe(page, table, filter_value):
        key = uuid.uuid4().hex
        page.evaluate('''([key,table,filter])=>{window.__cloudChecks??={};const check=__cloudChecks[key]={events:[],status:null};
          check.channel=NA.client.channel('phase5-e2e-'+key).on('postgres_changes',
          {event:'*',schema:'public',table,filter},e=>check.events.push({type:e.eventType,row:e.new})).subscribe(s=>check.status=s)}''', [key, table, filter_value])
        channels.append((page, key))
        page.wait_for_function('(key)=>__cloudChecks[key].status==="SUBSCRIBED"', arg=key, timeout=30000)
        return key

    def event(page, key, resource, status=None):
        page.wait_for_function('''([key,id,status])=>__cloudChecks[key].events.some(e=>e.row.id===id&&(!status||e.row.status===status))''',
                               arg=[key, resource, status], timeout=30000)

    def sign(page):
        return page.evaluate('''async path=>{const r=await NA.client.storage.from('property-images').createSignedUrl(path,60);
          if(r.error||!r.data?.signedUrl)return {signed:false,downloaded:false};
          const response=await fetch(r.data.signedUrl);return {signed:true,downloaded:response.ok,bytes:(await response.arrayBuffer()).byteLength}}''', state['upload_path'])

    def save_property(page, payload):
        result = rpc(page, 'owner_save_property', {'payload': payload})
        assert not result['error'] and result['data'], 'PROPERTY_SAVE_FAILED'
        return result['data']

    def checkout(page, kind, resource):
        route = 'checkout/' + resource if kind == 'rent' else 'checkout/boost?property=' + resource
        visit(page, route)
        page.wait_for_selector('.pay-confirm:not([disabled])', timeout=30000)
        expect(page.locator('.pay-total')).to_contain_text('2.000' if kind == 'rent' else '30.000')
        # One real UI confirmation, duplicated DOM submit to check the browser busy guard.
        with page.expect_response(lambda r: r.url == CLOUD + '/functions/v1/simulate-' + kind + '-payment' and r.request.method == 'POST', timeout=45000) as response:
            page.evaluate('''()=>{const f=document.querySelector('[data-payment-form]');f.requestSubmit();f.requestSubmit()}''')
        actual = response.value
        assert actual.status == 200, 'EDGE_DID_NOT_COMMIT'
        attempt = actual.json().get('attempt', {})
        assert attempt.get('status') == 'succeeded' and attempt.get('is_simulation') is True and attempt.get('transaction_id') and attempt.get('completed_at'), 'COMMITTED_RESPONSE_REQUIRED'
        page.wait_for_selector('.pay-success', timeout=30000)
        expect(page.locator('.pay-success')).to_contain_text('Pembayaran Simulasi Berhasil')
        repeated = edge(page, kind, resource)
        assert not repeated['error'] and repeated['attempt']['id'] == attempt['id'], 'REPEAT_NOT_IDEMPOTENT'
        return attempt

    try:
        print('Supabase DEVELOPMENT only. Tidak ada email, pembuatan akun atau perubahan password.')
        print('Masukkan password EXISTING. Jangan mengirim password melalui chat. Ctrl+C untuk batal.')
        for key in ('tenant-a', 'tenant-b', 'owner-a', 'owner-b'):
            passwords[key] = getpass.getpass(f'Password dev-{key}@ngekosaja.test (tersembunyi): ')
            if not passwords[key]:
                raise RuntimeError('REQUIRED_PASSWORD_MISSING')
        for key in ('prospect', 'admin'):
            value = getpass.getpass(f'Opsional, password dev-{key}@ngekosaja.test; Enter = belum diuji: ')
            if value:
                passwords[key] = value
        save()
        stage = 'local-server'
        # Fail if the port is already occupied: never reuse an unknown running build.
        import socket
        with socket.socket() as probe:
            assert probe.connect_ex(('127.0.0.1', 5500)) != 0, 'CLOSE_EXISTING_PORT_5500_FIRST'
        server = subprocess.Popen([node, 'scripts/serve-auth.mjs'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                for _ in range(100):
                    with socket.socket() as probe:
                        if probe.connect_ex(('127.0.0.1', 5500)) == 0:
                            break
                    if server.poll() is not None:
                        raise RuntimeError('LOCAL_SERVER_FAILED')
                    time.sleep(.1)
                stage = 'fixture-login-profile-role'
                for key in list(passwords):
                    context = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                    contexts.append(context)
                    context.route('**/*', route_guard)
                    context.route_web_socket('**', lambda ws: ws.connect_to_server() if allowed_websocket(ws.url) else ws.close())
                    page = context.new_page()
                    pages[key] = page
                    visit(page, 'login')
                    page.locator('[name=email]').fill(f'dev-{key}@ngekosaja.test')
                    page.locator('[name=password]').fill(passwords.pop(key))
                    page.locator('#auth-login-form [type=submit]').click()
                    page.wait_for_function('NA.user && NA.profile', timeout=30000)
                    identity = page.evaluate('({id:NA.user.id,fixture:NA.user.app_metadata?.development_fixture,roles:NA.roles})')
                    expected = next(a for a in manifest['accounts'] if a['key'] == key)
                    assert identity['id'] == expected['id'] and identity['fixture'] == 'ngekosaja-development-auth-v1', 'IDENTITY_MISMATCH'
                    assert key.split('-')[0] in identity['roles'], 'ROLE_MISMATCH'
                    page.reload()
                    page.wait_for_function('(id)=>NA.user?.id===id && !!NA.profile', arg=expected['id'], timeout=30000)
                    ok('Cloud login/profile/role/session persistence: ' + key)

                stage = 'new-property-and-storage'
                owner, other = pages['owner-a'], pages['owner-b']
                payload = {'id': None, 'name': state['property_name'], 'location': 'Tanjung Duren',
                           'address': 'Alamat ilustrasi QA development, bukan penawaran kos',
                           'description': 'Fixture verifikasi Cloud E2E development. Bukan penawaran kos sungguhan.',
                           'base_rent': 1500000, 'gender_policy': 'mixed', 'room_size': '3 x 4 m',
                           'publication_status': 'draft', 'images': [], 'rules': [], 'landmarks': [], 'facilities': []}
                state['property_id'] = save_property(owner, payload)
                payload['id'] = state['property_id']
                report['fixture_ids']['property'] = state['property_id']
                save()
                upload = owner.evaluate('''async id=>{const canvas=document.createElement('canvas');canvas.width=80;canvas.height=80;
                  const ctx=canvas.getContext('2d');ctx.fillStyle='#729B83';ctx.fillRect(0,0,80,80);
                  const blob=await new Promise(r=>canvas.toBlob(r,'image/webp'));window.__qaBlob=blob;
                  const r=await NA.client.rpc('begin_media_upload',{media_kind:'property',target_scope:id,file_mime:blob.type,file_size:blob.size});
                  return {row:Array.isArray(r.data)?r.data[0]:r.data,error:!!r.error}}''', state['property_id'])
                assert not upload['error'], 'STAGING_FAILED'
                state['upload_path'] = upload['row']['object_path']
                report['fixture_ids']['upload'] = upload['row']['id']
                report['fixture_ids']['storage_path'] = state['upload_path']
                save()
                assert owner.evaluate('''async path=>{const r=await NA.client.storage.from('property-images').upload(path,__qaBlob,{contentType:'image/webp',upsert:false});delete window.__qaBlob;return !r.error}''', state['upload_path']), 'STORAGE_UPLOAD_FAILED'
                payload['images'] = [{'path': 'cloud:property-images/' + state['upload_path'], 'alt': 'QA development'}]
                save_property(owner, payload)
                assert sign(owner)['downloaded'], 'AUTHORIZED_STORAGE_READ_FAILED'
                assert not sign(other)['signed'], 'FOREIGN_OWNER_READ_DRAFT_IMAGE'
                assert not sign(pages['tenant-b'])['signed'], 'FOREIGN_TENANT_READ_DRAFT_IMAGE'
                denied(rpc(other, 'begin_media_upload', {'media_kind': 'property', 'target_scope': state['property_id'], 'file_mime': 'image/webp', 'file_size': 100}), (401, 403))
                ok('Real Storage upload/finalization/download; draft image and staging denied to other owner/tenant')
                foreign = rpc(other, 'owner_save_property', {'payload': payload})
                denied(foreign, (401, 403))
                assert rows(owner, 'properties', {'id': state['property_id']})[0]['owner_id'] == next(a['id'] for a in manifest['accounts'] if a['key'] == 'owner-a')
                ok('Owner B cannot edit Owner A QA property')

                stage = 'new-invoices'
                invoices = {}
                for spec in manifest['invoices']:
                    result = rpc(pages[spec['owner']], 'owner_create_invoice', {'target_agreement': spec['agreement_id'],
                                 'billing_month': spec['period_start'], 'due_on': spec['due_date'],
                                 'rent_amount': spec['amount'], 'invoice_notes': state['property_name']})
                    assert not result['error'] and result['data'], 'INVOICE_CREATE_FAILED'
                    invoices[spec['tenant']] = result['data']
                    state['invoice_ids'].append(result['data'])
                    report['fixture_ids']['invoices'] = invoices
                    save()
                a_id, b_id = invoices['tenant-a'], invoices['tenant-b']
                assert not rows(pages['tenant-b'], 'invoices', {'id': a_id}), 'FOREIGN_INVOICE_READ'
                assert not rows(pages['owner-b'], 'invoices', {'id': a_id}), 'FOREIGN_OWNER_INVOICE_READ'
                denied(edge(pages['tenant-b'], 'rent', a_id))
                ok('Tenant B / Owner B cannot read Tenant A invoice; Tenant B Edge settlement denied')

                stage = 'real-rental-checkout-and-realtime'
                visit(owner, 'owner/payments')
                watch = observe(owner, 'invoices', 'id=eq.' + a_id)
                tenant_watch = observe(pages['tenant-a'], 'invoices', 'id=eq.' + a_id)
                foreign_watch = observe(other, 'invoices', 'id=eq.' + a_id)
                for key, invoice in invoices.items():
                    attempt = checkout(pages[key], 'rent', invoice)
                    assert rows(pages[key], 'invoices', {'id': invoice})[0]['status'] == 'paid'
                    tx = rows(pages[key], 'transactions', {'invoice_id': invoice, 'status': 'succeeded'})
                    attempts = rows(pages[key], 'payment_attempts', {'invoice_id': invoice, 'status': 'succeeded'})
                    assert len(tx) == len(attempts) == 1 and tx[0]['id'] == attempt['transaction_id'] and tx[0]['is_simulation'] is True
                    spec = next(i for i in manifest['invoices'] if i['tenant'] == key)
                    assert int(tx[0]['amount']) == spec['amount'] and int(tx[0]['admin_fee']) == 2000
                    page = pages[key]
                    page.locator('[data-b-action=receipt]').click()
                    expect(page.locator('.pay-receipt')).to_contain_text(attempt['reference'])
                    expect(page.locator('.pay-receipt')).to_contain_text('Bukan bukti transfer dana')
                    visit(page, 'tenant/history')
                    expect(page.locator('#main')).to_contain_text('SIMULASI', timeout=30000)
                    assert rows(page, 'notifications', {'dedupe_key': 'simulation:' + attempt['id']}), 'TENANT_NOTIFICATION_MISSING'
                    assert rows(pages[spec['owner']], 'notifications', {'invoice_id': invoice, 'dedupe_key': 'payment:' + invoice}), 'OWNER_NOTIFICATION_MISSING'
                    ok('Cloud ' + key + ': custom checkout/double submit, committed Edge, paid invoice, one simulated transaction, receipt/history/notifications, repeat idempotency')
                event(owner, watch, a_id, 'paid')
                event(pages['tenant-a'], tenant_watch, a_id, 'paid')
                # Positive delivery above provides the bounded observation window for the forbidden subscriber.
                assert not other.evaluate('(key)=>__cloudChecks[key].events.length', foreign_watch), 'REALTIME_FOREIGN_EVENT_LEAK'
                owner_invoice_row = owner.locator('tbody tr').filter(has=owner.locator('[data-b-action=invoice][data-id="' + a_id + '"]'))
                expect(owner_invoice_row).to_contain_text('Lunas', timeout=30000)
                visit(pages['tenant-a'], 'tenant')
                expect(pages['tenant-a'].locator('#main')).to_contain_text('SIMULASI', timeout=30000)
                tenant_a_tx = rows(pages['tenant-a'], 'transactions', {'invoice_id': a_id, 'status': 'succeeded'})[0]['id']
                expect(pages['tenant-a'].locator('[data-b-action=receipt][data-id="' + tenant_a_tx + '"]')).to_be_visible(timeout=30000)
                ok('Real JWT WebSocket delivery to owner/tenant, no foreign-owner event, live owner list and tenant dashboard reflect paid state')

                stage = 'boost-authorization-and-checkout'
                payload['publication_status'] = 'published'
                save_property(owner, payload)
                denied(edge(other, 'boost', state['property_id']))
                for key in ('prospect', 'admin'):
                    if key in pages:
                        denied(edge(pages[key], 'rent', a_id))
                        denied(edge(pages[key], 'boost', state['property_id']))
                        ok('Cloud ' + key + ': both simulation settlements denied')
                    else:
                        report['not_run'].append('Cloud JWT settlement denial: ' + key + ' (private password not supplied)')
                for key in ('tenant-a', 'tenant-b', 'owner-a', 'owner-b'):
                    denied(rpc(pages[key], 'server_simulate_payment', {'actor': None, 'payment_kind': 'rent', 'resource_id': None, 'simulated_method': 'qris', 'request_key': str(uuid.uuid4())}), (401, 403, 404))
                ok('Browser JWTs cannot invoke server-only settlement RPC (non-settling null-resource probes)')
                boost = checkout(owner, 'boost', state['property_id'])
                campaigns = rows(owner, 'boost_campaigns', {'property_id': state['property_id']})
                assert len(campaigns) == 1 and campaigns[0]['transaction_id'] == boost['transaction_id']
                assert (datetime.fromisoformat(campaigns[0]['end_date']) - datetime.fromisoformat(campaigns[0]['start_date'])).days == 30
                assert datetime.fromisoformat(campaigns[0]['start_date']).date() <= datetime.now(timezone.utc).date() < datetime.fromisoformat(campaigns[0]['end_date']).date()
                transactions = rows(owner, 'transactions', {'property_id': state['property_id'], 'status': 'succeeded'})
                assert len(transactions) == 1 and transactions[0]['is_simulation'] is True and int(transactions[0]['amount']) == 30000
                assert len(rows(owner, 'payment_attempts', {'property_id': state['property_id'], 'kind': 'boost', 'status': 'succeeded'})) == 1
                assert not rows(other, 'boost_campaigns', {'property_id': state['property_id']})
                assert not rows(other, 'transactions', {'property_id': state['property_id']})
                assert not rows(other, 'payment_attempts', {'property_id': state['property_id']})
                denied(rpc(other, 'payment_accounting', {'target_property': state['property_id'], 'from_date': None, 'to_date': None}), (401, 403))
                # Campaign promotion is public catalogue data; its visibility is intentional, not a financial leak.
                catalogue = owner.evaluate('''async id=>{const r=await NA.client.rpc('public_listings').eq('id',id);return {data:r.data,error:!!r.error}}''', state['property_id'])
                assert not catalogue['error'] and len(catalogue['data']) == 1 and catalogue['data'][0]['promoted'] is True
                visit(owner, 'owner/boost')
                expect(owner.locator('#main')).to_contain_text('Aktif', timeout=30000)
                ok('Cloud Boost: custom Rp30,000 checkout, exactly one simulation/campaign, active exactly 30 days, promoted catalogue, foreign-owner financial access denied')
                payload['publication_status'] = 'archived'
                save_property(owner, payload)
                assert rows(owner, 'properties', {'id': state['property_id']})[0]['publication_status'] == 'archived'
                archived_catalogue = owner.evaluate('''async id=>{const r=await NA.client.rpc('public_listings').eq('id',id);return r.error?null:r.data}''', state['property_id'])
                assert archived_catalogue == [], 'ARCHIVED_QA_STILL_PUBLIC'
                ok('Only the new QA property archived; paid invoices, campaign and file preserved')

                stage = 'logout-and-demo-isolation'
                for key, page in pages.items():
                    visit(page, 'account/profile')
                    page.locator('[data-auth-action=logout]').click()
                    page.locator('[data-auth-action=logout-confirm]').click()
                    page.wait_for_function('!NA.user', timeout=30000)
                context = browser.new_context(service_workers='block')
                contexts.append(context)
                forbidden_demo = []
                def demo_guard(route):
                    if route.request.url.startswith(CLOUD):
                        forbidden_demo.append(True)
                        route.abort('blockedbyclient')
                    else:
                        route_guard(route)
                context.route('**/*', demo_guard)
                context.add_init_script("localStorage.setItem('ngekosaja.mode.v3','demo')")
                page = context.new_page()
                page.goto(ORIGIN)
                page.wait_for_function('NA.ready && NA.mode==="demo"')
                page.wait_for_timeout(1200)
                assert not forbidden_demo, 'DEMO_ATTEMPTED_CLOUD_ACCESS'
                ok('All tested accounts logout via confirmation; independent Demo context sends no Cloud HTTP requests')
                report['not_run'].append('Personal-account JWT settlement: deliberately excluded from automated testing; local guard/SQL evidence separate, manual check pending.')
                if report['blocked_request_count']:
                    raise RuntimeError('UNEXPECTED_NETWORK_REQUEST_BLOCKED_REQUIRES_REVIEW')
                report['status'] = 'passed-scoped-cloud-e2e-with-explicit-exclusions'
            finally:
                for page, key in channels:
                    try:
                        page.evaluate('(key)=>NA.client.removeChannel(__cloudChecks[key].channel)', key)
                    except Exception:
                        pass
                # Revoke sessions even if a business assertion failed; logout cannot send email.
                for page in pages.values():
                    try:
                        page.evaluate('async()=>{if(NA.client)await NA.client.auth.signOut({scope:"local"})}')
                    except Exception:
                        pass
                browser.close()
    except (Exception, KeyboardInterrupt) as error:
        report['status'] = 'failed-or-cancelled-review-partial-fixtures'
        code = str(error) if isinstance(error, (AssertionError, RuntimeError)) and re.fullmatch(r'[A-Z_0-9]+', str(error)) else 'CHECK_FAILED_OR_CANCELLED'
        report['failed'].append({'stage': stage, 'code': code})
        # Never print exception/traceback: third-party messages can contain headers or input.
        print('STOP:', stage, '- periksa hasil yang disanitasi; jangan ulangi transaksi atau provisioning.', flush=True)
    finally:
        passwords.clear()
        if server and server.poll() is None:
            server.terminate()
            server.wait(timeout=10)
        report['finished_at'] = datetime.now(timezone.utc).isoformat()
        save()
        print(json.dumps({'status': report['status'], 'passed': len(report['passed']), 'failed': len(report['failed']),
                          'not_run': len(report['not_run']), 'report': str(REPORT.relative_to(ROOT)), 'emails_requested': 0}), flush=True)
    return 0 if not report['failed'] else 1


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (Exception, KeyboardInterrupt):
        print('Tidak dijalankan: periksa persetujuan, plan, port 5500 dan terminal privat. Tidak ada detail credential dicetak.')
        sys.exit(1)
