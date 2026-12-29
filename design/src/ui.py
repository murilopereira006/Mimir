"""Mimir design kit. Screens are recorded as VectorCraft commands in artboard-local coordinates.

A screen is:  def fn(c): ...draw...; return height
A module defines:  TITLE = "..."; SCREENS = [("Name shown on the artboard", width, fn), ...]
Sizes: phone 390 wide (min height 844), tablet landscape 1280 (min 800), web 1440 (min 900).
Draw order = paint order. Anything drawn later sits on top.
"""
import json, os, re

# ---------- tokens (MuriMusic: packages/ui/src/tokens.css) ----------
BG = '#080808'; S1 = '#121212'; S2 = '#1c1c1c'; S3 = '#303030'; HOVER = '#252525'
TEXT = '#f4efe4'; MUTED = '#aaa69b'; EDGE = '#858585'; LINE = '#252525'
ACCENT = '#1ed760'; ON_ACCENT = '#080808'; BRAND = '#f2631f'
# edux.dev signature (brand manual): orange, verde mata, creme, folha
VERDE = '#1e3b2c'; CREME = '#f4efe4'; FOLHA = '#9dbf7e'; PESSEGO = '#fcd9c4'; DANGER = '#ff8080'; WARN = '#f59e0b'
# light / sepia (reader themes)
L_BG = '#f4efe4'; L_TEXT = '#1e3b2c'; L_MUTED = '#4a6357'; L_ACCENT = '#006935'; L_S2 = '#eae3d7'
SEPIA_BG = '#f1e4cc'; SEPIA_TEXT = '#33291c'; SEPIA_MUTED = '#62543f'
# post-it categories (plan v2). (dark fill, light fill, icon, label)
POSTIT = {
    'retomar':   ('#5a4a14', '#f6e3a1', 'rotate', 'Retomar'),
    'conversar': ('#274a2c', '#cfe6c9', 'chat', 'Conversar'),
    'pesquisar': ('#1f4460', '#c9dff2', 'search', 'Pesquisar'),
    'ideia':     ('#5c2c40', '#f3cfdb', 'bulb', 'Ideia'),
}
FONT = 'Instrument Sans'; SERIF = 'Noto Serif'
DISPLAY = 'Bricolage Grotesque'; MONO = 'Departure Mono'; PIXEL = 'Geist Pixel'
RADIUS = 12
# cover gradients, used as placeholder book art
COVERS = [('#1b5078', '#b04f74'), ('#7a2e12', '#f2a65a'), ('#0f3d3e', '#4fb89a'),
          ('#2a1b6b', '#8f7bff'), ('#5a1030', '#e0607e'), ('#3d3a12', '#c9b84a'),
          ('#102a52', '#4a90d9'), ('#3b1f12', '#b7794a')]

# ---------- icons: 24x24 stroke paths ----------
ICONS = {
    'home': 'M3 10.5 12 3l9 7.5V21H3z M9 21v-7h6v7',
    'library': 'M5 4v16 M9 4v16 M13 7v13 M16.5 6l4 14',
    'search': 'M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14 M16.2 16.2 21 21',
    'notebook': 'M6 3h13v18H6z M6 7H3 M6 12H3 M6 17H3 M10 8h5 M10 12h5',
    'postit': 'M4 4h16v10l-6 6H4z M20 14h-6v6',
    'user': 'M12 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8 M4 21c0-4 3.6-6 8-6s8 2 8 6',
    'users': 'M9 5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0-7 M2.5 20c0-3.5 3-5 6.5-5s6.5 1.5 6.5 5 M16 5.5a3.5 3.5 0 0 1 0 6.5 M18 15.5c2.3.6 3.5 2 3.5 4.5',
    'userplus': 'M9 4a4 4 0 1 1 0 8a4 4 0 1 1 0-8 M2 21c0-4 3-6 7-6s7 2 7 6 M19 8v6 M16 11h6',
    'back': 'M15 5l-7 7 7 7', 'next': 'M9 5l7 7-7 7', 'down': 'M5 9l7 7 7-7', 'up': 'M5 15l7-7 7 7',
    'close': 'M6 6l12 12 M18 6 6 18', 'plus': 'M12 5v14 M5 12h14', 'check': 'M4 12.5l5 5L20 6.5',
    'more': 'M5 12h.5 M12 12h.5 M18.5 12h.5',
    'filter': 'M4 6h16 M7 12h10 M10 18h4',
    'download': 'M12 4v11 M7 10l5 5 5-5 M4 20h16',
    'upload': 'M12 16V5 M7 10l5-5 5 5 M4 20h16',
    'heart': 'M12 20C6 16 3 12.6 3 9a4.5 4.5 0 0 1 9-1a4.5 4.5 0 0 1 9 1c0 3.6-3 7-9 11z',
    'bookmark': 'M6 3h12v18l-6-4-6 4z',
    'pencil': 'M4 20l1-4L16 5l3 3L8 19z M13.5 7.5l3 3',
    'comment': 'M4 5h16v11H9l-5 4z',
    'chat': 'M3 4h13v9H8l-5 4z M19 9h2v10l-4-3h-7v-1',
    'rotate': 'M4 12a8 8 0 1 0 2.5-5.8 M6 3v4h4',
    'bulb': 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9V15h7v-1.1A6 6 0 0 0 12 3z',
    'play': 'M8 5l11 7-11 7z', 'pause': 'M8 5v14 M16 5v14',
    'skipb': 'M18 5 8 12l10 7z M6 5v14', 'skipf': 'M6 5l10 7-10 7z M18 5v14',
    'headphones': 'M4 15v-3a8 8 0 0 1 16 0v3 M4 14h4v6H4z M16 14h4v6h-4z',
    'moon': 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
    'sun': 'M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5 19 19 M5 19l1.5-1.5 M17.5 6.5 19 5',
    'gauge': 'M4 18a9 9 0 1 1 16 0 M12 13l4-4',
    'clock': 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M12 7v5l3 2',
    'list': 'M8 6h12 M8 12h12 M8 18h12 M4 6h.5 M4 12h.5 M4 18h.5',
    'type': 'M4 7V5h11v2 M9.5 5v14 M7 19h5 M15 12v-1h6v1 M18 11v8',
    'settings': 'M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6 M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M5 19l2-2 M17 7l2-2',
    'server': 'M4 4h16v7H4z M4 13h16v7H4z M7 7.5h.5 M7 16.5h.5',
    'sync': 'M4 12a8 8 0 0 1 14-5.3 M18 3v4h-4 M20 12a8 8 0 0 1-14 5.3 M6 21v-4h4',
    'cloudoff': 'M3 3l18 18 M7 18h10 M6.5 9A5 5 0 0 0 7 18 M10 6a6 6 0 0 1 8 5a4 4 0 0 1 2 5',
    'lock': 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4',
    'globe': 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M3 12h18 M12 3c6 5 6 13 0 18 M12 3c-6 5-6 13 0 18',
    'share': 'M12 15V3 M8 7l4-4 4 4 M5 12v9h14v-9',
    'trash': 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14',
    'flame': 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-3 2-4 3-6c0 2 1 3 2 3c1-2 1-5 1-8z',
    'book': 'M12 6c-2-2-5-2-9-1v14c4-1 7-1 9 1c2-2 5-2 9-1V5c-4-1-7-1-9 1z M12 6v14',
    'target': 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M12 8a4 4 0 1 1 0 8a4 4 0 1 1 0-8',
    'undo': 'M9 7 4 12l5 5 M4 12h10a6 6 0 0 1 6 6',
    'eye': 'M2 12s4-7 10-7s10 7 10 7s-4 7-10 7s-10-7-10-7z M12 9a3 3 0 1 1 0 6a3 3 0 1 1 0-6',
    'info': 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M12 11v6 M12 7.5h.5',
    'alert': 'M12 3 2 20h20z M12 9v5 M12 17h.5',
    'file': 'M6 3h9l4 4v14H6z M15 3v4h4',
    'edit': 'M4 20h16 M6 16l10-11 3 3L9 19H6z',
}


def _scale_path(d, ox, oy, k):
    """Translate and scale an SVG path written with M L H V C S A Z (absolute or relative)."""
    import re
    toks = re.findall(r'[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)', d)
    out, cmd, args = [], None, []
    arity = {'m': 2, 'l': 2, 'h': 1, 'v': 1, 'c': 6, 's': 4, 'q': 4, 't': 2, 'a': 7, 'z': 0}

    def flush():
        if cmd is None:
            return
        n = arity[cmd.lower()]
        if n == 0:
            out.append(cmd)
            return
        for i in range(0, len(args), n):
            a = args[i:i + n]
            c = cmd
            if i and cmd.lower() == 'm':
                c = 'l' if cmd == 'm' else 'L'
            ab = c.isupper()
            if c.lower() == 'h':
                v = [a[0] * k + (ox if ab else 0)]
            elif c.lower() == 'v':
                v = [a[0] * k + (oy if ab else 0)]
            elif c.lower() == 'a':
                v = [a[0] * k, a[1] * k, a[2], int(a[3]), int(a[4]),
                     a[5] * k + (ox if ab else 0), a[6] * k + (oy if ab else 0)]
            else:
                v = [x * k + ((ox if j % 2 == 0 else oy) if ab else 0) for j, x in enumerate(a)]
            out.append(c + ' ' + ' '.join(f'{x:.2f}' for x in v))

    for t in toks:
        if t.isalpha():
            flush()
            cmd, args = t, []
        else:
            args.append(float(t))
    flush()
    return ' '.join(out)


class Canvas:
    def __init__(self, w):
        self.w = w
        self.ops = []  # (command, params) in local coords

    # --- primitives ---
    def _paint(self, fill, stroke, sw):
        if isinstance(fill, dict):
            self.ops.append(('paint.setFill', fill))
        else:
            self.ops.append(('paint.setFill', {'color': fill} if fill else {'none': True}))
        self.ops.append(('paint.setStroke', {'color': stroke} if stroke else {'none': True}))
        if stroke:
            self.ops.append(('stroke.set', {'weight': sw, 'cap': 'round', 'join': 'round'}))

    def rect(self, x, y, w, h, fill=S1, r=0, stroke=None, sw=1, opacity=None):
        p = {'x': x, 'y': y, 'width': max(w, 0.1), 'height': max(h, 0.1)}
        if r:
            p['radius'] = min(r, w / 2, h / 2)
        self.ops.append(('shape.rectangle', p))
        self._paint(fill, stroke, sw)
        if opacity is not None:
            self.ops.append(('object.setProps', {'opacity': opacity}))

    def circle(self, cx, cy, r, fill=S2, stroke=None, sw=1):
        self.ops.append(('shape.ellipse', {'x': cx - r, 'y': cy - r, 'width': 2 * r, 'height': 2 * r}))
        self._paint(fill, stroke, sw)

    def path(self, d, fill=None, stroke=None, sw=2, ox=0, oy=0, k=1):
        """SVG path data, scaled by k and moved to (ox, oy)."""
        self.ops.append(('path.create', {'d': _scale_path(d, ox, oy, k), '_local': True}))
        self._paint(fill, stroke, sw)

    def line(self, x1, y1, x2, y2, color=LINE, sw=1):
        self.path(f'M{x1} {y1}L{x2} {y2}', stroke=color, sw=sw)

    def gradient(self, c1, c2, angle=-55):
        return {'gradient': {'kind': 'linear', 'angle': angle,
                             'stops': [{'offset': 0, 'color': c1}, {'offset': 1, 'color': c2}]}}

    def text(self, x, y, s, size=14, color=TEXT, weight='Regular', font=FONT, align='left'):
        """Single line. y is the baseline. align center/right anchors on x."""
        if font == FONT:
            if re.fullmatch(r'[0-9][0-9.,%h ]{0,6}', s) and size >= 18:
                font, weight = PIXEL, 'Square'          # big numbers
            elif size >= 18 and weight in ('SemiBold', 'Bold'):
                font, weight = DISPLAY, 'Bold'          # titles
            elif size <= 13 and len(s) > 3 and s.isupper():
                font, weight = MONO, 'Regular'          # eyebrow labels
                color = BRAND if color == MUTED else color
        self.ops.append(('text.create', {'x': x, 'y': y, 'text': s, 'size': size, 'font': font,
                                         'style': weight, 'color': color, 'justify': align}))

    def para(self, x, y, w, h, s, size=14, color=TEXT, weight='Regular', font=FONT, leading=None):
        """Wrapped text in a box whose top-left is (x, y). Make h generous: overflow is hidden."""
        if weight == 'Bold' and font == FONT:
            weight = 'SemiBold'
        self.ops.append(('text.create', {'x': x, 'y': y, 'text': s, 'size': size, 'font': font, 'style': weight,
                                         'color': color, 'justify': 'left',
                                         'area': {'width': w, 'height': h, 'fit': 'none'}}))
        self.ops.append(('text.setStyle', {'leading': leading or round(size * 1.45, 1)}))

    def icon(self, name, x, y, size=24, color=TEXT, sw=1.8, fill=None):
        self.path(ICONS[name], fill=fill, stroke=color, sw=sw * size / 24, ox=x, oy=y, k=size / 24)

    # --- edux signature ---
    def pixel_x(self, x, y, size, color=BRAND):
        """The edux pixel x, 5x5 grid."""
        u = size / 5
        for i, j in ((0, 0), (4, 0), (1, 1), (3, 1), (2, 2), (1, 3), (3, 3), (0, 4), (4, 4)):
            self.rect(x + i * u, y + j * u, u, u, color)

    def edux(self, x, y, w):
        """The real edux wordmark (dark-background version), w wide."""
        with open(os.path.join(os.path.dirname(__file__), 'edux_wm.json')) as f:
            for d, fill in json.load(f):
                self.path(d, fill=fill, ox=x, oy=y, k=w / 280)

    def by_edux(self, cx, y, w=44):
        """'by edux' centred on cx, top at y."""
        h = w * 78.4 / 280
        self.text(cx - w / 2 - 5, y + h, 'by', 12, MUTED, font=MONO, align='right')
        self.edux(cx - w / 2 + 3, y, w)

    # --- components ---
    def status_bar(self, color=TEXT):
        self.text(20, 22, '09:41', 12, color, 'Medium')
        w = self.w
        self.rect(w - 44, 12, 22, 11, None, 3, color)
        self.rect(w - 42, 14, 14, 7, color, 1)
        self.circle(w - 58, 18, 4, color)

    def topbar(self, title, y=32, back=True, actions=(), color=TEXT):
        """56px app bar. actions = icon names, right aligned."""
        x = 16
        if back:
            self.icon('back', 14, y + 16, 24, color)
            x = 52
        self.text(x, y + 34, title, 18, color, 'SemiBold')
        for i, a in enumerate(reversed(actions)):
            self.icon(a, self.w - 40 - i * 40, y + 16, 22, color)
        return y + 56

    def title(self, y, s, sub=None, x=16):
        """Large page title (MuriMusic 'Início'). Returns next y."""
        self.text(x, y + 34, s, 30, TEXT, 'SemiBold')
        self.pixel_x(x + len(s) * 14.2 + 12, y + 14, 10)
        if sub:
            self.text(x, y + 56, sub, 13, MUTED)
            return y + 72
        return y + 52

    def section(self, x, y, s, more='Ver tudo', w=None):
        w = w or self.w - 2 * x
        self.text(x, y + 20, s, 19, TEXT, 'SemiBold')
        if more:
            self.text(x + w, y + 19, more, 13, MUTED, align='right')
        return y + 36

    def cover(self, x, y, w, h, i=0, title=None, r=6):
        c1, c2 = COVERS[i % len(COVERS)]
        self.rect(x, y, w, h, self.gradient(c1, c2), r)
        self.rect(x + w * 0.07, y, 1.5, h, '#ffffff', 0, opacity=18)
        if title and w >= 60:
            self.para(x + w * 0.14, y + h * 0.1, w * 0.78, h * 0.5, title, max(9, w * 0.11), '#ffffff', 'Bold')

    def book(self, x, y, w, i, title, author, progress=None):
        """Cover card with 2:3 art. Returns bottom y."""
        h = w * 1.5
        self.cover(x, y, w, h, i, title)
        if progress is not None:
            self.progress(x, y + h + 6, w, progress)
            y += 8
        self.text(x, y + h + 18, _cut(title, w, 13), 13, TEXT, 'Medium')
        self.text(x, y + h + 35, _cut(author, w, 12), 12, MUTED)
        return y + h + 42

    def progress(self, x, y, w, p, color=ACCENT, h=4):
        self.rect(x, y, w, h, S3, h / 2)
        if p > 0:
            self.rect(x, y, max(h, w * p), h, color, h / 2)

    def button(self, x, y, w, label, kind='primary', icon=None, h=48):
        """kind: primary (green pill), secondary (surface), outline, ghost, danger."""
        fill, fg, st = {'primary': (ACCENT, ON_ACCENT, None), 'secondary': (S2, TEXT, None),
                        'outline': (None, TEXT, EDGE), 'ghost': (None, MUTED, None),
                        'danger': (None, DANGER, DANGER)}[kind]
        self.rect(x, y, w, h, fill, h / 2, st)
        ty = y + h / 2 + 5
        if icon:
            half = len(label) * 14 * 0.28
            self.icon(icon, x + w / 2 - half - 14, y + h / 2 - 9, 18, fg)
            self.text(x + w / 2 + 12, ty, label, 14, fg, 'SemiBold', align='center')
        else:
            self.text(x + w / 2, ty, label, 14, fg, 'SemiBold', align='center')
        return y + h

    def chip(self, x, y, label, on=False, icon=None, h=32):
        """Returns right edge x."""
        w = len(label) * 7.4 + 26 + (20 if icon else 0)
        self.rect(x, y, w, h, TEXT if on else S2, h / 2)
        fg = BG if on else TEXT
        tx = x + 13
        if icon:
            self.icon(icon, x + 11, y + h / 2 - 8, 16, fg)
            tx = x + 32
        self.text(tx, y + h / 2 + 4.5, label, 13, fg, 'Medium')
        return x + w

    def field(self, x, y, w, label, value='', icon=None, h=48, hint=None, secret=False):
        """Labelled input. Returns next y."""
        if label:
            self.text(x, y + 13, label, 13, TEXT, 'Medium')
            y += 22
        self.rect(x, y, w, h, S2, 10, '#3a3a3a')
        tx = x + 14
        if icon:
            self.icon(icon, x + 12, y + h / 2 - 10, 20, MUTED)
            tx = x + 40
        shown = '••••••••••' if secret else value
        if shown:
            self.text(tx, y + h / 2 + 5, shown, 14, TEXT)
        elif hint:
            self.text(tx, y + h / 2 + 5, hint, 14, MUTED)
        return y + h + 14

    def row(self, x, y, w, title, sub=None, icon=None, right='next', h=60, color=TEXT):
        """List row. right = icon name, 'on'/'off' switch, plain string, or None. Returns next y."""
        tx = x
        if icon:
            self.icon(icon, x, y + h / 2 - 11, 22, MUTED if color == TEXT else color)
            tx = x + 36
        if sub:
            self.text(tx, y + h / 2 - 3, title, 14, color, 'Medium')
            self.text(tx, y + h / 2 + 16, sub, 12, MUTED)
        else:
            self.text(tx, y + h / 2 + 5, title, 14, color, 'Medium')
        if right in ('on', 'off'):
            self.switch(x + w - 40, y + h / 2 - 12, right == 'on')
        elif right in ICONS:
            self.icon(right, x + w - 20, y + h / 2 - 10, 20, MUTED)
        elif right:
            self.text(x + w, y + h / 2 + 5, right, 13, MUTED, align='right')
        return y + h

    def switch(self, x, y, on):
        self.rect(x, y, 40, 24, ACCENT if on else S3, 12)
        self.circle(x + (28 if on else 12), y + 12, 9, BG if on else TEXT)

    def slider(self, x, y, w, p, color=TEXT):
        self.progress(x, y - 2, w, p, color)
        self.circle(x + w * p, y, 7, color)

    def avatar(self, cx, cy, r, initials, i=0):
        c1, c2 = COVERS[i % len(COVERS)]
        self.circle(cx, cy, r, self.gradient(c1, c2))
        self.text(cx, cy + r * 0.3, initials, r * 0.8, '#ffffff', 'SemiBold', align='center')

    def card(self, x, y, w, h, fill=S1, stroke=None):
        self.rect(x, y, w, h, fill, RADIUS, stroke or ('#2a2a2a' if fill == S1 else None))

    def sheet(self, y, h, title=None):
        """Bottom sheet over a dimmed screen. Returns content y."""
        self.rect(0, 0, self.w, y + h, '#000000', 0, opacity=60)
        self.rect(0, y, self.w, h + 20, S1, 20)
        self.rect(self.w / 2 - 20, y + 10, 40, 4, S3, 2)
        if title:
            self.text(20, y + 46, title, 18, TEXT, 'SemiBold')
            return y + 66
        return y + 28

    def toast(self, y, msg, action=None):
        self.rect(16, y, self.w - 32, 48, S3, 10)
        self.text(32, y + 29, msg, 13, TEXT)
        if action:
            self.text(self.w - 32, y + 29, action, 13, ACCENT, 'SemiBold', align='right')

    def empty(self, y, icon, title, body, action=None):
        cx = self.w / 2
        self.circle(cx, y + 48, 48, S2)
        self.icon(icon, cx - 18, y + 30, 36, MUTED)
        self.text(cx, y + 132, title, 18, TEXT, 'SemiBold', align='center')
        lines = body.split('\n')
        for i, ln in enumerate(lines):
            self.text(cx, y + 158 + i * 20, ln, 13, MUTED, align='center')
        yy = y + 176 + len(lines) * 20
        if action:
            self.button(cx - 100, yy, 200, action)
            yy += 48
        return yy

    def mini_player(self, y, x=8, w=None, title='Torto Arado', sub='Capítulo 3 · narração local'):
        w = w or self.w - 2 * x
        self.rect(x, y, w, 64, S2, 10)
        self.cover(x + 8, y + 8, 34, 48, 1)
        self.text(x + 54, y + 28, title, 13, TEXT, 'Medium')
        self.text(x + 54, y + 46, sub, 12, MUTED)
        self.circle(x + w - 80, y + 32, 20, ACCENT)
        self.icon('pause', x + w - 90, y + 22, 20, ON_ACCENT, 2.4)
        self.icon('skipf', x + w - 42, y + 21, 22, TEXT)
        self.progress(x + 8, y + 60, w - 16, 0.35, TEXT, 2)

    def bottom_nav(self, h, active):
        """Phone navigation, flush with the bottom of an artboard of height h.
        active: inicio | biblioteca | caderno | postits | perfil"""
        items = [('inicio', 'home', 'Início'), ('biblioteca', 'library', 'Biblioteca'),
                 ('caderno', 'notebook', 'Caderno'), ('postits', 'postit', 'Post-its'), ('perfil', 'user', 'Perfil')]
        self.rect(0, h - 64, self.w, 64, BG)
        self.line(0, h - 64, self.w, h - 64)
        step = self.w / len(items)
        for i, (key, ic, label) in enumerate(items):
            cx = step * i + step / 2
            col = ACCENT if key == active else MUTED
            self.icon(ic, cx - 11, h - 54, 22, col, 2.4 if key == active else 1.8)
            self.text(cx, h - 14, label, 11, col, 'SemiBold' if key == active else 'Regular', align='center')

    def side_rail(self, h, active, w=224):
        """Tablet/web sidebar as MuriMusic: rounded panel at left. Content starts at x = w + 16."""
        self.rect(0, 0, self.w, h, BG)
        self.rect(w + 16, 8, self.w - w - 24, h - 16, S1, RADIUS)
        self.rect(8, 8, w, h - 16, S1, RADIUS)
        self.logo_mark(20, 24, 32)
        self.text(60, 47, 'Mimir', 18, TEXT, 'SemiBold')
        items = [('inicio', 'home', 'Início'), ('buscar', 'search', 'Buscar'), ('biblioteca', 'library', 'Biblioteca'),
                 ('caderno', 'notebook', 'Caderno'), ('postits', 'postit', 'Post-its'),
                 ('downloads', 'download', 'Downloads'), ('perfil', 'user', 'Perfil')]
        y = 72
        for key, ic, label in items:
            on = key == active
            if on:
                self.rect(20, y, w - 24, 44, S2, 8)
            col = ACCENT if on else MUTED
            self.icon(ic, 32, y + 10, 22, col)
            self.text(68, y + 27, label, 14, col, 'SemiBold' if on else 'Regular')
            y += 48
        self.icon('settings', 32, h - 56, 22, MUTED)
        self.text(68, h - 39, 'Configurações', 14, MUTED)
        self.by_edux(w - 36, h - 92)

    def logo_mark(self, x, y, size):
        """Small brand mark: the head of the icon, centred in a size x size box."""
        from s_0_marca import head_mark, HEAD_W  # s_0_marca imports this module
        head_mark(self, x + size * (1 - HEAD_W) / 2, y, size)


def _cut(s, w, size):
    n = max(3, int(w / (size * 0.55)))
    return s if len(s) <= n else s[:n - 1].rstrip() + '…'
