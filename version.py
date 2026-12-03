#!/usr/bin/env python3
"""Stamps every local .js/.css reference in public/ with ?v=<timestamp> so Cloudflare's
cache serves the new files right after a deploy. Run before csp.py on every publish."""
import re, time, pathlib
v = time.strftime('%Y%m%d%H%M')
root = pathlib.Path(__file__).with_name('public')
pat = re.compile(r'''((?:src|href)="(?!https?:|//|data:)[^"]+?\.(?:js|css)|from\s+'\.{1,2}/[^']+?\.js|import\(\s*'\.{1,2}/[^']+?\.js)(\?v=\w+)?''')
n = 0
for p in list(root.rglob('*.html')) + list(root.rglob('*.js')):
    s = p.read_text(); t = pat.sub(lambda m: m.group(1) + '?v=' + v, s)
    if t != s: p.write_text(t); n += 1
print('stamped', n, 'files with v=' + v)
