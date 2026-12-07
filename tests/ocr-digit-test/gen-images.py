#!/usr/bin/env python3
"""Generate OCR ground-truth test images mirroring TEST-REPORT-OCR-10.md files.
Ground truth is written to /tmp/ocr-fix/truth.json. Clean printed renders so
the eng-vs-hin+eng comparison isolates the LANGUAGE effect, not image quality.
Also emits site-preprocessed copies (grayscale + contrast 1.25 around 128,
exactly like app.js preprocessCanvas) since the live pipeline preprocesses
every image before recognition."""
import json
from PIL import Image, ImageDraw, ImageFont

OUT = '/tmp/ocr-fix'
EN = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
HI = '/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf'
# Devanagari needs a font with Latin glyphs too for mixed lines; Noto Sans
# Devanagari-Regular covers Latin as well.
FONT_EN = ImageFont.truetype(EN, 38)
FONT_HI = ImageFont.truetype(HI, 38)
FONT_SMALL = ImageFont.truetype(EN, 30)

def render(lines, font, path, width=1400):
    line_h = 62
    h = 60 + line_h * len(lines)
    img = Image.new('RGB', (width, h), 'white')
    d = ImageDraw.Draw(img)
    y = 30
    for text, f in lines:
        d.text((60, y), text, fill='black', font=f)
        y += line_h
    img.save(path)
    return path

def preprocess(src, dst):
    """Exactly app.js preprocessCanvas: grayscale 0.299/0.587/0.114, then
    v=(g-128)*1.25+128 clamped to 0..255."""
    img = Image.open(src).convert('RGB')
    px = img.load()
    w, h = img.size
    out = Image.new('RGB', (w, h), 'white')
    op = out.load()
    for yy in range(h):
        for xx in range(w):
            r, g, b = px[xx, yy]
            gv = 0.299 * r + 0.587 * g + 0.114 * b
            v = (gv - 128) * 1.25 + 128
            v = max(0, min(255, int(v)))
            op[xx, yy] = (v, v, v)
    out.save(dst)
    return dst

truth = {}

# 1. English invoice (mirrors T01 ground truth)
lines = [
    ('TOOLS KA PITARA - OCR TEST', FONT_EN),
    ('Invoice No: INV-2026-77881', FONT_EN),
    ('Date: 30/11/2026', FONT_EN),
    ('Item 1: 49 Seater Bus - Rs 11000', FONT_EN),
    ('Item 2: Water Bottle - Rs 1300', FONT_EN),
    ('Grand Total: Rs 12500', FONT_EN),
    ('Payment due: 01/12/2026', FONT_EN),
    ('Reference code: PITARA-EN-24680', FONT_EN),
    ('Phone: 98765 43210', FONT_EN),
    ('The quick brown fox jumps over the lazy dog.', FONT_EN),
]
render(lines, FONT_EN, f'{OUT}/inv-en.png')
truth['inv-en.png'] = ['INV-2026-77881', '30/11/2026', '11000', '1300', '12500',
                       '01/12/2026', 'PITARA-EN-24680', '98765 43210']

# 2. Hindi page (mirrors T04/T05 ground truth)
lines = [
    ('सब टूल्स, एक पिटारा', FONT_HI),
    ('कुल राशि: रुपये 12500', FONT_HI),
    ('दिनांक: 30/11/2026', FONT_HI),
    ('संदर्भ संख्या: PITARA-HI-13579', FONT_HI),
    ('यह एक परीक्षण पृष्ठ है', FONT_HI),
]
render(lines, FONT_HI, f'{OUT}/page-hi.png')
truth['page-hi.png'] = ['12500', '30/11/2026', 'PITARA-HI-13579']

# 3. Digits-focused sheet (mirrors T09 numbers)
lines = [
    ('12500 11000 1300 7500 30800', FONT_EN),
    ('30/11/2026 01/12/2026', FONT_EN),
    ('INV-2026-12345', FONT_EN),
    ('98765 43210', FONT_EN),
    ('10 20 30 and a total of 60', FONT_EN),
    ('PAGE 1 OF 3', FONT_EN),
]
render(lines, FONT_EN, f'{OUT}/digits.png')
truth['digits.png'] = ['12500', '11000', '1300', '7500', '30800', '30/11/2026',
                       '01/12/2026', 'INV-2026-12345', '98765 43210', '10', '60', 'PAGE 1']

for name in ['inv-en.png', 'page-hi.png', 'digits.png']:
    preprocess(f'{OUT}/{name}', f'{OUT}/{name.replace(".png", "-pre.png")}')
    truth[name.replace('.png', '-pre.png')] = truth[name]

with open(f'{OUT}/truth.json', 'w') as f:
    json.dump(truth, f, indent=1, ensure_ascii=False)
print('generated:', sorted(truth.keys()))
