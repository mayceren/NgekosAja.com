"""Stage B2 request allowlist. Pure; no email, provisioning, settlement or network on import."""
from urllib.parse import urlparse, parse_qs, unquote

ORIGIN = 'http://127.0.0.1:5500'
CLOUD = 'https://wfmhsbdfdcugxblqsaob.supabase.co'
READ_RPCS = {'public_listings', 'phase4_capabilities', 'payment_capabilities', 'automation_capabilities',
             'conversation_directory', 'conversation_avatars', 'operational_summary', 'owner_financial_report',
             'owner_monthly_revenue', 'platform_financial_report', 'payment_accounting', 'media_upload_status',
             'automation_overview', 'complaint_similar'}


def allowed(url, method, body, *, manifest, key, state):
    u = urlparse(url)
    origin, path = f'{u.scheme}://{u.netloc}', unquote(u.path)
    if origin == ORIGIN:
        return method in ('GET', 'HEAD') and '..' not in path
    if origin != CLOUD or '..' in path:
        return False
    if method == 'OPTIONS':
        return path in ('/auth/v1/token', '/auth/v1/user', '/auth/v1/logout') or path.startswith(('/rest/v1/', '/storage/v1/')) or path == '/functions/v1/simulate-rent-payment'
    if path.startswith('/auth/v1/'):
        if path == '/auth/v1/user' and method == 'GET':
            return True
        if path == '/auth/v1/logout' and method == 'POST':
            return True
        if path == '/auth/v1/token' and method == 'POST' and isinstance(body, dict):
            grant = parse_qs(u.query).get('grant_type')
            return grant == ['refresh_token'] or (grant == ['password'] and body.get('email') == f'dev-{key}@ngekosaja.test')
        return False
    if path.startswith('/rest/v1/'):
        if method in ('GET', 'HEAD'):
            return True
        if method != 'POST' or not isinstance(body, dict):
            return False
        name = path.rsplit('/', 1)[-1]
        if '/rpc/' in path:
            if name in READ_RPCS:
                return True
            if name == 'server_simulate_payment':
                return body.get('actor') is None and body.get('resource_id') is None
            if name == 'run_automation':
                return body.get('dry_run') is True and body.get('run_key') == manifest['controlled_execution']['request_keys']['r1']
            if name == 'begin_media_upload':
                return key == 'tenant-a' and set(body) == {'media_kind', 'target_scope', 'file_mime', 'file_size'} and body['media_kind'] == 'complaint' and body['target_scope'] == manifest['storage']['staging_scope_agreement'] and body['file_mime'] == 'image/webp' and 0 < body['file_size'] <= manifest['storage']['max_encoded_bytes'] and not state.get('upload_id')
            if name == 'tenant_create_complaint_media':
                c = next(c for c in manifest['complaints'] if c['kind'] == 'confirmation')
                return key == 'tenant-a' and body == {'target_agreement': c['agreement_id'], 'ticket_title': c['title'], 'ticket_description': c['description'], 'ticket_category': 'Listrik', 'ticket_urgency': 'low', 'upload_ids': [state.get('upload_id')]}
            if name == 'transition_complaint':
                ids = [c['id'] for c in manifest['complaints'] if c['id']] + [state.get('confirmation_id')]
                cid = body.get('target_complaint')
                owner = key == 'owner-a' and body.get('next_status') == 'awaiting_confirmation'
                tenant = key == 'tenant-a' and body.get('next_status') == 'resolved' and cid != state.get('confirmation_id')
                return cid is not None and cid in ids and (owner or tenant) and set(body) == {'target_complaint', 'next_status', 'treatment_note'} and body['treatment_note'].startswith(manifest['marker'])
            if name == 'owner_update_invoice':
                invoices = manifest['new_manual_invoices'] + ([state['recurring_invoice']] if state.get('recurring_invoice') else [])
                return key in ('owner-a', 'owner-b') and any(body == {'target_invoice': i['id'], 'rent_amount': i['amount'], 'due_on': i['due_date'], 'invoice_notes': i['notes'], 'cancel': True} for i in invoices)
            if name == 'owner_set_recurring':
                r = manifest['recurring']
                return key == 'owner-b' and body == {'target_agreement': r['agreement_id'], 'rent_amount': r['amount'], 'due_day': r['payment_day'], 'starts': r['start_month'], 'enabled': False}
            return False
        if name == 'complaint_analyses':
            a = state.get('accepted_analysis')
            return key == 'owner-a' and a is not None and body == a
        return False
    if path == '/functions/v1/simulate-rent-payment':
        return method == 'POST' and key in ('prospect', 'admin') and isinstance(body, dict) and set(body) == {'invoice_id', 'method', 'idempotency_key'} and body['invoice_id'] in [i['id'] for i in manifest['paid_negative_read_only']] and body['method'] == 'qris'
    if path.startswith('/storage/v1/'):
        target = '/complaint-attachments/' + state.get('upload_path', '')
        if method == 'GET':
            return bool(state.get('upload_path')) and path.endswith(target)
        if method == 'POST' and state.get('upload_path'):
            if path == '/storage/v1/object/sign' + target:
                return True
            if path == '/storage/v1/object' + target:
                return key == 'tenant-a' and not state.get('uploaded')
        return False
    return False


def websocket_allowed(url):
    u = urlparse(url)
    return u.scheme == 'wss' and u.netloc == 'wfmhsbdfdcugxblqsaob.supabase.co' and u.path == '/realtime/v1/websocket'


def route_handler(account, manifest, state, report):
    """Exactly ONE positional parameter in the Playwright handler.

    Playwright passes Request as a second argument when a handler declares one,
    including an optional/default argument. Capture identity in a factory closure;
    never use `def handler(route, account=account)`.
    """
    if not isinstance(account, str) or account not in {a['key'] for a in manifest['accounts']}:
        raise ValueError('DEVELOPMENT_ACCOUNT_KEY_REQUIRED')

    def handle(route):
        request = route.request
        try:
            body = request.post_data_json if 'application/json' in request.headers.get('content-type', '') else None
            permitted = allowed(request.url, request.method, body, manifest=manifest, key=account, state=state)
        except Exception:
            permitted = False
        if permitted:
            route.continue_()
        else:
            # Strict JSON scalars only; no Request objects, query/body/header values.
            report.setdefault('blocked_requests', []).append({'account': account, 'method': request.method,
                                                              'path': urlparse(request.url).path})
            route.abort('blockedbyclient')
    return handle
