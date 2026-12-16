#!/usr/bin/env python3
"""Run seven queued effort turns plus bounded gateway failures in a disposable engine."""
import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import time
from unittest.mock import patch

import check_0100_effort_runtime as wire
from check_0100_effort_runtime import MODEL, PROVIDER, ROOT, fixture, gui, native, require, verify

VERSION = '0.10.1'
SCENARIOS = {'recover': 2, 'persistent': 2, 'plain503': 2, 'refused': 1, 'deferred': 1, 'partial': 1}
CHECK_EFFORT = wire.check_turns


class Handler(wire.Handler):
    def do_POST(self):
        if not hasattr(self.server, 'gateway'):
            return super().do_POST()
        try:
            length = int(self.headers.get('Content-Length', '0'))
            require(self.path == '/v1/responses' and 0 < length <= fixture.MAX_BODY and
                    self.headers.get('authorization') == 'Bearer local-fixture-only', 'Unexpected gateway request')
            body = json.loads(self.rfile.read(length))
            users = [i for i in body['input'] if i.get('role') == 'user']
            require(body.get('stream') is True and not body.get('tools') and body['model'] == MODEL and
                    body['reasoning']['effort'] == 'max' and len(users) == 1, 'Model, effort or input changed')
            name = self.server.scenario
            require(any(p.get('text') == 'QA_GATEWAY_' + name for p in users[0]['content']), 'Wrong gateway turn')
            with self.server.lock:
                self.server.gateway[name] += 1
                attempt = self.server.gateway[name]
                require(attempt <= SCENARIOS[name], 'Excess gateway POST')
            error = {'type': 'upstream_error', 'code': 'upstream_error', 'message': 'Upstream request failed'}
            if name == 'partial' or (name == 'recover' and attempt == 2):
                item = {'type':'message', 'id':'msg_qa_' + name, 'role':'assistant'}
                events = [{'type':'response.output_item.added', 'item':item},
                          {'type':'response.output_text.delta', 'item_id':item['id'], 'delta':'QA_' + name}]
                if name == 'partial':
                    events.append({'type':'response.failed', 'response':{'id':'resp_qa', 'status':'failed', 'error':error}})
                else:
                    events += [{'type':'response.output_item.done', 'item':{**item, 'content':[
                        {'type':'output_text', 'text':'QA_recover'}]}}, {'type':'response.completed',
                        'response':{'id':'resp_qa', 'usage':{'input_tokens':40, 'output_tokens':8, 'total_tokens':48}}}]
                frames = ''.join('event: ' + e['type'] + '\ndata: ' + json.dumps(e) + '\n\n' for e in events).encode()
                self.send_response(200)
                self.send_header('Content-Type', 'text/event-stream')
            else:
                if name == 'plain503':
                    error = {'type': 'server_error', 'message': 'Service temporarily unavailable'}
                frames = json.dumps({'error':error}).encode()
                self.send_response(503 if name == 'plain503' else 504 if attempt == 2 else 502)
                self.send_header('Content-Type', 'application/json')
                if name == 'refused':
                    self.send_header('x-should-retry', 'false')
                if name == 'deferred':
                    self.send_header('Retry-After', '60')
            self.send_header('Content-Length', str(len(frames)))
            self.end_headers()
            self.wfile.write(frames)
        except Exception as exc:
            with self.server.lock:
                self.server.errors.append(str(exc) if isinstance(exc, native.CheckFailed) else type(exc).__name__)
            self.send_error(400, 'Rejected synthetic request')


def check_turns(client, workspace, process, server, report):
    CHECK_EFFORT(client, workspace, process, server, report)
    server.gateway = report['gateway_posts'] = dict.fromkeys(SCENARIOS, 0)
    for name, count in SCENARIOS.items():
        server.scenario = report['phase'] = name
        ref = {'providerID': PROVIDER, 'id': MODEL, 'variant': 'max'}
        payload = {**fixture.fixtures.session_payload('Gateway fixture', workspace), 'model': ref}
        sid = fixture.data(client, '/api/session', 'POST', payload)['id']
        metadata = {'agent':'build', 'model':{'modelID': MODEL, 'providerID': PROVIDER, 'variant': 'max'},
                    'promptEnhancerReviewed':True}
        fixture.data(client, '/api/session/' + sid + '/prompt', 'POST', {
            'text':'QA_GATEWAY_' + name, 'delivery':'steer', 'metadata':metadata})
        deadline = time.monotonic() + 18
        while True:
            require(process.poll() is None and not server.errors, 'Gateway fixture failed')
            messages = fixture.messages(client, sid)
            replies = [m for m in messages if m['type'] == 'assistant']
            if replies and (replies[-1].get('error') or replies[-1].get('time', {}).get('completed') is not None):
                if sid not in fixture.data(client, '/api/session/active'):
                    break
            require(time.monotonic() < deadline, 'Gateway turn did not settle')
            time.sleep(.1)
        require(len(replies) == 1 and len([m for m in messages if m['type'] == 'user']) == 1 and
                server.gateway[name] == count and not replies[0].get('retry'), 'Replay or unsettled message')
        last = replies[0]
        require(bool(last.get('error')) == (name != 'recover'), 'Wrong final error state')
        if name in ('recover','partial'):
            require(fixture.message_text(last['content']) == 'QA_' + name, 'Partial or recovered output changed')
    require(server.gateway == SCENARIOS, 'Gateway POST count mismatch')
    report['phase'] = 'complete'


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--execute', action='store_true', required=True)
    for option in ('engine', 'compiled-inputs'):
        parser.add_argument('--' + option, type=Path, required=True)
        parser.add_argument('--' + option + '-sha256', type=native.sha256, required=True)
    parser.add_argument('--report', type=Path, required=True)
    args = parser.parse_args()
    target = gui.safe_path(args.report, must_exist=False)
    require(target.parent == ROOT / 'analysis/qa-0101-runtime' and target.suffix == '.json' and
            not target.exists(), 'Expected a new private receipt')
    target.parent.mkdir(exist_ok=True)
    report = dict(version=VERSION, utc=datetime.now(timezone.utc).isoformat(), engine_sha256=args.engine_sha256,
                  compiled_inputs_sha256=args.compiled_inputs_sha256, harness_sha256=verify.sha256(Path(__file__)),
                  scope='Synthetic loopback Responses; no external inference.', success=False, phase='effort')
    try:
        # Extend the historical test harness only. The engine and its retry policy run unmodified.
        with patch.multiple(wire, VERSION=VERSION, Handler=Handler, check_turns=check_turns):
            wire.run(args, report)
        report['success'] = True
    except Exception as exc:
        report['failure'] = native.failure_trace(exc)
    gui.write_json(target, report)
    print(json.dumps({k:v for k,v in report.items() if k not in ('cleanup','turns')}))
    raise SystemExit(int(not report['success']))
