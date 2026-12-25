# รวมตัวอักษรอังกฤษของ Inter กับไทยของ Anuphan (ชุดเดียวกับเว็บ) เป็นไฟล์เดียว เพราะ React Native เลือกฟอนต์สำรองตามภาษาเองไม่ได้
# ทั้งสองตัวเป็น SIL OFL 1.1 (assets/fonts/OFL.txt) · รัน: python tools/fonts.py <โฟลเดอร์ node_modules/@expo-google-fonts>
import sys, os, tempfile
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.ttLib.scaleUpem import scale_upem

src, out = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'assets', 'fonts')
LATIN = list(range(0x20, 0x250)) + list(range(0x2BB, 0x2DE)) + [0x300, 0x301, 0x302, 0x303, 0x308, 0x30C, 0x323] + list(range(0x1E00, 0x1F00)) + list(range(0x2000, 0x2070)) + list(range(0x2070, 0x20A0)) + [0x20AC, 0x20A9, 0x20AB] + list(range(0x2100, 0x2200)) + list(range(0x2190, 0x2200)) + list(range(0x2200, 0x2300)) + [0x25CF, 0x25CB, 0x25A0, 0x25A1, 0x2713, 0x2717, 0xFEFF, 0xFFFD] + list(range(0x370, 0x500))
THAI = list(range(0xE00, 0xE80)) + [0x25CC, 0x200B, 0x200C, 0x200D]

def cut(path, codes, feats):
    f = TTFont(path); o = subset.Options(); o.layout_features = feats; o.name_IDs = ['*']; o.notdef_outline = True; o.glyph_names = False; o.hinting = False; o.drop_tables += ['STAT', 'avar', 'fvar', 'gvar', 'HVAR', 'MVAR', 'DSIG', 'meta']
    s = subset.Subsetter(o); s.populate(unicodes=codes); s.subset(f); return f

def build(name, style, weight, latin, thai):
    a = cut(latin, LATIN, ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'calt', 'tnum']); b = cut(thai, THAI, ['kern', 'mark', 'mkmk', 'ccmp', 'locl', 'liga', 'rlig'])
    if b['head'].unitsPerEm != a['head'].unitsPerEm: scale_upem(b, a['head'].unitsPerEm)
    with tempfile.TemporaryDirectory() as d:
        pa, pb = d + '/a.ttf', d + '/b.ttf'; a.save(pa); b.save(pb); m = Merger().merge([pa, pb])
    base = TTFont(latin); hh, o2 = base['hhea'], base['OS/2']; th = TTFont(thai); k = a['head'].unitsPerEm / th['head'].unitsPerEm
    m['hhea'].ascent = max(hh.ascent, round(th['hhea'].ascent * k)); m['hhea'].descent = min(hh.descent, round(th['hhea'].descent * k)); m['hhea'].lineGap = 0
    m['OS/2'].usWinAscent = max(m['hhea'].ascent, o2.usWinAscent); m['OS/2'].usWinDescent = max(-m['hhea'].descent, o2.usWinDescent); m['OS/2'].sTypoAscender, m['OS/2'].sTypoDescender, m['OS/2'].sTypoLineGap = m['hhea'].ascent, m['hhea'].descent, 0; m['OS/2'].usWeightClass = weight
    fam = f'Kyber {name}'; n = m['name']; n.names = []
    for i, v in {1: f'{fam} {style}' if style not in ('Regular', 'Bold') else fam, 2: 'Bold' if style == 'Bold' else 'Regular', 3: f'{fam} {style} 1.0', 4: f'{fam} {style}', 5: 'Version 1.000', 6: f'Kyber{name}-{style}', 13: 'SIL Open Font License 1.1. Built from Inter, JetBrains Mono and Anuphan.', 14: 'https://openfontlicense.org'}.items():
        n.setName(v, i, 3, 1, 0x409); n.setName(v, i, 1, 0, 0)
    p = os.path.join(out, f'Kyber{name}-{style}.ttf'); m.save(p); print(os.path.basename(p), os.path.getsize(p) // 1024, 'KB', len(m.getBestCmap()), 'chars')

g = lambda fam, w: next(os.path.join(src, fam, w, f) for f in os.listdir(os.path.join(src, fam, w)) if f.endswith('.ttf'))
for style, w, d in [('Regular', 400, '400Regular'), ('Medium', 500, '500Medium'), ('SemiBold', 600, '600SemiBold'), ('Bold', 700, '700Bold')]: build('Sans', style, w, g('inter', d), g('anuphan', d))
build('Mono', 'Regular', 400, g('jetbrains-mono', '400Regular'), g('anuphan', '400Regular'))
