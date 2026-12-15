"""Haal ruwe (niet-geconverteerde) bestanden op + ontbrekende assets.
Gebruik: python3 -I fetch.py <wget.log> <raw_dir>
"""
import re, sys, os, subprocess, urllib.parse
from concurrent.futures import ThreadPoolExecutor

LOG, RAW = sys.argv[1], sys.argv[2]
HOST = 'https://positiefwonen.nl'
EXCLUDE = re.compile(r'^/(financieelzekertest2?|gemeente-breda__trashed|home-250702|onboarding-energiebespaarklant-test|energielabel-bestellen-220714|login|wp-json|feed|comments|xmlrpc)(/|$)')
CA = '/root/.ccr/ca-bundle.crt'

def local_path(url):
    u = urllib.parse.urlsplit(url)
    p = urllib.parse.unquote(u.path)
    if p.endswith('/'): p += 'index.html'
    return os.path.join(RAW, p.lstrip('/'))

def fetch(url):
    dest = local_path(url)
    if os.path.exists(dest): return None
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    r = subprocess.run(['curl', '-sfL', '--cacert', CA, '-o', dest, url], capture_output=True)
    if r.returncode != 0:
        if os.path.exists(dest): os.remove(dest)
        return url
    return None

def is_page(path):
    return path.endswith('/') or path == ''

urls = set()
for line in open(LOG, encoding='utf-8', errors='replace'):
    m = re.search(r'URL:(https://positiefwonen\.nl/\S*) \[', line)
    if not m: continue
    u = m.group(1)
    sp = urllib.parse.urlsplit(u)
    if sp.query.startswith('p=') or sp.query.startswith('soortwoning'): continue
    if EXCLUDE.match(sp.path): continue
    urls.add(urllib.parse.urlunsplit(('https', 'positiefwonen.nl', sp.path or '/', '', '')))

# sitemap-pagina's altijd meenemen
for u in open(os.path.join(os.path.dirname(LOG), 'urls.txt')):
    u = u.strip()
    if u and not EXCLUDE.match(urllib.parse.urlsplit(u).path): urls.add(u)

def run(batch):
    with ThreadPoolExecutor(8) as ex:
        return [x for x in ex.map(fetch, sorted(batch)) if x]

failed = run(urls)
print('stap 1:', len(urls), 'urls, mislukt', len(failed))

# Ontbrekende assets (lazyload data-src/srcset, CSS url(), JSON-escaped) iteratief ophalen
ASSET_RE = re.compile(r'(?:https?:)?(?:\\?/){2}positiefwonen\.nl((?:\\?/)(?:wp-content|wp-includes)(?:\\?/)[^\s"\'()<>,\\]*(?:\\/[^\s"\'()<>,\\]*)*)')
REL_CSS_RE = re.compile(r'url\(\s*["\']?(?!data:|https?:|//|#)([^"\')]+)["\']?\s*\)')
seen = set(urls)
for rnd in range(4):
    new = set()
    for root, _, files in os.walk(RAW):
        for f in files:
            fp = os.path.join(root, f)
            if not re.search(r'\.(html|css|js|json)$', f): continue
            s = open(fp, encoding='utf-8', errors='replace').read()
            for m in ASSET_RE.finditer(s):
                p = m.group(1).replace('\\/', '/').split('?')[0].split('#')[0]
                p = re.sub(r'&(#0?38|amp);.*$', '', p)
                if p.endswith('/') or not re.search(r'\.[a-z0-9]{2,5}$', p, re.I): continue
                new.add(HOST + p)
            if f.endswith('.css'):
                rel_dir = '/' + os.path.relpath(root, RAW).replace(os.sep, '/') + '/'
                for m in REL_CSS_RE.finditer(s):
                    ref = m.group(1).split('?')[0].split('#')[0]
                    full = urllib.parse.urljoin(HOST + rel_dir, ref)
                    if full.startswith(HOST): new.add(full)
    new -= seen
    if not new: break
    seen |= new
    f2 = run(new)
    failed += f2
    print('ronde', rnd + 1, ':', len(new), 'assets, mislukt', len(f2))
open(os.path.join(RAW, '..', 'failed.txt'), 'w').write('\n'.join(failed))
