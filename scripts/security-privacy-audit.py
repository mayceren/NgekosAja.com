"""Read-only Git/blob privacy inventory. Never prints matched values or probes credentials.

Complements Gitleaks; reports candidates with context categories, never validation claims.
Raw scanner reports and downloaded binaries stay in .database-test/security-audit/.
"""
from pathlib import Path
from collections import defaultdict, Counter
import subprocess, re, json, hashlib, base64, datetime

ROOT = Path.cwd()
OUT = ROOT / 'docs/security'
PRIVATE = ROOT / '.database-test/security-audit'
OUT.mkdir(exist_ok=True, parents=True)

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, stderr=subprocess.PIPE)

def tree(commit):
    result = {}
    for entry in git('ls-tree', '-rz', '--full-tree', commit).split(b'\0'):
        if not entry:
            continue
        meta, name = entry.split(b'\t', 1)
        mode, kind, oid = meta.decode().split()
        if kind == 'blob':
            result[name.decode('utf-8', 'replace')] = oid
    return result

commits = git('rev-list', '--all', '--reverse', '--topo-order').decode().splitlines()
head = git('rev-parse', 'HEAD').decode().strip()
remote = git('rev-parse', 'origin/main').decode().strip()
remote_commits = set(git('rev-list', remote).decode().splitlines())
versions = defaultdict(list)
for commit in commits:
    for name, oid in tree(commit).items():
        versions[(oid, name)].append(commit)
head_tree, remote_tree = tree(head), tree(remote)
oids = sorted({oid for oid, _ in versions})
proc = subprocess.run(['git', 'cat-file', '--batch'], input=('\n'.join(oids)+'\n').encode(), capture_output=True, check=True)
blobs, pos = {}, 0
for requested in oids:
    end = proc.stdout.index(b'\n', pos)
    oid, kind, size = proc.stdout[pos:end].decode().split()
    size = int(size); pos = end+1
    blobs[oid] = proc.stdout[pos:pos+size]; pos += size+1

EMAIL = re.compile(r'(?<![\w.+-])[A-Za-z0-9][A-Za-z0-9._%+-]*@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![\w.-])')
PHONE = re.compile(r'(?<![\w\d])(?:\+?62|0)8[1-9](?:[ .-]?\d){7,11}(?![\w\d])')
UUID = re.compile(r'\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b', re.I)
JWT = re.compile(r'\beyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+\b')
SECRET = [
    ('server_or_cli_key', re.compile(r'\b(?:sb_secret_|sbp_|gh[pousr]_|github_pat_)[A-Za-z0-9_-]{16,}\b')),
    ('private_key_material', re.compile(r'-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----')),
    ('credentialed_database_uri', re.compile(r'\bpostgres(?:ql)?://[^\s"\'<>]+:[^\s"\'<>]+@[^\s"\'<>]+', re.I)),
    ('literal_credential_assignment', re.compile(r'''(?i)["']?\b(?:access_token|refresh_token|service_role_key|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_ACCESS_TOKEN|DATABASE_PASSWORD|PGPASSWORD|password)["']?\s*[:=]\s*["']([^"'\r\n]{8,})["']''')),
    ('signed_access_url', re.compile(r'https?://[^\s"\'<>]+(?:[?&](?:token|access_token|refresh_token|X-Amz-Signature|sig)=)[^\s"\'<>]+', re.I))
]
SYNTHETIC = ('example.com','example.org','example.net','localhost','ngekosaja.test','ngekosaja.invalid','fixtures.ngekosaja.invalid','test.local')
findings, public_keys, binaries = [], [], []

def inspect(text, path, oid='', history=None, scope='git-history'):
    buckets = defaultdict(list)
    for n, line in enumerate(text.splitlines(), 1):
        for m in EMAIL.finditer(line):
            domain = m[0].rsplit('@', 1)[-1].lower()
            if domain in SYNTHETIC or domain.endswith(('.test','.invalid','.example')):
                category = 'synthetic_email'
            elif path.startswith(('assets/vendor/','assets/fonts/')) or path in ('package-lock.json',):
                category = 'third_party_attribution_email'
            elif domain == 'ngekosaja.com':
                category = 'brand_contact_or_demo_email'
            else:
                category = 'personal_or_external_email_candidate'
            buckets[category].append(n)
        if PHONE.search(line):
            buckets['phone_number_candidate'].append(n)
        if UUID.search(line):
            buckets['uuid_identifier_inventory'].append(n)
        if re.search(r'[A-Za-z]:[\\/](?:Users|home)[\\/][^\s"\']+', line):
            buckets['local_identity_path'].append(n)
        if re.search(r'"(?:access_token|refresh_token|session|encrypted_password|raw_app_meta_data|raw_user_meta_data)"\s*:',line):
            buckets['raw_auth_field_review'].append(n)
        if 'sb_publishable_' in line:
            for key in re.findall(r'\bsb_publishable_[A-Za-z0-9_-]{12,}\b', line):
                public_keys.append({'file':path,'line':n,'scope':scope,'blob':oid,'classification':'public-client-key-not-a-secret'})
        for m in JWT.finditer(line):
            try:
                payload = json.loads(base64.urlsafe_b64decode(m[1]+'='*(-len(m[1])%4)))
                role = payload.get('role')
                category = 'jwt_service_role_candidate' if role=='service_role' else 'jwt_public_anon' if role=='anon' else 'jwt_session_or_test_candidate'
            except Exception:
                category = 'jwt_shape_invalid_payload'
            buckets[category].append(n)
        for category, pattern in SECRET:
            if pattern.search(line):
                buckets[category].append(n)
    for category, lines in buckets.items():
        findings.append({'category':category,'file':path,'scope':scope,'blob':oid,'lines':sorted(set(lines)),
            'occurrences':len(lines),'first_containing_commit':history[0] if history else None,
            'last_containing_commit':history[-1] if history else None,
            'containing_commits':history or [],'present_at_local_head':head_tree.get(path)==oid if oid else scope=='working-tree',
            'present_at_remote_main':remote_tree.get(path)==oid if oid else False,
            'in_published_history':any(c in remote_commits for c in history or []),
            'matched_value':'[REDACTED]','validation':'candidate-context-review-required'})

for (oid, path), history in versions.items():
    content = blobs[oid]
    if b'\0' in content[:8192] or path.lower().endswith(('.png','.jpg','.jpeg','.webp','.pdf','.ttf','.woff','.zip','.gz')):
        binaries.append({'file':path,'blob':oid,'bytes':len(content),'commits':history})
        continue
    inspect(content.decode('utf-8','replace'),path,oid,history)

tracked = [p for p in git('ls-files','-z').decode().split('\0') if p]
for path in tracked:
    p=ROOT/path
    if p.is_file():
        raw=p.read_bytes()
        oid=hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()
        if oid not in blobs and b'\0' not in raw[:8192]:
            inspect(raw.decode('utf-8','replace'),path,scope='working-tree')
dist=ROOT/'dist'
if dist.is_dir():
    for p in dist.rglob('*'):
        if p.is_file() and p.suffix.lower() not in ('.png','.jpg','.ttf'):
            inspect(p.read_text('utf-8',errors='replace'),p.relative_to(ROOT).as_posix(),scope='local-deployment-artifact')
for directory, label in [('deployed','downloaded-deployed-artifact'),('workflow-logs','github-actions-job-log')]:
    folder=PRIVATE/directory
    if folder.is_dir():
        for p in folder.rglob('*'):
            if p.is_file() and p.suffix.lower() not in ('.png','.jpg','.ttf'):
                inspect(p.read_text('utf-8',errors='replace'),directory+'/'+p.relative_to(folder).as_posix(),scope=label)

metadata=[]
for commit in commits:
    # Audit commit messages too; do not store or print raw author/committer contacts.
    raw=git('show','-s','--format=%aE%n%cE%n%B',commit).decode('utf-8','replace')
    contacts=EMAIL.findall(raw)
    personal=[e for e in contacts if not e.endswith('@users.noreply.github.com')]
    if personal:
        metadata.append({'commit':commit,'category':'commit_contact_metadata','email_occurrences':len(personal),'value':'[REDACTED]','published':commit in remote_commits})
    inspect(raw.split('\n',2)[-1],'<commit-message>',history=[commit],scope='commit-message')

safe_scanner={}
for scope in ['history','tracked','dist','deployed','workflow']:
    p=PRIVATE/(scope+'-gitleaks.json')
    if p.exists():
        safe=[]
        for entry in json.loads(p.read_text()):
            name=entry.get('File','').replace('\\','/')
            for prefix in [str(PRIVATE/'tracked-snapshot').replace('\\','/')+'/',str(ROOT).replace('\\','/')+'/']:
                if name.startswith(prefix):name=name[len(prefix):]
            safe.append({'rule':entry['RuleID'],'file':name,'line':entry['StartLine'],'commit':entry.get('Commit') or None,'value':'[REDACTED]'})
        safe_scanner[scope]=safe

report={'checked_at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'scope':'all-reachable-git-refs-current-tracked-artifacts-and-ci-logs',
    'local_head':head,'remote_main':remote,'git_shallow':git('rev-parse','--is-shallow-repository').decode().strip()=='true',
    'commits_scanned':len(commits),'remote_main_commits':len(remote_commits),'unique_blobs_scanned':len(blobs),
    'file_versions_scanned':len(versions),'current_tracked_files':len(tracked),'binary_versions':binaries,
    'candidate_counts':dict(Counter(f['category'] for f in findings)),'findings':findings,
    'commit_contact_metadata':metadata,'public_key_occurrences':public_keys,'gitleaks_redacted':safe_scanner,
    'credential_validation_attempts':0,'remote_mutations':False,'emails_requested':0,
    'limitations':['Heuristics produce candidates; synthetics and placeholders require context review.','Binary image pixels and compressed PDF streams require separate OCR review.','Only reachable refs are covered; unreachable/dangling objects, forks, caches and removed remote refs are not provable.','No credential is used to test validity; active status must be assessed by the account owner.']}
(OUT/'inventory.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:report[k] for k in ['commits_scanned','remote_main_commits','unique_blobs_scanned','file_versions_scanned','current_tracked_files','candidate_counts']}))
