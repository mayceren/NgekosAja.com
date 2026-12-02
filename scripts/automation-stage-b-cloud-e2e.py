"""Actual Cloud Stage B2 browser JWT + approved operator. Private TTY only; no mock imports."""
import argparse
import getpass
import hashlib
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
import uuid
import traceback
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from automation_cloud_guard import ORIGIN, route_handler, websocket_allowed

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / 'docs/automation/stage-b'
LIVE = DIR / 'live'
REPORT = LIVE / 'results.json'


def safe_failure(error):
    """No exception messages, locals, source lines, URLs or request bodies."""
    return {'exception_type': type(error).__name__,
            'errno': getattr(error, 'errno', None) if isinstance(getattr(error, 'errno', None), int) else None,
            'winerror': getattr(error, 'winerror', None) if isinstance(getattr(error, 'winerror', None), int) else None,
            'frames': [{'file': Path(frame.filename).name, 'line': frame.lineno, 'function': frame.name}
                       for frame in traceback.extract_tb(error.__traceback__)]}


def finalize_report(report, passwords, server, save):
    passwords.clear()
    report['finished_at'] = datetime.now(timezone.utc).isoformat()
    try:
        save()  # Save the original outcome BEFORE teardown.
    finally:
        # A report serialization/filesystem failure must not skip owned-server cleanup.
        if server:
            try:
                server.terminate()
                server.wait(timeout=10)
            except Exception as error:
                report.setdefault('cleanup_errors', []).append({'component': 'owned-local-static-server', **safe_failure(error)})
                report['status'] = 'stopped-requires-review-do-not-repeat'
                report['failed'].append({'stage': 'local-server-cleanup', 'code': 'OWNED_SERVER_SHUTDOWN_FAILED'})
    save()


def main():
    global REPORT
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--approve-remote', required=True)
    parser.add_argument('--resume-pre-fixture', help='Reviewed interrupted receipt SHA256; never a password.')
    parser.add_argument('--resume-callback-fix', help='Reviewed callback-failure receipt SHA256; never a password.')
    args = parser.parse_args()
    os.chdir(ROOT)
    if not sys.stdin.isatty() or not sys.stdout.isatty():
        raise RuntimeError('PRIVATE_TTY_REQUIRED')
    plan = json.loads((DIR / 'plan.json').read_text())
    m = plan['manifest']
    digest = hashlib.sha256(json.dumps(m, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode()).hexdigest()
    if digest != args.approve_remote or digest != plan['fingerprint']:
        raise RuntimeError('APPROVAL_FINGERPRINT_MISMATCH')
    if args.resume_callback_fix:
        if args.resume_pre_fixture:
            raise RuntimeError('ONE_REVIEWED_CONTINUATION_ONLY')
        review = json.loads((LIVE / 'callback-fix-review.json').read_text(encoding='utf-8-sig'))
        original = (LIVE / 'reviewed-startup-resume-results.json').read_bytes()
        prior = json.loads(original)
        if (hashlib.sha256(original).hexdigest() != args.resume_callback_fix or
                review['original_receipt_sha256'] != args.resume_callback_fix or
                review['partial_fixture_rows'] != 0 or not review['counts_unchanged'] or
                not review['preserved_hashes_equal'] or not review['cron_metadata_unchanged'] or
                not review['callback_bug_reproduced_and_fixed_locally'] or
                prior['passed'] or prior['failed'] or prior['fixture_ids'] or prior.get('auth_failure') or
                prior['status'] != 'running' or prior['active_account'] != 'tenant-a' or
                (LIVE / 'setup.json').exists() or (LIVE / 'baseline.json').exists()):
            raise RuntimeError('CALLBACK_FIX_REVIEW_REQUIRED')
        for source in review['fixed_sources']:
            if hashlib.sha256((ROOT / source['file']).read_bytes()).hexdigest() != source['sha256']:
                raise RuntimeError('REVIEWED_CALLBACK_SOURCE_CHANGED')
        REPORT = LIVE / 'callback-fixed-results.json'
    if args.resume_pre_fixture:
        review = json.loads((LIVE / 'interruption-review.json').read_text(encoding='utf-8-sig'))
        original = REPORT.read_bytes()
        prior = json.loads(original)
        if (hashlib.sha256(original).hexdigest() != args.resume_pre_fixture or
                review['original_receipt_sha256'] != args.resume_pre_fixture or
                review['partial_fixture_rows'] != 0 or not review['counts_unchanged'] or
                not review['preserved_hashes_equal'] or not review['cron_metadata_unchanged'] or
                prior['passed'] or prior['failed'] or prior['fixture_ids'] or prior['status'] != 'running' or
                (LIVE / 'setup.json').exists() or (LIVE / 'baseline.json').exists()):
            raise RuntimeError('REVIEWED_PRE_FIXTURE_RESUME_REQUIRED')
        # Keep the interrupted original byte-for-byte. This is a new, bounded attempt,
        # with fresh preflight and one supplied-password attempt per account.
        REPORT = LIVE / 'reviewed-startup-resume-results.json'
    if REPORT.exists() or (LIVE / 'setup.json').exists() or (LIVE / 'baseline.json').exists():
        raise RuntimeError('PRIOR_RUN_REQUIRES_REVIEW_DO_NOT_REPEAT')
    node = shutil.which('node') or r'C:\Program Files\nodejs\node.exe'
    report = {'scope': 'actual-cloud-browser-jwt-and-operator-stage-b2', 'started_at': datetime.now(timezone.utc).isoformat(),
              'approval_fingerprint': digest, 'status': 'running', 'passed': [], 'failed': [], 'not_run': [],
              'fixture_ids': {}, 'emails_requested': 0, 'passwords_saved': False, 'personal_account_used': False,
              'service_role_used': False, 'scheduled_worker_tested': False, 'permanent_jobs_activated': False,
              'screenshots_traces_har': False, 'manual_user_tests': 'not-reported', 'blocked_requests': []}
    if args.resume_pre_fixture:
        report['resumed_from_incomplete_receipt_sha256'] = args.resume_pre_fixture
    if args.resume_callback_fix:
        report['resumed_from_callback_failure_sha256'] = args.resume_callback_fix
    passwords, pages, contexts, channels, state = {}, {}, [], [], {}
    server = None
    stage = 'preflight'

    def save():
        LIVE.mkdir(parents=True, exist_ok=True)
        REPORT.write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')

    def ok(label):
        report['passed'].append(label)
        save()
        print('PASS:', label, flush=True)

    def checkpoint(label):
        report['stage'] = label
        report['checkpoint_at'] = datetime.now(timezone.utc).isoformat()
        save()

    def operator(action, **kwargs):
        result = subprocess.run([node, 'scripts/automation-stage-b-cloud-operator.mjs', '--approve-remote=' + digest,
                                 '--action=' + action] + ['--' + k + '=' + v for k, v in kwargs.items()],
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=180, encoding='utf-8')
        try:
            data = json.loads(result.stdout)
        except Exception:
            raise RuntimeError('OPERATOR_RESPONSE_UNAVAILABLE') from None
        if result.returncode or not data.get('success'):
            raise RuntimeError(data.get('code', 'OPERATOR_FAILED'))
        return data

    def visit(page, route):
        page.goto(ORIGIN + '/#/' + route)
        page.wait_for_function('window.NA?.ready && NA.mode === "connected"', timeout=30000)

    def rows(page, table, filters=None, select='*'):
        result = page.evaluate('''async ([table,filters,select])=>{let q=NA.client.from(table).select(select);
          for(const [k,v] of Object.entries(filters||{}))q=q.eq(k,v);const r=await q;
          return {data:r.data,error:!!r.error}}''', [table, filters, select])
        assert not result['error'], 'CLOUD_READ_FAILED'
        return result['data']

    def rpc(page, name, body):
        return page.evaluate('''async ([name,body])=>{const r=await NA.client.rpc(name,body);
          return {data:r.data,error:r.error?{code:r.error.code}:null,status:r.status}}''', [name, body])

    def denied(r):
        assert r['error'] and r['status'] in (400, 401, 403, 404, 406), 'AUTHORIZATION_DENIAL_EXPECTED'

    def observe(page, table, column, value):
        key = uuid.uuid4().hex
        page.evaluate('''([key,table,column,value])=>{window.__stageB??={};const s=__stageB[key]={events:[],status:null};
          s.channel=NA.client.channel('phase6b-'+key).on('postgres_changes',{event:'*',schema:'public',table,filter:column+'=eq.'+value},
          e=>s.events.push({type:e.eventType,id:e.new.id||e.new.job_name,request_key:e.new.request_key})).subscribe(v=>s.status=v)}''', [key, table, column, value])
        channels.append((page, key))
        page.wait_for_function('key=>__stageB[key].status==="SUBSCRIBED"', arg=key, timeout=30000)
        return key

    def delivered(page, key, id):
        page.wait_for_function('([key,id])=>__stageB[key].events.some(e=>e.id===id)', arg=[key, id], timeout=30000)

    def no_event(page, key):
        assert page.evaluate('key=>__stageB[key].events.length', key) == 0, 'CROSS_ACCOUNT_REALTIME_LEAK'

    def transition(page, cid, status):
        r = rpc(page, 'transition_complaint', {'target_complaint': cid, 'next_status': status,
                 'treatment_note': m['marker'] + ' penutupan fixture melalui peran yang sah'})
        assert not r['error'], 'LEGITIMATE_COMPLAINT_TRANSITION_FAILED'

    def cancel(page, spec):
        result = rpc(page, 'owner_update_invoice', {'target_invoice': spec['id'], 'rent_amount': spec['amount'],
                     'due_on': spec['due_date'], 'invoice_notes': spec['notes'], 'cancel': True})
        assert not result['error'], 'FIXTURE_INVOICE_CANCEL_FAILED'

    def storage(page):
        return page.evaluate('''async path=>{const r=await NA.client.storage.from('complaint-attachments').createSignedUrl(path,60);
          if(r.error||!r.data?.signedUrl)return {signed:false,downloaded:false};const response=await fetch(r.data.signedUrl);
          return {signed:true,downloaded:response.ok,bytes:(await response.arrayBuffer()).byteLength}}''', state['upload_path'])

    try:
        operator('preflight')
        checkpoint('local-startup-check-before-password-entry')
        smoke = subprocess.run([sys.executable, 'scripts/automation-stage-b-startup-smoke.py'],
                               stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=70, encoding='utf-8')
        try:
            startup = json.loads(smoke.stdout)
        except Exception:
            raise RuntimeError('LOCAL_STARTUP_DIAGNOSTIC_UNAVAILABLE') from None
        if smoke.returncode or startup.get('failed') or startup.get('cloud_requests_sent') != 0:
            raise RuntimeError('LOCAL_STARTUP_DIAGNOSTIC_FAILED')
        print('Stage B2 Supabase DEVELOPMENT; tidak ada email/settlement/Cron activation. Password EXISTING saja.', flush=True)
        print('Jangan menyalakan transcript/recording. Input disembunyikan. Enter akun opsional = belum diuji.', flush=True)
        stage = 'private-password-entry'
        for key in ('tenant-a', 'tenant-b', 'owner-a', 'owner-b', 'prospect', 'admin'):
            value = getpass.getpass(f'Password EXISTING dev-{key}@ngekosaja.test' + (' (opsional)' if key in ('prospect', 'admin') else '') + ': ')
            if value:
                passwords[key] = value
            elif key in ('prospect', 'admin'):
                report['not_run'].append(key + ': password existing tidak diberikan; tidak ditebak/reset')
            else:
                raise RuntimeError('REQUIRED_PASSWORD_NOT_SUPPLIED')
        save()
        checkpoint('password-entry-completed-preflight')
        operator('preflight')  # Credentials can take time; recheck BEFORE fixture writes.
        checkpoint('local-browser-startup')
        from playwright.sync_api import sync_playwright
        with socket.socket() as probe:
            assert probe.connect_ex(('127.0.0.1', 5500)) != 0, 'PORT_5500_OCCUPIED_CLOSE_EXISTING_SERVER'
        server = subprocess.Popen([node, 'scripts/serve-auth.mjs'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        report['local_server_pid'] = server.pid
        checkpoint('local-server-started')
        for _ in range(60):
            with socket.socket() as probe:
                if probe.connect_ex(('127.0.0.1', 5500)) == 0:
                    break
            time.sleep(.1)
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                stage = 'existing-fixture-login'
                for key in list(passwords):
                    report['active_account'] = key
                    checkpoint('existing-fixture-login-browser-context')
                    context = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                    contexts.append(context)

                    context.route('**/*', route_handler(key, m, state, report))
                    context.route_web_socket('**', lambda ws: ws.connect_to_server() if websocket_allowed(ws.url) else ws.close())
                    page = context.new_page()
                    pages[key] = page
                    visit(page, 'login')
                    page.locator('[name=email]').fill(f'dev-{key}@ngekosaja.test')
                    page.locator('[name=password]').fill(passwords.pop(key))
                    report.setdefault('auth_attempts', []).append({'account': key, 'attempted_at': datetime.now(timezone.utc).isoformat()})
                    checkpoint('existing-fixture-login-submit')
                    with page.expect_response(lambda r: '/auth/v1/token?grant_type=password' in r.url) as signed:
                        page.locator('#auth-login-form [type=submit]').click()
                    if signed.value.status != 200:
                        report['auth_failure'] = {'account': key, 'http_status': signed.value.status}
                        raise RuntimeError('EXISTING_ACCOUNT_LOGIN_FAILED_NO_RETRY')
                    page.wait_for_function('NA.user && NA.profile', timeout=30000)
                    identity = page.evaluate('({id:NA.user.id,fixture:NA.user.app_metadata?.development_fixture,roles:NA.roles})')
                    account = next(a for a in m['accounts'] if a['key'] == key)
                    assert identity['id'] == account['id'] and identity['fixture'] == 'ngekosaja-development-auth-v1' and key.split('-')[0] in identity['roles'], 'FIXTURE_IDENTITY_ROLE_MISMATCH'
                    page.reload()
                    page.wait_for_function('id=>NA.user?.id===id && !!NA.profile', arg=account['id'], timeout=30000)
                    ok('Actual Cloud login/profile/role/session persistence: ' + key)

                stage = 'baseline-and-realtime-subscriptions'
                operator('snapshot', label='baseline')
                owner, tenant, foreign_owner, foreign_tenant = (pages[k] for k in ('owner-a', 'tenant-a', 'owner-b', 'tenant-b'))
                lease_b = m['recurring']['agreement_id']
                live_b = observe(foreign_tenant, 'invoices', 'agreement_id', lease_b)
                hidden_b = observe(tenant, 'invoices', 'agreement_id', lease_b)
                live_c = observe(owner, 'complaints', 'agreement_id', m['complaints'][0]['agreement_id'])
                hidden_c = observe(foreign_owner, 'complaints', 'agreement_id', m['complaints'][0]['agreement_id'])
                tenant_id = next(a['id'] for a in m['accounts'] if a['key'] == 'tenant-a')
                live_n = observe(tenant, 'notifications', 'user_id', tenant_id)
                hidden_n = observe(foreign_tenant, 'notifications', 'user_id', tenant_id)
                if 'admin' in pages:
                    live_r = observe(pages['admin'], 'automation_runs', 'request_key', m['controlled_execution']['request_keys']['r1'])
                    live_s = observe(pages['admin'], 'automation_settings', 'job_name', 'recurring')
                hidden_r = observe(tenant, 'automation_runs', 'request_key', m['controlled_execution']['request_keys']['r1'])
                stage = 'approved-operator-fixture-setup'
                operator('setup')
                report['fixture_ids']['manual_invoices'] = [i['id'] for i in m['new_manual_invoices']]
                report['fixture_ids']['schedule'] = m['recurring']['schedule_id']
                save()
                delivered(owner, live_c, m['complaints'][0]['id'])
                no_event(foreign_owner, hidden_c)
                cancel(owner, next(i for i in m['new_manual_invoices'] if i['kind'] == 'cancelled'))
                ok('Approved fixture INSERT and complaint INSERT Realtime; foreign owner receives no complaint')

                stage = 'tenant-authenticated-private-upload-and-complaint'
                upload = tenant.evaluate('''async agreement=>{const image=new Image();image.src='/assets/images/room-1.jpg';await image.decode();
                  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=Math.round(image.height*640/image.width);
                  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);window.__stageBBlob=await new Promise(r=>canvas.toBlob(r,'image/webp',.7));
                  const r=await NA.client.rpc('begin_media_upload',{media_kind:'complaint',target_scope:agreement,file_mime:'image/webp',file_size:__stageBBlob.size});
                  return {row:Array.isArray(r.data)?r.data[0]:r.data,error:!!r.error}}''', m['storage']['staging_scope_agreement'])
                assert not upload['error'] and upload['row'], 'UPLOAD_STAGING_FAILED'
                state['upload_id'], state['upload_path'] = upload['row']['id'], upload['row']['object_path']
                report['fixture_ids'].update({'upload': state['upload_id'], 'storage_path': state['upload_path']})
                save()
                assert tenant.evaluate('''async path=>{const r=await NA.client.storage.from('complaint-attachments').upload(path,__stageBBlob,{contentType:'image/webp',upsert:false});delete window.__stageBBlob;return !r.error}''', state['upload_path']), 'REAL_UPLOAD_FAILED'
                state['uploaded'] = True
                c = next(c for c in m['complaints'] if c['kind'] == 'confirmation')
                result = rpc(tenant, 'tenant_create_complaint_media', {'target_agreement': c['agreement_id'], 'ticket_title': c['title'], 'ticket_description': c['description'], 'ticket_category': 'Listrik', 'ticket_urgency': 'low', 'upload_ids': [state['upload_id']]})
                assert not result['error'] and result['data'], 'COMPLAINT_FINALIZATION_FAILED'
                state['confirmation_id'] = result['data']
                report['fixture_ids']['confirmation_complaint'] = result['data']
                save()
                transition(owner, state['confirmation_id'], 'awaiting_confirmation')
                confirmation = rows(tenant, 'complaints', {'id': state['confirmation_id']})[0]
                report['deferred_confirmation'] = {'id': confirmation['id'], 'transition_updated_at': confirmation['updated_at'],
                    'not_before_epoch': datetime.fromisoformat(confirmation['updated_at'].replace('Z', '+00:00')).timestamp() + 48*3600,
                    'not_after_epoch': datetime.fromisoformat(confirmation['updated_at'].replace('Z', '+00:00')).timestamp() + 72*3600,
                    'status': 'requires-user-resume-after-real-48-hours-no-job-created'}
                save()
                assert storage(tenant)['downloaded'] and storage(owner)['downloaded'], 'AUTHORIZED_PRIVATE_DOWNLOAD_FAILED'
                assert not storage(foreign_tenant)['signed'] and not storage(foreign_owner)['signed'], 'PRIVATE_STORAGE_LEAK'
                ok('Tenant JWT upload/create/finalize private complaint attachment; A reads, B signing denied')

                stage = 'controlled-recurring-and-retries'
                result = operator('run', key='r1')['result']
                assert result['created'] == 1 and result['errors'] == 0, 'RECURRING_COMMIT_NOT_OBSERVED'
                invoices = rows(foreign_tenant, 'invoices', {'agreement_id': lease_b, 'period_start': m['recurring']['period_start']})
                assert len(invoices) == 1 and invoices[0]['amount'] == 1700000 and invoices[0]['status'] == 'pending', 'GENERATED_INVOICE_INVALID'
                state['recurring_invoice'] = invoices[0]
                report['fixture_ids']['recurring_invoice'] = invoices[0]['id']
                delivered(foreign_tenant, live_b, invoices[0]['id'])
                no_event(tenant, hidden_b)
                assert rows(tenant, 'invoices', {'id': invoices[0]['id']}) == [] and rows(owner, 'invoices', {'id': invoices[0]['id']}) == [], 'CROSS_ACCOUNT_INVOICE_READ'
                assert operator('run', key='r1')['result']['created'] == 1, 'SAME_KEY_RESPONSE_CHANGED'
                assert operator('run', key='r2')['result']['created'] == 0, 'RETRY_CREATED_DUPLICATE'
                ok('Controlled recurring committed once; actual invoice INSERT Realtime isolated; same/new-key retries')

                stage = 'controlled-reminders-and-retries'
                result = operator('run', key='m1')['result']
                assert result['created'] == 5 and result['errors'] == 0, 'EXPECTED_FIVE_REMINDERS_NOT_COMMITTED'
                notices = rows(tenant, 'notifications', {'invoice_id': m['new_manual_invoices'][0]['id']})
                assert len(notices) >= 1, 'H3_NOTIFICATION_MISSING'
                delivered(tenant, live_n, notices[0]['id'])
                no_event(foreign_tenant, hidden_n)
                assert operator('run', key='m1')['result']['created'] == 5, 'REMINDER_REPLAY_RESULT_CHANGED'
                assert operator('run', key='m2')['result']['created'] == 0, 'REMINDER_RETRY_DUPLICATED'
                operator('snapshot', label='after-workers')
                snapshot = json.loads((LIVE / 'after-workers.json').read_text())
                n = snapshot['notifications']
                for spec in m['new_manual_invoices'][:2] + [m['existing_overdue']]:
                    assert sum(x.get('dedupe_key', '').startswith('reminder:' + spec['id'] + ':') for x in n) == 1, 'REMINDER_DEDUPE_INVALID'
                for spec in [m['new_manual_invoices'][2]] + m['paid_negative_read_only']:
                    assert not any(x.get('invoice_id') == spec['id'] and x.get('dedupe_key', '').startswith('reminder:') for x in n), 'PAID_CANCELLED_REMINDER_CREATED'
                for c in m['complaints'][:2]:
                    assert sum(x.get('dedupe_key', '').startswith('workflow:' + c['id'] + ':') for x in n) == 1, 'WAITING_ETA_FOLLOWUP_MISSING'
                assert not any(x.get('dedupe_key', '').startswith('workflow:' + state['confirmation_id']) for x in n), 'EARLY_CONFIRMATION_FOLLOWUP'
                assert len(snapshot['suggestions']) == 3 and not snapshot['analyses'] and all(c['priority'] == 'low' for c in snapshot['complaints']), 'SUGGESTIONS_AUTO_APPLIED'
                assert next(s for s in snapshot['suggestions'] if s['complaint_id'] == state['confirmation_id'])['result']['priority'] == 'urgent', 'EMERGENCY_SUGGESTION_MISSING'
                ok('H-3/H/overdue + waiting/ETA committed once; paid/cancelled/fresh confirmation excluded; suggestions do not alter decisions')

                stage = 'controlled-concurrent-retries'
                # Concurrent CLI invocations, distinct approved request keys; no passwords or JWTs in arguments.
                for keys in [('r3', 'r4'), ('m3', 'm4')]:
                    with ThreadPoolExecutor(max_workers=2) as pool:
                        futures = [pool.submit(operator, 'run', key=k) for k in keys]
                        results = []
                        for f in futures:
                            try:
                                results.append({'committed': True, 'result': f.result()['result']})
                            except RuntimeError as e:
                                # A rejected contender is not a passed commit. Reconcile persisted rows below.
                                if str(e) not in ('CONTROLLED_JOB_BUSY', 'SERIALIZATION_RETRY_REJECTED'):
                                    raise
                                results.append({'committed': False, 'code': str(e)})
                    assert any(r['committed'] for r in results), 'ALL_CONCURRENT_RETRIES_FAILED'
                    assert all(r['result']['created'] == 0 for r in results if r['committed']), 'CONCURRENT_DUPLICATE'
                    report.setdefault('concurrency', []).append({'keys': keys, 'results': results})
                ok('Concurrent retry contenders: committed runs create zero; persisted row counts reconciled separately')

                stage = 'manual-analysis-acceptance-and-role-isolation'
                ac = m['complaints'][0]
                suggestion = next(s for s in snapshot['suggestions'] if s['complaint_id'] == ac['id'])['result']
                state['accepted_analysis'] = {'complaint_id': ac['id'], 'accepted_by': next(a['id'] for a in m['accounts'] if a['key'] == 'owner-a'),
                    'rule_version': suggestion['rule_version'], 'suggested_category': suggestion['category'], 'suggested_priority': suggestion['priority'],
                    'summary': suggestion['summary'], 'safe_action': suggestion['action'], 'emergency': suggestion['emergency']}
                assert owner.evaluate('''async a=>{const r=await NA.client.from('complaint_analyses').insert(a);return !r.error}''', state['accepted_analysis']), 'MANUAL_ANALYSIS_ACCEPT_FAILED'
                assert len(rows(owner, 'complaint_analyses', {'complaint_id': ac['id']})) == 1, 'ACCEPTANCE_ROW_MISSING'
                for table, column in [('complaints', 'id'), ('complaint_suggestions', 'complaint_id'), ('complaint_analyses', 'complaint_id')]:
                    assert rows(foreign_owner, table, {column: ac['id']}) == [] and rows(foreign_tenant, table, {column: ac['id']}) == [], 'COMPLAINT_AB_ISOLATION_FAILED'
                denied(rpc(foreign_owner, 'complaint_similar', {'target_complaint': ac['id'], 'suggested_category': 'AC'}))
                spec = m['new_manual_invoices'][0]
                denied(rpc(foreign_owner, 'owner_update_invoice', {'target_invoice': spec['id'], 'rent_amount': spec['amount'], 'due_on': spec['due_date'], 'invoice_notes': spec['notes'], 'cancel': True}))
                denied(rpc(tenant, 'automation_overview', {}))
                no_event(tenant, hidden_r)
                ok('Owner A manual accepted_by analysis; foreign reads/edit and non-admin monitoring denied')

                stage = 'admin-monitoring-and-payment-denial'
                if 'admin' in pages:
                    admin = pages['admin']
                    overview = rpc(admin, 'automation_overview', {})
                    assert not overview['error'] and len(overview['data']['runs']) >= 4 and all(not j['enabled'] for j in overview['data']['jobs']), 'ADMIN_MONITORING_INVALID'
                    delivered(admin, live_r, next(r['id'] for r in overview['data']['runs'] if r['request_key'] == m['controlled_execution']['request_keys']['r1']))
                    delivered(admin, live_s, 'recurring')
                    visit(admin, 'admin/automation')
                    admin.wait_for_selector('[data-auto-action="refresh"]', timeout=30000)
                    admin.locator('[data-auto-action="refresh"]').click()
                    admin.wait_for_function('document.body.innerText.includes("Riwayat eksekusi")', timeout=30000)
                    assert admin.locator('[data-auto-action="run"]').count() == 0, 'ADMIN_EXPOSES_RUN_BUTTON'
                    ok('Admin Cloud overview/history, automation_runs/settings Realtime, actual Automation Center refresh')
                for key in ('prospect', 'admin'):
                    if key not in pages:
                        continue
                    page = pages[key]
                    paid = next(i['id'] for i in m['paid_negative_read_only'] if i['tenant_key'] == 'tenant-a')
                    edge = page.evaluate('''async ([invoice,key])=>{const r=await NA.client.functions.invoke('simulate-rent-payment',{body:{invoice_id:invoice,method:'qris',idempotency_key:key}});
                      let code;try{code=(await r.error?.context?.json())?.code}catch{}return {error:!!r.error,status:r.error?.context?.status,code}}''', [paid, str(uuid.uuid4())])
                    assert edge['error'] and edge['status'] == 403 and edge['code'] == 'DEVELOPMENT_ACCOUNT_REQUIRED', 'EDGE_ROLE_DENIAL_NOT_OBSERVED'
                    ok('Actual Edge settlement denied 403 before mutation: ' + key)
                for key, page in pages.items():
                    denied(rpc(page, 'server_simulate_payment', {'actor': None, 'payment_kind': 'rent', 'resource_id': None, 'simulated_method': 'qris', 'request_key': str(uuid.uuid4())}))
                    probe = page.evaluate('''async key=>{const r=await NA.client.schema('private').rpc('run_automation',{job:'recurring',dry_run:true,on_date:null,batch_size:1000,run_key:key,run_source:'manual'});return {error:!!r.error,status:r.status}}''', m['controlled_execution']['request_keys']['r1'])
                    denied(probe)
                ok('Every supplied actual JWT denied direct server settlement RPC and private automation runner')

                stage = 'authorized-fixture-cleanup'
                for spec in m['new_manual_invoices'][:2]:
                    cancel(owner, spec)
                cancel(foreign_owner, state['recurring_invoice'])
                r = m['recurring']
                assert not rpc(foreign_owner, 'owner_set_recurring', {'target_agreement': r['agreement_id'], 'rent_amount': r['amount'], 'due_day': r['payment_day'], 'starts': r['start_month'], 'enabled': False})['error'], 'SCHEDULE_DISABLE_FAILED'
                for c in m['complaints'][:2]:
                    transition(owner, c['id'], 'awaiting_confirmation')
                    transition(tenant, c['id'], 'resolved')
                operator('snapshot', label='postflight')
                final = json.loads((LIVE / 'postflight.json').read_text())
                base = json.loads((LIVE / 'baseline.json').read_text())
                assert final['preserved'] == base['preserved'], 'PREEXISTING_DATA_OR_FINANCIAL_HISTORY_CHANGED'
                assert final['cron'] == base['cron'] and final['cron_runs'] == base['cron_runs'] and not any(s['enabled'] for s in final['settings']), 'CRON_OR_KILL_SWITCH_CHANGED'
                assert len(final['invoices']) == 4 and all(i['status'] == 'cancelled' for i in final['invoices']), 'FIXTURE_OUTSTANDING_NOT_CLOSED'
                assert len(final['schedules']) == 1 and not final['schedules'][0]['active'], 'FIXTURE_SCHEDULE_REMAINS_ACTIVE'
                assert len(final['complaints']) == 3 and sum(c['status'] == 'resolved' for c in final['complaints']) == 2 and next(c for c in final['complaints'] if c['id'] == state['confirmation_id'])['status'] == 'awaiting_confirmation', 'COMPLAINT_FINAL_STATE_INVALID'
                assert len(final['analyses']) == 1 and final['attachment_count'] == 1 and len(final['runs']) <= 10, 'ROW_BUDGET_EXCEEDED'
                assert not any(n.get('dedupe_key', '').startswith('workflow:' + state['confirmation_id']) for n in final['notifications']), 'CONFIRMATION_SENT_EARLY'
                report['row_deltas'] = {k: final['counts'][k] - base['counts'][k] for k in base['counts']}
                report['preserved_hashes_equal'] = True
                report['permanent_cron_unchanged'] = True
                ok('Four new invoices cancelled; schedule inactive; two complaints tenant-confirmed; existing data/financial fingerprints preserved')
                for key, page in pages.items():
                    assert page.evaluate('''async()=>{const r=await NA.client.auth.signOut({scope:'local'});return !r.error}'''), 'LOGOUT_FAILED'
                ok('Logout all supplied development sessions; browser contexts discarded')
                report['not_run'] += ['Confirmation follow-up after real 48 hours: requires explicit user resume within 48-72h window',
                    'Actual scheduled worker/temporary job: Stage C separate approval', 'Personal account manual settlement denial: not reported',
                    'Other Storage buckets positive tests: outside approved fixture scope']
                report['status'] = 'immediate-stage-b2-passed-deferred-and-scope-gaps-pending'
            finally:
                browser.close()
    except (Exception, KeyboardInterrupt) as e:
        code = str(e)
        report['failed'].append({'stage': stage, 'checkpoint': report.get('stage'), **safe_failure(e), 'code': code if code and len(code) < 100 and all(c.isupper() or c.isdigit() or c == '_' for c in code) else 'CHECK_FAILED_OR_CANCELLED'})
        report['status'] = 'stopped-requires-review-do-not-repeat'
        # Never retry the suite automatically. Partial fixture IDs survive in the receipt.
    finally:
        finalize_report(report, passwords, server, save)
        print(json.dumps({'status': report['status'], 'passed': len(report['passed']), 'failed': report['failed'],
                          'emails_requested': 0, 'report': str(REPORT.relative_to(ROOT))}), flush=True)
    return 1 if report['failed'] else 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as error:
        try:
            LIVE.mkdir(parents=True, exist_ok=True)
            (LIVE / ('bootstrap-failure-' + str(time.time_ns()) + '.json')).write_text(
                json.dumps({'status': 'outer-runner-failure', 'recorded_at': datetime.now(timezone.utc).isoformat(),
                            'diagnostic': safe_failure(error), 'secrets_saved': False}, indent=2) + '\n', encoding='utf-8')
        except Exception:
            pass
        print('PRIVATE_RUNNER_PRECONDITION_FAILED_NO_SECRET_OUTPUT', flush=True)
        sys.exit(1)
