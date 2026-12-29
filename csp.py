#!/usr/bin/env python3
"""Run after editing any public/**/*.html: (re)writes the Content-Security-Policy and
referrer meta tags, hashing each page's inline <script> blocks."""
import re, hashlib, base64, pathlib
root = pathlib.Path(__file__).with_name('public')
for p in sorted(root.rglob('*.html')):
    s = p.read_text()
    hashes = ["'sha256-%s'" % base64.b64encode(hashlib.sha256(b.encode()).digest()).decode()
              for b in re.findall(r'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', s, re.S)]
    csp = ("default-src 'self'; script-src 'self' %s; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
           "font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://trueyxl.github.io/imani-site-content/; connect-src 'self' https://trueyxl.github.io/imani-site-content/ https://formsubmit.co https://script.google.com https://script.googleusercontent.com; "
           "form-action 'self' https://formsubmit.co; base-uri 'self'; object-src 'none'; frame-src 'self' https:; "
           "upgrade-insecure-requests") % ' '.join(hashes)
    if p.name == 'owner.html':  # Sign in with Google
        g = 'https://accounts.google.com/gsi/'
        csp = csp.replace("script-src 'self'", "script-src 'self' " + g + 'client').replace("style-src 'self'", "style-src 'self' " + g + 'style').replace("connect-src 'self'", "connect-src 'self' " + g)
    tags = ('<meta http-equiv="Content-Security-Policy" content="%s">\n'
            '<meta name="referrer" content="strict-origin-when-cross-origin">') % re.sub(' +', ' ', csp)
    s = re.sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n<meta name="referrer"[^>]*>', lambda m: tags, s)
    if 'http-equiv="Content-Security-Policy"' not in s:
        s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + tags, 1)
    p.write_text(s); print(p.relative_to(root), len(hashes), 'inline script(s)')
