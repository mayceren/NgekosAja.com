"""Fail-closed allowlist for Phase 5 Cloud E2E. Pure functions: no network on import."""
import hashlib
import json
from urllib.parse import urlparse, parse_qs, unquote

REF = 'wfmhsbdfdcugxblqsaob'
ORIGIN = 'http://127.0.0.1:5500'
CLOUD = f'https://{REF}.supabase.co'
EMAILS = {f'dev-{key}@ngekosaja.test' for key in
          ('tenant-a', 'tenant-b', 'owner-a', 'owner-b', 'prospect', 'admin')}
READ_RPCS = {'public_listings', 'phase4_capabilities', 'payment_capabilities',
             'conversation_directory', 'conversation_avatars', 'operational_summary',
             'owner_financial_report', 'owner_monthly_revenue', 'platform_financial_report',
             'payment_accounting', 'media_upload_status'}


def fingerprint(manifest):
    return hashlib.sha256(json.dumps(manifest, separators=(',', ':'), ensure_ascii=False).encode()).hexdigest()


def allowed_request(url, method, body=None, *, invoice_specs=(), invoice_ids=(),
                    property_id=None, property_name=None, upload_path=None):
    """Never permits signup/recovery/admin/email/account changes, even after approval."""
    u = urlparse(url)
    origin = f'{u.scheme}://{u.netloc}'
    path = unquote(u.path)
    if origin == ORIGIN:
        return method in ('GET', 'HEAD')
    if origin != CLOUD or '..' in path:
        return False
    if method == 'OPTIONS':
        # CORS preflight carries no business mutation. Email endpoints remain blocked.
        return (path in ('/auth/v1/user', '/auth/v1/token', '/auth/v1/logout')
                or path.startswith(('/rest/v1/', '/storage/v1/'))
                or path in ('/functions/v1/simulate-rent-payment', '/functions/v1/simulate-boost-payment'))
    if path.startswith('/auth/v1/'):
        if method == 'GET' and path == '/auth/v1/user':
            return True
        if method == 'POST' and path == '/auth/v1/logout':
            return True
        if method == 'POST' and path == '/auth/v1/token':
            grant = parse_qs(u.query).get('grant_type', [])
            if grant == ['refresh_token']:
                return True
            return grant == ['password'] and isinstance(body, dict) and body.get('email') in EMAILS
        return False
    if path.startswith('/rest/v1/'):
        if method in ('GET', 'HEAD'):
            return True
        if method != 'POST' or '/rpc/' not in path or not isinstance(body, dict):
            return False
        rpc = path.rsplit('/', 1)[-1]
        if rpc in READ_RPCS:
            return True
        # Negative authorization probe cannot settle anything even if a grant regresses.
        if rpc == 'server_simulate_payment':
            return body.get('actor') is None and body.get('resource_id') is None
        if rpc == 'owner_create_invoice':
            return any(body == {'target_agreement': i['agreement_id'], 'billing_month': i['period_start'],
                                'due_on': i['due_date'], 'rent_amount': i['amount'],
                                'invoice_notes': property_name} for i in invoice_specs)
        if rpc == 'owner_save_property':
            p = body.get('payload', {})
            return (p.get('name') == property_name and p.get('id') == property_id
                    and p.get('publication_status') in ('draft', 'published', 'archived'))
        if rpc == 'begin_media_upload':
            return (property_id is not None and body.get('media_kind') == 'property'
                    and body.get('target_scope') == property_id and body.get('file_mime') == 'image/webp'
                    and 0 < body.get('file_size', 0) <= 1048576)
        return False
    if path.startswith('/functions/v1/'):
        if method != 'POST' or not isinstance(body, dict):
            return False
        kind = path.rsplit('/', 1)[-1]
        field = 'invoice_id' if kind == 'simulate-rent-payment' else 'property_id'
        resources = invoice_ids if field == 'invoice_id' else [property_id] if property_id else []
        return (kind in ('simulate-rent-payment', 'simulate-boost-payment')
                and set(body) == {field, 'method', 'idempotency_key'} and body[field] in resources
                and body['method'] in ('qris', 'virtual_account', 'bank_transfer', 'e_wallet'))
    if path.startswith('/storage/v1/'):
        if method == 'GET':
            return True
        if method == 'POST' and path.startswith('/storage/v1/object/sign/property-images/'):
            return upload_path is not None and path.endswith('/' + upload_path)
        if method == 'POST' and path == '/storage/v1/object/property-images/' + (upload_path or ''):
            return upload_path is not None
        return False
    return False


def allowed_websocket(url):
    u = urlparse(url)
    return u.scheme == 'wss' and u.netloc == f'{REF}.supabase.co' and u.path == '/realtime/v1/websocket'
