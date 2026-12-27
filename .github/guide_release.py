"""Release a tested static build to its existing Cloudflare project only."""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

HOST = 'swordandbannerguide.com'
ROOT = Path('dist')
GUIDE = 'guides/'
PUBLIC = 'https://' + HOST


def check():
    required = ['index.html', GUIDE + 'index.html', 'player-guide/guide.js', 'player-guide/theme.css']
    for rel in required:
        path = ROOT / rel
        if not path.is_file() or path.is_symlink() or not path.stat().st_size:
            raise ValueError(rel)
    for rel in required[:2]:
        doc = (ROOT / rel).read_text()
        if '/player-guide/guide.js' not in doc or PUBLIC + '/' + rel[:-10] not in doc:
            raise ValueError('Missing guide or canonical URL on ' + rel)
    images = list((ROOT / 'player-guide/media').glob('*.webp'))
    if not images or not all(p.read_bytes()[8:12] == b'WEBP' for p in images):
        raise ValueError('Invalid image set')
    if any(p.is_symlink() for p in ROOT.rglob('*')):
        raise ValueError('Unexpected symlink in release')
    print(f'{HOST} guide and {len(images)} images checked.')


def api(endpoint):
    account = os.environ['CLOUDFLARE_ACCOUNT_ID']
    if not re.fullmatch('[a-fA-F0-9]{32}', account):
        raise ValueError('Check Cloudflare account settings')
    url = 'https://api.cloudflare.com/client/v4/accounts/' + account + '/' + endpoint
    req = urllib.request.Request(url, headers={'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN']})
    with urllib.request.urlopen(req, timeout=30) as resp:
        data = json.load(resp)
    if not data.get('success'):
        raise RuntimeError('Cloudflare did not confirm the target')
    return data['result']


def deploy():
    check()
    cli = str(Path(os.environ['RUNNER_TEMP']) / 'cf-cli/node_modules/.bin/wrangler')
    message = 'GitHub ' + os.environ['GITHUB_SHA'][:12]
    # The Pages API rejects a page size of 100. Only active domain bindings
    # from the Cloudflare project may identify the production target.
    matches = []
    seen = set()
    for page in range(1, 101):
        batch = api(f'pages/projects?page={page}&per_page=10')
        if not batch:
            break
        for entry in batch:
            if entry['name'] in seen:
                raise RuntimeError('Unstable project list. Retry the release.')
            seen.add(entry['name'])
            if HOST in (entry.get('domains') or []):
                domains = api('pages/projects/' + entry['name'] + '/domains')
                if any(d.get('name') == HOST and d.get('status') == 'active' for d in domains):
                    matches.append(entry)
        if len(batch) < 10:
            break
    else:
        raise RuntimeError('Read the complete Pages project list before deploying.')
    if len(matches) != 1 or matches[0].get('source'):
        raise RuntimeError('Confirm the existing direct-upload Pages project for ' + HOST)
    project = matches[0]
    if not project.get('production_branch'):
        raise RuntimeError('Check the Pages production branch')
    subprocess.run([cli, 'pages', 'deploy', str(ROOT), '--project-name', project['name'],
                    '--branch', project['production_branch'], '--commit-message', message], check=True)


def verify():
    js = (ROOT / 'player-guide/guide.js').read_bytes()
    expected = hashlib.sha256(js).digest()
    for attempt in range(8):
        try:
            with urllib.request.urlopen(PUBLIC + '/' + GUIDE, timeout=15) as page:
                doc = page.read().decode()
            with urllib.request.urlopen(PUBLIC + '/player-guide/guide.js', timeout=15) as script:
                match = hashlib.sha256(script.read()).digest() == expected
            if match and 'id="player-reference"' in doc and '/player-guide/media/' in doc:
                print('Public checks passed', PUBLIC + '/' + GUIDE)
                return
        except OSError:
            pass
        time.sleep(8)
    raise RuntimeError('Could not verify production content on ' + HOST)


if __name__ == '__main__':
    {'check': check, 'deploy': deploy, 'verify': verify}[sys.argv[1]]()
