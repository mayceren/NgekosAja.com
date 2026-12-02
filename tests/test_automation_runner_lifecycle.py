"""Offline fault injection; no browser, login, CLI, database or network."""
import copy
import importlib.util
import json
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
spec = importlib.util.spec_from_file_location('stage_b_runner', Path(__file__).resolve().parents[1] / 'scripts/automation-stage-b-cloud-e2e.py')
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)


class LifecycleTests(unittest.TestCase):
    def test_cleanup_failure_keeps_original_outcome_and_sanitizes_error(self):
        snapshots, events = [], []
        report = {'status': 'stopped', 'failed': [{'stage': 'original-stage', 'code': 'ORIGINAL_ERROR'}]}
        values = {'fixture': 'sensitive-value-not-a-credential'}

        class FailingServer:
            def terminate(self):
                events.append('terminate')
                raise PermissionError('sensitive-value-not-a-credential')

        def save():
            events.append('save')
            self.assertEqual(values, {})
            snapshots.append(copy.deepcopy(report))

        runner.finalize_report(report, values, FailingServer(), save)
        self.assertEqual(events, ['save', 'terminate', 'save'])
        self.assertEqual(snapshots[0]['failed'][0]['code'], 'ORIGINAL_ERROR')
        self.assertEqual(snapshots[-1]['failed'][0]['code'], 'ORIGINAL_ERROR')
        self.assertEqual(snapshots[-1]['failed'][1]['code'], 'OWNED_SERVER_SHUTDOWN_FAILED')
        self.assertNotIn('sensitive-value', json.dumps(snapshots))

    def test_successful_teardown_is_waited_and_recorded(self):
        calls = []

        class Server:
            def terminate(self):
                calls.append('terminate')

            def wait(self, timeout):
                self.timeout = timeout
                calls.append('wait')

        report = {'status': 'passed', 'failed': []}
        server = Server()
        runner.finalize_report(report, {}, server, lambda: calls.append('save'))
        self.assertEqual(calls, ['save', 'terminate', 'wait', 'save'])
        self.assertEqual(server.timeout, 10)
        self.assertEqual(report['status'], 'passed')

    def test_safe_diagnostic_does_not_include_exception_message(self):
        try:
            raise RuntimeError('sensitive-exception-text')
        except Exception as error:
            diagnostic = runner.safe_failure(error)
        self.assertEqual(diagnostic['exception_type'], 'RuntimeError')
        self.assertTrue(diagnostic['frames'])
        self.assertNotIn('sensitive-exception-text', json.dumps(diagnostic))
        self.assertNotIn('message', diagnostic)

    def test_report_failure_still_cleans_up_owned_server(self):
        calls = []

        class Server:
            def terminate(self):
                calls.append('terminate')

            def wait(self, timeout):
                calls.append('wait')

        def save():
            calls.append('save-failure')
            raise TypeError('not-serializable-offline-sentinel')

        values = {'fixture': 'offline-sentinel'}
        with self.assertRaises(TypeError):
            runner.finalize_report({'status': 'failed', 'failed': []}, values, Server(), save)
        self.assertEqual(values, {})
        self.assertEqual(calls, ['save-failure', 'terminate', 'wait'])


if __name__ == '__main__':
    unittest.main()
