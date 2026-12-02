"""Offline fail-closed network safety checks. Never imports a Cloud runner or calls Auth."""
import json
from pathlib import Path
import sys
import unittest
import inspect
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from automation_cloud_guard import allowed, websocket_allowed, route_handler, CLOUD


class GuardTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.m = json.loads((Path(__file__).resolve().parents[1] / 'docs/automation/stage-b/plan.json').read_text())['manifest']

    def request(self, path, body=None, key='tenant-a', method='POST', state=None):
        return allowed(CLOUD + path, method, body, manifest=self.m, key=key, state=state or {})

    def test_all_email_endpoints_denied_for_every_role(self):
        for account in self.m['accounts']:
            for endpoint in ['signup', 'recover', 'resend', 'otp', 'invite', 'admin/users']:
                for method in ['POST', 'PUT', 'DELETE', 'OPTIONS']:
                    self.assertFalse(self.request('/auth/v1/' + endpoint, {'email': 'dev-tenant-a@ngekosaja.test'}, account['key'], method))

    def test_password_login_only_matching_development_identity(self):
        self.assertTrue(self.request('/auth/v1/token?grant_type=password', {'email': 'dev-tenant-a@ngekosaja.test'}))
        self.assertFalse(self.request('/auth/v1/token?grant_type=password', {'email': 'dev-owner-a@ngekosaja.test'}))
        self.assertFalse(self.request('/auth/v1/token?grant_type=password', {'email': 'personal@example.com'}))
        self.assertFalse(self.request('/auth/v1/token?grant_type=otp', {'email': 'dev-tenant-a@ngekosaja.test'}))

    def test_no_account_or_direct_table_mutation(self):
        for method in ['PUT', 'PATCH', 'DELETE']:
            self.assertFalse(self.request('/auth/v1/user', {'password': 'unused'}, method=method))
            self.assertFalse(self.request('/rest/v1/invoices', {}, method=method))
        self.assertFalse(self.request('/rest/v1/invoices', {'status': 'paid'}))

    def test_settlement_only_denial_roles_and_existing_paid_invoice(self):
        body = {'invoice_id': self.m['paid_negative_read_only'][0]['id'], 'method': 'qris', 'idempotency_key': 'unused-test-key'}
        self.assertTrue(self.request('/functions/v1/simulate-rent-payment', body, 'admin'))
        self.assertTrue(self.request('/functions/v1/simulate-rent-payment', body, 'prospect'))
        self.assertFalse(self.request('/functions/v1/simulate-rent-payment', body, 'tenant-a'))
        self.assertFalse(self.request('/functions/v1/simulate-rent-payment', {**body, 'invoice_id': self.m['new_manual_invoices'][0]['id']}, 'admin'))
        self.assertFalse(self.request('/functions/v1/simulate-boost-payment', body, 'owner-a'))

    def test_upload_scope_mime_budget_and_single_staging(self):
        body = {'media_kind': 'complaint', 'target_scope': self.m['storage']['staging_scope_agreement'], 'file_mime': 'image/webp', 'file_size': 500}
        self.assertTrue(self.request('/rest/v1/rpc/begin_media_upload', body))
        for changes in [{'file_size': 1048577}, {'media_kind': 'avatar'}, {'file_mime': 'text/html'}, {'target_scope': self.m['recurring']['agreement_id']}]:
            self.assertFalse(self.request('/rest/v1/rpc/begin_media_upload', {**body, **changes}))
        self.assertFalse(self.request('/rest/v1/rpc/begin_media_upload', body, state={'upload_id': 'already-staged'}))

    def test_tenant_complaint_exact_approved_origin_only(self):
        c = self.m['complaints'][2]
        body = {'target_agreement': c['agreement_id'], 'ticket_title': c['title'], 'ticket_description': c['description'], 'ticket_category': 'Listrik', 'ticket_urgency': 'low', 'upload_ids': ['upload-qa']}
        self.assertTrue(self.request('/rest/v1/rpc/tenant_create_complaint_media', body, state={'upload_id': 'upload-qa'}))
        self.assertFalse(self.request('/rest/v1/rpc/tenant_create_complaint_media', {**body, 'ticket_title': 'Other'}, state={'upload_id': 'upload-qa'}))

    def test_cannot_resolve_deferred_complaint_early(self):
        body = {'target_complaint': 'server-generated-qa', 'next_status': 'resolved', 'treatment_note': self.m['marker'] + ' QA'}
        self.assertFalse(self.request('/rest/v1/rpc/transition_complaint', body, state={'confirmation_id': 'server-generated-qa'}))
        body['target_complaint'] = self.m['complaints'][0]['id']
        self.assertTrue(self.request('/rest/v1/rpc/transition_complaint', body))

    def test_cancel_only_exact_new_fixture_not_preexisting(self):
        i = self.m['new_manual_invoices'][0]
        body = {'target_invoice': i['id'], 'rent_amount': i['amount'], 'due_on': i['due_date'], 'invoice_notes': i['notes'], 'cancel': True}
        self.assertTrue(self.request('/rest/v1/rpc/owner_update_invoice', body, 'owner-a'))
        self.assertFalse(self.request('/rest/v1/rpc/owner_update_invoice', {**body, 'cancel': False}, 'owner-a'))
        self.assertFalse(self.request('/rest/v1/rpc/owner_update_invoice', {**body, 'target_invoice': self.m['existing_overdue']['id']}, 'owner-a'))

    def test_unknown_rpc_and_foreign_network_denied(self):
        for name in ['generate_payment_reminders', 'owner_send_reminder', 'owner_generate_recurring', 'owner_check_in', 'send_message']:
            self.assertFalse(self.request('/rest/v1/rpc/' + name, {}))
        self.assertFalse(allowed('https://example.com/auth', 'POST', {}, manifest=self.m, key='tenant-a', state={}))

    def test_private_storage_exact_path_only(self):
        state = {'upload_path': 'qa-id/fixture.webp'}
        self.assertTrue(self.request('/storage/v1/object/complaint-attachments/qa-id/fixture.webp', state=state))
        self.assertFalse(self.request('/storage/v1/object/complaint-attachments/qa-id/other.webp', state=state))
        self.assertFalse(self.request('/storage/v1/object/complaint-attachments/qa-id/fixture.webp', state={**state, 'uploaded': True}))

    def test_realtime_only_project(self):
        self.assertTrue(websocket_allowed('wss://wfmhsbdfdcugxblqsaob.supabase.co/realtime/v1/websocket?apikey=public'))
        self.assertFalse(websocket_allowed('wss://example.com/realtime/v1/websocket'))

    def test_playwright_callback_has_one_argument_and_login_identity_is_captured(self):
        class Request:
            url = CLOUD + '/auth/v1/token?grant_type=password'
            method = 'POST'
            headers = {'content-type': 'application/json'}
            post_data_json = {'email': 'dev-tenant-a@ngekosaja.test', 'password': 'offline-sentinel'}

        class Route:
            request = Request()
            decision = None

            def continue_(self):
                self.decision = 'allowed-no-network-in-fake-route'

            def abort(self, reason):
                self.decision = 'blocked'

        audit = {'blocked_requests': []}
        handler = route_handler('tenant-a', self.m, {}, audit)
        self.assertEqual(list(inspect.signature(handler).parameters), ['route'])
        route = Route()
        handler(route)
        self.assertEqual(route.decision, 'allowed-no-network-in-fake-route')
        self.assertEqual(audit['blocked_requests'], [])
        route.request.post_data_json = {'email': 'dev-tenant-b@ngekosaja.test'}
        handler(route)
        self.assertEqual(route.decision, 'blocked')
        self.assertEqual(audit['blocked_requests'][0]['account'], 'tenant-a')
        self.assertNotIn('offline-sentinel', json.dumps(audit))
        self.assertIsInstance(json.dumps(audit), str)

    def test_request_object_cannot_be_used_as_account_key(self):
        with self.assertRaisesRegex(ValueError, 'DEVELOPMENT_ACCOUNT_KEY_REQUIRED'):
            route_handler(object(), self.m, {}, {'blocked_requests': []})


if __name__ == '__main__':
    unittest.main()
