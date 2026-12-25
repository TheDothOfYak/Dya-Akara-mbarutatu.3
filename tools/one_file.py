#!/usr/bin/env python3
# © 2026 Isaac Flake. All Rights Reserved.
"""Pack a page and every module it uses into one HTML file that plays anywhere, even with no internet.

    python3 tools/one_file.py pitches/eye/index.html out.html
"""
import base64, os, re, sys

page, out = sys.argv[1], sys.argv[2]
base = os.path.dirname(os.path.abspath(page))
html = open(page, encoding='utf8').read()
im = re.search(r'<script type="importmap">(.*?)</script>', html, re.S)
MAP = dict(re.findall(r'"([^"]+)":\s*"(\.[^"]+)"', im.group(1))) if im else {}
mods, order = {}, []
IMP = re.compile(r'''((?:^|[;\s}])(?:import|export)\s*(?:[\w$*{}\s,]+?\s*from\s*)?|(?:^|[^.\w])import\s*\(\s*)(['"])([^'"\n]+)\2''')


def find(spec, where):
    if spec.startswith('.'):
        return os.path.normpath(os.path.join(where, spec))
    for k, v in MAP.items():
        if spec == k or (k.endswith('/') and spec.startswith(k)):
            return os.path.normpath(os.path.join(base, v + spec[len(k):]))
    return None


def take(path):
    if path in mods:
        return mods[path][0]
    name = 'm%d' % len(mods)
    mods[path] = [name, '']
    src = open(path, encoding='utf8').read()

    def swap(m):
        p = find(m.group(3), os.path.dirname(path))
        return m.group(0) if not p or not os.path.isfile(p) else m.group(1) + m.group(2) + take(p) + m.group(2)
    src = src.replace('import.meta.url', 'document.baseURI')   # inside one file, a module has no address of its own
    mods[path][1] = src if path.endswith('.min.js') else IMP.sub(swap, src)
    return name


def script(m):
    src = re.search(r'src="([^"]+)"', m.group(1))
    if not src:
        return m.group(0)
    p = os.path.normpath(os.path.join(base, src.group(1)))
    if 'type="module"' in m.group(1):
        return '<script type="module">import "%s";</script>' % take(p)
    return '<script>' + open(p, encoding='utf8').read().replace('</script', '<\\/script') + '</script>'


html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>' + open(os.path.join(base, m.group(1)), encoding='utf8').read() + '</style>', html)
body = re.sub(r'<script([^>]*)></script>', script, html)
body = re.sub(r'<p class="links">.*?</p>', '', body, flags=re.S)
urls = ',\n'.join('"%s": "data:text/javascript;base64,%s"' % (n, base64.b64encode(s.encode()).decode()) for n, s in mods.values())
body = body.replace(im.group(0), '<script type="importmap">{ "imports": {\n' + urls + '\n} }</script>')
open(out, 'w', encoding='utf8').write(body)
print(out, len(mods), 'modules', round(os.path.getsize(out) / 1e6, 2), 'MB')
