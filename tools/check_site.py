#!/usr/bin/env python3
"""Checks for the static site. Standard library only, so it runs anywhere.

Fails (exit 1) when a page loses what the site promises: working local links,
self-hosted fonts, a title and description, and a share image of the right size.
"""
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = [ROOT / 'index.html', ROOT / 'toto' / 'index.html', ROOT / 'dorothy' / 'index.html']
errors = []


def fail(where, msg):
    errors.append('%s: %s' % (where, msg))


def local(ref, base):
    """Return the file a local reference points to, or None when it is not local."""
    ref = ref.strip()
    if not ref or ref.startswith(('http:', 'https:', 'mailto:', '#', 'data:', 'javascript:', '//')):
        return None
    ref = ref.split('#')[0].split('?')[0]
    if not ref:
        return None
    target = (ROOT / ref.lstrip('/')) if ref.startswith('/') else (base.parent / ref)
    return target.resolve()


def refs_in_html(text):
    # not data-src, data-href and the like: those are not references
    for m in re.finditer(r'(?<![\w-])(?:href|src)="([^"]*)"', text):
        yield m.group(1)


def refs_in_css(text):
    for m in re.finditer(r'url\(\s*["\']?([^)"\']+)["\']?\s*\)', text):
        yield m.group(1)


def jpeg_size(path):
    data = path.read_bytes()
    i = 2
    while i < len(data):
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack('>HH', data[i + 5:i + 9])
            return w, h
        i += 2 + struct.unpack('>H', data[i + 2:i + 4])[0]
    return None


for page in PAGES:
    name = str(page.relative_to(ROOT))
    if not page.exists():
        fail(name, 'page is missing')
        continue
    html = page.read_text(encoding='utf-8')
    if not re.search(r'<html[^>]*\blang="', html):
        fail(name, 'the <html> element has no lang')
    if not re.search(r'<title>[^<]{5,}</title>', html):
        fail(name, 'no <title>')
    if not re.search(r'<meta name="description" content="[^"]{20,}"', html):
        fail(name, 'no meta description')
    if 'fonts.googleapis.com' in html or 'fonts.gstatic.com' in html:
        fail(name, 'Google Fonts is referenced; Geist is self-hosted')
    og = re.search(r'<meta property="og:image" content="([^"]+)"', html)
    if not og or not og.group(1).startswith('https://glinda.dev/'):
        fail(name, 'og:image is missing or not an absolute https://glinda.dev/ URL')
    for ref in refs_in_html(html):
        target = local(ref, page)
        if target is not None and not target.exists():
            fail(name, 'broken local reference: %s' % ref)
    # the stylesheets this page pulls in, and what they point to
    for ref in re.findall(r'<link[^>]+href="([^"]+\.css)"', html):
        css = local(ref, page)
        if css is None or not css.exists():
            continue
        seen = [css]
        while seen:
            sheet = seen.pop()
            text = sheet.read_text(encoding='utf-8')
            for ref2 in refs_in_css(text):
                t = local(ref2, sheet)
                if t is not None and not t.exists():
                    fail(str(sheet.relative_to(ROOT)), 'broken url(): %s' % ref2)
            for imp in re.findall(r'@import\s+url\(\s*["\']?([^)"\']+)', text):
                t = local(imp, sheet)
                if t is not None and t.exists() and t not in seen and t != sheet:
                    seen.append(t)

og_file = ROOT / 'og.jpg'
if not og_file.exists():
    fail('og.jpg', 'share image is missing')
else:
    size = jpeg_size(og_file)
    if size != (1200, 630):
        fail('og.jpg', 'expected 1200x630, found %s' % (size,))
    if og_file.stat().st_size > 300 * 1024:
        fail('og.jpg', 'larger than 300 KB; some apps skip the preview')
for icon in ('favicon.ico', 'icon-192.png', 'apple-touch-icon.png'):
    if not (ROOT / icon).exists():
        fail(icon, 'page icon is missing')
if not (ROOT / 'fonts' / 'OFL.txt').exists():
    fail('fonts/OFL.txt', 'the license for the self-hosted fonts must ship with them')
if not (ROOT / 'CNAME').exists():
    fail('CNAME', 'the custom domain file is missing')

if errors:
    print('site checks failed:')
    for e in errors:
        print(' -', e)
    sys.exit(1)
print('site checks passed: %d pages, share image, icons, fonts and local links are in place.' % len(PAGES))
