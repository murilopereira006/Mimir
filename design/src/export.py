"""Exports the approved brand assets to ../export (SVG with outlined text + PNG).
usage: python3 export.py"""
import json, os, subprocess, tempfile
from ui import *
from s_0_marca import app_icon, head_mark, wordmark, HEAD_W, NIGHT

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'export')


def lockup(c, text, mark=BRAND, ink=NIGHT, tagline=False):
    head_mark(c, 20, 20, 200, mark, ink)
    wordmark(c, 210, 190, 190, text)
    if tagline:
        c.text(218, 256, 'LEIA · MARQUE · LEMBRE', 30, BRAND, font=MONO)


def stacked(c, text):
    head_mark(c, 200 - 240 * HEAD_W / 2, 10, 240)
    c.text(200, 370, 'mimir', 120, text, 'Bold', font=DISPLAY, align='center')


ASSETS = {
    'icon/mimir-icon': (1024, 1024, app_icon, (1024, 512, 192, 48)),
    'icon/mimir-icon-rounded': (1024, 1024, lambda c: app_icon(c, 230), (1024, 512)),
    'logo/mimir-logo-on-dark': (790, 240, lambda c: lockup(c, TEXT), (1580,)),
    'logo/mimir-logo-on-light': (790, 240, lambda c: lockup(c, L_TEXT), (1580,)),
    'logo/mimir-logo-tagline-on-dark': (820, 280, lambda c: lockup(c, TEXT, tagline=True), (1640,)),
    'logo/mimir-logo-white': (790, 240, lambda c: lockup(c, '#ffffff', '#ffffff', BRAND), (1580,)),
    'logo/mimir-logo-stacked-on-dark': (400, 400, lambda c: stacked(c, TEXT), (800,)),
    'logo/mimir-mark': (146, 200, lambda c: head_mark(c, 0, 0, 200), (292,)),
}


def run(*args):
    subprocess.run(['vectorcraft-cli', *args], check=True, capture_output=True, text=True)


with tempfile.TemporaryDirectory() as tmp:
    for name, (w, h, draw, widths) in ASSETS.items():
        c = Canvas(w)
        draw(c)
        cmds = os.path.join(tmp, 'cmds.json')
        doc = os.path.join(tmp, 'asset.vectorcraft')
        with open(cmds, 'w') as f:
            json.dump([{'command': n, 'params': {k: v for k, v in p.items() if k != '_local'}}
                       for n, p in c.ops], f)
        run('run', '--cmd', 'file.new', '--params', json.dumps({'width': w, 'height': h, 'units': 'Pixels'}),
            '--commands', cmds, '--export', doc)
        base = os.path.join(OUT, name)
        os.makedirs(os.path.dirname(base), exist_ok=True)
        run('convert', doc, base + '.svg', '--outline-text', '--replace-lossy')
        for px in widths:
            run('convert', doc, f'{base}-{px}.png', '--width', str(px), '--replace-lossy')
        print(name)
