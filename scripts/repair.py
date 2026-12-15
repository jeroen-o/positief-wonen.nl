"""Vervang anti-bot-wachtpagina's in raw/ door de echte inhoud uit de wget-mirror,
met wget's (foutieve) linkconversie teruggedraaid naar absolute URL's.
Gebruik: python3 -I repair.py <mirror_dir> <wget.log> <raw_dir> <challenged.txt>
"""
import re, sys, os, shutil, posixpath, urllib.parse

MIR, LOG, RAW, CH = sys.argv[1:5]

# mirror-bestand -> echte URL
fmap = {}
for line in open(LOG, encoding='utf-8', errors='replace'):
    m = re.search(r'URL:(https://positiefwonen\.nl/\S*) \[[^\]]*\] -> "positiefwonen\.nl/([^"]+)"', line)
    if m:
        url, f = m.group(1), m.group(2)
        sp = urllib.parse.urlsplit(url)
        if sp.query.startswith('x') or sp.query.startswith('ver='):  # cache-buster
            url = urllib.parse.urlunsplit((sp.scheme, sp.netloc, sp.path, '', ''))
        fmap[f] = url

def find_in_mirror(rp):
    if os.path.isfile(os.path.join(MIR, rp)): return rp
    for cand in os.listdir(os.path.dirname(os.path.join(MIR, rp)) or '.') if os.path.isdir(os.path.dirname(os.path.join(MIR, rp))) else []:
        if cand.startswith(os.path.basename(rp) + '?'):
            return posixpath.join(posixpath.dirname(rp), cand)
    return None

ATTR_RE = re.compile(r'(?P<pre>(?:href|src|action|srcset|data-src|data-srcset|content)=(?:"|\')?|,\s+|url\(\s*["\']?)(?P<val>(?!https?:|//|#|data:|mailto:|tel:|javascript:)[^\s"\'<>(),]+)')

def unconvert(s, rp):
    base = posixpath.dirname(rp)
    def sub(m):
        val = m.group('val')
        frag = ''
        if '#' in val: val, frag = val.split('#', 1); frag = '#' + frag
        target = posixpath.normpath(posixpath.join(base, urllib.parse.unquote(val)))
        if target in fmap:
            return m.group('pre') + fmap[target] + frag
        if target.endswith('/index.html') or target == 'index.html':
            return m.group('pre') + 'https://positiefwonen.nl/' + target[:-len('index.html')] + frag
        return m.group(0)
    return ATTR_RE.sub(sub, s)

fixed, missing = 0, []
for rp in [l.strip() for l in open(CH) if l.strip()]:
    dst = os.path.join(RAW, rp)
    src_rp = find_in_mirror(rp)
    if not src_rp:
        os.remove(dst); missing.append(rp); continue
    src = os.path.join(MIR, src_rp)
    if rp.endswith(('.html', '.css', '.js')):
        s = open(src, encoding='utf-8', errors='replace').read()
        if 'One moment, please' in s:
            os.remove(dst); missing.append(rp); continue
        if rp.endswith(('.html', '.css')): s = unconvert(s, rp)
        open(dst, 'w', encoding='utf-8').write(s)
    else:
        shutil.copy2(src, dst)
    fixed += 1
print('hersteld', fixed, '| verwijderd (laadt van live site):', len(missing))
for m in missing: print('  ', m)
