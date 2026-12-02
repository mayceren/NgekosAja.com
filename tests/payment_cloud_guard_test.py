"""Offline only: prove the Cloud runner cannot trigger email/account mutations."""
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from payment_cloud_guard import CLOUD, ORIGIN, allowed_request, allowed_websocket, fingerprint


class CloudGuardTests(unittest.TestCase):
    def test_all_email_and_account_management_endpoints_are_blocked(self):
        for endpoint in ('signup', 'recover', 'resend', 'otp', 'verify', 'invite', 'magiclink',
                         'admin/users', 'admin/generate_link', 'user', 'reauthenticate'):
            for method in ('POST', 'PUT', 'PATCH', 'DELETE'):
                with self.subTest(endpoint=endpoint, method=method):
                    self.assertFalse(allowed_request(CLOUD + '/auth/v1/' + endpoint, method, {}))

    def test_password_login_only_for_existing_dev_allowlist(self):
        for key in ('tenant-a', 'tenant-b', 'owner-a', 'owner-b', 'prospect', 'admin'):
            self.assertTrue(allowed_request(CLOUD + '/auth/v1/token?grant_type=password', 'POST', {'email': f'dev-{key}@ngekosaja.test'}))
        for email in ('personal@example.invalid', 'dev-tenant-c@ngekosaja.test', '', None):
            self.assertFalse(allowed_request(CLOUD + '/auth/v1/token?grant_type=password', 'POST', {'email': email}))

    def test_otp_pkce_and_forged_grants_blocked(self):
        for grant in ('otp', 'pkce', 'id_token', 'password&grant_type=refresh_token', ''):
            self.assertFalse(allowed_request(CLOUD + '/auth/v1/token?grant_type=' + grant, 'POST', {}))

    def test_only_approved_cloud_and_local_origin(self):
        for origin in ('https://example.invalid', 'https://other.supabase.co', 'http://localhost:5501', CLOUD + '.evil.invalid'):
            self.assertFalse(allowed_request(origin + '/auth/v1/user', 'GET'))
        self.assertTrue(allowed_request(ORIGIN + '/index.html', 'GET'))
        self.assertFalse(allowed_request(ORIGIN, 'POST'))

    def test_read_refresh_logout_and_cors_allowed(self):
        self.assertTrue(allowed_request(CLOUD + '/auth/v1/user', 'GET'))
        self.assertTrue(allowed_request(CLOUD + '/auth/v1/token?grant_type=refresh_token', 'POST', {}))
        self.assertTrue(allowed_request(CLOUD + '/auth/v1/logout?scope=local', 'POST'))
        self.assertTrue(allowed_request(CLOUD + '/rest/v1/invoices', 'GET'))
        self.assertTrue(allowed_request(CLOUD + '/functions/v1/simulate-rent-payment', 'OPTIONS'))
        self.assertFalse(allowed_request(CLOUD + '/auth/v1/recover', 'OPTIONS'))

    def test_business_writes_and_reset_blocked_by_default(self):
        for path in ('/rest/v1/profiles', '/rest/v1/user_roles', '/rest/v1/invoices',
                     '/rest/v1/rpc/server_grant_role', '/rest/v1/rpc/owner_delete_property',
                     '/rest/v1/rpc/generate_payment_reminders', '/functions/v1/other'):
            self.assertFalse(allowed_request(CLOUD + path, 'POST', {}))

    def test_server_probe_cannot_settle_a_resource(self):
        path = CLOUD + '/rest/v1/rpc/server_simulate_payment'
        self.assertTrue(allowed_request(path, 'POST', {'actor': None, 'resource_id': None}))
        self.assertFalse(allowed_request(path, 'POST', {'actor': 'fixture', 'resource_id': 'invoice'}))

    def test_invoice_creation_must_match_approved_spec_exactly(self):
        spec = {'agreement_id': 'lease-a', 'period_start': '2026-12-01', 'due_date': '2026-12-28', 'amount': 1500000}
        body = {'target_agreement': 'lease-a', 'billing_month': '2026-12-01', 'due_on': '2026-12-28', 'rent_amount': 1500000, 'invoice_notes': 'QA'}
        options = {'invoice_specs': [spec], 'property_name': 'QA'}
        path = CLOUD + '/rest/v1/rpc/owner_create_invoice'
        self.assertTrue(allowed_request(path, 'POST', body, **options))
        self.assertFalse(allowed_request(path, 'POST', dict(body, rent_amount=1700000), **options))
        self.assertFalse(allowed_request(path, 'POST', dict(body, target_agreement='personal'), **options))

    def test_only_new_qa_property_and_upload_scope(self):
        self.assertTrue(allowed_request(CLOUD + '/rest/v1/rpc/owner_save_property', 'POST', {'payload': {'id': None, 'name': 'QA', 'publication_status': 'draft'}}, property_name='QA'))
        self.assertFalse(allowed_request(CLOUD + '/rest/v1/rpc/owner_save_property', 'POST', {'payload': {'id': 'existing', 'name': 'QA', 'publication_status': 'draft'}}, property_name='QA'))
        body = {'media_kind': 'property', 'target_scope': 'qa', 'file_mime': 'image/webp', 'file_size': 200}
        self.assertTrue(allowed_request(CLOUD + '/rest/v1/rpc/begin_media_upload', 'POST', body, property_id='qa'))
        self.assertFalse(allowed_request(CLOUD + '/rest/v1/rpc/begin_media_upload', 'POST', dict(body, target_scope='existing'), property_id='qa'))

    def test_storage_never_updates_or_deletes_existing_files(self):
        path = CLOUD + '/storage/v1/object/property-images/qa/file.webp'
        self.assertTrue(allowed_request(path, 'POST', upload_path='qa/file.webp'))
        self.assertFalse(allowed_request(path, 'POST', upload_path='other/file.webp'))
        for method in ('PUT', 'PATCH', 'DELETE'):
            self.assertFalse(allowed_request(path, method, upload_path='qa/file.webp'))

    def test_edge_resource_ids_cannot_target_existing_unapproved_invoice(self):
        path = CLOUD + '/functions/v1/simulate-rent-payment'
        body = {'invoice_id': 'qa-invoice', 'method': 'qris', 'idempotency_key': 'qa-key'}
        self.assertTrue(allowed_request(path, 'POST', body, invoice_ids=['qa-invoice']))
        self.assertFalse(allowed_request(path, 'POST', body, invoice_ids=['other']))
        self.assertFalse(allowed_request(path, 'POST', dict(body, amount=1), invoice_ids=['qa-invoice']))

    def test_websocket_target_pinned(self):
        self.assertTrue(allowed_websocket(CLOUD.replace('https:', 'wss:') + '/realtime/v1/websocket?vsn=1.0.0'))
        self.assertFalse(allowed_websocket('wss://other.supabase.co/realtime/v1/websocket'))

    def test_plan_hash_compatible_with_generated_node_manifest(self):
        plan = json.loads((ROOT / 'docs/payment/cloud-e2e/plan.json').read_text(encoding='utf-8'))
        self.assertEqual(fingerprint(plan['manifest']), plan['fingerprint'])

    def test_no_mock_handler_or_credential_artifact_in_cloud_runner(self):
        code = (ROOT / 'scripts/payment-cloud-e2e.py').read_text(encoding='utf-8')
        self.assertNotIn('route.fulfill(', code)
        self.assertNotIn('auth_cloud', code)
        self.assertNotIn('storage_state(', code)
        self.assertIn('getpass.getpass(', code)
        self.assertIn('PRIOR_RUN_REQUIRES_REVIEW_DO_NOT_REPEAT', code)


if __name__ == '__main__':
    result = unittest.TextTestRunner(verbosity=2).run(unittest.defaultTestLoader.loadTestsFromTestCase(CloudGuardTests))
    out = ROOT / 'docs/payment/cloud-e2e/local-guard-results.json'
    out.write_text(json.dumps({'scope': 'offline-cloud-runner-guard-unit-tests', 'tests': result.testsRun,
                               'failures': len(result.failures), 'errors': len(result.errors),
                               'cloud_requests': 0, 'emails_requested': 0}, indent=2) + '\n')
    sys.exit(not result.wasSuccessful())
