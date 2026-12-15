"""Zet ruwe WordPress-export om naar statische, toegankelijke site.
Gebruik: python3 -I transform.py <raw_dir> <out_dir> <assets_dir>
"""
import re, sys, os, shutil, posixpath, urllib.parse

RAW, OUT, ASSETS = sys.argv[1:4]
HOST_RE = r'(?:https?:)?//(?:www\.)?positiefwonen\.nl'

def exists_local(p):
    """p = pad zonder query, beginnend met '/'. Geeft lokaal doelpad (relatief t.o.v. root) of None."""
    p = urllib.parse.unquote(p)
    if p == '' or p == '/': return 'index.html'
    if p.endswith('/'):
        cand = p.lstrip('/') + 'index.html'
    else:
        cand = p.lstrip('/')
        if not os.path.isfile(os.path.join(RAW, cand)) and os.path.isfile(os.path.join(RAW, cand, 'index.html')):
            cand = cand + '/index.html'
    return cand if os.path.isfile(os.path.join(RAW, cand)) else None

def rel(from_file, target):
    """Relatieve URL van bestand from_file (relatief t.o.v. root) naar target."""
    base = posixpath.dirname(from_file)
    if target.endswith('index.html'):
        d = posixpath.dirname(target)
        r = posixpath.relpath(d or '.', base or '.')
        r = './' if r == '.' else r + '/'
        return urllib.parse.quote(r)
    return urllib.parse.quote(posixpath.relpath(target, base or '.'))

def make_rewriter(from_file, escaped=False):
    def sub(m):
        path = m.group('path') or '/'
        query = m.group('query') or ''
        frag = m.group('frag') or ''
        p = path.replace('\\/', '/')
        tgt = exists_local(p)
        if not tgt:
            return m.group(0)
        is_page = tgt.endswith('index.html')
        r = rel(from_file, tgt)
        if not is_page:
            query = ''  # cache-busting queries vervallen; bestand staat zonder query
        out = r + query.replace('\\/', '/') + frag
        if escaped: out = out.replace('/', '\\/')
        return out
    return sub

URL_RE = re.compile(HOST_RE + r'(?P<path>/[^\s"\'<>()?#,\\]*)?(?P<query>\?[^\s"\'<>()#,\\]*)?(?P<frag>#[\w-]*)?')
URL_ESC_RE = re.compile(r'(?:https?:)?\\/\\/(?:www\.)?positiefwonen\.nl(?P<path>(?:\\/[^\s"\'<>()?#,\\]*)+)?(?P<query>\?[^\s"\'<>()#,\\]*)?(?P<frag>#[\w-]*)?')
ROOTREL_RE = re.compile(r'(?P<pre>(?:href|src|action|data-src|srcset|data-srcset|content)=["\']?|,\s*|url\(\s*["\']?)(?P<path>/(?!/)[^\s"\'<>()?#,\\]*)(?P<query>\?[^\s"\'<>()#,\\]*)?(?P<frag>#[\w-]*)?')

def rewrite_urls(s, from_file):
    s = URL_RE.sub(make_rewriter(from_file), s)
    s = URL_ESC_RE.sub(make_rewriter(from_file, True), s)
    rr = make_rewriter(from_file)
    s = ROOTREL_RE.sub(lambda m: m.group('pre') + rr(m), s)
    return s

def protect(s, patterns):
    store = []
    def keep(m):
        store.append(m.group(0)); return '\x00%d\x00' % (len(store) - 1)
    for p in patterns: s = re.sub(p, keep, s, flags=re.S | re.I)
    return s, store

def restore(s, store):
    return re.sub('\x00(\\d+)\x00', lambda m: store[int(m.group(1))], s)

def fix_img(tag):
    if 'data-src' not in tag and 'data-srcset' not in tag: return tag
    if re.search(r'\sdata-src=', tag):
        tag = re.sub(r'\ssrc=(?:"[^"]*"|\'[^\']*\'|data:[^\s>]*)', '', tag, count=1)
        tag = re.sub(r'\sdata-src=', ' src=', tag, count=1)
    tag = re.sub(r'\sdata-srcset=', ' srcset=', tag)
    tag = re.sub(r'\sdata-sizes=', ' sizes=', tag)
    tag = re.sub(r"(class=['\"][^'\"]*?)\s+lazy(?=[\s'\"])", r'\1', tag)
    if 'fetchpriority=high' not in tag and 'loading=' not in tag:
        tag = re.sub(r'^<(img|iframe)', r'<\1 loading=lazy', tag)
    return tag

HEAD_JUNK = [
    r'<link\s[^>]*rel=(?:"|\')?(?:alternate|pingback|EditURI|wlwmanifest|shortlink|https://api\.w\.org/)(?:"|\')?[^>]*>\s*',
    r'<link\s[^>]*href=[^>]*lazyload\.min\.js[^>]*>\s*',
]

def process_html(s, rp):
    depth_prefix = '../' * rp.count('/')
    # 1. Lazyload-afbeeldingen direct laden (native lazy loading)
    s = re.sub(r'<(?:img|iframe)\s[^>]*>', lambda m: fix_img(m.group(0)), s, flags=re.S)
    # 2. WordPress-specifieke head-links weg
    for p in HEAD_JUNK: s = re.sub(p, '', s, flags=re.S | re.I)
    # 3. Gravity Forms: ajax-iframe en inline submit-handlers weg (afhandeling via pw-enhance.js)
    s = re.sub(r'<iframe\s[^>]*name=["\']?gform_ajax_frame_\d+[^>]*>\s*</iframe>', '', s, flags=re.S)
    s = re.sub(r'(<(?:input|button)\s[^>]*?class=["\']?[^>]*?gform_(?:next_|previous_)?button[^>]*?)\s(?:onclick|onkeypress)=(?:"[^"]*"|\'[^\']*\')', r'\1', s, flags=re.S)
    s = re.sub(r'(<(?:input|button)\s[^>]*?class=["\']?[^>]*?gform_(?:next_|previous_)?button[^>]*?)\s(?:onclick|onkeypress)=(?:"[^"]*"|\'[^\']*\')', r'\1', s, flags=re.S)
    # 3b. Canonical/og:url altijd naar de echte URL van deze pagina
    real = 'https://positiefwonen.nl/' + (rp[:-len('index.html')] if rp.endswith('index.html') else rp)
    s = re.sub(r'<link\s[^>]*rel=["\']?canonical[^>]*>', '<link rel=canonical href="%s">' % real, s, count=1, flags=re.S)
    s = re.sub(r'(<meta\s[^>]*property=["\']?og:url["\']?\s+content=)(?:"[^"]*"|\S+?)(?=\s*/?>)', r'\g<1>"%s"' % real, s, count=1, flags=re.S)
    # 4. URL's omzetten (canonical, og:url en JSON-LD blijven naar het echte domein wijzen)
    s, store = protect(s, [r'<link\s[^>]*rel=["\']?canonical[^>]*>', r'<meta\s[^>]*property=["\']?og:url[^>]*>', r'<script[^>]*application/ld\+json[^>]*>.*?</script>'])
    s = rewrite_urls(s, rp)
    s = restore(s, store)
    # 5. Toegankelijkheid
    s = fix_colors(s)
    s = re.sub(r'(<meta\s[^>]*name=["\']?viewport["\']?[^>]*content=["\'])[^"\']*', r'\1width=device-width, initial-scale=1', s, count=1, flags=re.S)
    s = re.sub(r'(<body\b[^>]*>)', r'\1<a class=pw-skip-link href="#main">Direct naar de inhoud</a>', s, count=1, flags=re.S)
    s = s.replace('id=main role=main', 'id=main role=main tabindex=-1', 1)
    s = s.replace('</head>', '<link rel=stylesheet href="%sassets/pw-a11y.css">\n</head>' % depth_prefix, 1)
    s = s.replace('</body>', '<script src="%sassets/pw-enhance.js" defer></script>\n</body>' % depth_prefix, 1)
    return s

COLOR_MAP = [
    (re.compile(r'#3[cd]ae2b\b', re.I), '#2b7d1f'),
    (re.compile(r'rgba?\(\s*6[01]\s*,\s*174\s*,\s*43', re.I), lambda m: m.group(0).split('(')[0] + '(43,125,31'),
    (re.compile(r'#f18900\b', re.I), '#a15c00'),
    (re.compile(r'#ed7d31\b', re.I), '#b35210'),
    (re.compile(r'#ff0000\b|#f00\b(?![0-9a-f])', re.I), '#d10000'),
    (re.compile(r'rgba?\(\s*237\s*,\s*125\s*,\s*49\b', re.I), lambda m: m.group(0).split('(')[0] + '(179,82,16'),
    (re.compile(r'rgba?\(\s*241\s*,\s*137\s*,\s*0\b', re.I), lambda m: m.group(0).split('(')[0] + '(161,92,0'),
]
def fix_colors(s):
    # Merkkleuren naar toegankelijke varianten (contrast >= 4,5:1, WCAG 1.4.3)
    for rx, rep in COLOR_MAP: s = rx.sub(rep, s)
    return s

def process_css(s, rp):
    return fix_colors(rewrite_urls(s, rp))

if os.path.isdir(OUT):
    for name in os.listdir(OUT):
        if name in ('.git', 'README.md'): continue
        pth = os.path.join(OUT, name)
        shutil.rmtree(pth) if os.path.isdir(pth) else os.remove(pth)

count = {'html': 0, 'css': 0, 'other': 0}
for root, _, files in os.walk(RAW):
    for f in files:
        src = os.path.join(root, f)
        rp = os.path.relpath(src, RAW).replace(os.sep, '/')
        dst = os.path.join(OUT, rp)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if f.endswith('.html'):
            s = open(src, encoding='utf-8', errors='replace').read()
            open(dst, 'w', encoding='utf-8').write(process_html(s, rp)); count['html'] += 1
        elif f.endswith('.css'):
            s = open(src, encoding='utf-8', errors='replace').read()
            open(dst, 'w', encoding='utf-8').write(process_css(s, rp)); count['css'] += 1
        else:
            shutil.copy2(src, dst); count['other'] += 1

shutil.copytree(ASSETS, os.path.join(OUT, 'assets'), dirs_exist_ok=True)
shutil.copytree(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static'), OUT, dirs_exist_ok=True)
open(os.path.join(OUT, '.nojekyll'), 'w').close()
print(count)
