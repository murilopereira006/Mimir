from datetime import date

from PIL import ImageFont

from ui import *
from s_b_leitor import Flow, P, MORE, S_POST, S_PEN, SEL, TH, post_fill, tab, tw
from s_d_perfil import CARD_ITEMS, LIA_CARD, SEEN, card_rows, ME, LIA, grid, legend, total, days, longest, fmt, MES, ABR, TODAY, origin, qr
from s_e_config import tag

TITLE = 'H · Desktop (web)'

ICONS.update({
    'grid': 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
    'shield': 'M12 3l8 3v6c0 5-4 8-8 9c-4-1-8-4-8-9V6z',
    'copy': 'M9 9h11v11H9z M15 9V4H4v11h5',
    'mic': 'M9 4h6v9H9z M5 11c0 4 3 6 7 6s7-2 7-6 M12 17v4',
    'voice': 'M4 10v4 M8 6v12 M12 3v18 M16 7v10 M20 10v4',
    'drag': 'M9 6h.5 M9 12h.5 M9 18h.5 M14.5 6h.5 M14.5 12h.5 M14.5 18h.5',
    'drive': 'M4 6h16v12H4z M4 13h16 M7 15.5h.5',
    'logout': 'M10 4H4v16h6 M14 8l4 4-4 4 M8 12h10',
    'ban': 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M5.6 5.6 18.4 18.4',
    'calendar': 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
    'minus': 'M5 12h14',
    'cursor': 'M5 3l14 8-6 1.5-3 6z',
})

W = 1440
L, R = 264, 1412          # content edges inside the web shell
_UI = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf', 100)


def uw(s, size=13):
    """Approximate width of UI text."""
    return _UI.getlength(s) * size / 100 * 0.98


# ---------- shell ----------
def player_bar(c, y, listening=None):
    c.rect(0, y, W, 96, BG)
    c.line(8, y, 1432, y)
    c.cover(20, y + 26, 44, 56, 0)
    c.text(76, y + 48, 'Torto Arado', 13, TEXT, 'Medium')
    c.text(76, y + 67, listening or 'Capítulo 3 · narração local', 12, MUTED)
    c.icon('bookmark', 300, y + 42, 20, TEXT)
    c.icon('skipb', 648, y + 23, 22, TEXT)
    c.circle(720, y + 34, 22, ACCENT)
    c.icon('pause', 710, y + 24, 20, ON_ACCENT, 2.4)
    c.icon('skipf', 770, y + 23, 22, TEXT)
    c.text(490, y + 76, '6:12', 12, MUTED, align='right')
    c.slider(502, y + 72, 436, 0.38)
    c.text(950, y + 76, '16:20', 12, MUTED)
    c.icon('gauge', 1210, y + 38, 20, TEXT)
    c.text(1238, y + 53, '1,25×', 13, TEXT)
    c.icon('moon', 1296, y + 38, 20, TEXT)
    c.icon('list', 1346, y + 38, 20, TEXT)
    c.icon('pencil', 1396, y + 38, 20, TEXT)


def keycap(c, x, y, k, color=MUTED, edge=EDGE):
    """Keyboard hint, top-left at x, y. Returns right x."""
    w = max(22, uw(k, 11) + 12)
    c.rect(x, y, w, 20, None, 5, edge)
    c.text(x + w / 2, y + 14, k, 11, color, 'Medium', align='center')
    return x + w


def hints(c, x, y, items, color=MUTED, edge=EDGE):
    for k, lab in items:
        x = keycap(c, x, y, k, color, edge) + 6
        c.text(x, y + 14, lab, 12, color)
        x += uw(lab, 12) + 18
    return x


def searchbar(c, hint, value=None):
    c.rect(256 + 8, 20, 440, 44, S2, 22, TEXT if value else None, 1.5)
    c.icon('search', 278, 32, 20, TEXT if value else MUTED)
    if value:
        c.text(308, 47, value, 14, TEXT)
        c.line(309 + uw(value, 14), 33, 309 + uw(value, 14), 51, ACCENT, 1.5)
        c.icon('close', 668, 33, 18, MUTED)
    else:
        c.text(308, 47, hint, 14, MUTED)
        keycap(c, 668, 32, '/')


def top(c, hint='Buscar livros e anotações', value=None):
    searchbar(c, hint, value)
    tag(c, 1268, 47, 'Sincronizado', 'check', ACCENT)
    c.avatar(1394, 42, 18, 'M', 2)


def shell(c, key, h, hint='Buscar livros e anotações', value=None):
    c.side_rail(h - 96, key)
    if key == 'config':
        y = h - 96 - 68
        c.rect(20, y, 200, 44, S2, 8)
        c.icon('settings', 32, y + 12, 22, ACCENT)
        c.text(68, y + 29, 'Configurações', 14, ACCENT, 'SemiBold')
    player_bar(c, h - 96)
    top(c, hint, value)


def heading(c, s, sub=None, x=L, y=84):
    c.text(x, y + 34, s, 30, TEXT, 'SemiBold')
    f = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf', 300)
    c.pixel_x(x + f.getlength(s) / 10 + 10, y + 12, 10)
    if sub:
        c.text(x, y + 58, sub, 13, MUTED)


def h2(c, x, y, s, more=None, w=None, size=18):
    c.text(x, y + 19, s, size, TEXT, 'SemiBold')
    if more:
        c.text(x + w, y + 19, more, 13, MUTED, align='right')
    return y + 34


def btn(c, x, y, label, kind='primary', icon=None, w=None, h=44):
    w = w or int(uw(label, 14) * 1.05 + 40 + (26 if icon else 0))
    fill, fg, st = {'primary': (ACCENT, ON_ACCENT, None), 'secondary': (S2, TEXT, None),
                    'raised': (S3, TEXT, None), 'outline': (None, TEXT, EDGE),
                    'ghost': (None, MUTED, None), 'danger': (None, DANGER, DANGER),
                    'dark': (BG, TEXT, None)}[kind]
    c.rect(x, y, w, h, fill, h / 2, st)
    tl = uw(label, 14) * 1.04
    if icon:
        sx = x + (w - tl - 26) / 2
        c.icon(icon, sx, y + h / 2 - 9, 18, fg)
        c.text(sx + 26, y + h / 2 + 5, label, 14, fg, 'SemiBold')
    else:
        c.text(x + w / 2, y + h / 2 + 5, label, 14, fg, 'SemiBold', align='center')
    return x + w


def chip(c, x, y, label, on=False, icon=None, h=36):
    w = int(uw(label) * 1.04 + 28 + (22 if (icon or on) else 0))
    ic = icon or ('check' if on else None)
    c.rect(x, y, w, h, TEXT if on else S2, h / 2)
    fg = BG if on else TEXT
    tx = x + 14
    if ic:
        c.icon(ic, x + 12, y + h / 2 - 8, 16, fg)
        tx = x + 34
    c.text(tx, y + h / 2 + 4.5, label, 13, fg, 'Medium')
    return x + w + 8


def seg(c, x, y, opts, on, w, h=44):
    c.rect(x, y, w, h, S2, h / 2)
    step = (w - 8) / len(opts)
    for i, o in enumerate(opts):
        if i == on:
            c.rect(x + 4 + i * step, y + 4, step, h - 8, TEXT, (h - 8) / 2)
        c.text(x + 4 + step * (i + .5), y + h / 2 + 5, o, 13, BG if i == on else TEXT,
               'SemiBold' if i == on else 'Medium', align='center')


def checkbox(c, x, y, on):
    c.rect(x, y, 20, 20, ACCENT if on else None, 5, None if on else EDGE, 1.8)
    if on:
        c.icon('check', x + 3, y + 3, 14, ON_ACCENT, 3.2)


def radio(c, cx, cy, on):
    c.circle(cx, cy, 9, None, ACCENT if on else EDGE, 2)
    if on:
        c.circle(cx, cy, 4.5, ACCENT)


def menu(c, x, y, w, items, sel=None, row=44):
    """Popover menu: (icon, label, hint)."""
    h = len(items) * row + 12
    c.rect(x + 4, y + 8, w, h, '#000000', 12, opacity=45)
    c.rect(x, y, w, h, S2, 12, '#4a4a4a')
    for i, (ic, lab, hint) in enumerate(items):
        yy = y + 6 + i * row
        if i == sel:
            c.rect(x + 6, yy + 2, w - 12, row - 4, S3, 8)
        c.icon(ic, x + 18, yy + row / 2 - 9, 18, TEXT)
        c.text(x + 46, yy + row / 2 + 5, lab, 13, TEXT, 'Medium')
        if hint == 'on':
            c.icon('check', x + w - 34, yy + row / 2 - 8, 16, ACCENT, 2.6)
        elif hint:
            c.text(x + w - 18, yy + row / 2 + 5, hint, 11, MUTED, align='right')


def group(c, x, y, w, title, rows):
    """Settings card. rows = (title, sub, icon, right). Returns next y."""
    if title:
        y = h2(c, x, y, title, size=16) - 4
    hs = [56 if r[1] else 46 for r in rows]
    c.card(x, y, w, sum(hs) + 8, S2)
    yy = y + 4
    for i, (r, rh) in enumerate(zip(rows, hs)):
        t, sub, ic, right = r
        if i:
            c.line(x + 16, yy, x + w - 16, yy, S3)
        yy = c.row(x + 16, yy, w - 32, t, sub, ic, right, rh)
    return yy + 4 + 20


ALL = [('Torto Arado', 'Itamar Vieira Junior', .42, 0, True), ('Rápido e Devagar', 'Daniel Kahneman', .18, 1, True),
       ('Vidas Secas', 'Graciliano Ramos', 1, 2, True), ('Duna', 'Frank Herbert', .77, 3, True),
       ('Dom Casmurro', 'Machado de Assis', 0, 4, False), ('A Hora da Estrela', 'Clarice Lispector', 1, 5, False),
       ('Sapiens', 'Yuval Noah Harari', .05, 6, False), ('Ensaio sobre a Cegueira', 'José Saramago', 0, 7, False),
       ('Grande Sertão: Veredas', 'João Guimarães Rosa', .3, 0, False), ('Quarto de Despejo', 'Carolina Maria de Jesus', 1, 1, False),
       ('Capitães da Areia', 'Jorge Amado', 0, 2, False), ('O Cortiço', 'Aluísio Azevedo', 0, 3, False),
       ('1984', 'George Orwell', 1, 4, False), ('Fahrenheit 451', 'Ray Bradbury', 0, 5, False),
       ('O Hobbit', 'J. R. R. Tolkien', .6, 6, True), ('Frankenstein', 'Mary Shelley', 0, 7, False),
       ('Iracema', 'José de Alencar', 0, 0, False), ('Orgulho e Preconceito', 'Jane Austen', 1, 1, False)]


def cut(s, w, size=13):
    if uw(s, size) <= w:
        return s
    while uw(s + '…', size) > w:
        s = s[:-1]
    return s.rstrip() + '…'


# ---------- H01 ----------
def h01(c):
    h = 1190
    shell(c, 'biblioteca', h, 'Buscar na biblioteca')
    heading(c, 'Biblioteca', '48 livros · 4 baixados neste navegador')
    seg(c, 1192, 92, ['Grade', 'Tabela'], 0, 220)
    # filters
    fx, fw = L, 224
    c.card(fx, 164, fw, 880, S2)
    y = 182
    def fgroup(y, title, rows, radio_=False):
        c.text(fx + 16, y + 14, title, 13, MUTED, 'SemiBold')
        y += 24
        for lab, n, on in rows:
            (radio(c, fx + 26, y + 16, on) if radio_ else checkbox(c, fx + 16, y + 6, on))
            c.text(fx + 46, y + 21, lab, 13, TEXT, 'Medium' if on else 'Regular')
            c.text(fx + fw - 16, y + 21, n, 12, MUTED, align='right')
            y += 34
        return y + 14
    y = fgroup(y, 'Status', [('Todos', '48', True), ('Lendo', '5', False), ('Quero ler', '12', False),
                             ('Concluídos', '17', False), ('Abandonados', '2', False)], True)
    y = fgroup(y, 'Disponibilidade', [('Baixados', '4', False), ('Só no servidor', '44', False), ('Com narração', '7', False)])
    y = fgroup(y, 'Idioma', [('Português', '41', True), ('Inglês', '7', False)])
    y = fgroup(y, 'Gênero', [('Romance', '22', False), ('Ficção científica', '17', False), ('Não ficção', '9', False)])
    y = fgroup(y, 'Anotações', [('Com post-it pendente', '6', False), ('Com marcas', '19', False)])
    btn(c, fx + 16, y, 'Limpar filtros', 'outline', 'undo', fw - 32)
    # toolbar
    gx = 512
    x = chip(c, gx, 164, 'Português', True)
    c.icon('close', x - 4, 174, 16, MUTED)
    c.text(x + 24, 187, '41 de 48 livros', 13, MUTED)
    c.text(R - 26, 187, 'Ordenar: recentes primeiro', 13, TEXT, align='right')
    c.icon('down', R - 18, 174, 16, TEXT)
    cw, gap = 137, 15.6
    for n, (t, a, p, ci, down) in enumerate(ALL):
        bx, by = gx + (n % 6) * (cw + gap), 214 + (n // 6) * 274
        c.cover(bx, by, cw, 206, ci, t)
        if p:
            c.progress(bx, by + 212, cw, p)
        c.text(bx, by + 232, cut(t, cw), 13, TEXT, 'Medium')
        c.text(bx, by + 249, cut(a, cw, 12), 12, MUTED)
        state = 'Concluído' if p == 1 else f'{round(p * 100)}% lido' if p else 'Não iniciado'
        tag(c, bx, by + 265, state, 'download' if down else 'cloudoff')
        if n == 3:  # hover
            c.rect(bx, by, cw, 206, '#000000', 6, opacity=62)
            c.rect(bx - 3, by - 3, cw + 6, 212, None, 9, TEXT, 1.5)
            btn(c, bx + 14, by + 58, 'Ler', 'primary', 'book', cw - 28)
            btn(c, bx + 14, by + 108, 'Ouvir', 'dark', 'headphones', cw - 28)
            c.circle(bx + cw - 22, by + 22, 16, BG)
            c.icon('more', bx + cw - 32, by + 12, 20, TEXT, 3)
            c.icon('cursor', bx + 100, by + 130, 20, TEXT, 2, BG)
    c.text((gx + R) / 2, 1054, 'Role para carregar mais livros', 12, MUTED, align='center')
    x = hints(c, gx, 1062, [('Enter', 'abrir'), ('L', 'ler'), ('O', 'ouvir')])
    return h


# ---------- H02 ----------
def h02(c):
    h = 1180
    shell(c, 'biblioteca', h)
    c.icon('back', L, 88, 22, TEXT)
    c.text(L + 32, 104, 'Biblioteca', 14, MUTED, 'Medium')
    for i, ic in enumerate(['more', 'share', 'heart']):
        c.icon(ic, R - 24 - i * 48, 88, 22, TEXT, 3 if ic == 'more' else 1.8)
    # left
    c.cover(L, 136, 232, 348, 3)
    c.para(L + 30, 170, 190, 70, 'DUNA', 44, '#ffffff', 'Bold')
    btn(c, L, 504, 'Ler', 'primary', 'book', 232, 48)
    btn(c, L, 562, 'Ouvir', 'secondary', 'headphones', 232, 48)
    btn(c, L, 620, 'Baixar', 'outline', 'download', 232, 48)
    c.text(L, 708, 'Status', 14, TEXT, 'SemiBold')
    y = 722
    for lab, ic in [('Quero ler', 'bookmark'), ('Lendo', 'book'), ('Concluído', 'check'), ('Abandonado', 'close')]:
        on = lab == 'Lendo'
        c.rect(L, y, 232, 44, S2, 10, ACCENT if on else None, 1.5)
        c.icon(ic, L + 14, y + 13, 18, ACCENT if on else MUTED)
        c.text(L + 42, y + 27, lab, 13, TEXT, 'SemiBold' if on else 'Regular')
        if on:
            c.icon('check', L + 202, y + 13, 18, ACCENT, 2.6)
        y += 52
    # middle
    x, w = 528, 500
    c.text(x, 170, 'Duna', 38, TEXT, 'SemiBold')
    c.text(x, 198, 'Frank Herbert  ›', 15, TEXT)
    c.text(x, 222, 'Crônicas de Duna · livro 1 de 6  ›', 13, MUTED)
    c.card(x, 244, w, 86, S2)
    c.text(x + 18, 272, '42% lido', 15, TEXT, 'SemiBold')
    c.text(x + w - 18, 272, 'Capítulo 7 · há 1 h', 12, MUTED, align='right')
    c.progress(x + 18, 286, w - 36, .42)
    c.text(x + 18, 313, 'Cerca de 9 h restantes de leitura', 12, MUTED)
    y = h2(c, x, 354, 'Sobre')
    c.para(x, y - 4, w, 76, 'Num planeta deserto que guarda o recurso mais disputado do universo, um jovem herdeiro '
           'precisa sobreviver a uma traição que muda o destino da família.', 14, MUTED, leading=22)
    y = 472
    for k, v in [('Publicação original', '1965'), ('Idioma', 'Português'), ('Gênero', 'Ficção científica'),
                 ('Arquivo', 'EPUB · 2,4 MB'), ('Adicionado', '12 dez 2026'), ('Narração local', 'Disponível')]:
        c.text(x, y + 22, k, 13, MUTED)
        c.text(x + w, y + 22, v, 13, TEXT, align='right')
        c.line(x, y + 36, x + w, y + 36, S3)
        y += 37
    y = h2(c, x, y + 24, 'Suas anotações', 'Ver no Caderno', w)
    c.card(x, y, w, 120, S2)
    for i, (ic, n, lab) in enumerate([('pencil', '14', 'marcas de lápis'), ('postit', '5', 'post-its'), ('bookmark', '2', 'marcadores')]):
        cx = x + 24 + i * 164
        c.icon(ic, cx, y + 20, 20, TEXT)
        c.text(cx + 30, y + 38, n, 20, TEXT, 'SemiBold')
        c.text(cx, y + 62, lab, 12, MUTED)
    c.line(x + 16, y + 80, x + w - 16, y + 80, S3)
    tag(c, x + 24, y + 104, '2 post-its pendentes', 'clock', TEXT)
    tag(c, x + w - 110, y + 104, 'Só você vê', 'lock')
    # right
    rx, rw = 1060, R - 1060
    y = h2(c, rx, 148, 'Notas públicas de amigos')
    c.card(rx, y, rw, 116, S2)
    c.avatar(rx + 30, y + 30, 16, 'B', 6)
    c.text(rx + 56, y + 28, 'Beto', 13, TEXT, 'SemiBold')
    c.text(rx + 56, y + 45, 'capítulo 3', 11, MUTED)
    tag(c, rx + rw - 76, y + 30, 'Amigos', 'users')
    c.para(rx + 14, y + 58, rw - 28, 50, 'Vale reparar em como a água vira moeda e medida de respeito.', 13, TEXT, leading=20)
    y += 126
    c.card(rx, y, rw, 112, S2)
    c.avatar(rx + 30, y + 30, 16, 'L', 4)
    c.text(rx + 56, y + 28, 'Lia', 13, TEXT, 'SemiBold')
    c.text(rx + 56, y + 45, 'capítulo 9 · contém spoiler', 11, MUTED)
    btn(c, rx + 14, y + 56, 'Mostrar mesmo assim', 'raised', 'eye', rw - 28)
    y = h2(c, rx, y + 140, 'Nesta série', 'Ver série', rw)
    for n, (t, i, ic, st) in enumerate([('Duna', 3, 'book', 'Lendo · 42%'), ('Messias de Duna', 1, 'bookmark', 'Quero ler'),
                                        ('Filhos de Duna', 7, 'download', 'Baixado'),
                                        ('Imperador Deus de Duna', 4, 'cloudoff', 'Só no servidor')]):
        if n == 0:
            c.rect(rx, y, rw, 96, S2, 10)
        c.cover(rx + 10, y + 9, 52, 78, i)
        c.text(rx + 76, y + 34, cut(f'{n + 1}. {t}', rw - 90), 13, TEXT, 'Medium')
        tag(c, rx + 76, y + 62, st, ic)
        y += 102
    return h


# ---------- H03 ----------
def mark_text(c, x, y, s, term, size=14, weight='Medium'):
    """Text with the search term boxed."""
    k = s.lower().find(term)
    if k >= 0:
        c.rect(x + uw(s[:k], size) - 2, y - size, uw(s[k:k + len(term)], size) + 4, size + 6, '#5a4a14', 4)
    c.text(x, y, s, size, TEXT, weight)


def h03(c):
    h = 1000
    shell(c, 'buscar', h, value='machado')
    c.text(L, 110, 'Resultados para “machado”', 26, TEXT, 'SemiBold')
    c.text(L, 134, '9 livros, 1 autor, 1 coleção e 2 anotações · no servidor e neste navegador', 13, MUTED)
    x = L
    for i, lab in enumerate(['Tudo', 'Livros', 'Autores', 'Coleções', 'Anotações']):
        x = chip(c, x, 150, lab, i == 0)
    hints(c, 1070, 158, [('↑↓', 'navegar'), ('Enter', 'abrir'), ('Esc', 'limpar')])
    w = 700
    y = h2(c, L, 208, 'Livros', 'Ver os 9', w)
    books = [('Dom Casmurro', 4, 'check', 'Concluído', '1899'), ('Quincas Borba', 0, 'bookmark', 'Quero ler', '1891'),
             ('O Alienista', 3, 'download', 'Baixado', '1882'),
             ('Memórias Póstumas de Brás Cubas', 2, 'cloudoff', 'Só no servidor', '1881'),
             ('Helena', 1, 'cloudoff', 'Só no servidor', '1876'), ('Iaiá Garcia', 5, 'cloudoff', 'Só no servidor', '1878')]
    for n, (t, i, ic, st, yr) in enumerate(books):
        if n == 0:
            c.rect(L, y, w, 86, S2, 10, TEXT, 1.2)
            keycap(c, L + w - 98, y + 33, 'Enter', TEXT)
        c.cover(L + 12, y + 7, 48, 72, i)
        c.text(L + 76, y + 30, t, 15, TEXT, 'Medium')
        mark_text(c, L + 76, y + 50, f'Machado de Assis · {yr}', 'machado', 12, 'Regular')
        tag(c, L + 76, y + 72, st, ic)
        c.icon('more', L + w - 38, y + 33, 20, MUTED, 3)
        y += 92
    rx, rw = 992, R - 992
    y = h2(c, rx, 208, 'Autores')
    c.card(rx, y, rw, 76, S2)
    c.avatar(rx + 40, y + 38, 24, 'MA', 5)
    mark_text(c, rx + 76, y + 34, 'Machado de Assis', 'machado')
    c.text(rx + 76, y + 55, 'Autor · 9 livros na biblioteca', 12, MUTED)
    c.icon('next', rx + rw - 34, y + 28, 20, MUTED)
    y = h2(c, rx, y + 100, 'Coleções')
    c.card(rx, y, rw, 92, S2)
    for k, i in enumerate([5, 0, 7, 2]):
        c.cover(rx + 14 + (k % 2) * 32, y + 14 + (k // 2) * 32, 30, 30, i, None, 4)
    c.text(rx + 92, y + 40, 'Clássicos brasileiros', 14, TEXT, 'Medium')
    c.text(rx + 92, y + 61, '8 livros · 4 de Machado', 12, MUTED)
    c.icon('next', rx + rw - 34, y + 36, 20, MUTED)
    y = h2(c, rx, y + 116, 'Nas suas anotações')
    for ic, where, body in [('pencil', 'Lápis em Dom Casmurro · cap. 12', 'Comparar este narrador de Machado com o do conto lido na semana passada.'),
                            ('postit', 'Post-it Conversar em Quincas Borba · cap. 4', 'Perguntar à Marina qual Machado ela indica depois deste.')]:
        c.card(rx, y, rw, 122, S2)
        c.icon(ic, rx + 14, y + 14, 16, TEXT)
        c.text(rx + 38, y + 27, where, 12, MUTED)
        c.para(rx + 14, y + 42, rw - 28, 46, body, 13, TEXT, leading=20)
        tag(c, rx + 14, y + 108, 'Só você vê', 'lock')
        y += 132
    return h


# ---------- H04 ----------
def mosaic(c, x, y, s, idx):
    for k, i in enumerate(idx):
        c.cover(x + (k % 2) * s / 2, y + (k // 2) * s / 2, s / 2 - 1, s / 2 - 1, i, None, 3)


def h04(c):
    h = 1020
    shell(c, 'biblioteca', h)
    heading(c, 'Coleções e séries')
    lw = 320
    c.card(L, 152, lw, 744, S2)
    seg(c, L + 14, 166, ['Coleções', 'Séries'], 1, lw - 28)
    y = 226
    for n, (t, s, idx) in enumerate([('Crônicas de Duna', '5 de 6 na biblioteca', [3, 1, 7, 4]),
                                     ('O Senhor dos Anéis', '3 de 3 na biblioteca', [6, 0, 2, 5]),
                                     ('Fundação', '3 de 7 na biblioteca', [0, 4, 6, 1]),
                                     ('O Tempo e o Vento', '3 de 3 na biblioteca', [2, 7, 5, 3]),
                                     ('Terramar', '2 de 6 na biblioteca', [5, 6, 1, 0])]):
        if n == 0:
            c.rect(L + 8, y, lw - 16, 76, S3, 10)
            c.rect(L + 8, y + 16, 4, 44, ACCENT, 2)
        mosaic(c, L + 22, y + 12, 52, idx)
        c.text(L + 88, y + 34, t, 14, TEXT, 'SemiBold' if n == 0 else 'Medium')
        c.text(L + 88, y + 55, s, 12, MUTED)
        y += 82
    c.line(L + 14, y + 8, L + lw - 14, y + 8, S3)
    c.text(L + 16, y + 36, 'Coleções recentes', 13, MUTED, 'SemiBold')
    y += 48
    for t, s, idx, ic in [('Clássicos brasileiros', 'Só você · 8 livros', [5, 0, 7, 2], 'lock'),
                          ('Clube de janeiro', 'Com amigos · 3 livros', [0, 4, 6, 1], 'users')]:
        mosaic(c, L + 22, y + 8, 52, idx)
        c.text(L + 88, y + 30, t, 14, TEXT, 'Medium')
        tag(c, L + 88, y + 52, s, ic)
        y += 72
    btn(c, L + 14, 836, 'Nova coleção', 'outline', 'plus', lw - 28)
    x = 612
    c.text(x, 186, 'Crônicas de Duna', 30, TEXT, 'SemiBold')
    c.text(x, 212, 'Frank Herbert  ›', 14, TEXT)
    c.text(x, 236, '6 livros · 5 na biblioteca · 0 concluídos · ordem de leitura', 13, MUTED)
    ex = btn(c, x, 252, 'Continuar: Duna, cap. 7', 'primary', 'book')
    ex = btn(c, ex + 10, 252, 'Baixar os 5', 'secondary', 'download')
    btn(c, ex + 10, 252, 'Editar série', 'outline', 'edit')
    y = 320
    for n, (t, yr, i, ic, st, p) in enumerate([
            ('Duna', '1965 · cerca de 9 h restantes', 3, 'book', 'Lendo · 42%', .42),
            ('Messias de Duna', '1969 · cerca de 6 h', 1, 'bookmark', 'Quero ler', None),
            ('Filhos de Duna', '1976 · cerca de 11 h', 7, 'download', 'Baixado', None),
            ('Imperador Deus de Duna', '1981 · cerca de 12 h', 4, 'cloudoff', 'Só no servidor', None),
            ('Hereges de Duna', '1984 · cerca de 13 h', 0, 'cloudoff', 'Só no servidor', None),
            ('As Herdeiras de Duna', '1985', None, 'info', 'Não está na biblioteca', None)]):
        c.card(x, y, R - x, 88, S2)
        c.text(x + 26, y + 50, str(n + 1), 18, MUTED, 'SemiBold', align='center')
        if i is None:
            c.rect(x + 52, y + 8, 48, 72, None, 4, EDGE)
            c.icon('book', x + 66, y + 34, 20, MUTED)
        else:
            c.cover(x + 52, y + 8, 48, 72, i)
        c.text(x + 118, y + 38, t, 15, TEXT if i is not None else MUTED, 'Medium')
        c.text(x + 118, y + 60, yr, 12, MUTED)
        tag(c, x + 420, y + 49, st, ic, TEXT if i is not None else MUTED)
        if p:
            c.progress(x + 420, y + 62, 180, p)
        if i is None:
            btn(c, R - 190, y + 22, 'Importar EPUB', 'outline', 'upload', 172)
        else:
            c.icon('more', R - 40, y + 34, 20, MUTED, 3)
        y += 96
    return h


# ---------- H05 ----------
def h05(c):
    h = 1060
    shell(c, 'downloads', h)
    heading(c, 'Downloads', '1,8 GB usados pelo Mimir neste navegador · 24 GB livres')
    lw = 540
    y = h2(c, L, 164, 'Baixando')
    c.card(L, y, lw, 104, S2)
    c.cover(L + 14, y + 16, 48, 72, 1)
    c.text(L + 76, y + 34, 'Rápido e Devagar', 14, TEXT, 'Medium')
    c.text(L + 76, y + 54, 'Livro e narração · 63% · 148 de 235 MB', 12, MUTED)
    c.progress(L + 76, y + 70, 326, .63)
    btn(c, L + lw - 124, y + 30, 'Cancelar', 'outline', 'close', 112)
    y += 112
    c.card(L, y, lw, 68, S2)
    c.icon('clock', L + 28, y + 23, 22, MUTED)
    c.text(L + 76, y + 30, 'Sapiens', 14, TEXT, 'Medium')
    c.text(L + 76, y + 50, 'Na fila · 3,1 MB', 12, MUTED)
    btn(c, L + lw - 124, y + 12, 'Cancelar', 'outline', 'close', 112)
    y += 76
    c.card(L, y, lw, 68, S2, DANGER)
    c.icon('alert', L + 28, y + 23, 22, DANGER)
    c.text(L + 76, y + 30, 'Vidas Secas', 14, TEXT, 'Medium')
    c.text(L + 76, y + 50, 'Falhou: a conexão caiu aos 40%', 12, MUTED)
    btn(c, L + lw - 164, y + 12, 'Tentar de novo', 'outline', 'rotate', 152)
    y = h2(c, L, y + 96, 'Neste navegador', 'Maiores primeiro', lw)
    for t, s, i in [('Duna', 'Livro e narração · 1,1 GB', 3), ('Torto Arado', 'Livro e narração · 412 MB', 0),
                    ('O Hobbit', 'Livro e narração · 290 MB', 6), ('O Alienista', 'Só o livro · 0,4 MB', 2)]:
        c.cover(L, y + 8, 36, 54, i)
        c.text(L + 52, y + 30, t, 14, TEXT, 'Medium')
        c.text(L + 52, y + 50, s, 12, MUTED)
        c.icon('trash', L + lw - 34, y + 24, 22, MUTED)
        y += 68
    tag(c, L, y + 26, 'Remover um download não apaga progresso nem anotações.', 'info')
    # import
    x = 832
    w = R - x
    y = h2(c, x, 164, 'Importar EPUB · com ou sem servidor')
    c.rect(x, y, w, 260, '#10261a', 16)
    for k in range(int((w - 24) / 20)):
        for yy in (y, y + 260):
            c.line(x + 14 + k * 20, yy, x + 24 + k * 20, yy, ACCENT, 2)
    for k in range(11):
        for xx in (x, x + w):
            c.line(xx, y + 18 + k * 21, xx, y + 28 + k * 21, ACCENT, 2)
    mid = x + w / 2
    c.icon('upload', mid - 22, y + 36, 44, ACCENT, 2)
    c.text(mid, y + 116, 'Solte para importar 2 arquivos', 20, TEXT, 'SemiBold', align='center')
    c.text(mid, y + 140, 'Somente EPUB sem DRM · o original não é alterado', 13, MUTED, align='center')
    btn(c, mid - 196, y + 164, 'Escolher arquivos', 'secondary', 'file', 188)
    btn(c, mid + 8, y + 164, 'Escolher pasta', 'secondary', 'library', 188)
    hints(c, mid - 76, y + 222, [('Ctrl+O', 'abrir arquivos')])
    # dragged ghost
    gx, gy = x + w - 188, y + 30
    c.rect(gx + 5, gy + 8, 172, 62, '#000000', 10, opacity=55)
    c.rect(gx, gy, 172, 62, S3, 10, EDGE)
    c.icon('file', gx + 12, gy + 19, 24, TEXT)
    c.text(gx + 44, gy + 28, 'iracema.epub', 12, TEXT, 'Medium')
    c.text(gx + 44, gy + 47, 'e mais 1 arquivo', 11, MUTED)
    c.icon('cursor', gx - 8, gy - 12, 22, TEXT, 2, BG)
    y += 284
    y = h2(c, x, y, '3 arquivos já recebidos', size=16)

    def item(y, hh, name, stroke=None):
        c.card(x, y, w, hh, S2, stroke)
        c.text(x + 56, y + 28, name, 14, TEXT, 'Medium')

    item(y, 66, 'o-alienista.epub')
    c.circle(x + 30, y + 33, 12, ACCENT)
    c.icon('check', x + 22, y + 25, 16, ON_ACCENT, 3)
    c.text(x + 56, y + 49, 'Importado · O Alienista', 12, MUTED)
    c.text(x + w - 18, y + 38, 'Abrir', 13, ACCENT, 'SemiBold', align='right')
    y += 74
    item(y, 76, 'vidas-secas.epub')
    c.icon('sync', x + 19, y + 24, 22, TEXT)
    c.text(x + 56, y + 49, 'Lendo capa e metadados…', 12, MUTED)
    c.progress(x + 56, y + 60, w - 110, .6)
    c.icon('close', x + w - 34, y + 24, 20, MUTED)
    y += 84
    item(y, 86, 'livro-loja.epub', DANGER)
    c.icon('lock', x + 19, y + 18, 22, DANGER)
    c.text(x + 56, y + 49, 'Recusado: protegido por DRM', 12, DANGER, 'SemiBold')
    c.text(x + 56, y + 70, 'O Mimir não abre nem remove DRM. Use uma cópia sem proteção.', 12, MUTED)
    y += 104
    c.text(x, y + 17, 'Enviar também ao servidor', 14, TEXT, 'Medium')
    c.text(x, y + 36, 'Opcional, se houver um conectado', 12, MUTED)
    c.switch(x + w - 40, y + 12, False)
    return h


# ---------- reader ----------
RX, RSIZE, RLH = 0, 20, 34


def reader_bar(c, w, th, x0=0, active=None, sub='Parte II · Capítulo 3'):
    """Top toolbar of the web reader over [x0, x0+w]."""
    c.icon('back', x0 + 24, 22, 22, th['text'])
    c.text(x0 + 58, 30, 'Torto Arado', 14, th['text'], 'SemiBold')
    c.text(x0 + 58, 48, sub, 12, th['muted'])
    xs = {}
    x = x0 + w - 56
    for key, ic, lab in reversed([('indice', 'list', 'Sumário'), ('busca', 'search', 'Buscar'), ('aparencia', 'type', 'Aparência'),
                                  ('ouvir', 'headphones', 'Ouvir'), ('marcador', 'bookmark', 'Marcador'),
                                  ('notas', 'notebook', 'Anotações')]):
        xs[key] = x
        if key == active or (active and key in active):
            c.rect(x, 12, 44, 44, th['line'] if th['post'] else S3, 8)
            c.icon(ic, x + 11, 23, 22, th['acc'], 2.3)
        else:
            c.icon(ic, x + 11, 23, 22, th['text'])
        x -= 48
    c.line(x0, 68, x0 + w, 68, th['line'])
    return xs


def reader_foot(c, x0, w, th, h=900, keys=True):
    cx = x0 + w / 2
    c.progress(cx - 320, h - 66, 640, .42, th['muted'])
    c.text(cx - 320, h - 40, '42% do livro · página 111 de 264', 12, th['muted'])
    c.text(cx + 320, h - 40, '8 min no capítulo', 12, th['muted'], align='right')
    if keys:
        items = [('← →', 'virar página'), ('S', 'sumário'), ('A', 'anotações')]
        hints(c, cx - 170, h - 28, items, th['muted'], th['muted'])


def flow_at(x, paras, w=640, y=124, maxy=800):
    return Flow(x, y, w, paras, size=RSIZE, lh=RLH, indent=28, gap=8, maxy=maxy)


def margin_tab(c, x, y, cat, th):
    """Post-it tab in the margin, right of the column."""
    c.rect(x, y, 34, 44, post_fill(cat, th), 8)
    c.rect(x + 26, y, 8, 44, post_fill(cat, th))
    c.icon(POSTIT[cat][2], x + 8, y + 13, 18, '#121212' if th['post'] else '#ffffff')


def h06(c):
    th = TH['escuro']
    c.rect(0, 0, W, 900, th['bg'])
    # index panel
    c.rect(8, 8, 296, 884, S1, RADIUS, '#2a2a2a')
    c.text(28, 46, 'Sumário', 20, TEXT, 'SemiBold')
    c.icon('close', 268, 28, 22, TEXT)
    seg(c, 20, 64, ['Capítulos', 'Marcadores'], 0, 272)
    y = 126
    for name, chs in [('Parte I · Fio de corte', [(1, '2 marcas'), (2, ''), (3, ''), (4, ''), (5, '')]),
                      ('Parte II · Torto arado', [(1, '3 marcas'), (2, ''), (3, 'here'), (4, ''), (5, '')]),
                      ('Parte III · Rio de sangue', [(1, ''), (2, ''), (3, '')])]:
        c.text(28, y + 22, name, 14, TEXT, 'SemiBold')
        y += 34
        for n, extra in chs:
            if extra == 'here':
                c.rect(16, y, 280, 52, S2, 8)
                c.rect(16, y + 10, 4, 32, ACCENT, 2)
                c.text(36, y + 22, f'Capítulo {n}', 13, ACCENT, 'SemiBold')
                c.text(36, y + 41, 'Você está aqui', 11, MUTED)
                y += 56
            else:
                c.text(36, y + 25, f'Capítulo {n}', 13, TEXT)
                if extra:
                    c.text(284, y + 25, extra, 11, MUTED, align='right')
                y += 40
        y += 10
    x0, w = 312, W - 312
    reader_bar(c, w, th, x0, 'indice')
    f = flow_at(x0 + (w - 640) / 2, P + MORE[:2])
    f.fill(c, S_POST, post_fill('retomar', th))
    f.draw(c, th['text'])
    f.under(c, S_PEN, th['muted'])
    margin_tab(c, f.x + 668, f.rects(S_POST)[0][1] - 26, 'retomar', th)
    for cx, ic in ((x0 + 40, 'back'), (W - 68, 'next')):
        c.circle(cx + 14, 440, 24, S2)
        c.icon(ic, cx + 2, 428, 24, TEXT)
    reader_foot(c, x0, w, th)
    return 900


def h07(c):
    th = TH['escuro']
    c.rect(0, 0, W, 900, th['bg'])
    reader_bar(c, W, th)
    f = flow_at(400, P + MORE[:2])
    f.fill(c, S_POST, post_fill('retomar', th))
    f.fill(c, SEL, ACCENT, opacity=32)
    f.draw(c, th['text'])
    f.under(c, S_PEN, th['muted'])
    margin_tab(c, 1068, f.rects(S_POST)[0][1] - 26, 'retomar', th)
    r = f.rects(SEL)
    x0, b0, _ = r[0]
    x1, b1, w1 = r[-1]
    c.line(x0 - 2, b0 - 20, x0 - 2, b0 + 7, ACCENT, 2)
    c.line(x1 + w1 + 2, b1 - 20, x1 + w1 + 2, b1 + 7, ACCENT, 2)
    # floating toolbar below the selection
    tx, ty, tw_ = 450, b1 + 26, 540
    c.rect(tx + 4, ty + 10, tw_, 152, '#000000', 14, opacity=50)
    c.rect(tx, ty, tw_, 152, S2, 14, '#4a4a4a')
    items = [('pencil', 'Lápis', None, 'L'), ('rotate', 'Retomar', 'retomar', '1'), ('chat', 'Conversar', 'conversar', '2'),
             ('search', 'Pesquisar', 'pesquisar', '3'), ('bulb', 'Ideia', 'ideia', '4'), ('more', 'Mais', None, 'M')]
    for i, (ic, lab, cat, k) in enumerate(items):
        cx = tx + 45 + i * 90
        if i == 2:
            c.rect(cx - 42, ty + 6, 84, 90, S3, 10)
        c.circle(cx, ty + 28, 18, POSTIT[cat][0] if cat else S3, EDGE if not cat else None)
        c.icon(ic, cx - 10, ty + 18, 20, TEXT, 2.8 if ic == 'more' else 1.8)
        c.text(cx, ty + 63, lab, 12, TEXT, 'Medium', align='center')
        keycap(c, cx - 11, ty + 72, k)
    c.icon('cursor', tx + 242, ty + 34, 20, TEXT, 2, BG)
    c.line(tx, ty + 104, tx + tw_, ty + 104, S3)
    x = tx + 16
    for lab, k in [('Frase inteira', 'F'), ('Parágrafo', 'P'), ('Comentar', 'C'), ('Copiar', 'Ctrl+C')]:
        c.text(x, ty + 133, lab, 13, TEXT)
        x = keycap(c, x + uw(lab) + 8, ty + 119, k) + 22
    c.text(720, 824, 'Um clique ou uma tecla marca o trecho. A marca é privada. Esc cancela.', 12, th['muted'], align='center')
    reader_foot(c, 0, W, th, keys=False)
    return 900


def h08(c):
    th = TH['sepia']
    c.rect(0, 0, W, 900, th['bg'])
    w = 1048
    xs = reader_bar(c, w, th, 0, ('aparencia', 'notas'))
    f = flow_at(184, P + MORE[:2])
    f.fill(c, S_POST, post_fill('retomar', th))
    f.fill(c, SEL, post_fill('conversar', th))
    f.draw(c, th['text'])
    f.under(c, S_PEN, th['muted'])
    for sub, cat in [(S_POST, 'retomar'), (SEL, 'conversar')]:
        margin_tab(c, 852, f.rects(sub)[0][1] - 26, cat, th)
    reader_foot(c, 0, w, th, keys=False)
    hints(c, 380, 872, [('← →', 'virar página'), ('A', 'anotações'), ('T', 'aparência')], th['muted'], th['muted'])
    # annotations column
    px = 1056
    c.rect(px, 8, 376, 884, S1, RADIUS)
    c.text(px + 20, 46, 'Anotações', 20, TEXT, 'SemiBold')
    c.icon('close', px + 338, 28, 22, TEXT)
    c.text(px + 20, 72, 'Neste capítulo · 3', 13, MUTED)
    x = chip(c, px + 20, 86, 'Todas', True)
    x = chip(c, x, 86, 'Post-its', icon='postit')
    chip(c, x, 86, 'Lápis', icon='pencil')
    y = 136
    for bg, ic, lab, ex, note, pct in [
            (POSTIT['retomar'][0], 'rotate', 'Retomar', '“todos olhavam o céu de tempos em tempos”', None, '41%'),
            (POSTIT['conversar'][0], 'chat', 'Conversar', '“o vizinho pretendia erguer outra cerca. Fiquei calada.”',
             'Perguntar para a Bia se ela leu isso como um aviso.', '42%'),
            (S3, 'pencil', 'Lápis', '“assuntos que só se resolviam à noite, perto do fogo”', None, '42%')]:
        hh = 164 if note else 128
        c.card(px + 12, y, 352, hh, S2, ACCENT if note else None)
        c.rect(px + 26, y + 12, 28, 28, bg, 6)
        c.icon(ic, px + 32, y + 18, 16, TEXT)
        c.text(px + 64, y + 31, lab, 13, TEXT, 'SemiBold')
        c.text(px + 350, y + 31, pct, 12, MUTED, align='right')
        c.para(px + 26, y + 48, 324, 48, ex, 14, TEXT, font=SERIF, leading=22)
        yy = y + 100
        if note:
            c.para(px + 26, yy, 324, 36, note, 12, MUTED, leading=17)
            yy += 36
        tag(c, px + 26, yy + 16, 'Privado', 'lock')
        y += hh + 12
    btn(c, px + 12, 834, 'Abrir o Caderno do livro', 'outline', 'notebook', 352)
    # appearance popover
    ax = xs['aparencia'] + 22
    ox, oy, ow = ax - 190, 70, 344
    c.rect(ox + 6, oy + 10, ow, 570, '#000000', 14, opacity=35)
    c.path(f'M{ax - 10} {oy}L{ax} {oy - 10}L{ax + 10} {oy}z', fill=S1)
    c.rect(ox, oy, ow, 570, S1, 14, '#4a4a4a')
    c.text(ox + 16, oy + 32, 'Aparência', 18, TEXT, 'SemiBold')
    c.icon('close', ox + ow - 36, oy + 16, 20, TEXT)
    y = oy + 50
    for i, (n, bg, fg) in enumerate([('Claro', L_BG, L_TEXT), ('Sépia', SEPIA_BG, SEPIA_TEXT),
                                     ('Escuro', '#121212', '#d9d9d9'), ('OLED', '#000000', '#c9c9c9')]):
        x = ox + 16 + i * 79
        on = n == 'Sépia'
        c.rect(x, y, 74, 58, bg, 10, ACCENT if on else EDGE, 2.5 if on else 1)
        c.text(x + 37, y + 27, 'Aa', 18, fg, font=SERIF, align='center')
        c.text(x + 37, y + 48, n, 11, fg, 'SemiBold', align='center')
        if on:
            c.circle(x + 62, y + 12, 8, ACCENT)
            c.icon('check', x + 56, y + 6, 12, ON_ACCENT, 3)
    y += 72
    c.text(ox + 16, y + 13, 'Fonte', 13, TEXT, 'Medium')
    y += 22
    for row in [[('Original do livro', 134), ('Literata', 80), ('Inter', 82)], [('Atkinson Hyperlegible', 176), ('OpenDyslexic', 128)]]:
        x = ox + 16
        for n, bw in row:
            on = n == 'Literata'
            c.rect(x, y, bw, 36, TEXT if on else S2, 18)
            c.text(x + bw / 2, y + 23, n, 12, BG if on else TEXT, 'SemiBold' if on else 'Medium', align='center')
            x += bw + 8
        y += 44
    for lab, val, p in [('Tamanho do texto', '20', .5), ('Entrelinha', '1,7', .55), ('Largura da coluna', '66 caracteres', .5)]:
        c.text(ox + 16, y + 20, lab, 13, TEXT, 'Medium')
        c.text(ox + ow - 16, y + 20, val, 13, MUTED, align='right')
        c.icon('minus', ox + 16, y + 34, 18, TEXT)
        c.slider(ox + 52, y + 43, ow - 104, p, ACCENT)
        c.icon('plus', ox + ow - 34, y + 34, 18, TEXT)
        y += 66
    c.text(ox + 16, y + 18, 'Modo de leitura', 13, TEXT, 'Medium')
    seg(c, ox + 16, y + 28, ['Paginado', 'Rolagem'], 0, ow - 32)
    y += 86
    btn(c, ox + 16, y, 'Restaurar padrão', 'outline', 'undo', ow - 32)
    return 900


def h09(c):
    th = TH['escuro']
    c.rect(0, 0, W, 900, th['bg'])
    w = 1088
    reader_bar(c, w, th, 0, 'ouvir')
    sent = 'Ninguém falava da chuva em voz alta, para não espantar.'
    f = flow_at(224, P + MORE[:1], maxy=680)
    f.fill(c, S_POST, post_fill('retomar', th))
    f.fill(c, sent, '#14532d', stroke=ACCENT)
    f.draw(c, th['text'])
    f.under(c, S_PEN, th['muted'])
    margin_tab(c, 892, f.rects(S_POST)[0][1] - 26, 'retomar', th)
    c.icon('headphones', 186, f.rects(sent)[0][1] - 17, 20, ACCENT, 2.2)
    c.rect(384, 724, 320, 44, S2, 22)
    c.icon('check', 402, 737, 18, ACCENT, 2.4)
    c.text(428, 751, 'Acompanhando a narração', 13, TEXT, 'Medium')
    c.switch(652, 734, True)
    hints(c, 250, 776, [('Espaço', 'tocar ou pausar'), ('← →', 'frase'), ('B', 'marcar o momento'), ('1', 'post-it Retomar')])
    # chapters column
    px = 1096
    c.rect(px, 8, 336, 788, S1, RADIUS)
    c.text(px + 20, 46, 'Capítulos', 20, TEXT, 'SemiBold')
    c.icon('close', px + 298, 28, 22, TEXT)
    c.text(px + 20, 72, '5 de 12 com narração · voz Clara', 13, MUTED)
    y = 90
    for n, ic, sub in [(1, 'download', '14 min · baixado'), (2, 'download', '18 min · baixado'), (3, 'voice', 'Tocando · 6:12 de 16:20'),
                       (4, 'server', '15 min · no servidor'), (5, 'server', '17 min · no servidor'),
                       (6, 'sync', 'Gerando · 62%'), (7, 'clock', 'Na fila'), (8, 'clock', 'Na fila'),
                       (9, None, 'Sem narração'), (10, None, 'Sem narração')]:
        on = n == 3
        if on:
            c.rect(px + 8, y + 2, 320, 56, S3, 8)
        c.text(px + 20, y + 25, f'Capítulo {n}', 14, ACCENT if on else TEXT, 'SemiBold' if on else 'Medium')
        tag(c, px + 20, y + 47, sub, ic or 'minus', ACCENT if on else MUTED)
        if ic:
            c.icon('play' if not on and n < 6 else 'voice' if on else 'clock', px + 290, y + 20, 20, ACCENT if on else MUTED)
        y += 60
    btn(c, px + 12, 736, 'Gerar narração', 'outline', 'voice', 312)
    player_bar(c, 804, 'Capítulo 3 · IA, voz Clara')
    return 900


# ---------- H10 ----------
def h10(c):
    h = 1000
    shell(c, 'caderno', h, 'Buscar nas anotações')
    heading(c, 'Caderno', '214 anotações em 9 livros')
    btn(c, R - 132, 92, 'Exportar', 'outline', 'upload', 132)
    y0, ph = 162, 732
    # filters
    c.card(L, y0, 232, ph, S2)
    y = y0 + 12
    c.text(L + 16, y + 14, 'Tipo', 13, MUTED, 'SemiBold')
    y += 22
    for ic, lab, n in [('notebook', 'Tudo', '214'), ('pencil', 'Lápis', '132'), ('postit', 'Post-its', '34'),
                       ('comment', 'Notas', '41'), ('headphones', 'Áudio', '7')]:
        on = lab == 'Tudo'
        if on:
            c.rect(L + 8, y, 216, 40, S3, 8)
        c.icon(ic, L + 18, y + 11, 18, ACCENT if on else MUTED)
        c.text(L + 46, y + 25, lab, 13, TEXT, 'SemiBold' if on else 'Regular')
        c.text(L + 214, y + 25, n, 12, MUTED, align='right')
        y += 42
    c.text(L + 16, y + 32, 'Livros', 13, MUTED, 'SemiBold')
    y += 44
    for t, n, i in [('Torto Arado', '27', 0), ('Rápido e Devagar', '41', 1), ('Duna', '33', 3),
                    ('Grande Sertão', '15', 4), ('Vidas Secas', '12', 2), ('Quarto de Despejo', '8', 5)]:
        c.cover(L + 18, y + 4, 22, 32, i, None, 3)
        c.text(L + 50, y + 25, t, 13, TEXT)
        c.text(L + 214, y + 25, n, 12, MUTED, align='right')
        y += 42
    c.line(L + 16, y + 8, L + 216, y + 8, S3)
    c.row(L + 16, y + 16, 200, 'Lixeira', icon='trash', right='3', h=44)
    # list
    lx, lw = 512, 392
    c.text(lx, y0 + 16, 'Hoje e ontem', 13, MUTED, 'SemiBold')
    c.text(lx + lw, y0 + 16, 'Mais recentes', 12, TEXT, align='right')
    y = y0 + 28
    for n, (ic, kind, txt, where, when) in enumerate([
            ('pencil', 'Lápis', '“Minha avó arrumava as panelas sem pressa”', 'Torto Arado · cap. 3', 'Hoje, 08:52'),
            ('chat', 'Conversar', 'Levar para o clube na quinta', 'Torto Arado · cap. 3', 'Hoje, 08:47'),
            ('search', 'Pesquisar', 'Procurar estudos sobre ancoragem', 'Rápido e Devagar · cap. 11', 'Ontem, 22:10'),
            ('headphones', 'Marcador de áudio', '“O caminho até o rio parecia mais curto”', 'Torto Arado · cap. 2', 'Ontem, 18:31'),
            ('pencil', 'Lápis', '“A estrada seguia sem sombra”', 'Vidas Secas · cap. 1', 'Ontem, 07:15'),
            ('bulb', 'Ideia', 'Abrir o ensaio sobre água com isto', 'Duna · cap. 4', '21 dez'),
            ('rotate', 'Retomar', 'Reler com calma no fim de semana', 'Rápido e Devagar · cap. 7', '21 dez')]):
        c.card(lx, y, lw, 90, S3 if n == 1 else S2, ACCENT if n == 1 else None)
        c.icon(ic, lx + 14, y + 13, 18, TEXT)
        c.text(lx + 40, y + 27, kind, 12, TEXT, 'SemiBold')
        c.text(lx + lw - 14, y + 27, when, 11, MUTED, align='right')
        c.text(lx + 14, y + 53, txt, 13, TEXT)
        c.text(lx + 14, y + 75, where, 11, MUTED)
        y += 98
    c.text(lx + lw / 2, y + 16, 'Role para ver as anteriores', 12, MUTED, align='center')
    # detail
    dx = 920
    dw = R - dx
    c.card(dx, y0, dw, ph, S2)
    c.cover(dx + 20, y0 + 20, 44, 66, 0)
    c.text(dx + 78, y0 + 44, 'Torto Arado', 18, TEXT, 'SemiBold')
    c.text(dx + 78, y0 + 68, 'Capítulo 3 · hoje, 08:47', 12, MUTED)
    fill, _, ic, lab = POSTIT['conversar']
    c.rect(dx + dw - 134, y0 + 30, 114, 30, fill, 15)
    c.icon(ic, dx + dw - 122, y0 + 37, 16, TEXT)
    c.text(dx + dw - 100, y0 + 50, lab, 12, TEXT, 'SemiBold')
    y = y0 + 122
    c.text(dx + 20, y, 'Trecho marcado', 13, MUTED, 'SemiBold')
    c.rect(dx + 20, y + 16, 3, 72, fill, 1.5)
    c.para(dx + 38, y + 10, dw - 58, 90, '“Ninguém falava do assunto, mas todos olhavam para o céu quando pensavam que não eram vistos.”',
           17, TEXT, font=SERIF, leading=28)
    y += 128
    c.text(dx + 20, y, 'Título', 13, MUTED, 'SemiBold')
    c.rect(dx + 20, y + 10, dw - 40, 44, S1, 10, '#3a3a3a')
    c.text(dx + 34, y + 37, 'Levar para o clube na quinta', 14, TEXT)
    y += 82
    c.text(dx + 20, y, 'Sua nota', 13, MUTED, 'SemiBold')
    c.rect(dx + 20, y + 10, dw - 40, 86, S1, 10, '#3a3a3a')
    c.para(dx + 34, y + 22, dw - 68, 66, 'Perguntar ao grupo se o silêncio é medo ou respeito. Comparar com o capítulo 1.', 14, TEXT, leading=22)
    y += 124
    c.row(dx + 20, y - 12, dw - 40, 'Pessoa ou projeto', icon='users', right='Clube de leitura', h=44)
    c.row(dx + 20, y + 32, dw - 40, 'Quem pode ver', icon='lock', right='Só eu', h=44)
    c.text(dx + 20, y + 106, 'Alterações salvas automaticamente', 12, MUTED)
    by = y0 + ph - 116
    btn(c, dx + 20, by, 'Abrir no livro', 'primary', 'book', (dw - 50) / 2)
    btn(c, dx + 30 + (dw - 50) / 2, by, 'Resolver', 'raised', 'check', (dw - 50) / 2)
    btn(c, dx + 20, by + 54, 'Compartilhar', 'outline', 'share', (dw - 50) / 2)
    btn(c, dx + 30 + (dw - 50) / 2, by + 54, 'Excluir', 'danger', 'trash', (dw - 50) / 2)
    return h


# ---------- H11 ----------
def h11(c):
    h = 1250
    shell(c, 'postits', h, 'Buscar nos post-its')
    heading(c, 'Post-its', '11 pendentes · 23 resolvidos · privados')
    seg(c, 872, 92, ['Por categoria', 'Pessoa ou projeto'], 0, 344)
    btn(c, 1228, 92, 'Ver resolvidos', 'outline', 'check', 184)
    cols = {
        'retomar': (3, [('Reler com calma no fim de semana', 'Aquilo que vemos primeiro costuma parecer tudo o que existe.', 'Rápido e Devagar · cap. 7', None),
                        ('Voltar depois de terminar a parte 1', 'Quando falou, falou baixo, e a casa se inclinou.', 'Torto Arado · cap. 3', None),
                        ('Reler o fim da parte 1', 'Cada um carregava o seu pedaço do silêncio.', 'Torto Arado · cap. 2', 'Clube')]),
        'conversar': (4, [('Levar para o clube na quinta', 'Todos olhavam para o céu quando pensavam que não eram vistos.', 'Torto Arado · cap. 3', 'Clube'),
                          ('Perguntar o que ela achou', 'O caminho até o rio parecia mais curto.', 'Torto Arado · cap. 2', 'Marina'),
                          ('Emprestar o exemplar', 'A estrada seguia sem sombra.', 'Vidas Secas · cap. 1', 'Marina'),
                          ('Discutir o exemplo dos preços', 'O primeiro valor dito costuma guiar a conversa.', 'Rápido e Devagar · cap. 11', 'Caio')]),
        'pesquisar': (2, [('Procurar estudos de replicação', 'Um número visto por acaso pode puxar a estimativa para perto.', 'Rápido e Devagar · cap. 11', None),
                          ('Dados sobre a seca', 'A chuva não vinha, e o chão rachava um pouco mais.', 'Vidas Secas · cap. 2', 'Ensaio: água')]),
        'ideia': (2, [('Abrir o ensaio sobre água com isto', 'Quem controla o recurso escasso decide o ritmo de todos.', 'Duna · cap. 4', 'Ensaio: água'),
                      ('Sugerir para o próximo mês', 'O deserto ensina a contar cada gota antes de gastar.', 'Duna · cap. 2', 'Marina')]),
    }
    cw = 275
    for k, (cat, (n, cards)) in enumerate(cols.items()):
        x = L + k * (cw + 16)
        fill, _, ic, label = POSTIT[cat]
        c.icon(ic, x, 172, 20, TEXT, 2)
        c.text(x + 28, 188, label, 16, TEXT, 'SemiBold')
        c.text(x + cw, 188, f'{n} pendentes', 12, MUTED, align='right')
        c.rect(x, 200, cw, 3, fill, 1.5)
        y = 214
        for i, (action, ex, where, who) in enumerate(cards):
            hover = k == 1 and i == 1
            c.rect(x, y, cw, 198, fill, 12, TEXT if hover else None, 1.5)
            c.para(x + 14, y + 10, cw - 28, 44, action, 14, TEXT, 'SemiBold', leading=20)
            c.para(x + 14, y + 58, cw - 28, 42, '“' + ex + '”', 12, '#dddddd', font=SERIF, leading=18)
            tag(c, x + 14, y + 123, where, 'book', '#dddddd')
            if who:
                tag(c, x + 14, y + 142, who, 'target' if who in ('Clube', 'Ensaio: água') else 'user', '#dddddd')
            btn(c, x + cw - 118, y + 148, 'Resolver', 'dark', 'check', 106, 40)
            if hover:
                btn(c, x + 12, y + 148, 'Abrir', 'raised', 'book', 92, 40)
                c.icon('cursor', x + cw - 60, y + 176, 20, TEXT, 2, BG)
            y += 208
    c.rect(522, h - 164, 420, 48, S3, 10)
    c.text(542, h - 135, 'Post-it resolvido', 13, TEXT)
    keycap(c, 776, h - 150, 'Ctrl+Z')
    c.text(924, h - 135, 'Desfazer', 13, ACCENT, 'SemiBold', align='right')
    return h


# ---------- H12 ----------
def stat_card(c, x, y, w, icon, value, label, col=MUTED):
    c.card(x, y, w, 96, S2)
    c.icon(icon, x + 16, y + 18, 22, col)
    c.text(x + 48, y + 38, value, 24, TEXT, 'SemiBold')
    c.text(x + 16, y + 76, label, 12, MUTED)


def year_card(c, y, data, title, sub, sel=None, known=TODAY):
    c.card(L, y, R - L, 236, S2)
    c.text(L + 20, y + 34, title, 17, TEXT, 'SemiBold')
    c.text(R - 20, y + 34, sub, 13, MUTED, align='right')
    gx, gy = L + 56, y + 72
    for i, lab in ((1, 'seg'), (3, 'qua'), (5, 'sex')):
        c.text(L + 20, gy + i * 20 + 12, lab, 11, MUTED)
    grid(c, gx, gy, data, 0, 53, 16.5, 20.4, sel, known)
    legend(c, gx, y + 218 - 0)
    c.text(R - 20, y + 227, 'Passe o cursor ou clique num dia para ver as páginas', 12, MUTED, align='right')
    return y + 236


def public_note(c, x, y, w, cat, body, book, meta):
    fill, _, ic, lab = POSTIT[cat]
    c.card(x, y, w, 150, S2)
    c.rect(x + 14, y + 12, uw(lab, 12) + 44, 26, fill, 13)
    c.icon(ic, x + 24, y + 18, 14, TEXT)
    c.text(x + 44, y + 29, lab, 12, TEXT, 'SemiBold')
    tag(c, x + w - 66, y + 29, 'Pública', 'globe')
    c.para(x + 14, y + 48, w - 28, 44, body, 13, TEXT, leading=20)
    c.text(x + 14, y + 115, book, 12, TEXT, 'Medium')
    c.text(x + 14, y + 135, meta, 11, MUTED)


def h12(c):
    h = 1290
    shell(c, 'perfil', h)
    c.avatar(L + 40, 132, 40, 'MU', 0)
    c.text(L + 96, 128, 'Murilo', 28, TEXT, 'SemiBold')
    c.text(L + 96, 152, 'murilo@mimir.casa.lan · lendo desde março de 2026', 13, MUTED)
    tag(c, L + 96, 174, 'Perfil privado · 14 seguidores · 18 seguindo', 'lock')
    x = btn(c, 1000, 110, 'Adicionar pessoas', 'primary', 'userplus', 192)
    btn(c, x + 10, 110, 'Privacidade', 'outline', 'lock', 148)
    for i, (ic, v, lab, col) in enumerate([('flame', '12 dias', f'sequência atual · recorde de {longest(ME)}', BRAND),
                                           ('file', fmt(total(ME)), 'páginas em 2026', MUTED), ('book', '23', 'livros lidos em 2026', MUTED),
                                           ('calendar', str(days(ME)), 'dias com leitura', MUTED), ('clock', '214 h', 'de leitura em 2026', MUTED)]):
        stat_card(c, L + i * 232, 200, 220, ic, v, lab, col)
    year_card(c, 316, ME, 'Frequência de leitura em 2026', 'Ano: 2026  ·  Ver em tabela', date(2026, 12, 27))
    # day tooltip
    tx, ty = 1172, 448
    c.rect(tx + 3, ty + 6, 224, 66, '#000000', 10, opacity=45)
    c.rect(tx, ty, 224, 66, S3, 10, EDGE)
    c.text(tx + 14, ty + 24, 'Domingo, 27 de dezembro', 12, TEXT, 'SemiBold')
    c.text(tx + 14, ty + 44, '46 páginas · 58 min · 2 livros', 12, TEXT)
    c.text(tx + 14, ty + 59, 'Títulos visíveis só para você', 10, MUTED)
    y = h2(c, L, 576, 'Livros lidos', 'Ver os 23', 744)
    for i, (t, a, ci) in enumerate([('Vidas Secas', 'Graciliano Ramos', 1), ('A Hora da Estrela', 'Clarice Lispector', 4), ('Duna', 'Frank Herbert', 5),
                                    ('Kindred', 'Octavia E. Butler', 6), ('Sapiens', 'Yuval N. Harari', 7)]):
        c.book(L + i * 152, y, 136, ci, t, a)
    gx = 1036
    y = h2(c, gx, 576, 'Metas', 'Editar', 376)
    c.card(gx, y, 376, 246, S2)
    c.icon('target', gx + 16, y + 18, 22, ACCENT)
    c.text(gx + 48, y + 35, 'Hoje: 24 de 20 páginas', 14, TEXT, 'SemiBold')
    c.progress(gx + 16, y + 52, 344, 1, h=8)
    tag(c, gx + 16, y + 82, 'Meta diária cumprida', 'check', ACCENT)
    c.line(gx + 16, y + 106, gx + 360, y + 106, S3)
    c.icon('book', gx + 16, y + 126, 22, TEXT)
    c.text(gx + 48, y + 143, '23 de 24 livros no ano', 14, TEXT, 'SemiBold')
    c.progress(gx + 16, y + 160, 344, 23 / 24, h=8)
    c.text(gx + 16, y + 192, 'Falta 1 livro em 4 dias', 12, MUTED)
    btn(c, gx + 16, y + 200, 'Estatísticas do mês e do ano', 'raised', 'gauge', 344, 40)
    y = h2(c, L, 886, 'Minhas notas públicas', 'Ver as 9', 744)
    public_note(c, L, y, 366, 'ideia', 'Anotar a minha primeira estimativa antes da reunião e comparar depois.', 'Rápido e Devagar', 'p. 112 · 22 dez')
    public_note(c, L + 378, y, 366, 'conversar', 'Levar ao clube a pergunta sobre o silêncio da casa.', 'Torto Arado', 'p. 74 · 19 dez')
    y = h2(c, gx, 886, 'Amigos', 'Ver todos', 376)
    c.card(gx, y, 376, 210, S2)
    for i, (n, s, ini, ci, ext) in enumerate([('Marina Duarte', 'Terminou A Hora da Estrela', 'MD', 4, False),
                                              ('Lia Ferraz', 'Publicou uma nota', 'LF', 3, True),
                                              ('Tiago Nunes', '30 dias seguidos', 'TN', 6, True)]):
        yy = y + 8 + i * 66
        c.avatar(gx + 34, yy + 32, 20, ini, ci)
        c.text(gx + 66, yy + 28, n, 14, TEXT, 'Medium')
        c.text(gx + 66, yy + 47, s, 12, MUTED)
        c.icon('globe' if ext else 'server', gx + 344, yy + 24, 16, MUTED)
    c.text(gx, y + 232, 'Ícone de globo: pessoa de outro servidor.', 12, MUTED)
    return h


# ---------- H13 ----------
def h13(c):
    h = 1040
    shell(c, 'perfil', h)
    c.icon('back', L, 82, 20, TEXT)
    c.text(L + 30, 97, 'Pessoas', 14, MUTED, 'Medium')
    c.avatar(L + 44, 158, 44, 'LF', 3)
    c.text(L + 106, 144, 'Lia Ferraz', 28, TEXT, 'SemiBold')
    origin(c, L + 106, 170, True)
    c.text(L + 106, 192, 'Recebido em 26 dez por arquivo', 12, MUTED)
    x = btn(c, 1040, 134, 'Importar cartão novo', 'secondary', 'file', 220)
    btn(c, x + 10, 134, 'Remover', 'outline', 'trash', 128)
    for i, (ic, v, lab, col) in enumerate([('flame', '5 dias', 'sequência em 26 dez', BRAND), ('book', '17', 'livros em 2026', MUTED),
                                           ('file', fmt(total(LIA_CARD)), 'páginas em 2026', MUTED), ('calendar', str(days(LIA_CARD)), 'dias com leitura', MUTED)]):
        stat_card(c, L + i * 291, 224, 275, ic, v, lab, col)
    year_card(c, 340, LIA_CARD, 'Frequência de Lia em 2026, até 26 dez', 'Quadrado com traço: sem dados', known=SEEN)
    y = h2(c, L, 600, 'Livros lidos', 'Ver os 17', R - L)
    for i, (t, a, ci) in enumerate([('A Hora da Estrela', 'Clarice Lispector', 4), ('Kindred', 'Octavia E. Butler', 6),
                                    ('Sapiens', 'Yuval N. Harari', 7), ('Vidas Secas', 'Graciliano Ramos', 1), ('1984', 'George Orwell', 0)]):
        c.book(L + i * 154, y, 136, ci, t, a)
    tag(c, L, 912, 'É uma cópia guardada aqui. Só muda quando Lia enviar um cartão novo.', 'lock')
    return h


# ---------- H14 ----------
def h14(c):
    h = 1040
    shell(c, 'perfil', h, 'Buscar pessoas')
    heading(c, 'Pessoas')
    w = 728
    seg(c, L, 148, ['Seguindo · 18', 'Seguidores · 14', 'Pedidos · 1'], 0, 432)
    x = L + 448
    for i, lab in enumerate(['Todos', 'Meu servidor', 'Cartões']):
        x = chip(c, x, 152, lab, i == 0)
    c.card(L, 208, w, 688, S2)
    c.text(L + 20, 236, 'Pessoa', 12, MUTED, 'SemiBold')
    c.text(L + 300, 236, 'Origem', 12, MUTED, 'SemiBold')
    c.line(L + 16, 248, L + w - 16, 248, S3)
    y = 252
    for name, handle, ini, i, ext, act in [
            ('Marina Duarte', 'marina@mimir.casa.lan', 'MD', 4, False, 'Seguindo'),
            ('Rafa Teixeira', 'rafa@mimir.casa.lan', 'RT', 2, False, 'Seguindo'),
            ('Davi Rocha', 'davi@mimir.casa.lan', 'DR', 5, False, 'Seguindo'),
            ('Lia Ferraz', 'lia@livros.exemplo.org', 'LF', 3, True, 'Seguindo'),
            ('Tiago Nunes', 'tiago@estante.vila.lan', 'TN', 6, True, 'Seguindo'),
            ('Bia Monteiro', 'bia@biblio.serra.lan', 'BM', 1, True, 'Seguindo'),
            ('Caio Prado', 'caio@leituras.ponte.lan', 'CP', 7, True, 'Seguindo')]:
        c.avatar(L + 42, y + 36, 22, ini, i)
        c.text(L + 78, y + 33, name, 14, TEXT, 'SemiBold')
        c.text(L + 78, y + 53, 'Atualizado em 26 dez' if ext else handle, 12, MUTED)
        origin(c, L + 300, y + 41, ext)
        btn(c, L + w - 176, y + 14, act, 'outline' if act == 'Seguindo' else 'raised', 'check' if act == 'Seguindo' else 'clock', 120)
        c.icon('more', L + w - 42, y + 26, 20, MUTED, 3)
        y += 74
        c.line(L + 16, y, L + w - 16, y, S3)
    c.text(L + w / 2, y + 36, 'Mostrando 7 de 18 · role para ver mais', 12, MUTED, align='center')
    tag(c, L + 20, 876, 'Cartões são cópias: mostram o que a pessoa enviou na última vez.', 'info')
    rx = 1012
    rw = R - rx
    c.card(rx, 148, rw, 188, S2)
    c.text(rx + 18, 178, 'Adicionar pessoa', 16, TEXT, 'SemiBold')
    c.rect(rx + 18, 192, rw - 36, 44, S1, 10, '#3a3a3a')
    c.icon('search', rx + 30, 204, 20, MUTED)
    c.text(rx + 60, 219, 'davi', 13, TEXT)
    c.avatar(rx + 36, 264, 18, 'DR', 5)
    c.text(rx + 64, 260, 'Davi Rocha', 13, TEXT, 'SemiBold')
    origin(c, rx + 64, 279, False)
    btn(c, rx + 18, 288, 'Pedir para seguir', 'primary', 'userplus', rw - 36, 40)
    c.card(rx, 348, rw, 212, S2)
    c.text(rx + 18, 378, 'Pedido do seu servidor', 16, TEXT, 'SemiBold')
    c.avatar(rx + 40, 420, 20, 'RT', 2)
    c.text(rx + 70, 416, 'Rafa Teixeira', 14, TEXT, 'SemiBold')
    c.text(rx + 70, 436, 'quer seguir você · há 2 h', 12, MUTED)
    btn(c, rx + 18, 456, 'Aceitar', 'primary', 'check', (rw - 46) / 2)
    btn(c, rx + 28 + (rw - 46) / 2, 456, 'Recusar', 'raised', 'close', (rw - 46) / 2)
    tag(c, rx + 18, 536, 'Ele verá só o que você liberou.', 'lock')
    c.card(rx, 572, rw, 324, S2)
    c.text(rx + 18, 602, 'Meu cartão público', 16, TEXT, 'SemiBold')
    qr(c, rx + rw / 2 - 62, 628, 25, 5)
    c.text(rx + rw / 2, 784, 'Só o que o servidor permite e você liberou', 11, MUTED, align='center')
    btn(c, rx + 18, 796, 'Baixar arquivo do cartão', 'raised', 'share', rw - 36, 40)
    btn(c, rx + 18, 846, 'Importar um cartão', 'raised', 'file', rw - 36, 40)
    return h


# ---------- H15 ----------
def h15(c):
    h = 1200
    shell(c, 'perfil', h)
    heading(c, 'Estatísticas e metas', 'Suas estatísticas e metas só aparecem conforme a sua privacidade.')
    seg(c, 1032, 92, ['Mês', 'Ano'], 1, 180)
    c.icon('back', 1236, 102, 22, TEXT)
    c.text(1296, 119, '2026', 16, TEXT, 'SemiBold', align='center')
    c.icon('next', 1334, 102, 22, S3)
    c.icon('share', R - 24, 102, 22, TEXT)
    for i, (ic, v, lab, col) in enumerate([('file', fmt(total(ME)), 'páginas em 2026', MUTED), ('book', '23', 'livros lidos', MUTED),
                                           ('calendar', str(days(ME)), 'dias com leitura', MUTED), ('flame', f'{longest(ME)} dias', 'maior sequência', BRAND)]):
        stat_card(c, L + i * 291, 164, 275, ic, v, lab, col)
    w = 760
    vals = [total(ME, m) for m in range(1, 13)]
    c.card(L, 276, w, 340, S2)
    c.text(L + 20, 310, 'Páginas por mês', 17, TEXT, 'SemiBold')
    btn(c, L + w - 156, 288, 'Ver em tabela', 'raised', 'list', 144, 40)
    base, top_ = 576, max(vals)
    step = (w - 40) / 12
    c.line(L + 20, base, L + w - 20, base, S3)
    for i, v in enumerate(vals):
        bh = 200 * v / top_
        bx = L + 20 + i * step
        c.rect(bx + 10, base - bh, step - 20, bh, TEXT if i == 11 else ACCENT, 4)
        c.text(bx + step / 2, base - bh - 8, fmt(v), 11, TEXT, align='center')
        c.text(bx + step / 2, base + 20, ABR[i] + (' (atual)' if i == 11 else ''), 11, TEXT if i == 11 else MUTED, align='center')
    y = 636
    c.card(L, y, w, 260, S2)
    c.text(L + 20, y + 34, 'Onde você leu mais em dezembro', 17, TEXT, 'SemiBold')
    pg = total(ME, 12)
    yy = y + 54
    for t, p, i in [('Torto Arado', .46, 0), ('Rápido e Devagar', .27, 1), ('Vidas Secas', .17, 2), ('A Hora da Estrela', .10, 4)]:
        c.cover(L + 20, yy, 28, 42, i, None, 3)
        c.text(L + 60, yy + 16, t, 13, TEXT, 'Medium')
        c.text(L + w - 20, yy + 16, f'{round(pg * p)} páginas · {round(p * 100)}%', 12, MUTED, align='right')
        c.progress(L + 60, yy + 27, w - 80, p / .46, h=6)
        yy += 49
    gx = 1040
    gw = R - gx

    def stepper(y, value, unit):
        for x, ic in ((gx + 20, 'minus'), (gx + gw - 68, 'plus')):
            c.circle(x + 24, y + 24, 24, S3)
            c.icon(ic, x + 13, y + 13, 22, TEXT)
        c.text(gx + gw / 2, y + 24, value, 24, TEXT, 'SemiBold', align='center')
        c.text(gx + gw / 2, y + 44, unit, 12, MUTED, align='center')

    c.card(gx, 276, gw, 236, S2)
    c.icon('target', gx + 18, 294, 22, ACCENT)
    c.text(gx + 50, 311, 'Meta diária', 16, TEXT, 'SemiBold')
    c.switch(gx + gw - 58, 294, True)
    stepper(332, '20', 'páginas por dia')
    c.progress(gx + 20, 402, gw - 40, 1, h=8)
    tag(c, gx + 20, 432, 'Hoje: 24 páginas, meta cumprida', 'check', ACCENT)
    for i, (d, ok) in enumerate(zip(['ter', 'qua', 'qui', 'sex', 'sáb', 'dom', 'seg'], [1, 0, 1, 0, 1, 1, 1])):
        cx = gx + 34 + i * 50.6
        c.circle(cx, 464, 12, ACCENT if ok else S3)
        c.icon('check' if ok else 'minus', cx - 7, 457, 14, ON_ACCENT if ok else MUTED, 2.6)
        c.text(cx, 496, d, 10, MUTED, align='center')
    c.card(gx, 528, gw, 188, S2)
    c.icon('book', gx + 18, 546, 22, ACCENT)
    c.text(gx + 50, 563, 'Livros em 2026', 16, TEXT, 'SemiBold')
    c.switch(gx + gw - 58, 546, True)
    stepper(586, '24', 'livros no ano')
    c.progress(gx + 20, 656, gw - 40, 23 / 24, h=8)
    c.text(gx + 20, 692, '23 de 24 · falta 1 livro em 4 dias', 12, TEXT)
    c.card(gx, 732, gw, 164, S2)
    c.icon('clock', gx + 18, 750, 22, MUTED)
    c.text(gx + 50, 767, 'Lembrete de leitura', 16, TEXT, 'SemiBold')
    c.switch(gx + gw - 58, 750, False)
    c.para(gx + 20, 786, gw - 40, 40, 'Um aviso às 21:00, só nos dias em que a meta ainda não foi cumprida.', 12, MUTED, leading=18)
    c.text(gx + 20, 872, 'Desligado · pede permissão do navegador', 12, MUTED)
    # month table
    y = h2(c, L, 920, 'Em números')
    for m in range(1, 13):
        col, row = (m - 1) // 4, (m - 1) % 4
        x = L + col * 388
        yy = y + row * 30
        c.text(x, yy + 18, MES[m - 1].capitalize(), 13, TEXT)
        c.text(x + 270, yy + 18, f'{fmt(total(ME, m))} pág.', 13, TEXT, 'Medium', align='right')
        c.text(x + 356, yy + 18, f'{days(ME, m)} dias', 12, MUTED, align='right')
        c.line(x, yy + 27, x + 356, yy + 27, S3)
    return h


# ---------- settings ----------
def settings_nav(c, active):
    c.card(L, 152, 232, 396, S2)
    y = 162
    for ic, lab in [('book', 'Leitura'), ('pencil', 'Marcação'), ('headphones', 'Narração'), ('download', 'Downloads'),
                    ('server', 'Conta e servidores'), ('lock', 'Privacidade'), ('users', 'Usuários e convites'), ('info', 'Sobre')]:
        on = lab == active
        if on:
            c.rect(L + 8, y, 216, 44, S3, 8)
            c.rect(L + 8, y + 10, 4, 24, ACCENT, 2)
        c.icon(ic, L + 22, y + 12, 20, ACCENT if on else MUTED)
        c.text(L + 52, y + 27, lab, 13, TEXT, 'SemiBold' if on else 'Regular')
        if lab == 'Usuários e convites':
            c.icon('shield', L + 200, y + 14, 16, BRAND)
        y += 47
    tag(c, L + 4, 576, 'Somente administradores', 'shield', BRAND)
    c.text(L + 22, 594, 'veem Usuários e convites.', 12, MUTED)


def h16(c):
    h = 1100
    shell(c, 'config', h, 'Buscar nas configurações')
    heading(c, 'Configurações', 'Valem para este navegador. Conta e privacidade valem para todos os aparelhos.')
    settings_nav(c, 'Leitura')
    x1, x2, w = 512, 970, 442
    y = group(c, x1, 152, w, 'Leitura', [
        ('Tema do leitor', None, 'sun', 'Sépia'), ('Fonte e tamanho', None, 'type', 'Literata · 20'),
        ('Modo de página', None, 'book', 'Paginado'), ('Colunas', None, 'list', 'Uma'),
        ('Manter a tela ligada', None, 'eye', 'on'), ('Mostrar progresso na página', None, 'gauge', 'on')])
    y = group(c, x1, y, w, 'Marcação', [
        ('Post-it de um clique', None, 'postit', 'Retomar'),
        ('Categorias de post-it', 'Ordem, nomes e ícones', 'edit', 'next'),
        ('Atalhos de teclado', 'L, 1 a 4, F, P, C', 'type', 'next')])
    y = group(c, x1, y, w, 'Aplicativo', [
        ('Aparência', None, 'moon', 'Escuro'), ('Idioma', None, 'globe', 'Português (BR)')])
    y = group(c, x2, 152, w, 'Narração', [
        ('Voz', None, 'mic', 'Clara'), ('Velocidade', None, 'gauge', '1,25×'),
        ('Destacar o trecho falado', None, 'eye', 'on'),
        ('Gerar o próximo capítulo', 'Antes de você chegar nele', 'voice', 'on')])
    y = group(c, x2, y, w, 'Downloads', [
        ('Guardar para ler offline', '1,8 GB usados neste navegador', 'drive', 'next'),
        ('Baixar narração junto', None, 'headphones', 'on')])
    y = group(c, x2, y, w, 'Conta e dados', [
        ('Servidores', 'mimir.casa.lan · conectado', 'server', 'next'),
        ('Sincronização', 'Em dia · há 2 min', 'sync', 'next'),
        ('Diagnóstico', None, 'info', 'next')])
    btn(c, x2, y, 'Sair da conta', 'outline', 'logout', w)
    c.text(x2 + w / 2, y + 66, 'Downloads e anotações continuam neste navegador.', 12, MUTED, align='center')
    return h


def h17(c):
    h = 1100
    shell(c, 'config', h)
    heading(c, 'Privacidade')
    settings_nav(c, 'Privacidade')
    x, w = 512, 520
    c.card(x, 152, w, 76, '#10261a', '#1d5c37')
    c.icon('lock', x + 18, 176, 24, ACCENT)
    c.text(x + 56, 182, 'Tudo começa privado', 15, TEXT, 'SemiBold')
    c.text(x + 56, 204, 'Nada aparece até você liberar. Abaixo está o que já escolheu.', 12, MUTED)
    y = h2(c, x, 252, 'Quem pode ver', size=16)
    c.card(x, y, w, 6 * 68 + 8, S2)
    yy = y + 4
    anchor = None
    for i, (t, v, ic) in enumerate([('Meu perfil (nome, foto, endereço)', 'Só quem eu aprovar', 'users'),
                                    ('Calendário de frequência', 'Seguidores aprovados', 'users'),
                                    ('Sequência e estatísticas', 'Só eu', 'lock'),
                                    ('Livros lidos e lendo agora', 'Seguidores aprovados', 'users'),
                                    ('Notas que eu marcar como públicas', 'Todos do servidor', 'server'),
                                    ('Lista de seguidores e seguindo', 'Só eu', 'lock')]):
        if i:
            c.line(x + 16, yy, x + w - 16, yy, S3)
        c.text(x + 18, yy + 29, t, 14, TEXT, 'Medium')
        tag(c, x + 18, yy + 52, v, ic)
        c.rect(x + w - 118, yy + 12, 100, 44, S3 if i == 1 else None, 22, EDGE)
        c.text(x + w - 98, yy + 39, 'Alterar', 13, TEXT, 'SemiBold')
        c.icon('down', x + w - 48, yy + 26, 16, TEXT)
        if i == 1:
            anchor = yy + 60
        yy += 68
    btn(c, x, yy + 20, 'Ver meu perfil como os outros veem', 'outline', 'eye', w)
    tag(c, x, yy + 92, 'Restringir depois não apaga cartões que já foram entregues.', 'info')
    rx, rw = 1052, R - 1052
    y = h2(c, rx, 152, 'Meu cartão público', size=16)
    c.card(rx, y, rw, 6 * 60 + 8, S2)
    card_rows(c, y + 4, rx + 16, rw - 32)
    y += 6 * 60 + 24
    c.card(rx, y, rw, 60, S2)
    c.row(rx + 16, y, rw - 32, 'Pessoas bloqueadas · 1', icon='ban')
    menu(c, x + w - 298, anchor, 280, [('lock', 'Só eu', ''), ('users', 'Seguidores aprovados', 'on'),
                                       ('server', 'Todos do servidor', '')], 1)
    return h


def h18(c):
    h = 1000
    shell(c, 'config', h, 'Buscar usuários')
    heading(c, 'Usuários e convites')
    tag(c, L, 144, 'Administração · mimir.casa.lan', 'shield', BRAND)
    settings_nav_y = 164
    w = 760
    x = btn(c, 1094, 92, 'Criar usuário', 'primary', 'userplus', 160)
    btn(c, x + 10, 92, 'Convidar', 'secondary', 'share', 148)
    y = h2(c, L, settings_nav_y, 'Usuários (4)', size=16)
    c.card(L, y, w, 352, S2)
    for lab, cx in [('Pessoa', 20), ('Papel', 270), ('Bibliotecas', 420), ('Último acesso', 556)]:
        c.text(L + cx, y + 30, lab, 12, MUTED, 'SemiBold')
    c.line(L + 16, y + 42, L + w - 16, y + 42, S3)
    yy = y + 46
    for i, (n, ini, role, ic, libs, last) in enumerate([
            ('Murilo (você)', 'M', 'Administrador', 'shield', 'Todas', 'Agora'),
            ('Ana Exemplo', 'AE', 'Leitora', 'book', '2', 'Hoje'),
            ('Beto Fictício', 'BF', 'Leitor', 'book', '1', 'Há 3 dias'),
            ('Clara Teste', 'CT', 'Desativada', 'lock', 'Nenhuma', 'Há 2 meses')]):
        if i == 1:
            c.rect(L + 8, yy + 2, w - 16, 70, S3, 8)
        c.avatar(L + 40, yy + 37, 20, ini, i + 1)
        c.text(L + 70, yy + 42, n, 14, TEXT, 'SemiBold')
        tag(c, L + 270, yy + 42, role, ic, TEXT)
        c.text(L + 420, yy + 42, libs, 13, TEXT)
        c.text(L + 556, yy + 42, last, 13, MUTED)
        c.icon('more', L + w - 42, yy + 27, 20, MUTED, 3)
        yy += 74
    menu(c, L + w - 232, y + 172, 220, [('edit', 'Editar acesso', ''), ('lock', 'Redefinir senha', ''), ('ban', 'Desativar conta', '')], 0)
    y += 376
    y = h2(c, L, y, 'Convites pendentes (2)', size=16)
    for n, s in [('Para Davi Exemplo', 'Expira em 5 dias · uso único · Ficção'), ('Sem nome', 'Expira em 12 horas · uso único · Ficção')]:
        c.card(L, y, w, 68, S2)
        c.icon('clock', L + 24, y + 23, 22, WARN)
        c.text(L + 60, y + 30, n, 14, TEXT, 'Medium')
        c.text(L + 60, y + 50, s, 12, MUTED)
        btn(c, L + w - 252, y + 12, 'Copiar link', 'raised', 'copy', 130)
        btn(c, L + w - 114, y + 12, 'Revogar', 'danger', 'trash', 102)
        y += 78
    tag(c, L, y + 22, 'Anotações são privadas: nem o administrador vê lápis ou post-its de outra pessoa.', 'lock')
    rx = 1044
    rw = R - rx
    c.card(rx, 164, rw, 512, S2)
    c.text(rx + 18, 196, 'Convite criado', 18, TEXT, 'SemiBold')
    c.icon('close', rx + rw - 38, 178, 20, TEXT)
    c.text(rx + 18, 220, 'Envie o link a quem vai usar o servidor.', 13, MUTED)
    c.rect(rx + 18, 236, rw - 36, 48, S1, 10, '#3a3a3a')
    c.text(rx + 32, 265, 'mimir.casa.lan/convite/7Q4K-M2', 13, TEXT)
    c.icon('copy', rx + rw - 48, 250, 20, TEXT)
    y = 300
    for t, ic, r in [('Validade', 'clock', '7 dias'), ('Bibliotecas', 'library', 'Ficção'), ('Papel', 'user', 'Leitor'), ('Uso único', 'lock', 'on')]:
        y = c.row(rx + 18, y, rw - 36, t, icon=ic, right=r, h=52)
        c.line(rx + 18, y, rx + rw - 18, y, S3)
    qr(c, rx + rw / 2 - 50, 532, 25, 4)
    y = 658 + 34
    btn(c, rx, y, 'Compartilhar link', 'primary', 'share', rw)
    c.text(rx + rw / 2, y + 68, 'Fora da sua rede, só funciona por VPN.', 12, MUTED, align='center')
    return h


# ---------- H19 ----------
def h19(c):
    h = 1060
    shell(c, 'biblioteca', h)
    c.icon('back', L, 84, 20, TEXT)
    c.text(L + 30, 99, 'Torto Arado', 14, MUTED, 'Medium')
    heading(c, 'Gerar narração', y=108)
    c.text(L, 166, 'A geração roda em mimir.casa.lan. Você pode fechar a aba e continuar lendo.', 13, MUTED)
    y0 = 190
    # what
    x, w = L, 420
    c.card(x, y0, w, 706, S2)
    c.cover(x + 18, y0 + 18, 40, 60, 0)
    c.text(x + 72, y0 + 44, 'Torto Arado', 15, TEXT, 'SemiBold')
    c.text(x + 72, y0 + 66, '7 capítulos ainda sem narração', 12, MUTED)
    seg(c, x + 18, y0 + 96, ['Um capítulo', 'Escolhidos', 'Livro inteiro'], 1, w - 36)
    y = y0 + 154
    for n, dur, on in [(6, '≈ 18 min', True), (7, '≈ 15 min', True), (8, '≈ 17 min', True), (9, '≈ 16 min', False),
                       (10, '≈ 19 min', False), (11, '≈ 14 min', False), (12, '≈ 21 min', False)]:
        checkbox(c, x + 20, y + 12, on)
        c.text(x + 54, y + 27, f'Capítulo {n}', 14, TEXT, 'Medium' if on else 'Regular')
        c.text(x + w - 20, y + 27, dur, 12, MUTED, align='right')
        c.line(x + 18, y + 44, x + w - 18, y + 44, S3)
        y += 45
    hints(c, x + 20, y + 14, [('Shift', '+ clique seleciona um intervalo')])
    # voice + estimate
    x2, w2 = 700, 344
    c.card(x2, y0, w2, 706, S2)
    c.text(x2 + 18, y0 + 32, 'Voz', 16, TEXT, 'SemiBold')
    y = y0 + 46
    for v, sub, on in [('Clara', 'Feminina · pausada', True), ('Bento', 'Masculina · grave', False), ('Iara', 'Feminina · expressiva', False)]:
        c.rect(x2 + 12, y, w2 - 24, 60, S3 if on else S1, 10, ACCENT if on else None, 1.5)
        radio(c, x2 + 34, y + 30, on)
        c.text(x2 + 56, y + 27, v, 14, TEXT, 'Medium')
        c.text(x2 + 56, y + 46, sub, 12, MUTED)
        c.circle(x2 + w2 - 42, y + 30, 20, S2 if on else S3)
        c.icon('play', x2 + w2 - 50, y + 22, 16, TEXT)
        y += 68
    c.row(x2 + 18, y, w2 - 36, 'Corrigir pronúncia', '2 correções salvas', 'edit', 'next', 60)
    y += 78
    c.text(x2 + 18, y + 16, 'Estimativa', 16, TEXT, 'SemiBold')
    y += 30
    for k, v in [('Duração do áudio', '≈ 50 min'), ('Tempo no servidor', '≈ 12 min'), ('Espaço no navegador', '≈ 24 MB'), ('Começa', 'depois de 1 tarefa')]:
        c.text(x2 + 18, y + 20, k, 13, MUTED)
        c.text(x2 + w2 - 18, y + 20, v, 13, TEXT, 'SemiBold', align='right')
        y += 30
    c.row(x2 + 18, y + 16, w2 - 36, 'Baixar quando ficar pronto', 'Para ouvir sem conexão', right='on')
    btn(c, x2 + 18, y0 + 640, 'Gerar 3 capítulos', 'primary', 'voice', w2 - 36, 48)
    # queue
    x3 = 1060
    w3 = R - x3
    c.card(x3, y0, w3, 706, S2)
    c.text(x3 + 18, y0 + 32, 'Fila de geração', 16, TEXT, 'SemiBold')
    tag(c, x3 + 18, y0 + 56, 'mimir.casa.lan · gerando 1 de 3', 'server')
    y = y0 + 74
    c.card(x3 + 12, y, w3 - 24, 124, S3)
    c.cover(x3 + 24, y + 14, 32, 48, 1)
    c.text(x3 + 68, y + 32, 'Vidas Secas · capítulo 2', 13, TEXT, 'SemiBold')
    c.text(x3 + 68, y + 52, 'Voz Clara · faltam ≈ 2 min', 12, MUTED)
    c.progress(x3 + 24, y + 76, w3 - 48, .62, h=6)
    c.text(x3 + 24, y + 105, '62% · 118 de 190 frases', 12, MUTED)
    btn(c, x3 + w3 - 118, y + 84, 'Cancelar', 'outline', None, 94, 32)
    y += 144
    c.text(x3 + 18, y + 14, 'Na sequência', 13, MUTED, 'SemiBold')
    c.text(x3 + w3 - 18, y + 14, 'Arraste para reordenar', 11, MUTED, align='right')
    y += 26
    for t, s in [('Vidas Secas · capítulo 3', '≈ 4 min no servidor'), ('Duna · livro inteiro', '48 capítulos · ≈ 3 h')]:
        c.icon('drag', x3 + 16, y + 18, 20, MUTED, 3)
        c.text(x3 + 46, y + 25, t, 13, TEXT, 'Medium')
        c.text(x3 + 46, y + 45, s, 12, MUTED)
        c.icon('close', x3 + w3 - 36, y + 18, 18, MUTED)
        y += 60
    c.text(x3 + 18, y + 30, 'Concluídos hoje', 13, MUTED, 'SemiBold')
    y += 42
    for t, s in [('Torto Arado · capítulo 5', '17 min · baixado'), ('Torto Arado · capítulo 4', '15 min · no servidor')]:
        c.icon('check', x3 + 18, y + 18, 20, ACCENT, 2.4)
        c.text(x3 + 48, y + 25, t, 13, TEXT, 'Medium')
        c.text(x3 + 48, y + 45, s, 12, MUTED)
        c.icon('play', x3 + w3 - 36, y + 18, 18, TEXT)
        y += 60
    tag(c, x3 + 18, y0 + 682, 'Sem conexão, a fila segue no servidor.', 'info')
    return h


def h20(c):
    h = 900
    c.side_rail(h, 'biblioteca')
    heading(c, 'Biblioteca', 'Só neste computador · sem servidor e sem conta')
    x = btn(c, 996, 92, 'Importar arquivos', 'primary', 'upload', 196)
    btn(c, x + 10, 92, 'Adicionar pasta', 'outline', 'library', R - x - 10)
    books = [('Vidas Secas', 'Graciliano Ramos', 1, .42), ('O Alienista', 'Machado de Assis', 7, .1),
             ('Iracema', 'José de Alencar', 2, None), ('Dom Casmurro', 'Machado de Assis', 4, 1.0),
             ('O Cortiço', 'Aluísio Azevedo', 5, None), ('Kindred', 'Octavia E. Butler', 6, None)]
    y = h2(c, L, 184, 'Todos os livros')
    for i, (t, a, ci, p) in enumerate(books):
        c.book(L + (i % 4) * 190, y + (i // 4) * 320, 168, ci, t, a, p)
    x, w = 1052, R - 1052
    y = h2(c, x, 184, 'Pastas acompanhadas', size=16)
    c.card(x, y, w, 144, S2)
    c.row(x + 16, y + 8, w - 32, 'Downloads', '4 livros', 'download', 'on', 64)
    c.row(x + 16, y + 72, w - 32, 'Documentos/Livros', '2 livros', 'library', 'on', 64)
    tag(c, x, y + 176, 'Os arquivos originais não são alterados.', 'info')
    c.card(x, y + 204, w, 140, S2)
    c.text(x + 18, y + 234, 'Tem um servidor Mimir?', 14, TEXT, 'SemiBold')
    c.text(x + 18, y + 256, 'Conectar é opcional.', 12, MUTED)
    btn(c, x + 18, y + 276, 'Conectar', 'raised', 'server', w - 36)
    return h


SCREENS = [(n, W, f) for n, f in [
    ('H01 Biblioteca em grade', h01), ('H02 Detalhes do livro', h02), ('H03 Buscar com resultados', h03),
    ('H04 Coleções e série', h04), ('H05 Downloads e importar', h05), ('H06 Leitor', h06),
    ('H07 Leitor seleção e atalhos', h07), ('H08 Leitor anotações e aparência', h08), ('H09 Ouvindo com destaque', h09),
    ('H10 Caderno', h10), ('H11 Post-its pendentes', h11), ('H12 Meu perfil', h12), ('H13 Cartão recebido', h13),
    ('H14 Pessoas', h14), ('H15 Estatísticas e metas', h15), ('H16 Configurações', h16), ('H17 Privacidade', h17),
    ('H18 Usuários e convites', h18), ('H19 Gerar narração', h19),
    ('H20 Biblioteca sem servidor', h20)]]
