import random
from datetime import date, timedelta
from ui import *

TITLE = 'D · Perfil e pessoas'

ICONS['qr'] = 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h3v3h-3z M20 14v.5 M20 18v2h-3 M14 20v.5'
ICONS['copy'] = 'M9 9h11v11H9z M15 9V4H4v11h5'
ICONS['ban'] = 'M12 3a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M5.6 5.6 18.4 18.4'
ICONS['calendar'] = 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4'
ICONS['minus'] = 'M5 12h14'

# ---------- reading data ----------
TODAY = date(2026, 12, 28)
MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto',
       'setembro', 'outubro', 'novembro', 'dezembro']
ABR = [m[:3] for m in MES]
LEVELS = ['#2a2a2a', '#155230', '#178a42', '#1ed760', '#b4ffcf']
RANGES = ['0', '1–10', '11–25', '26–50', '51+']


def gen(seed, rest, streak, scale=1.0):
    rnd = random.Random(seed)
    data = {}
    d = date(2026, 1, 1)
    while d <= TODAY:
        v = 0 if rnd.random() < rest else max(1, int(rnd.triangular(2, 74, 16) * scale))
        data[d] = v
        d += timedelta(1)
    for i in range(streak):
        k = TODAY - timedelta(i)
        data[k] = data[k] or 14 + i % 9
    data[TODAY - timedelta(streak)] = 0
    return data


ME = gen(7, 0.27, 12)
LIA = gen(23, 0.4, 5, 1.15)
ME[date(2026, 12, 27)] = 46
ME[TODAY] = 24


def level(v):
    return 0 if v == 0 else 1 if v <= 10 else 2 if v <= 25 else 3 if v <= 50 else 4


def fmt(n):
    return f'{n:,}'.replace(',', '.')


def total(data, month=None):
    return sum(v for d, v in data.items() if month is None or d.month == month)


def days(data, month=None):
    return sum(1 for d, v in data.items() if v and (month is None or d.month == month))


def longest(data):
    best = run = 0
    for d in sorted(data):
        run = run + 1 if data[d] else 0
        best = max(best, run)
    return best


FIRST_SUNDAY = date(2025, 12, 28)


# What may leave a device for another server. The server admin pre-approves the list;
# without a server the app applies these same defaults. state: on | off | locked
CARD_ITEMS = [
    ('Nome e foto', 'Como você aparece', 'on'),
    ('Livros lidos', 'Só título e autor', 'on'),
    ('Páginas por dia', 'O mapa de quadradinhos', 'on'),
    ('Sequência e totais', 'Dias seguidos, livros, páginas', 'off'),
    ('Notas públicas', 'Bloqueado pelo servidor', 'locked'),
    ('Lendo agora', 'Bloqueado pelo servidor', 'locked'),
]
SEEN = date(2026, 12, 26)
LIA_CARD = {d: (v if d <= SEEN else 0) for d, v in LIA.items()}


# ---------- components ----------
def panel(c, x, y, w, h):
    c.card(x, y, w, h, S1, '#303030')


def legend(c, x, y, size=12):
    """Intensity legend with page ranges. Returns width."""
    c.text(x, y + 9, 'Páginas/dia', 11, MUTED)
    xx = x + 72
    for col, lab in zip(LEVELS, RANGES):
        c.rect(xx, y, size, size, col, 3)
        c.text(xx + size + 4, y + 10, lab, 11, MUTED)
        xx += size + 10 + len(lab) * 6.4
    return xx - x


def grid(c, x, y, data, w0, w1, cell, pitch, sel=None, known=TODAY):
    """Weeks w0..w1-1 of 2026, Sunday on top. Month labels above y."""
    last_label = -9
    for w in range(w0, w1):
        gx = x + (w - w0) * pitch
        for dow in range(7):
            d = FIRST_SUNDAY + timedelta(w * 7 + dow)
            if d.year != 2026 or d > TODAY:
                continue
            gy = y + dow * pitch
            if d > known:  # no data: outline + dash, never the 'zero pages' square
                c.rect(gx + .5, gy + .5, cell - 1, cell - 1, None, 3, EDGE)
                c.line(gx + 4, gy + cell / 2, gx + cell - 4, gy + cell / 2, EDGE)
                continue
            c.rect(gx, gy, cell, cell, LEVELS[level(data[d])], 3)
            if d == (sel or TODAY):
                c.rect(gx - 1, gy - 1, cell + 2, cell + 2, None, 4, TEXT, 1.5)
            if d.day == 1 and w - last_label > 2:
                c.text(gx, y - 8, ABR[d.month - 1], 11, MUTED)
                last_label = w


def heat_card(c, y, data, title='Frequência de leitura', actions=True, known=TODAY):
    """Phone heatmap: last 18 weeks, scroll hinted by a cut column + scrollbar."""
    h = 324 if actions else 258
    panel(c, 16, y, 358, h)
    c.text(28, y + 28, title, 15, TEXT, 'SemiBold')
    pages = sum(v for d, v in data.items() if d >= FIRST_SUNDAY + timedelta(35 * 7))
    nd = sum(1 for d, v in data.items() if v and d >= FIRST_SUNDAY + timedelta(35 * 7))
    c.text(28, y + 48, f'Últimas 18 semanas: {fmt(pages)} páginas em {nd} dias', 12, MUTED)
    gy = y + 78
    for i, l in ((1, 'seg'), (3, 'qua'), (5, 'sex')):
        c.text(27, gy + i * 17 + 11, l, 10, MUTED)
    # half column peeking from the left
    for dow in range(7):
        d = FIRST_SUNDAY + timedelta(34 * 7 + dow)
        c.rect(52, gy + dow * 17, 5, 14, LEVELS[level(data[d])], 2)
    grid(c, 60, gy, data, 35, 53, 14, 17, known=known)
    sy = gy + 126
    c.icon('back', 28, sy - 6, 16, MUTED)
    c.rect(52, sy, 311, 4, S3, 2)
    c.rect(254, sy, 109, 4, EDGE, 2)
    c.text(52, sy + 22, 'Deslize para ver os meses anteriores', 11, MUTED)
    legend(c, 28, sy + 36)
    if actions:
        c.button(28, y + h - 58, 163, 'Ano completo', 'secondary', h=44)
        c.button(199, y + h - 58, 163, 'Ver o dia', 'secondary', h=44)
    return y + h + 12


def origin(c, x, y, external, server=None):
    """Icon + label: which server a person is on. y is text baseline."""
    ic = 'globe' if external else 'server'
    col = '#8cc4f0' if external else MUTED
    c.icon(ic, x, y - 11, 13, col)
    label = 'Cartão recebido · fora do servidor' if external else 'Seu servidor'
    c.text(x + 18, y, label, 11, col, 'Medium')


def person(c, y, name, handle, ini, i, external, right=None, h=76, x=16):
    c.avatar(x + 22, y + h / 2, 22, ini, i)
    c.text(x + 56, y + 23, name, 14, TEXT, 'SemiBold')
    c.text(x + 56, y + 42, 'Atualizado em 26 dez' if external else handle, 12, MUTED)
    origin(c, x + 56, y + 62, external)
    if right == 'next':
        c.icon('next', 354, y + h / 2 - 10, 20, MUTED)
    elif right:
        label, kind, w = right
        c.button(374 - w, y + 8, w, label, kind, h=44)
    return y + h


def segmented(c, y, items, on, x=16, w=358):
    c.rect(x, y, w, 48, S2, 24)
    step = (w - 4) / len(items)
    for i, s in enumerate(items):
        if i == on:
            c.rect(x + 2 + i * step, y + 2, step, 44, TEXT, 22)
        c.text(x + 2 + i * step + step / 2, y + 29, s, 13, BG if i == on else TEXT,
               'SemiBold' if i == on else 'Regular', align='center')
    return y + 62


def chips(c, y, items, on=0, x=16):
    for i, s in enumerate(items):
        x = c.chip(x, y, s, i == on, 'check' if i == on else None, h=44) + 8
    return y + 56


def stat(c, x, y, w, icon, value, label, col=MUTED):
    panel(c, x, y, w, 88)
    c.icon(icon, x + 14, y + 14, 20, col)
    c.text(x + 14, y + 61, value, 22, TEXT, 'SemiBold')
    c.text(x + 14, y + 78, label, 11, MUTED)


def note(c, y, kind, book, page, text, when, lines=3, excerpt=False):
    h = 92 + lines * 20
    panel(c, 16, y, 358, h)
    if kind == 'lapis':
        c.icon('pencil', 28, y + 14, 16, ACCENT)
        c.text(50, y + 27, 'Lápis', 12, TEXT, 'SemiBold')
    else:
        fill, _, ic, lab = POSTIT[kind]
        c.rect(26, y + 11, len(lab) * 7.2 + 36, 24, fill, 12)
        c.icon(ic, 34, y + 16, 14, TEXT)
        c.text(53, y + 27, lab, 12, TEXT, 'SemiBold')
    c.icon('globe', 270, y + 17, 12, MUTED)
    c.text(362, y + 27, 'Nota pública', 11, MUTED, align='right')
    c.para(28, y + 44, 334, lines * 20 + 4, text, 13, TEXT, leading=20,
           font=SERIF if excerpt else FONT)
    c.text(28, y + h - 30, book, 12, TEXT, 'Medium')
    c.text(28, y + h - 12, f'{page} · {when}', 11, MUTED)
    return y + h + 10


def topbar(c, title, actions=()):
    c.status_bar()
    return c.topbar(title, actions=actions)


# ---------- D01 ----------
def d01(c):
    c.status_bar()
    c.text(16, 66, 'Perfil', 30, TEXT, 'SemiBold')
    c.icon('share', 306, 46, 22)
    c.icon('settings', 350, 46, 22)
    c.avatar(56, 130, 40, 'MU', 0)
    c.text(112, 118, 'Murilo', 22, TEXT, 'SemiBold')
    c.text(112, 140, 'murilo@mimir.casa.lan', 13, MUTED)
    c.icon('lock', 112, 150, 13, MUTED)
    c.text(130, 161, 'Perfil privado', 12, MUTED)
    for x, n, l in ((16, '14', 'seguidores'), (201, '18', 'seguindo')):
        panel(c, x, 188, 173, 56)
        c.text(x + 16, 222, n, 18, TEXT, 'SemiBold')
        c.text(x + 48, 222, l, 13, MUTED)
        c.icon('next', x + 141, 206, 20, MUTED)
    c.button(16, 256, 234, 'Adicionar pessoas', 'primary', 'userplus', h=44)
    c.button(258, 256, 116, 'Pedidos · 2', 'outline', h=44)
    y = 316
    c.card(16, y, 358, 88, '#2a170c', '#6b3416')
    c.icon('flame', 30, y + 22, 40, BRAND)
    c.text(84, y + 40, '12 dias seguidos', 20, TEXT, 'SemiBold')
    c.text(84, y + 62, f'Recorde: {longest(ME)} dias · hoje já contou', 12, MUTED)
    y += 100
    stat(c, 16, y, 175, 'file', fmt(total(ME)), 'páginas em 2026')
    stat(c, 199, y, 175, 'book', '23', 'livros lidos em 2026')
    stat(c, 16, y + 96, 175, 'calendar', str(days(ME)), 'dias com leitura em 2026')
    stat(c, 199, y + 96, 175, 'clock', '214 h', 'tempo de leitura em 2026')
    y += 196
    panel(c, 16, y, 358, 56)
    c.icon('gauge', 30, y + 17, 22, MUTED)
    c.text(64, y + 33, 'Estatísticas do mês e do ano', 14, TEXT, 'Medium')
    c.icon('next', 344, y + 18, 20, MUTED)
    y += 68
    y = heat_card(c, y, ME)
    panel(c, 16, y, 358, 96)
    c.icon('target', 30, y + 16, 22, ACCENT)
    c.text(64, y + 32, 'Meta de hoje: 20 páginas', 14, TEXT, 'SemiBold')
    c.icon('next', 344, y + 16, 20, MUTED)
    c.progress(30, y + 52, 330, 1, h=8)
    c.icon('check', 30, y + 68, 16, ACCENT)
    c.text(52, y + 81, f'Cumprida: {ME[TODAY]} de 20 páginas', 12, MUTED)
    y += 116
    y = c.section(16, y, 'Livros lidos', 'Ver os 23')
    for i, (t, a) in enumerate([('Vidas Secas', 'Graciliano Ramos'), ('A Hora da Estrela', 'Clarice Lispector'), ('Duna', 'Frank Herbert')]):
        c.book(16 + i * 122, y + 4, 114, (1, 4, 5)[i], t, a)
    y += 244
    y = c.section(16, y, 'Minhas notas públicas', 'Ver as 9')
    y = note(c, y, 'ideia', 'Rápido e Devagar · Daniel Kahneman', 'p. 112',
             'Anotar antes da reunião a minha primeira estimativa, para comparar com a que sai depois da conversa.', '22 dez', 2)
    y += 10
    y = c.section(16, y, 'Amigos', 'Ver todos')
    y = person(c, y, 'Marina Duarte', 'marina@mimir.casa.lan', 'MD', 4, False, 'next')
    y = person(c, y, 'Lia Ferraz', 'lia', 'LF', 3, True, 'next')
    y += 8
    c.button(16, y, 358, 'Atividade dos amigos', 'secondary', 'users')
    h = y + 48 + 24 + 64
    c.bottom_nav(h, 'perfil')
    return h


# ---------- D02 tablet ----------
def d02(c):
    c.side_rail(800, 'perfil')
    x = 272
    c.icon('back', x - 4, 36, 24)
    c.text(x + 36, 55, 'Ano completo', 24, TEXT, 'SemiBold')
    xx = 1010
    for i, s in enumerate(['2025', '2026']):
        xx = c.chip(xx, 26, s, i == 1, 'check' if i else None, h=44) + 8
    c.button(1164, 26, 76, 'Tabela', 'outline', h=44)
    c.text(x, 94, f'{fmt(total(ME))} páginas em {days(ME)} dias · sequência atual de 12 dias · maior sequência de {longest(ME)} dias', 13, MUTED)
    c.card(x - 8, 112, 976, 228, BG)
    gx, gy = x + 46, 156
    for i, l in ((1, 'seg'), (3, 'qua'), (5, 'sex')):
        c.text(x + 10, gy + i * 17 + 11, l, 11, MUTED)
    sel = date(2026, 12, 27)
    grid(c, gx, gy, ME, 0, 53, 14, 17, sel)
    legend(c, gx, 300)
    c.text(x + 946, 310, 'Toque em um dia para ver os livros', 12, MUTED, align='right')
    c.text(x, 376, 'Mês a mês, em números', 17, TEXT, 'SemiBold')
    top = max(total(ME, m) for m in range(1, 13))
    for m in range(1, 13):
        col, r = (m - 1) % 4, (m - 1) // 4
        bx, by = x - 8 + col * 180, 392 + r * 128
        c.card(bx, by, 170, 116, BG)
        c.text(bx + 14, by + 26, MES[m - 1].capitalize(), 13, MUTED, 'Medium')
        c.text(bx + 14, by + 58, fmt(total(ME, m)), 22, TEXT, 'SemiBold')
        c.text(bx + 14, by + 77, 'páginas', 11, MUTED)
        c.progress(bx + 14, by + 88, 142, total(ME, m) / top)
        c.text(bx + 14, by + 106, f'{days(ME, m)} dias com leitura', 11, MUTED)
    px = 984
    c.card(px, 360, 264, 408, BG)
    c.text(px + 16, 390, 'Domingo, 27 de dezembro', 14, TEXT, 'SemiBold')
    c.text(px + 16, 430, '46', 32, TEXT, 'SemiBold')
    c.text(px + 64, 430, 'páginas · 58 min', 13, MUTED)
    for k, (t, p, rng, i) in enumerate([('Torto Arado', 31, 'p. 98 a 128', 0), ('Rápido e Devagar', 15, 'p. 204 a 218', 1)]):
        yy = 452 + k * 84
        c.cover(px + 16, yy, 44, 66, i)
        c.text(px + 72, yy + 20, t, 13, TEXT, 'Medium')
        c.text(px + 72, yy + 40, f'{p} páginas', 12, TEXT)
        c.text(px + 72, yy + 58, rng, 11, MUTED)
    c.button(px + 16, 704, 112, 'Anterior', 'secondary', h=44)
    c.button(px + 136, 704, 112, 'Seguinte', 'secondary', h=44)
    return 800


def d02b(c):
    y = topbar(c, 'Ano completo')
    c.chip(16, y + 4, '2025', h=44)
    c.chip(90, y + 4, '2026', True, 'check', h=44)
    y += 68
    c.text(16, y + 16, f'{fmt(total(ME))} páginas em {days(ME)} dias de leitura', 14, TEXT, 'Medium')
    legend(c, 16, y + 30)
    y += 62
    for m in range(1, 13):
        col, r = (m - 1) % 3, (m - 1) // 3
        bx, by = 16 + col * 122, y + r * 162
        c.text(bx, by + 14, MES[m - 1].capitalize(), 13, TEXT, 'SemiBold')
        first = date(2026, m, 1)
        off = (first.weekday() + 1) % 7
        d = first
        while d.month == m:
            k = off + d.day - 1
            cx, cy = bx + (k % 7) * 16, by + 24 + (k // 7) * 16
            if d <= TODAY:
                c.rect(cx, cy, 13, 13, LEVELS[level(ME[d])], 3)
                if d == TODAY:
                    c.rect(cx - 1, cy - 1, 15, 15, None, 4, TEXT, 1.5)
            else:
                c.rect(cx + .5, cy + .5, 12, 12, None, 3, S3)
            d += timedelta(1)
        c.text(bx, by + 132, f'{fmt(total(ME, m))} páginas', 12, TEXT)
        c.text(bx, by + 148, f'{days(ME, m)} dias', 11, MUTED)
    y += 4 * 162 + 12
    c.text(195, y + 14, 'Toque em um mês para ampliar e escolher o dia.', 12, MUTED, align='center')
    y += 32
    c.button(16, y, 358, 'Ver dia a dia em tabela', 'secondary', 'list')
    return max(844, y + 48 + 24)


# ---------- D03 ----------
def d03(c):
    c.status_bar()
    c.text(16, 66, 'Perfil', 30, TEXT, 'SemiBold')
    heat_card(c, 96, ME, actions=False)
    y = c.sheet(286, 558)
    c.text(20, y + 18, 'Domingo, 27 de dezembro', 18, TEXT, 'SemiBold')
    c.icon('close', 346, y + 1, 22, MUTED)
    y += 34
    for x, v, l in ((20, '46', 'páginas'), (140, '58 min', 'de leitura'), (260, '2', 'livros')):
        c.card(x, y, 110, 64, S2)
        c.text(x + 12, y + 30, v, 20, TEXT, 'SemiBold')
        c.text(x + 12, y + 50, l, 11, MUTED)
    y += 82
    for t, a, p, rng, tm, i in (('Torto Arado', 'Itamar Vieira Junior', 31, 'p. 98 a 128', '39 min', 0),
                                ('Rápido e Devagar', 'Daniel Kahneman', 15, 'p. 204 a 218', '19 min', 1)):
        c.cover(20, y, 48, 72, i)
        c.text(80, y + 18, t, 14, TEXT, 'SemiBold')
        c.text(80, y + 37, a, 12, MUTED)
        c.text(80, y + 62, f'{rng} · {tm}', 12, MUTED)
        c.text(370, y + 18, f'{p} pág.', 14, TEXT, 'SemiBold', align='right')
        c.progress(20, y + 82, 350, p / 46)
        y += 104
    c.icon('headphones', 20, y, 18, MUTED)
    c.text(46, y + 14, '12 dessas páginas foram ouvidas na narração.', 12, MUTED)
    c.icon('lock', 20, y + 26, 18, MUTED)
    c.text(46, y + 40, 'Os títulos deste dia só aparecem para você.', 12, MUTED)
    c.button(20, 772, 171, '26 dez', 'secondary', 'back', h=48)
    c.button(199, 772, 171, '28 dez', 'secondary', 'next', h=48)
    return 844


# ---------- D04 ----------
def qr(c, x, y, n=25, k=6):
    c.rect(x - 12, y - 12, n * k + 24, n * k + 24, '#ffffff', 10)
    rnd = random.Random(3)
    finders = ((0, 0), (n - 7, 0), (0, n - 7))
    for i in range(n):
        for j in range(n):
            if any(fx - 1 <= i <= fx + 7 and fy - 1 <= j <= fy + 7 for fx, fy in finders):
                continue
            if rnd.random() < 0.48:
                c.rect(x + i * k, y + j * k, k, k, BG)
    for fx, fy in finders:
        c.rect(x + fx * k, y + fy * k, 7 * k, 7 * k, BG, 4)
        c.rect(x + (fx + 1) * k, y + (fy + 1) * k, 5 * k, 5 * k, '#ffffff', 2)
        c.rect(x + (fx + 2) * k, y + (fy + 2) * k, 3 * k, 3 * k, BG, 2)


def card_rows(c, y, x=16, w=358, editable=True):
    """Switch list of what goes into the public card."""
    for title, sub_, state in CARD_ITEMS:
        if state == 'locked':
            c.row(x, y, w, title, sub_, 'lock', None, 60, MUTED)
        else:
            c.row(x, y, w, title, sub_, None, state if editable else None, 60)
        y += 60
    return y


def d04(c):
    y = topbar(c, 'Adicionar pessoas')
    y = c.section(16, y + 4, 'No seu servidor', None)
    y = c.field(16, y, 358, None, 'davi', 'search')
    panel(c, 16, y, 358, 140)
    person(c, y + 6, 'Davi Rocha', 'davi@mimir.casa.lan', 'DR', 5, False, x=28)
    c.button(28, y + 86, 334, 'Pedir para seguir', 'primary', 'userplus', h=44)
    y += 160
    y = c.section(16, y, 'De fora do servidor', None)
    c.para(16, y, 358, 60, 'Nenhum servidor é exposto. A pessoa mostra o cartão dela no celular ou envia o arquivo.', 13, MUTED, leading=19)
    y += 56
    y = c.button(16, y, 358, 'Ler QR code de um cartão', 'secondary', 'qr') + 12
    y = c.button(16, y, 358, 'Importar arquivo de cartão', 'outline', 'file') + 24
    y = c.button(16, y, 358, 'Mostrar o meu cartão', 'ghost', 'share')
    return max(844, y + 40)


# ---------- D05 ----------
def d05(c):
    y = topbar(c, 'Pedidos e cartões')
    y = c.section(16, y + 4, 'Pedidos do seu servidor · 1', None)
    panel(c, 16, y, 358, 156)
    person(c, y + 6, 'Rafa Teixeira', 'rafa@mimir.casa.lan', 'RT', 2, False, x=28)
    c.text(84, y + 92, 'quer seguir você · há 2 h', 12, MUTED)
    c.button(28, y + 102, 163, 'Aceitar', 'primary', 'check', h=44)
    c.button(199, y + 102, 163, 'Recusar', 'secondary', 'close', h=44)
    y += 180
    y = c.section(16, y, 'Cartão para conferir', None)
    panel(c, 16, y, 358, 250)
    person(c, y + 6, 'Tiago Nunes', 'tiago@cartao', 'TN', 6, True, x=28)
    c.text(28, y + 104, 'Arquivo tiago.mimircard traz:', 12, TEXT, 'Medium')
    for i, t in enumerate(('Nome e foto', '12 livros lidos', 'Páginas por dia de 2026')):
        c.icon('check', 28, y + 116 + i * 22, 16, ACCENT, 2.4)
        c.text(52, y + 129 + i * 22, t, 12, MUTED)
    c.button(28, y + 192, 163, 'Adicionar', 'primary', 'check', h=44)
    c.button(199, y + 192, 163, 'Descartar', 'secondary', 'close', h=44)
    y += 274
    c.icon('lock', 16, y, 18, MUTED)
    c.para(44, y, 330, 60, 'Adicionar um cartão não envia nada seu de volta. Para isso, mostre o seu.', 12, MUTED, leading=18)
    return max(844, y + 60)


# ---------- D06 ----------
def d06(c):
    y = topbar(c, 'Pessoas', actions=('userplus',))
    y = segmented(c, y + 4, ['Seguindo · 18', 'Seguidores · 14'], 0)
    y = c.field(16, y, 358, None, '', 'search', hint='Buscar nesta lista')
    y = chips(c, y, ['Todos', 'Meu servidor', 'Cartões'])
    y = c.section(16, y, 'No seu servidor · 14', 'Ver os 14')
    for p in (('Marina Duarte', 'marina@mimir.casa.lan', 'MD', 4), ('Rafa Teixeira', 'rafa@mimir.casa.lan', 'RT', 2),
              ('Davi Rocha', 'davi@mimir.casa.lan', 'DR', 5)):
        y = person(c, y, *p, False, ('Seguindo', 'outline', 100))
    y += 12
    y = c.section(16, y, 'Cartões recebidos · 4', 'Ver os 4')
    for p in (('Lia Ferraz', 'lia', 'LF', 3), ('Tiago Nunes', 'tiago', 'TN', 6),
              ('Bia Monteiro', 'bia', 'BM', 1), ('Caio Prado', 'caio', 'CP', 7)):
        y = person(c, y, *p, True, 'next')
    return max(844, y + 24)


# ---------- D07 / D14 ----------
def lia_header(c, y):
    """Someone from outside the server: only what their card carries."""
    c.avatar(56, y + 44, 40, 'LF', 3)
    c.text(112, y + 32, 'Lia Ferraz', 22, TEXT, 'SemiBold')
    origin(c, 112, y + 56, True)
    c.text(112, y + 78, 'Recebido em 26 dez por QR code', 12, MUTED)
    return y + 104


def lia_stats(c, y):
    stat(c, 16, y, 114, 'flame', '5', 'dias seguidos', BRAND)
    stat(c, 138, y, 114, 'book', '17', 'livros em 2026')
    stat(c, 260, y, 114, 'file', fmt(total(LIA)), 'páginas em 2026')
    return y + 100


def d07(c):
    y = topbar(c, 'Cartão de Lia', actions=('more',))
    y = lia_header(c, y + 8)
    c.button(16, y, 358, 'Ler um cartão mais novo', 'secondary', 'qr', h=44)
    y = lia_stats(c, y + 56)
    y = heat_card(c, y, LIA_CARD, 'Frequência até 26 dez', actions=False, known=SEEN)
    y += 8
    y = c.section(16, y, 'Livros lidos', 'Ver os 17')
    for i, (t, a) in enumerate([('A Hora da Estrela', 'Clarice Lispector'), ('Kindred', 'Octavia E. Butler'), ('Sapiens', 'Yuval N. Harari')]):
        c.book(16 + i * 122, y + 4, 114, (4, 6, 7)[i], t, a)
    y += 256
    c.icon('lock', 16, y, 18, MUTED)
    c.para(44, y, 330, 60, 'É uma cópia guardada neste aparelho. Só muda quando Lia enviar um cartão novo.', 12, MUTED, leading=18)
    return max(844, y + 64)


def d14(c):
    y = topbar(c, 'Perfil', actions=('more',))
    y += 4
    c.card(16, y, 358, 138, '#2b2109', '#7a5a0f')
    c.icon('cloudoff', 30, y + 16, 22, WARN)
    c.text(62, y + 32, 'mimir.casa.lan não respondeu', 14, TEXT, 'SemiBold')
    c.text(62, y + 54, 'Cópia salva em 26 dez, às 21:14.', 12, MUTED)
    c.button(30, y + 78, 330, 'Tentar de novo', 'outline', 'sync', h=44)
    y += 158
    c.avatar(56, y + 44, 40, 'MD', 4)
    c.text(112, y + 40, 'Marina Duarte', 22, TEXT, 'SemiBold')
    origin(c, 112, y + 64, False)
    y = lia_stats(c, y + 104)
    y = heat_card(c, y, LIA_CARD, 'Frequência até 26 dez', actions=False, known=SEEN)
    c.text(16, y + 8, 'Quadrado com traço (27 e 28 dez): sem dados.', 12, WARN)
    y += 32
    c.icon('info', 16, y + 8, 18, MUTED)
    c.para(44, y + 8, 330, 44, 'Sua leitura, seu caderno e seus post-its continuam funcionando.', 12, MUTED, leading=18)
    return max(844, y + 76)


# ---------- D08 ----------
def d08(c):
    y = topbar(c, 'Notas públicas de Marina', actions=('search',))
    origin(c, 16, y + 14, False)
    y += 30
    y = chips(c, y, ['Todas', 'Lápis', 'Post-its', 'Por livro'])
    y = note(c, y, 'conversar', 'Torto Arado · Itamar Vieira Junior', 'p. 74',
             'Quero conversar sobre como a casa muda de sentido ao longo desta parte.', '20 dez', 2)
    y = note(c, y, 'lapis', 'Cem Anos de Solidão · Gabriel García Márquez', 'p. 188',
             '(Texto de exemplo no lugar do trecho sublinhado: a tarde passou devagar e ninguém quis acender a luz da sala.)', '18 dez', 3, True)
    panel(c, 16, y, 358, 150)
    c.icon('eye', 30, y + 18, 20, MUTED)
    c.text(60, y + 33, 'Pode conter spoiler', 14, TEXT, 'SemiBold')
    c.text(30, y + 60, 'Torto Arado, p. 201 · você está na p. 128.', 12, MUTED)
    c.button(30, y + 84, 330, 'Mostrar mesmo assim', 'outline', h=44)
    y += 160
    y = note(c, y, 'pesquisar', 'Sapiens · Yuval N. Harari', 'p. 56',
             'Procurar uma fonte mais recente sobre este ponto antes de repetir por aí.', '11 dez', 2)
    y = note(c, y, 'ideia', 'Kindred · Octavia E. Butler', 'p. 92',
             'Boa leitura para propor no clube do mês que vem.', '2 dez', 1)
    c.button(16, y + 4, 358, 'Carregar mais', 'secondary')
    return max(844, y + 76)


# ---------- D09 ----------
def d09(c):
    y = topbar(c, 'Livros lidos', actions=('search', 'filter'))
    y = chips(c, y + 4, ['2026 · 23', '2025 · 15', 'Todos'])
    for month, items in (('Dezembro', (('Vidas Secas', 'Graciliano Ramos', '19 dez · 9 dias · 176 pág.', 1, True),
                                       ('A Hora da Estrela', 'Clarice Lispector', '8 dez · 4 dias · 88 pág.', 4, False))),
                         ('Novembro', (('Duna', 'Frank Herbert', '27 nov · 24 dias · 680 pág.', 5, True),
                                       ('Kindred', 'Octavia E. Butler', '3 nov · 11 dias · 432 pág.', 6, False))),
                         ('Outubro', (('Sapiens', 'Yuval N. Harari', '21 out · 30 dias · 464 pág.', 7, True),
                                      ('Dom Casmurro', 'Machado de Assis', '6 out · 12 dias · 256 pág.', 2, True)))):
        y = c.section(16, y, month, None)
        for t, a, meta, i, shared in items:
            c.cover(16, y, 56, 84, i)
            c.text(86, y + 18, t, 15, TEXT, 'SemiBold')
            c.text(86, y + 38, a, 12, MUTED)
            c.text(86, y + 58, meta, 12, MUTED)
            c.icon('users' if shared else 'lock', 86, y + 68, 14, MUTED)
            c.text(106, y + 80, 'Visível a seguidores' if shared else 'Só você', 11, MUTED)
            c.icon('more', 350, y + 30, 24, MUTED, 2.6)
            y += 100
        y += 4
    c.button(16, y, 358, 'Ver meses anteriores', 'secondary')
    return max(844, y + 72)


# ---------- D10 ----------
def bars(c, y, values, labels, hi, title, maxlabel, every=1):
    panel(c, 16, y, 358, 236)
    c.text(28, y + 28, title, 15, TEXT, 'SemiBold')
    c.text(362, y + 28, maxlabel, 11, MUTED, align='right')
    top, base = max(values), y + 200
    step = 334 / len(values)
    c.line(28, base, 362, base, S3)
    for i, v in enumerate(values):
        bh = 140 * v / top
        if v:
            c.rect(28 + i * step + 1, base - bh, step - 2, bh, TEXT if i == hi else ACCENT, 2)
        if i % every == 0:
            c.text(28 + i * step + step / 2, base + 18, labels[i], 10, MUTED, align='center')
    return y + 248


def d10(c):
    y = topbar(c, 'Estatísticas', actions=('share',))
    y = segmented(c, y + 4, ['Mês', 'Ano'], 0)
    c.icon('back', 28, y + 8, 24)
    c.text(195, y + 26, 'Dezembro de 2026', 16, TEXT, 'SemiBold', align='center')
    c.icon('next', 338, y + 8, 24, S3)
    y += 52
    vals = [ME.get(date(2026, 12, d), 0) for d in range(1, 32)]
    pg, nd = sum(vals), sum(1 for v in vals if v)
    stat(c, 16, y, 175, 'file', fmt(pg), 'páginas')
    stat(c, 199, y, 175, 'calendar', f'{nd} de 28', 'dias com leitura')
    stat(c, 16, y + 96, 175, 'gauge', str(round(pg / nd)), 'páginas por dia lido')
    stat(c, 199, y + 96, 175, 'clock', '21 h', 'de leitura')
    y += 196
    mx = max(vals)
    y = bars(c, y, vals, [str(d) for d in range(1, 32)], 27, 'Páginas por dia', f'máximo: {mx} · branco = hoje', 5)
    c.button(16, y, 358, 'Ver em tabela', 'secondary', 'list')
    y += 64
    y = c.section(16, y, 'Onde você leu mais', None)
    for t, p, sh in (('Torto Arado', 0.52, 0), ('Rápido e Devagar', 0.30, 1), ('Vidas Secas', 0.18, 2)):
        c.text(16, y + 16, t, 13, TEXT, 'Medium')
        c.text(374, y + 16, f'{round(pg * p)} pág.', 12, MUTED, align='right')
        c.progress(16, y + 26, 358, p / 0.52, h=6)
        y += 48
    return max(844, y + 24)


def d10b(c):
    y = topbar(c, 'Estatísticas', actions=('share',))
    y = segmented(c, y + 4, ['Mês', 'Ano'], 1)
    c.icon('back', 28, y + 8, 24)
    c.text(195, y + 26, '2026', 16, TEXT, 'SemiBold', align='center')
    c.icon('next', 338, y + 8, 24, S3)
    y += 52
    stat(c, 16, y, 175, 'file', fmt(total(ME)), 'páginas')
    stat(c, 199, y, 175, 'book', '23', 'livros lidos')
    stat(c, 16, y + 96, 175, 'calendar', str(days(ME)), 'dias com leitura')
    stat(c, 199, y + 96, 175, 'flame', str(longest(ME)), 'maior sequência (dias)', BRAND)
    y += 196
    vals = [total(ME, m) for m in range(1, 13)]
    y = bars(c, y, vals, [a[0].upper() for a in ABR], 11, 'Páginas por mês', f'máximo: {fmt(max(vals))} · branco = atual')
    y = c.section(16, y, 'Em números', None)
    for m in range(12, 0, -1):
        c.text(16, y + 22, MES[m - 1].capitalize(), 13, TEXT)
        c.text(250, y + 22, f'{fmt(total(ME, m))} pág.', 13, TEXT, 'Medium', align='right')
        c.text(374, y + 22, f'{days(ME, m)} dias', 12, MUTED, align='right')
        c.line(16, y + 35, 374, y + 35, S2)
        y += 36
    return max(844, y + 28)


# ---------- D11 ----------
def stepper(c, y, value, unit):
    for x, ic in ((28, 'minus'), (314, 'plus')):
        c.circle(x + 24, y + 24, 24, S3)
        c.icon(ic, x + 13, y + 13, 22)
    c.text(195, y + 24, value, 24, TEXT, 'SemiBold', align='center')
    c.text(195, y + 44, unit, 12, MUTED, align='center')


def d11(c):
    y = topbar(c, 'Metas')
    y += 8
    panel(c, 16, y, 358, 222)
    c.icon('target', 28, y + 16, 22, ACCENT)
    c.text(60, y + 33, 'Meta diária', 16, TEXT, 'SemiBold')
    c.switch(322, y + 15, True)
    stepper(c, y + 56, '20', 'páginas por dia')
    c.progress(28, y + 122, 334, 1, h=8)
    c.icon('check', 28, y + 140, 16, ACCENT)
    c.text(50, y + 153, f'Hoje: {ME[TODAY]} páginas, meta cumprida', 12, TEXT)
    wk = [TODAY - timedelta(6 - i) for i in range(7)]
    for i, d in enumerate(wk):
        cx = 48 + i * 49
        ok = ME[d] >= 20
        c.circle(cx, y + 180, 12, ACCENT if ok else S3)
        c.icon('check' if ok else 'minus', cx - 7, y + 173, 14, ON_ACCENT if ok else MUTED, 2.6)
        c.text(cx, y + 210, ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'][d.weekday()], 10, MUTED, align='center')
    y += 234
    panel(c, 16, y, 358, 176)
    c.icon('book', 28, y + 16, 22, ACCENT)
    c.text(60, y + 33, 'Livros em 2026', 16, TEXT, 'SemiBold')
    c.switch(322, y + 15, True)
    stepper(c, y + 56, '24', 'livros no ano')
    c.progress(28, y + 122, 334, 23 / 24, h=8)
    c.text(28, y + 153, '23 de 24 · falta 1 livro em 4 dias', 12, TEXT)
    y += 188
    panel(c, 16, y, 358, 132)
    c.icon('clock', 28, y + 16, 22, MUTED)
    c.text(60, y + 33, 'Lembrete de leitura', 16, TEXT, 'SemiBold')
    c.switch(322, y + 15, False)
    c.para(28, y + 52, 334, 40, 'Um aviso às 21:00, só nos dias em que a meta ainda não foi cumprida.', 12, MUTED, leading=18)
    c.text(28, y + 114, 'Desligado', 12, MUTED)
    y += 148
    c.icon('lock', 16, y, 18, MUTED)
    c.text(44, y + 14, 'Suas metas só aparecem para você.', 12, MUTED)
    return max(844, y + 40)


# ---------- D12 ----------
def d12(c):
    y = topbar(c, 'Atividade dos amigos')
    c.icon('server', 16, y + 8, 16, MUTED)
    c.text(40, y + 21, 'Só de quem está no seu servidor', 12, MUTED)
    y += 40
    groups = (('Hoje', (('Marina Duarte', 'MD', 4, 'terminou um livro', 'há 1 h', 'book', ('A Hora da Estrela', 'Clarice Lispector', 4)),
                        ('Davi Rocha', 'DR', 5, 'publicou uma nota', 'há 3 h', 'chat', 'Quero conversar sobre como a casa muda de sentido nesta parte.'))),
              ('Ontem', (('Iris Campos', 'IC', 0, 'chegou a 30 dias seguidos', '21:40', 'flame', None),
                         ('Rafa Teixeira', 'RT', 2, 'começou um livro', '08:12', 'bookmark', ('Duna', 'Frank Herbert', 5)))))
    for label, items in groups:
        y = c.section(16, y, label, None)
        for name, ini, i, verb, when, ic, extra in items:
            h = 108 + (0 if extra is None else 76 if isinstance(extra, tuple) else 42)
            panel(c, 16, y, 358, h)
            c.avatar(48, y + 34, 20, ini, i)
            c.text(80, y + 28, name, 14, TEXT, 'SemiBold')
            c.text(362, y + 28, when, 11, MUTED, align='right')
            origin(c, 80, y + 48, False)
            c.icon(ic, 28, y + 70, 18, BRAND if ic == 'flame' else ACCENT)
            c.text(54, y + 84, verb.capitalize(), 13, TEXT, 'Medium')
            if isinstance(extra, tuple):
                t, a, k = extra
                c.cover(28, y + 100, 48, 72, k)
                c.text(90, y + 128, t, 14, TEXT, 'Medium')
                c.text(90, y + 148, a, 12, MUTED)
            elif extra:
                c.para(28, y + 98, 334, 44, extra, 12, MUTED, leading=19)
            y += h + 10
        y += 8
    return max(844, y + 16)


# ---------- D13 ----------
def vis(c, y, title, value, icon, sub=None):
    """Audience selector row (opens a picker)."""
    h = 68
    c.text(28, y + 28, title, 14, TEXT, 'Medium')
    c.icon(icon, 28, y + 40, 14, MUTED)
    c.text(48, y + 52, value, 12, MUTED)
    c.icon('down', 342, y + 24, 20, MUTED)
    return y + h


def d13(c):
    y = topbar(c, 'Privacidade')
    y += 4
    c.card(16, y, 358, 92, '#10261a', '#1d5c37')
    c.icon('lock', 28, y + 18, 22, ACCENT)
    c.text(60, y + 33, 'Tudo começa privado', 15, TEXT, 'SemiBold')
    c.para(60, y + 44, 300, 44, 'Nada aparece até você liberar. Abaixo está o que você já escolheu.', 12, MUTED, leading=18)
    y += 108
    y = c.section(16, y, 'No seu servidor', None)
    panel(c, 16, y, 358, 6 * 68 + 8)
    yy = y + 4
    for t, v, ic in (('Meu perfil (nome, foto, endereço)', 'Só quem eu aprovar', 'users'),
                     ('Calendário de frequência', 'Seguidores aprovados', 'users'),
                     ('Sequência e estatísticas', 'Só eu', 'lock'),
                     ('Livros lidos e lendo agora', 'Seguidores aprovados', 'users'),
                     ('Notas que eu marcar como públicas', 'Todos do servidor', 'server'),
                     ('Lista de seguidores e seguindo', 'Só eu', 'lock')):
        yy = vis(c, yy, t, v, ic)
    y += 6 * 68 + 20
    c.button(16, y, 358, 'Ver meu perfil como os outros veem', 'outline', 'eye')
    y += 64
    y = c.section(16, y, 'Fora do servidor', None)
    panel(c, 16, y, 358, 76)
    c.row(28, y + 8, 334, 'Meu cartão público', 'Só sai quando você compartilha', 'share', 'next')
    y += 92
    panel(c, 16, y, 358, 60)
    c.row(28, y, 334, 'Pessoas bloqueadas · 1', icon='ban')
    y += 76
    c.para(16, y, 358, 60, 'Restringir depois não apaga cartões que já foram entregues.', 12, MUTED, leading=18)
    return max(844, y + 56)


# ---------- D15 ----------
def d15(c):
    y = topbar(c, 'Meu cartão público')
    c.para(16, y + 4, 358, 44, 'O servidor define o que pode sair. Você escolhe dentro disso.', 13, MUTED, leading=19)
    y += 52
    panel(c, 16, y, 358, 6 * 60 + 8)
    card_rows(c, y + 4, 28, 334)
    y += 6 * 60 + 24
    panel(c, 16, y, 358, 224)
    qr(c, 133, y + 28, 25, 5)
    c.text(195, y + 188, 'QR: os dados liberados acima', 12, TEXT, 'Medium', align='center')
    c.text(195, y + 208, 'A foto vai só no arquivo', 11, MUTED, align='center')
    y += 240
    y = c.button(16, y, 358, 'Enviar arquivo do cartão', 'primary', 'share') + 20
    c.icon('lock', 16, y, 18, MUTED)
    c.para(44, y, 330, 80, 'Nunca vão: endereço do servidor, e-mail, trechos, anotações privadas, post-its e nomes de arquivos.', 12, MUTED, leading=18)
    return max(844, y + 64)


# ---------- D16 ----------
def d16(c):
    c.status_bar()
    c.text(16, 66, 'Perfil', 30, TEXT, 'SemiBold')
    c.icon('settings', 350, 46, 22)
    c.avatar(56, 130, 40, 'MU', 0)
    c.text(112, 124, 'Murilo', 22, TEXT, 'SemiBold')
    c.icon('phone', 112, 138, 13, MUTED)
    c.text(130, 149, 'Só neste aparelho', 12, MUTED)
    y = 190
    c.button(16, y, 175, 'Meu cartão', 'primary', 'qr', h=44)
    c.button(199, y, 175, 'Ler um cartão', 'outline', 'userplus', h=44)
    y += 60
    stat(c, 16, y, 175, 'flame', '12', 'dias seguidos', BRAND)
    stat(c, 199, y, 175, 'file', fmt(total(ME)), 'páginas em 2026')
    y += 100
    y = heat_card(c, y, ME)
    y = c.section(16, y, 'Cartões recebidos · 1', None)
    y = person(c, y, 'Lia Ferraz', 'lia', 'LF', 3, True, 'next') + 12
    panel(c, 16, y, 358, 140)
    c.text(28, y + 30, 'Tem um servidor Mimir?', 14, TEXT, 'SemiBold')
    c.para(28, y + 40, 334, 36, 'Conectar sincroniza e traz amigos do servidor.', 12, MUTED, leading=18)
    c.button(28, y + 84, 334, 'Conectar', 'secondary', 'server', h=44)
    h = y + 140 + 24 + 64
    c.bottom_nav(h, 'perfil')
    return h


SCREENS = [
    ('D01 Meu perfil', 390, d01),
    ('D02 Ano completo tablet', 1280, d02),
    ('D02b Ano completo celular', 390, d02b),
    ('D03 Detalhe do dia', 390, d03),
    ('D04 Adicionar pessoas', 390, d04),
    ('D05 Pedidos e cartões', 390, d05),
    ('D06 Seguindo e seguidores', 390, d06),
    ('D07 Cartão recebido', 390, d07),
    ('D08 Notas públicas', 390, d08),
    ('D09 Livros lidos', 390, d09),
    ('D10 Estatísticas do mês', 390, d10),
    ('D10b Estatísticas do ano', 390, d10b),
    ('D11 Metas', 390, d11),
    ('D12 Atividade dos amigos', 390, d12),
    ('D13 Privacidade', 390, d13),
    ('D14 Servidor indisponível', 390, d14),
    ('D15 Meu cartão público', 390, d15),
    ('D16 Perfil sem servidor', 390, d16),
]
