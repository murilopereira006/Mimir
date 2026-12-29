"""G · Tablet (1280x800 landscape): the main flows that E11-E15, B18/B19 and D02 do not cover."""
from datetime import date

from ui import *
from s_b_leitor import Flow, TH, P, MORE, S_POST, S_PEN, SEL, tab, post_fill, seg
from s_c_audio import wrap, block, hit, radio, check, SENT, NOW
from s_d_perfil import (grid, legend, origin, stat, qr, ME, LIA, TODAY, total, days, longest, fmt,
                        CARD_ITEMS, LIA_CARD, SEEN, card_rows)
from s_e_config import group, search_box, tag, rail_long

TITLE = 'G · Tablet'

X, W = 264, 984
R = X + W  # right edge of the content panel


# ---------- shared ----------
def rail(c, key, h=800):
    rail_long(c, h, key)
    if key == 'config':
        c.rect(20, 800 - 66, 200, 44, S2, 8)
        c.icon('settings', 32, 800 - 56, 22, ACCENT)
        c.text(68, 800 - 39, 'Configurações', 14, ACCENT, 'SemiBold')


def page_title(c, s, tw):
    """Page title with the pixel x placed after its real width (tw)."""
    c.text(X, 58, s, 30, TEXT, 'SemiBold')
    c.pixel_x(X + tw + 10, 34, 10)


def segmented(c, x, y, w, items, on):
    c.rect(x, y, w, 48, S2, 24)
    step = (w - 4) / len(items)
    for i, s in enumerate(items):
        if i == on:
            c.rect(x + 2 + i * step, y + 2, step, 44, TEXT, 22)
        c.text(x + 2 + i * step + step / 2, y + 29, s, 13, BG if i == on else TEXT,
               'SemiBold' if i == on else 'Regular', align='center')


def chips(c, x, y, items, on=0):
    for i, s in enumerate(items):
        x = c.chip(x, y, s, i == on, 'check' if i == on else None, h=44) + 8
    return x


def head(c, x, y, s, right=None, w=0):
    c.text(x, y + 20, s, 17, TEXT, 'SemiBold')
    if right:
        c.text(x + w, y + 19, right, 12, MUTED, align='right')
    return y + 34


# ---------- G01 ----------
def g01(c):
    c.rect(0, 0, 1280, 800, BG)
    c.logo_mark(96, 96, 72)
    c.text(96, 228, 'Mimir', 40, TEXT, 'SemiBold')
    c.text(96, 264, 'Seus livros, no seu servidor.', 17, MUTED)
    c.text(96, 328, 'Encontrados nesta rede', 15, TEXT, 'SemiBold')
    c.card(96, 344, 400, 68, S1)
    c.icon('server', 116, 367, 22, TEXT)
    c.text(152, 374, 'Mimir da casa', 14, TEXT, 'Medium')
    c.text(152, 394, 'mimir.casa.lan', 12, MUTED)
    c.icon('check', 456, 368, 20, ACCENT, 2.4)
    c.text(96, 462, 'Sem servidor por perto?', 15, TEXT, 'SemiBold')
    c.button(96, 478, 400, 'Usar só neste aparelho', 'outline')
    c.text(96, 552, 'Importe seus EPUBs. Nada sai do aparelho, sem conta.', 12, MUTED)
    c.icon('lock', 96, 586, 16, MUTED)
    c.text(120, 599, 'Suas anotações são privadas por padrão.', 13, MUTED)
    c.by_edux(122, 736, 52)

    c.card(560, 40, 656, 720, S1)
    c.text(600, 92, 'Conectar e entrar', 24, TEXT, 'SemiBold')
    c.text(600, 118, 'Digite o endereço do Mimir que roda na sua casa ou na sua rede.', 13, MUTED)
    y = 144
    c.text(600, y + 13, 'Endereço do servidor', 13, TEXT, 'Medium')
    c.field(600, y + 22, 408, None, 'https://mimir.casa.lan', 'globe')
    c.button(1020, y + 22, 156, 'Testar de novo', 'secondary')
    y += 86
    c.card(600, y, 576, 92, S2, ACCENT)
    c.icon('check', 618, y + 16, 22, ACCENT, 2.6)
    c.text(650, y + 32, 'Conexão estabelecida', 15, TEXT, 'SemiBold')
    for i, (k, v) in enumerate([('Servidor', 'Mimir da casa'), ('Versão', '0.4.0 · compatível'), ('Acesso', 'HTTPS · 38 ms')]):
        c.text(618 + i * 188, y + 58, k, 11, MUTED)
        c.text(618 + i * 188, y + 77, v, 13, TEXT, 'Medium')
    y += 116
    y = c.field(600, y, 576, 'Usuário', 'murilo', 'user')
    y = c.field(600, y, 576, 'Senha', 'x', 'lock', secret=True)
    c.icon('eye', 1140, y - 48, 20, MUTED)
    c.text(600, y + 14, 'Manter conectado', 14, TEXT, 'Medium')
    c.text(600, y + 33, 'Permite ler sem conexão neste aparelho', 12, MUTED)
    c.switch(1136, y + 10, True)
    y += 60
    c.button(600, y, 576, 'Entrar')
    c.text(888, y + 78, 'Esqueceu a senha ou não tem conta? Fale com quem administra o servidor.', 12, MUTED, align='center')
    return 800


# ---------- G02 ----------
def g02(c):
    rail(c, 'buscar')
    c.rect(X, 24, W, 52, S2, 26)
    c.icon('search', X + 20, 40, 20, MUTED)
    c.text(X + 52, 56, 'machado', 16, TEXT)
    c.line(X + 123, 40, X + 123, 60, ACCENT, 2)
    hit(c, R - 52, 28, 'close', MUTED, size=20)
    chips(c, X, 92, ['Tudo', 'Livros', 'Autores', 'Anotações'])
    c.text(R, 119, 'Resultados também sem conexão: só o que está baixado', 12, MUTED, align='right')
    y = head(c, X, 156, 'Livros', 'Ver os 9', 600)
    books = [('Dom Casmurro', 'check', 'Concluído'), ('Quincas Borba', 'bookmark', 'Quero ler'),
             ('O Alienista', 'download', 'Baixado'), ('Memórias Póstumas', 'cloudoff', 'Só no servidor'),
             ('Esaú e Jacó', 'server', 'No servidor'), ('Helena', 'server', 'No servidor')]
    for i, (t, ic, st) in enumerate(books):
        bx, by = X + (i % 2) * 304, y + 6 + (i // 2) * 120
        c.card(bx, by, 296, 108, S2)
        c.cover(bx + 12, by + 12, 56, 84, i + 5)
        c.text(bx + 82, by + 32, t, 14, TEXT, 'SemiBold')
        c.text(bx + 82, by + 52, 'Machado de Assis', 12, MUTED)
        tag(c, bx + 82, by + 86, st, 'server' if ic == 'cloudoff' else ic)
        c.icon('more', bx + 260, by + 14, 22, MUTED, 3)
    y += 374
    y = head(c, X, y, 'Coleções')
    c.card(X, y, 600, 80, S2)
    for k in range(4):
        c.cover(X + 14 + (k % 2) * 27, y + 12 + (k // 2) * 29, 25, 27, k + 5, r=3)
    c.text(X + 84, y + 34, 'Clássicos brasileiros', 14, TEXT, 'SemiBold')
    c.text(X + 84, y + 56, '8 livros · 4 de Machado', 12, MUTED)
    c.icon('next', X + 564, y + 30, 20, MUTED)

    rx, rw = X + 632, W - 632
    y = head(c, rx, 156, 'Autores')
    c.card(rx, y + 6, rw, 80, S2)
    c.avatar(rx + 40, y + 46, 24, 'MA', 5)
    c.text(rx + 78, y + 41, 'Machado de Assis', 14, TEXT, 'SemiBold')
    c.text(rx + 78, y + 62, 'Autor · 9 livros', 12, MUTED)
    c.icon('next', rx + rw - 34, y + 36, 20, MUTED)
    y = head(c, rx, y + 104, 'Nas suas anotações', '2', rw)
    for ic, kind, where, txt in [('pencil', 'Lápis', 'Dom Casmurro · cap. 12',
                                  'Comparar este narrador de Machado com o do conto lido na semana passada.'),
                                 ('chat', 'Conversar', 'O Alienista · cap. 2',
                                  'Falar com a Lia sobre como Machado brinca com quem decide o que é normal.')]:
        c.card(rx, y + 6, rw, 148, S2)
        c.icon(ic, rx + 16, y + 20, 16, TEXT)
        c.text(rx + 40, y + 33, kind, 12, TEXT, 'SemiBold')
        block(c, rx + 16, y + 44, rw - 36, txt, 13, TEXT, lead=20)
        c.text(rx + 16, y + 118, where, 12, MUTED)
        tag(c, rx + 16, y + 140, 'Só você vê', 'lock')
        y += 160
    return 800


# ---------- G03 / G03b ----------
def mosaic(c, x, y, s, i):
    h = (s - 2) / 2
    for k in range(4):
        c.cover(x + (k % 2) * (h + 2), y + (k // 2) * (h + 2), h, h, i + k, r=3)


def master(c, mode, items):
    rail(c, 'biblioteca')
    page_title(c, 'Coleções' if mode == 0 else 'Séries', (136, 94)[mode])
    segmented(c, X, 84, 320, ['Coleções', 'Séries'], mode)
    y = 144
    for i, (name, sub, ic, vis) in enumerate(items):
        if i == 0:
            c.rect(X, y, 320, 84, S3, 10, ACCENT)
        mosaic(c, X + 12, y + 12, 60, i * 3 + mode)
        c.text(X + 84, y + 28, name, 14, TEXT, 'SemiBold')
        c.text(X + 84, y + 48, sub, 12, MUTED)
        tag(c, X + 84, y + 71, vis, ic)
        y += 92
    if mode == 0:
        c.button(X, 728, 320, 'Nova coleção', 'secondary', 'plus')
    c.line(X + 340, 24, X + 340, 776, S3)


def g03(c):
    master(c, 0, [('Clássicos brasileiros', '8 livros · 2 concluídos', 'lock', 'Só você'),
                  ('Para pensar melhor', '5 livros', 'lock', 'Só você'),
                  ('Clube de janeiro', '3 livros', 'users', 'Com amigos'),
                  ('Ficção científica', '17 livros', 'lock', 'Só você'),
                  ('Para as férias', '6 livros', 'lock', 'Só você'),
                  ('Recomendados da Lia', '4 livros', 'users', 'De Lia')])
    dx = X + 364
    c.text(dx, 58, 'Clássicos brasileiros', 26, TEXT, 'SemiBold')
    c.text(dx, 82, '8 livros · 2 concluídos · só você vê', 13, MUTED)
    hit(c, R - 92, 30, 'share')
    hit(c, R - 44, 30, 'more')
    c.button(dx, 100, 170, 'Baixar tudo', icon='download')
    c.button(dx + 182, 100, 200, 'Adicionar livros', 'secondary', 'plus')
    books = [('Dom Casmurro', 'Machado de Assis', 'check', 'Concluído'), ('Vidas Secas', 'Graciliano Ramos', 'bookmark', 'Quero ler'),
             ('O Alienista', 'Machado de Assis', 'download', 'Baixado'), ('A Hora da Estrela', 'Clarice Lispector', 'bookmark', 'Quero ler'),
             ('Quincas Borba', 'Machado de Assis', 'bookmark', 'Quero ler'), ('Capitães da Areia', 'Jorge Amado', 'check', 'Concluído'),
             ('O Cortiço', 'Aluísio Azevedo', 'server', 'No servidor'), ('Quarto de Despejo', 'Carolina M. de Jesus', 'server', 'No servidor')]
    for i, (t, a, ic, st) in enumerate(books):
        bx, by = dx + (i % 4) * 156, 170 + (i // 4) * 308
        c.cover(bx, by, 140, 210, i, t)
        c.text(bx, by + 232, t, 13, TEXT, 'Medium')
        c.text(bx, by + 250, a, 12, MUTED)
        tag(c, bx, by + 274, st, ic)
    return 800


def g03b(c):
    master(c, 1, [('Crônicas de Duna', '6 livros · Frank Herbert', 'download', '2 baixados'),
                  ('O Senhor dos Anéis', '3 livros · J. R. R. Tolkien', 'server', 'No servidor'),
                  ('Fundação', '7 livros · Isaac Asimov', 'server', 'No servidor'),
                  ('Terramar', '5 livros · Ursula K. Le Guin', 'server', 'No servidor')])
    dx, dw = X + 364, W - 364
    c.text(dx, 58, 'Crônicas de Duna', 26, TEXT, 'SemiBold')
    c.text(dx, 82, 'Frank Herbert · 6 livros · 5 na biblioteca · 0 concluídos', 13, MUTED)
    hit(c, R - 44, 30, 'more')
    c.button(dx, 100, 240, 'Continuar: Duna, cap. 7', icon='book')
    rows = [('Duna', 'book', 'Lendo · 42%'), ('Messias de Duna', 'bookmark', 'Quero ler'), ('Filhos de Duna', 'download', 'Baixado'),
            ('Imperador Deus de Duna', 'server', 'Só no servidor'), ('Hereges de Duna', 'server', 'Só no servidor'),
            ('As Herdeiras de Duna', 'info', 'Não está na biblioteca')]
    y = 168
    for i, (t, ic, st) in enumerate(rows):
        c.card(dx, y, dw, 94, S2)
        c.text(dx + 24, y + 53, str(i + 1), 18, TEXT, 'SemiBold', align='center')
        if i < 5:
            c.cover(dx + 48, y + 8, 52, 78, 3 + i)
        else:
            c.rect(dx + 48, y + 8, 52, 78, None, 6, EDGE)
            c.icon('book', dx + 63, y + 36, 22, MUTED)
        c.text(dx + 118, y + 36, t, 15, TEXT if i < 5 else MUTED, 'SemiBold')
        tag(c, dx + 118, y + 66, st, ic)
        if i == 0:
            c.progress(dx + 260, y + 60, 280, 0.42)
        if i < 5:
            c.icon('next', dx + dw - 36, y + 37, 20, MUTED)
        y += 102
    return 800


# ---------- G04 ----------
def g04(c):
    rail(c, 'downloads')
    page_title(c, 'Downloads', 165)
    lw = 600
    y = head(c, X, 84, 'Baixando')
    c.card(X, y, lw, 92, S2)
    c.cover(X + 14, y + 13, 44, 66, 1)
    c.text(X + 72, y + 30, 'Rápido e Devagar', 14, TEXT, 'SemiBold')
    c.text(X + 72, y + 50, 'Livro e narração · Daniel Kahneman', 12, MUTED)
    c.progress(X + 72, y + 64, 370, 0.63)
    c.text(X + 72, y + 83, '63% · 148 de 235 MB', 11, MUTED)
    c.button(X + lw - 134, y + 22, 120, 'Cancelar', 'outline', h=44)
    y += 100
    c.card(X, y, lw, 68, S2)
    c.icon('clock', X + 24, y + 23, 22, MUTED)
    c.text(X + 72, y + 30, 'Sapiens', 14, TEXT, 'SemiBold')
    c.text(X + 72, y + 50, 'Na fila · 3,1 MB', 12, MUTED)
    c.button(X + lw - 134, y + 12, 120, 'Cancelar', 'outline', h=44)
    y += 76
    c.card(X, y, lw, 68, S2, DANGER)
    c.icon('alert', X + 24, y + 23, 22, DANGER)
    c.text(X + 72, y + 30, 'Vidas Secas', 14, TEXT, 'SemiBold')
    c.text(X + 72, y + 50, 'Falhou: a conexão caiu aos 40%', 12, MUTED)
    c.button(X + lw - 270, y + 12, 160, 'Tentar de novo', 'outline', h=44)
    c.button(X + lw - 104, y + 12, 96, 'Descartar', 'ghost', h=44)
    y = head(c, X, y + 92, 'Neste aparelho', 'Maiores primeiro', lw)
    for i, (t, sub, ci) in enumerate([('Duna', 'Livro e narração · 1,1 GB', 3), ('Torto Arado', 'Livro e narração · 412 MB', 0),
                                      ('O Alienista', 'Só o livro · 0,4 MB', 7), ('Memórias Póstumas de Brás Cubas', 'Só o livro · 2 MB', 5)]):
        c.cover(X + 14, y + 4, 40, 60, ci)
        c.text(X + 72, y + 30, t, 14, TEXT, 'Medium')
        c.text(X + 72, y + 50, sub, 12, MUTED)
        hit(c, X + lw - 52, y + 12, 'trash', MUTED, size=20)
        c.line(X, y + 72, X + lw, y + 72, S3)
        y += 76

    rx, rw = X + 624, W - 624
    c.card(rx, 118, rw, 236, S2)
    c.text(rx + 20, 164, '1,8 GB', 30, TEXT, 'SemiBold')
    c.text(rx + 20, 190, 'usados pelo Mimir · 11,4 GB livres', 13, MUTED)
    bw = rw - 40
    xx = rx + 20
    for frac, col in ((0.66, ACCENT), (0.22, BRAND), (0.06, TEXT)):
        c.rect(xx, 208, bw * frac, 10, col, 3)
        xx += bw * frac + 3
    for i, (col, lab, v) in enumerate([(ACCENT, '1. Áudio narrado', '1,3 GB'), (BRAND, '2. Livros e capas', '420 MB'),
                                       (TEXT, '3. Anotações e índice', '80 MB')]):
        yy = 250 + i * 32
        c.rect(rx + 20, yy - 11, 12, 12, col, 3)
        c.text(rx + 42, yy, lab, 13, TEXT)
        c.text(rx + rw - 20, yy, v, 13, TEXT, 'Medium', align='right')
    c.card(rx, 370, rw, 72, S2)
    c.row(rx + 20, 376, rw - 40, 'Baixar só no Wi-Fi', 'Livros e áudio narrado', right='on', h=60)
    c.button(rx, 458, rw, 'Apagar áudio de livros terminados', 'secondary', 'headphones')
    c.icon('lock', rx, 526, 18, MUTED)
    c.para(rx + 28, 525, rw - 30, 50, 'Remover um download não apaga seu progresso nem suas anotações.', 12, MUTED, leading=18)
    return 800


# ---------- reader pieces ----------
TH_D = TH['escuro']


def columns(c, top=112, maxy=660, marks=True, sel=None):
    """Two-column spread. Returns (left, right) flows."""
    th = TH_D
    c.rect(0, 0, 1280, 800, th['bg'])
    left = Flow(96, top, 496, P + MORE[:1], maxy=maxy)
    right = Flow(688, top, 496, MORE, maxy=maxy)
    if marks:
        left.fill(c, S_POST, post_fill('retomar', th))
    if sel:
        left.fill(c, sel, ACCENT, opacity=32)
    left.draw(c, th['text'])
    right.draw(c, th['text'])
    if marks:
        left.under(c, S_PEN, th['muted'])
        tab(c, left.rects(S_POST)[0][1] - 22, 'retomar', th, side='l')
    c.line(640, top - 16, 640, maxy, th['line'])
    return left, right


def toolbar(c, active=None):
    """Top bar of the reader controls. Icons at fixed x so popovers can anchor to them."""
    c.rect(0, 0, 1280, 72, S2)
    hit(c, 16, 14, 'back')
    c.text(72, 34, 'Torto Arado', 16, TEXT, 'SemiBold')
    c.text(72, 55, 'Parte II · Capítulo 3', 12, MUTED)
    for i, (key, ic, lab) in enumerate([('toc', 'list', 'Sumário'), ('type', 'type', 'Aparência'), ('search', 'search', 'Buscar'),
                                        ('listen', 'headphones', 'Ouvir'), ('notes', 'notebook', 'Anotações'),
                                        ('mark', 'bookmark', 'Marcar')]):
        x = 700 + i * 96
        if key == active:
            c.rect(x, 6, 88, 60, S3, 10)
        col = ACCENT if key == active else TEXT
        c.icon(ic, x + 33, 14, 22, col)
        c.text(x + 44, 56, lab, 11, col, 'Medium', align='center')


def footer(c, y=772):
    c.text(640, y, '42% · 8 min no capítulo', 12, TH_D['muted'], align='center')


# ---------- G05 ----------
def g05(c):
    columns(c)
    toolbar(c)
    c.rect(0, 688, 1280, 112, S2)
    c.text(96, 724, '42% do livro', 13, TEXT, 'SemiBold')
    c.text(640, 724, 'Página 111 de 264', 12, MUTED, align='center')
    c.text(1184, 724, '8 min no capítulo', 13, MUTED, align='right')
    hit(c, 36, 732, 'back', size=20)
    c.slider(96, 754, 1088, 0.42, ACCENT)
    hit(c, 1200, 732, 'next', size=20)
    c.text(640, 786, 'Arraste para navegar · o ponto de onde você saiu fica guardado', 11, MUTED, align='center')
    return 800


# ---------- G06 ----------
def g06(c):
    left, _ = columns(c, top=80, maxy=722, sel=SEL)
    c.text(96, 36, 'Torto Arado', 12, MUTED)
    c.text(1184, 36, 'Parte II · Capítulo 3', 12, MUTED, align='right')
    footer(c)
    r = left.rects(SEL)
    x0, b0, _ = r[0]
    x1, b1, w1 = r[-1]
    c.line(x0 - 2, b0 - 19, x0 - 2, b0 + 7, ACCENT, 2)
    c.circle(x0 - 6, b0 - 25, 8, ACCENT)
    c.line(x1 + w1 + 2, b1 - 19, x1 + w1 + 2, b1 + 7, ACCENT, 2)
    c.circle(x1 + w1 + 6, b1 + 13, 8, ACCENT)
    y, px = b1 + 32, 160
    c.rect(px, y, 368, 128, S2, 14, '#4a4a4a')
    for i, (ic, lab, cat) in enumerate([('pencil', 'Lápis', None), ('rotate', 'Retomar', 'retomar'),
                                        ('chat', 'Conversar', 'conversar'), ('more', 'Mais', None)]):
        cx = px + 46 + i * 92
        c.circle(cx, y + 32, 20, POSTIT[cat][0] if cat else S3)
        c.icon(ic, cx - 10, y + 22, 20, TEXT, 2.8 if ic == 'more' else 1.8)
        c.text(cx, y + 70, lab, 12, TEXT, 'Medium', align='center')
    c.line(px, y + 82, px + 368, y + 82, S3)
    c.line(px + 184, y + 82, px + 184, y + 128, S3)
    c.text(px + 92, y + 110, 'Frase inteira', 13, TEXT, align='center')
    c.text(px + 276, y + 110, 'Parágrafo', 13, TEXT, align='center')
    return 800


# ---------- G07 ----------
def g07(c):
    columns(c, maxy=722)
    toolbar(c, 'type')
    footer(c)
    px, py, pw = 700, 80, 390
    c.rect(px - 1, py - 1, pw + 2, 706, '#000000', 16, opacity=45)
    c.rect(px, py, pw, 704, S1, 16, '#4a4a4a')
    c.path(f'M{px + 130} {py + 1}L{px + 140} {py - 9}L{px + 150} {py + 1}Z', fill=S1)
    x, w = px + 20, pw - 40
    c.text(x, py + 34, 'Aparência', 18, TEXT, 'SemiBold')
    hit(c, px + pw - 52, py + 6, 'close')
    y = py + 52
    for i, (n, bg, fg) in enumerate([('Claro', L_BG, L_TEXT), ('Sépia', SEPIA_BG, SEPIA_TEXT),
                                     ('Escuro', '#121212', '#d9d9d9'), ('OLED', '#000000', '#c9c9c9')]):
        bx = x + i * 89
        on = i == 2
        c.rect(bx, y, 83, 60, bg, 10, ACCENT if on else EDGE, 2.5 if on else 1)
        c.text(bx + 41.5, y + 29, 'Aa', 18, fg, font=SERIF, align='center')
        c.text(bx + 41.5, y + 50, n, 11, fg, 'SemiBold', align='center')
        if on:
            c.circle(bx + 72, y + 11, 8, ACCENT)
            c.icon('check', bx + 66, y + 5, 12, ON_ACCENT, 3)
    y = c.row(x, y + 66, w, 'Seguir o tema do sistema', right='off', h=44) + 8
    c.text(x, y + 13, 'Fonte', 13, TEXT, 'Medium')
    y += 22
    for row in [[('Original do livro', 134), ('Literata', 94), ('Inter', 102)],
                [('Atkinson Hyperlegible', 180), ('OpenDyslexic', 160)]]:
        bx = x
        for name, bw in row:
            on = name == 'Literata'
            c.rect(bx, y, bw, 44, TEXT if on else S2, 22)
            c.text(bx + bw / 2, y + 27, name, 13, BG if on else TEXT, 'SemiBold' if on else 'Medium', align='center')
            bx += bw + 10
        y += 52
    for label, value, p in (('Tamanho do texto', '19', 0.45), ('Entrelinha', '1,6', 0.5)):
        c.text(x, y + 17, label, 13, TEXT, 'Medium')
        c.text(x + w, y + 17, value, 13, MUTED, align='right')
        hit(c, x - 10, y + 22, 'minus', size=20)
        c.slider(x + 46, y + 44, w - 92, p, ACCENT)
        hit(c, x + w - 34, y + 22, 'plus', size=20)
        y += 72
    c.text(x, y + 13, 'Margens', 13, TEXT, 'Medium')
    y = seg(c, x, y + 22, w, ['Estreitas', 'Médias', 'Largas'], 1) + 14
    c.text(x, y + 13, 'Colunas', 13, TEXT, 'Medium')
    y = seg(c, x, y + 22, w, ['Automático', 'Uma', 'Duas'], 0) + 12
    c.button(x, y, 170, 'Restaurar', 'outline', h=44)
    c.button(x + 180, y, 170, 'Avançado', 'secondary', h=44)
    return 800


# ---------- G08 ----------
def g08(c):
    th = TH_D
    c.rect(0, 0, 1280, 800, th['bg'])
    f = Flow(516, 112, 600, P + MORE[:1], maxy=722)
    f.fill(c, S_POST, post_fill('retomar', th))
    f.fill(c, SEL, post_fill('conversar', th))
    f.draw(c, th['text'])
    f.under(c, S_PEN, th['muted'])
    tab(c, f.rects(S_POST)[0][1] - 22, 'retomar', th)
    tab(c, f.rects(SEL)[0][1] - 22, 'conversar', th)
    c.text(816, 42, 'Torto Arado · Parte II · Capítulo 3', 13, MUTED, align='center')
    footer_x = 816
    c.text(footer_x, 772, '42% · 8 min no capítulo', 12, th['muted'], align='center')

    c.rect(8, 8, 392, 784, S1, RADIUS)
    c.text(28, 48, 'Sumário', 20, TEXT, 'SemiBold')
    hit(c, 300, 18, 'search')
    hit(c, 348, 18, 'close')
    c.text(28, 74, 'Torto Arado · 42% lido · 14 marcas', 13, MUTED)
    y = 88
    for pi, (name, chs) in enumerate([
            ('Parte I · Fio de corte', [(1, 2, 1, 0), (2, 0, 0, 0), (3, 3, 0, 1), (4, 0, 1, 0)]),
            ('Parte II · Torto arado', [(1, 1, 2, 0), (2, 0, 0, 0), (3, 1, 1, 1), (4, 0, 0, 0), (5, 0, 0, 0)]),
            ('Parte III · Rio de sangue', [(1, 0, 0, 0), (2, 0, 0, 0)])]):
        c.text(28, y + 26, name, 14, TEXT, 'SemiBold')
        y += 36
        for n, pen, post, mark in chs:
            here = pi == 1 and n == 3
            h = 56 if here else 46
            if here:
                c.rect(16, y, 376, h, S3, 10)
                c.rect(16, y + 10, 4, h - 20, ACCENT, 2)
                c.text(32, y + 24, f'Capítulo {n}', 14, ACCENT, 'SemiBold')
                c.text(32, y + 44, 'Você está aqui', 12, MUTED)
            else:
                c.text(32, y + 28, f'Capítulo {n}', 14, TEXT)
            x = 372
            for cnt, ic in [(mark, 'bookmark'), (post, 'postit'), (pen, 'pencil')]:
                if cnt:
                    c.text(x, y + h / 2 + 5, str(cnt), 12, MUTED, align='right')
                    c.icon(ic, x - 28, y + h / 2 - 9, 18, MUTED)
                    x -= 48
            y += h
    for ic, lab, x in [('pencil', 'Lápis', 28), ('postit', 'Post-it', 120), ('bookmark', 'Marcador', 222)]:
        c.icon(ic, x, 760, 16, MUTED)
        c.text(x + 24, 773, lab, 12, MUTED)
    return 800


# ---------- G09 ----------
def g09(c):
    th = TH_D
    c.rect(0, 0, 1280, 800, th['bg'])
    paras = [' '.join(SENT[0:2]), ' '.join(SENT[2:5]), ' '.join(SENT[5:8])]
    left = Flow(96, 120, 496, paras, maxy=640)
    right = Flow(688, 120, 496, P[1:5], maxy=640)
    left.fill(c, SENT[NOW], '#14532d')
    left.draw(c, th['text'])
    right.draw(c, th['text'])
    for _, b, _ in left.rects(SENT[NOW]):
        c.icon('headphones', 68, b - 15, 16, ACCENT, 2.2)
    c.line(640, 104, 640, 650, th['line'])
    hit(c, 16, 16, 'back')
    c.text(640, 36, 'Torto Arado', 14, TEXT, 'SemiBold', align='center')
    c.text(640, 56, 'Parte II · Capítulo 3', 12, MUTED, align='center')
    hit(c, 1172, 16, 'type')
    hit(c, 1220, 16, 'list')

    y = 668
    c.rect(8, y, 1264, 124, S2, 14)
    c.text(32, y + 24, '6:12', 11, MUTED)
    c.slider(76, y + 20, 1128, 0.38)
    c.text(1248, y + 24, '16:20', 11, MUTED, align='right')
    c.cover(24, y + 44, 44, 66, 1)
    c.text(80, y + 72, 'Narração por IA · voz Clara', 13, TEXT, 'Medium')
    c.text(80, y + 92, 'Baixada · funciona sem conexão', 12, MUTED)
    c.rect(400, y + 48, 70, 44, S3, 22)
    c.text(435, y + 75, '1,25×', 13, TEXT, 'SemiBold', align='center')
    hit(c, 536, y + 44, 'skipb', size=24)
    c.text(558, y + 108, 'Frase anterior', 10, MUTED, align='center')
    c.circle(640, y + 70, 30, ACCENT)
    c.icon('pause', 627, y + 57, 26, ON_ACCENT, 2.6)
    hit(c, 700, y + 44, 'skipf', size=24)
    c.text(722, y + 108, 'Próxima frase', 10, MUTED, align='center')
    for i, (ic, lab) in enumerate([('moon', 'Temporizador'), ('bookmark', 'Marcar'), ('up', 'Player')]):
        cx = 996 + i * 104
        hit(c, cx - 22, y + 44, ic)
        c.text(cx, y + 108, lab, 10, MUTED, align='center')
    return 800


# ---------- G10 ----------
def g10(c):
    c.rect(0, 0, 1280, 800, BG)
    c.rect(8, 8, 616, 784, S1, RADIUS)
    hit(c, 20, 20, 'down')
    c.text(316, 47, 'Ouvindo', 14, TEXT, 'SemiBold', align='center')
    hit(c, 568, 20, 'more')
    c.cover(216, 76, 200, 270, 1, 'Torto Arado', 10)
    c.text(316, 384, 'Torto Arado', 22, TEXT, 'SemiBold', align='center')
    c.text(316, 408, 'Itamar Vieira Junior · Parte II, capítulo 3', 13, MUTED, align='center')
    c.card(56, 424, 520, 72, S2)
    yy = 434
    for ln in wrap(SENT[NOW], 480, 14, SERIF)[:2]:
        c.text(316, yy + 20, ln, 14, TEXT, font=SERIF, align='center')
        yy += 24
    c.slider(56, 524, 520, 0.38)
    c.text(56, 548, '6:12', 11, MUTED)
    c.text(576, 548, '-10:08', 11, MUTED, align='right')
    hit(c, 192, 566, 'skipb', size=26)
    c.text(214, 628, 'Frase anterior', 10, MUTED, align='center')
    c.circle(316, 590, 34, ACCENT)
    c.icon('pause', 301, 575, 30, ON_ACCENT, 2.6)
    hit(c, 396, 566, 'skipf', size=26)
    c.text(418, 628, 'Próxima frase', 10, MUTED, align='center')
    for i, (ic, lb) in enumerate([('gauge', '1,25×'), ('moon', 'Temporizador'), ('bookmark', 'Marcar'), ('book', 'Ler junto')]):
        cx = 118 + i * 132
        hit(c, cx - 22, 654, ic)
        c.text(cx, 714, lb, 11, MUTED, align='center')
    s = 'Voz de IA gerada no seu servidor · baixada'
    tag(c, 190, 764, s, 'server')

    c.rect(632, 8, 640, 784, S1, RADIUS)
    c.text(656, 48, 'Capítulos', 20, TEXT, 'SemiBold')
    c.text(656, 70, '5 de 12 capítulos com narração', 12, MUTED)
    c.button(1068, 24, 184, 'Gerar narração', 'primary', h=44)
    y = 80
    parts = [('Parte II · Torto arado', [(1, 'done', '14 min · baixado'), (2, 'done', '18 min · baixado'), (3, 'now', 'Tocando · 6:12 de 16:20'), (4, 'done', '15 min · no servidor')]),
             ('Parte 2 · Torto arado', [(5, 'done', '17 min · no servidor'), (6, 'gen', 'Gerando · 62%'), (7, 'queue', 'Na fila · 1º'), (8, 'queue', 'Na fila · 2º')]),
             ('Parte 3 · Rio de sangue', [(9, 'none', 'Não gerado'), (10, 'none', 'Não gerado'), (11, 'fail', 'Falhou · toque para tentar de novo'), (12, 'none', 'Não gerado')])]
    for name, items in parts:
        c.text(656, y + 22, name, 14, TEXT, 'SemiBold')
        y += 28
        for n, st, sub in items:
            if st == 'now':
                c.rect(644, y, 616, 48, S3, 10)
            ic, col = {'done': ('check', ACCENT), 'now': ('headphones', ACCENT), 'gen': ('sync', WARN),
                       'queue': ('clock', MUTED), 'none': ('plus', MUTED), 'fail': ('alert', DANGER)}[st]
            c.icon(ic, 660, y + 14, 20, col, 2)
            c.text(696, y + 21, f'Capítulo {n}', 14, ACCENT if st == 'now' else TEXT, 'Medium')
            c.text(696, y + 40, sub, 12, DANGER if st == 'fail' else MUTED)
            if st == 'gen':
                c.progress(900, y + 23, 280, .62, WARN, 4)
            act = {'done': 'play', 'now': 'pause', 'gen': 'close', 'queue': 'close', 'none': 'plus', 'fail': 'rotate'}[st]
            hit(c, 1204, y + 2, act, TEXT, None if st == 'now' else S2, 18)
            y += 50
    return 800


# ---------- G11 ----------
def g11(c):
    cols = [
        ('retomar', 3, [('Reler com calma no fim de semana', 'Aquilo que vemos primeiro costuma parecer tudo o que existe.', 'Rápido e Devagar · cap. 7', None),
                        ('Voltar depois de terminar a parte 1', 'Quando falou, falou baixo, e a casa se inclinou para escutar.', 'Torto Arado · cap. 3', None),
                        ('Reler o fim da parte 1', 'Cada um carregava o seu pedaço do silêncio de volta para casa.', 'Torto Arado · cap. 2', 'Clube de leitura')]),
        ('conversar', 4, [('Levar para o clube na quinta', 'Todos olhavam para o céu quando pensavam que não eram vistos.', 'Torto Arado · cap. 3', 'Clube de leitura'),
                          ('Perguntar à Marina o que ela achou', 'O caminho até o rio parecia mais curto quando a gente ia calada.', 'Torto Arado · cap. 2', 'Marina'),
                          ('Emprestar o exemplar', 'A estrada seguia sem sombra, e cada passo pedia outro.', 'Vidas Secas · cap. 1', 'Marina'),
                          ('Comentar esta ideia com a Lia', 'O deserto ensina primeiro a esperar e só depois a andar.', 'Duna · cap. 7', 'Lia')]),
        ('pesquisar', 2, [('Procurar sobre o viés de ancoragem', 'O primeiro número dito na sala acaba guiando os que vêm depois.', 'Rápido e Devagar · cap. 11', None),
                          ('Ver como era a posse de terra', 'A casa era deles no uso, mas nunca no papel.', 'Torto Arado · cap. 1', None)]),
        ('ideia', 2, [('Usar esta imagem num texto meu', 'A panela fria dizia mais do que qualquer reclamação.', 'Vidas Secas · cap. 2', None),
                      ('Um diário de estimativas', 'Anotar o palpite antes de conversar, para comparar depois.', 'Rápido e Devagar · cap. 12', None)]),
    ]
    rail(c, 'postits')
    page_title(c, 'Post-its', 113)
    segmented(c, R - 420, 24, 320, ['Por categoria', 'Pessoa ou projeto'], 0)
    hit(c, R - 92, 26, 'search', bg=S2)
    hit(c, R - 44, 26, 'settings', bg=S2)
    c.text(X, 100, '11 pendentes · 23 resolvidos · o botão com visto resolve, e dá para desfazer', 13, MUTED)
    c.text(R, 100, 'Ver resolvidos', 13, ACCENT, 'SemiBold', align='right')
    cw = (W - 36) / 4
    for i, (cat, n, items) in enumerate(cols):
        x = X + i * (cw + 12)
        fill, _, ic, lab = POSTIT[cat]
        c.icon(ic, x, 128, 20, TEXT)
        c.text(x + 30, 144, lab, 16, TEXT, 'SemiBold')
        c.text(x + cw, 143, f'{n} pendentes', 12, MUTED, align='right')
        c.rect(x, 156, cw, 4, fill, 2)
        y = 172
        for title, txt, book, who in items:
            c.card(x, y, cw, 146, fill)
            ty = block(c, x + 14, y + 10, cw - 22, title, 13, TEXT, lead=18, weight='SemiBold')
            block(c, x + 14, ty + 4, cw - 22, txt, 12, TEXT, SERIF, lead=17)
            c.text(x + 14, y + 116, book, 11, '#d0d0d0')
            if who:
                tag(c, x + 14, y + 136, who, 'users' if who == 'Clube de leitura' else 'user', TEXT)
            c.rect(x + cw - 54, y + 94, 44, 44, BG, 22)
            c.icon('check', x + cw - 42, y + 106, 20, ACCENT, 2.4)
            y += 154
    return 800


# ---------- G12 ----------
def g12(c):
    h = 860
    rail(c, 'perfil', h)
    hit(c, X - 10, 22, 'back')
    c.text(X + 40, 50, 'Perfil', 14, MUTED, 'Medium')
    hit(c, R - 44, 22, 'more')
    c.avatar(X + 48, 124, 48, 'LF', 3)
    c.text(X + 116, 110, 'Lia Ferraz', 26, TEXT, 'SemiBold')
    origin(c, X + 116, 138, True)
    c.text(X + 116, 162, 'Recebido em 26 dez por QR code', 12, MUTED)
    c.button(R - 240, 100, 240, 'Ler um cartão mais novo', 'secondary', 'qr', h=44)
    for i, (ic, v, lab, col) in enumerate([('flame', '5', 'dias seguidos em 26 dez', BRAND), ('book', '17', 'livros em 2026', MUTED),
                                           ('file', fmt(total(LIA_CARD)), 'páginas em 2026', MUTED),
                                           ('calendar', str(days(LIA_CARD)), 'dias com leitura em 2026', MUTED)]):
        stat(c, X + i * 249, 200, 237, ic, v, lab, col)
    c.card(X, 304, W, 232, BG)
    c.text(X + 20, 334, 'Frequência de leitura em 2026, até 26 dez', 15, TEXT, 'SemiBold')
    c.text(R - 20, 334, 'Quadrado com traço: sem dados', 12, MUTED, align='right')
    gx, gy = X + 54, 366
    for i, l in ((1, 'seg'), (3, 'qua'), (5, 'sex')):
        c.text(X + 20, gy + i * 17 + 11, l, 11, MUTED)
    grid(c, gx, gy, LIA_CARD, 0, 53, 14, 17, known=SEEN)
    legend(c, gx, 504)
    head(c, X, 560, 'Livros lidos', 'Ver os 17', W)
    for i, (t, a) in enumerate([('A Hora da Estrela', 'Clarice Lispector'), ('Kindred', 'Octavia E. Butler'),
                                ('Sapiens', 'Yuval N. Harari'), ('Vidas Secas', 'Graciliano Ramos'), ('Duna', 'Frank Herbert')]):
        c.book(X + i * 129.5, 594, 122, (4, 6, 7, 1, 5)[i], t, a)
    c.icon('lock', X, 830, 18, MUTED)
    c.text(X + 28, 844, 'É uma cópia guardada neste aparelho. Só muda quando Lia enviar um cartão novo.', 12, MUTED)
    return h


# ---------- G13 ----------
def who(c, x, y, name, handle, ini, i, ext):
    c.avatar(x + 20, y + 30, 20, ini, i)
    c.text(x + 50, y + 21, name, 14, TEXT, 'SemiBold')
    c.text(x + 50, y + 39, 'Atualizado em 26 dez' if ext else handle, 12, MUTED)
    origin(c, x + 50, y + 57, ext)


def g13(c):
    rail(c, 'perfil')
    page_title(c, 'Pessoas', 123)
    cw = 312
    x1, x2, x3 = X, X + 336, X + 672

    y = head(c, x1, 84, 'Do seu servidor')
    y = c.field(x1, y + 4, cw, None, 'davi', 'search')
    c.card(x1, y, cw, 130, S2)
    who(c, x1 + 14, y + 8, 'Davi Rocha', 'davi@mimir.casa.lan', 'DR', 5, False)
    c.button(x1 + 12, y + 76, cw - 24, 'Pedir para seguir', 'primary', 'userplus', h=44)
    y = head(c, x1, y + 146, 'Meu cartão público')
    c.card(x1, y, cw, 340, S2)
    qr(c, x1 + (cw - 150) / 2, y + 24, 25, 6)
    c.text(x1 + cw / 2, y + 204, 'Só o que o servidor permite', 13, TEXT, 'SemiBold', align='center')
    c.text(x1 + cw / 2, y + 224, 'e o que você liberou', 11, MUTED, align='center')
    c.button(x1 + 12, y + 236, cw - 24, 'Enviar arquivo', 'outline', h=44)
    c.button(x1 + 12, y + 286, cw - 24, 'Ler o cartão de alguém', 'outline', h=44)

    y = head(c, x2, 84, 'Pedidos do servidor · 1')
    c.card(x2, y, cw, 124, S2)
    who(c, x2 + 14, y + 8, 'Rafa Teixeira', 'rafa@mimir.casa.lan', 'RT', 2, False)
    c.text(x2 + cw - 14, y + 29, 'há 2 h', 11, MUTED, align='right')
    c.button(x2 + 12, y + 70, 138, 'Aceitar', 'primary', 'check', h=44)
    c.button(x2 + 162, y + 70, 138, 'Recusar', 'outline', 'close', h=44)
    y = head(c, x2, y + 140, 'Cartão para conferir')
    c.card(x2, y, cw, 210, S2)
    who(c, x2 + 14, y + 8, 'Tiago Nunes', 'tiago', 'TN', 6, True)
    for i, t in enumerate(('Nome e foto', '12 livros lidos', 'Páginas por dia de 2026')):
        c.icon('check', x2 + 14, y + 76 + i * 22, 16, ACCENT, 2.4)
        c.text(x2 + 38, y + 89 + i * 22, t, 12, MUTED)
    c.button(x2 + 12, y + 154, 138, 'Adicionar', 'primary', 'check', h=44)
    c.button(x2 + 162, y + 154, 138, 'Descartar', 'outline', 'close', h=44)

    segmented(c, x3, 84, cw, ['Seguindo · 18', 'Seguidores · 14'], 0)
    c.field(x3, 144, cw, None, '', 'search', hint='Buscar nesta lista')
    y = 210
    for name, handle, ini, i, ext in (
            ('Marina Duarte', 'marina@mimir.casa.lan', 'MD', 4, False), ('Davi Rocha', 'davi@mimir.casa.lan', 'DR', 5, False),
            ('Lia Ferraz', 'lia@livros.exemplo.org', 'LF', 3, True), ('Tiago Nunes', 'tiago@estante.vila.lan', 'TN', 6, True),
            ('Bia Monteiro', 'bia@biblio.serra.lan', 'BM', 1, True), ('Rafa Teixeira', 'rafa@mimir.casa.lan', 'RT', 2, False),
            ('Iris Campos', 'iris@mimir.casa.lan', 'IC', 0, False)):
        who(c, x3, y + 4, name, handle, ini, i, ext)
        c.icon('next', x3 + cw - 24, y + 24, 20, MUTED)
        c.line(x3, y + 71, x3 + cw, y + 71, S3)
        y += 74
    c.button(x3, y + 6, cw, 'Ver todos os 18', 'secondary', h=44)
    return 800


# ---------- G14 ----------
def g14(c):
    rail(c, 'perfil')
    hit(c, X - 10, 22, 'back')
    c.text(X + 40, 52, 'Estatísticas e metas', 24, TEXT, 'SemiBold')
    segmented(c, R - 232, 22, 176, ['Mês', 'Ano'], 0)
    hit(c, R - 44, 24, 'share')
    lw = 640
    hit(c, X, 80, 'back', size=20)
    c.text(X + lw / 2, 108, 'Dezembro de 2026', 16, TEXT, 'SemiBold', align='center')
    hit(c, X + lw - 44, 80, 'next', S3, size=20)
    vals = [ME.get(date(2026, 12, d), 0) for d in range(1, 32)]
    pg, nd = sum(vals), sum(1 for v in vals if v)
    for i, (ic, v, lab) in enumerate([('file', fmt(pg), 'páginas'), ('calendar', f'{nd} de 28', 'dias com leitura'),
                                      ('gauge', str(round(pg / nd)), 'páginas por dia lido'), ('clock', '21 h', 'de leitura')]):
        stat(c, X + i * 162, 132, 154, ic, v, lab)
    y = 232
    c.card(X, y, lw, 292, S2)
    c.text(X + 16, y + 30, 'Páginas por dia', 15, TEXT, 'SemiBold')
    c.text(X + lw - 16, y + 30, f'máximo: {max(vals)} · branco = hoje', 11, MUTED, align='right')
    base, step = y + 256, (lw - 32) / 31
    c.line(X + 16, base, X + lw - 16, base, S3)
    for i, v in enumerate(vals):
        if v:
            bh = 196 * v / max(vals)
            c.rect(X + 16 + i * step + 2, base - bh, step - 4, bh, TEXT if i == 27 else ACCENT, 2)
        if i % 5 == 0:
            c.text(X + 16 + i * step + step / 2, base + 20, str(i + 1), 11, MUTED, align='center')
    y = head(c, X, 540, 'Onde você leu mais', 'Ver em tabela', lw)
    for t, p in (('Torto Arado', 0.52), ('Rápido e Devagar', 0.30), ('Vidas Secas', 0.18)):
        c.text(X, y + 18, t, 13, TEXT, 'Medium')
        c.text(X + lw, y + 18, f'{round(pg * p)} pág.', 12, MUTED, align='right')
        c.progress(X, y + 28, lw, p / 0.52, h=6)
        y += 48

    rx, rw = X + 664, W - 664

    def stepper(y, value, unit):
        for x, ic in ((rx + 16, 'minus'), (rx + rw - 60, 'plus')):
            hit(c, x, y, ic, bg=S3)
        c.text(rx + rw / 2, y + 22, value, 24, TEXT, 'SemiBold', align='center')
        c.text(rx + rw / 2, y + 42, unit, 12, MUTED, align='center')

    c.card(rx, 80, rw, 236, S2)
    c.icon('target', rx + 16, 96, 22, ACCENT)
    c.text(rx + 48, 113, 'Meta diária', 16, TEXT, 'SemiBold')
    c.switch(rx + rw - 56, 95, True)
    stepper(136, '20', 'páginas por dia')
    c.progress(rx + 16, 198, rw - 32, 1, h=8)
    c.icon('check', rx + 16, 218, 16, ACCENT)
    c.text(rx + 38, 231, f'Hoje: {ME[TODAY]} páginas, meta cumprida', 12, TEXT)
    for i, (dn, ok) in enumerate([(d, ME[date(2026, 12, 22 + k)] >= 20) for k, d in
                                  enumerate(['ter', 'qua', 'qui', 'sex', 'sáb', 'dom', 'seg'])]):
        cx = rx + 34 + i * 42
        c.circle(cx, 270, 12, ACCENT if ok else S3)
        c.icon('check' if ok else 'minus', cx - 7, 263, 14, ON_ACCENT if ok else MUTED, 2.6)
        c.text(cx, 302, dn, 10, MUTED, align='center')
    c.card(rx, 328, rw, 176, S2)
    c.icon('book', rx + 16, 344, 22, ACCENT)
    c.text(rx + 48, 361, 'Livros em 2026', 16, TEXT, 'SemiBold')
    c.switch(rx + rw - 56, 343, True)
    stepper(384, '24', 'livros no ano')
    c.progress(rx + 16, 448, rw - 32, 23 / 24, h=8)
    c.text(rx + 16, 481, '23 de 24 · falta 1 livro em 4 dias', 12, TEXT)
    c.card(rx, 516, rw, 112, S2)
    c.icon('clock', rx + 16, 532, 22, MUTED)
    c.text(rx + 48, 549, 'Lembrete de leitura', 16, TEXT, 'SemiBold')
    c.switch(rx + rw - 56, 531, False)
    c.para(rx + 16, 564, rw - 28, 40, 'Desligado. Avisaria às 21:00, se a meta do dia não estiver cumprida.', 12, MUTED, leading=18)
    c.card(rx, 640, rw, 64, S2)
    c.icon('calendar', rx + 16, 661, 22, MUTED)
    c.text(rx + 48, 677, 'Ver o ano completo', 14, TEXT, 'Medium')
    c.icon('next', rx + rw - 36, 662, 20, MUTED)
    c.icon('lock', rx, 724, 18, MUTED)
    c.text(rx + 28, 738, 'Metas só aparecem para você.', 12, MUTED)
    return 800


# ---------- G15 / G16 ----------
CATS = [('Conta e dados', 'Servidores, sincronização', 'server'), ('Leitura', 'Tema, fonte, páginas', 'book'),
        ('Marcação', 'Lápis e post-its', 'pencil'), ('Narração', 'Voz e velocidade', 'headphones'),
        ('Downloads', 'Só no Wi-Fi', 'download'), ('Privacidade', 'Quem vê o quê', 'lock'),
        ('Aplicativo', 'Aparência, idioma, sobre', 'info')]

SX, SW = X + 284, W - 284


def settings_shell(c, on):
    rail(c, 'config')
    page_title(c, 'Configurações', 111)
    c.card(X, 84, 260, 68, S2)
    c.avatar(X + 34, 118, 20, 'M', 2)
    c.text(X + 64, 113, 'Murilo', 14, TEXT, 'SemiBold')
    c.text(X + 64, 133, 'mimir.casa.lan', 12, MUTED)
    c.icon('check', X + 228, 108, 18, ACCENT, 2.4)
    y = 168
    for i, (t, sub, ic) in enumerate(CATS):
        sel = i == on
        if sel:
            c.rect(X, y, 260, 62, S3, 10)
            c.rect(X, y + 12, 4, 38, ACCENT, 2)
        c.icon(ic, X + 18, y + 20, 22, ACCENT if sel else MUTED)
        c.text(X + 52, y + 27, t, 14, TEXT, 'SemiBold' if sel else 'Medium')
        c.text(X + 52, y + 47, sub, 12, MUTED)
        y += 66
    c.button(X, 728, 260, 'Sair da conta', 'outline')
    c.line(X + 272, 24, X + 272, 776, S3)


def g15(c):
    settings_shell(c, 1)
    c.text(SX, 56, 'Leitura', 24, TEXT, 'SemiBold')
    c.text(SX, 80, 'Vale para todos os livros neste aparelho.', 13, MUTED)
    group(c, 100, 'Página', [
        ('Tema do leitor', None, 'sun', 'Sépia'),
        ('Fonte e tamanho', None, 'type', 'Noto Serif · 17'),
        ('Modo de página', None, 'book', 'Paginado'),
        ('Colunas', 'Duas só com 45 caracteres ou mais em cada', 'list', 'Automático'),
        ('Virar com botões de volume', None, None, 'on'),
        ('Manter a tela ligada', None, None, 'on'),
        ('Mostrar progresso na página', 'Porcentagem e tempo do capítulo', None, 'on')], SX, 396)
    px, pw = SX + 416, SW - 416
    c.text(px, 116, 'Prévia', 13, MUTED, 'SemiBold')
    c.card(px, 128, pw, 420, SEPIA_BG)
    f = Flow(px + 20, 166, pw - 40, P[:3], size=17, lh=28, maxy=510)
    f.draw(c, SEPIA_TEXT)
    c.text(px + pw / 2, 534, '42% · 8 min no capítulo', 11, SEPIA_MUTED, align='center')
    group(c, 564, 'Contagem de leitura', [
        ('Ritmo', 'Tempo mínimo na tela', None, 'Padrão')], px, pw)
    return 800


def g16(c):
    settings_shell(c, 5)
    c.text(SX, 56, 'Privacidade', 24, TEXT, 'SemiBold')
    c.card(SX, 76, SW, 56, '#10261a', '#1d5c37')
    c.icon('lock', SX + 18, 93, 22, ACCENT)
    c.text(SX + 52, 109, 'Tudo começa privado', 15, TEXT, 'SemiBold')
    c.text(SX + 220, 109, 'Nada aparece até você liberar.', 13, MUTED)
    lw = 392
    y = head(c, SX, 148, 'Quem pode ver')
    c.card(SX, y, lw, 6 * 68 + 8, S2)
    yy = y + 4
    for i, (t, v, ic) in enumerate((('Meu perfil (nome, foto, endereço)', 'Só quem eu aprovar', 'users'),
                                    ('Calendário de frequência', 'Seguidores aprovados', 'users'),
                                    ('Sequência e estatísticas', 'Só eu', 'lock'),
                                    ('Livros lidos e lendo agora', 'Seguidores aprovados', 'users'),
                                    ('Notas que eu marcar como públicas', 'Todos do servidor', 'server'),
                                    ('Lista de seguidores e seguindo', 'Só eu', 'lock'))):
        if i:
            c.line(SX + 16, yy, SX + lw - 16, yy, S3)
        c.text(SX + 16, yy + 28, t, 14, TEXT, 'Medium')
        tag(c, SX + 16, yy + 52, v, ic)
        c.icon('down', SX + lw - 36, yy + 24, 20, MUTED)
        yy += 68
    c.button(SX, y + 432, lw, 'Ver meu perfil como os outros veem', 'outline', h=44)

    rx, rw = SX + lw + 16, SW - lw - 16
    y = head(c, rx, 148, 'Meu cartão público')
    c.card(rx, y, rw, 6 * 60 + 8, S2)
    card_rows(c, y + 4, rx + 14, rw - 28)
    y += 6 * 60 + 16
    c.card(rx, y, rw, 60, S2)
    c.row(rx + 14, y, rw - 28, 'Pessoas bloqueadas · 1', right='next')
    c.icon('info', SX, 716, 18, MUTED)
    c.text(SX + 28, 730, 'Restringir depois não apaga cartões que já foram entregues.', 12, MUTED)
    return 800


# ---------- G17 ----------
def g17(c):
    rail(c, 'biblioteca')
    hit(c, X - 10, 22, 'back')
    c.text(X + 40, 52, 'Gerar narração', 24, TEXT, 'SemiBold')
    c.button(R - 190, 22, 190, 'Fila · 1 tarefa', 'outline', h=44)
    cw = 312
    x1, x2, x3 = X, X + 336, X + 672
    c.cover(x1, 88, 40, 60, 1)
    c.text(x1 + 52, 114, 'Torto Arado', 15, TEXT, 'SemiBold')
    c.text(x1 + 52, 136, '7 capítulos ainda sem narração', 12, MUTED)
    y = head(c, x1, 168, 'O que gerar')
    for lb, sub, on in [('Um capítulo', 'Capítulo 9', False), ('Capítulos escolhidos', '3 selecionados', True),
                        ('Livro inteiro', 'Só os 7 que faltam', False)]:
        c.card(x1, y, cw, 60, S2, ACCENT if on else None)
        radio(c, x1 + 24, y + 30, on)
        c.text(x1 + 46, y + 26, lb, 14, TEXT, 'Medium')
        c.text(x1 + 46, y + 45, sub, 12, MUTED)
        y += 68
    y += 8
    for n, dur, on in [(9, '≈ 16 min', True), (10, '≈ 19 min', True), (11, '≈ 14 min', True), (12, '≈ 21 min', False)]:
        check(c, x1 + 12, y + 11, on)
        c.text(x1 + 46, y + 27, f'Capítulo {n}', 14, TEXT)
        c.text(x1 + cw, y + 27, dur, 12, MUTED, align='right')
        y += 46

    y = head(c, x2, 88, 'Voz')
    for v, sub, on in [('Clara', 'Feminina · pausada', True), ('Bento', 'Masculina · grave', False),
                       ('Iara', 'Feminina · expressiva', False)]:
        c.card(x2, y, cw, 68, S2, ACCENT if on else None)
        radio(c, x2 + 24, y + 34, on)
        c.text(x2 + 46, y + 30, v, 14, TEXT, 'Medium')
        c.text(x2 + 46, y + 50, sub, 12, MUTED)
        hit(c, x2 + cw - 56, y + 12, 'play', bg=S3, size=18)
        y += 76
    c.text(x2, y + 14, 'Toque no botão para ouvir uma amostra.', 12, MUTED)
    c.card(x2, y + 34, cw, 72, S2)
    c.row(x2 + 14, y + 40, cw - 28, 'Baixar quando ficar pronto', 'Só no Wi-Fi', right='on', h=60)

    y = head(c, x3, 88, 'Estimativa')
    c.card(x3, y, cw, 156, S2)
    for i, (k, v) in enumerate([('Duração do áudio', '≈ 49 min'), ('Tempo no servidor', '≈ 12 min'),
                                ('Espaço no aparelho', '≈ 24 MB'), ('Começa', 'depois de 1 tarefa')]):
        yy = y + 32 + i * 34
        c.text(x3 + 16, yy, k, 13, MUTED)
        c.text(x3 + cw - 16, yy, v, 14, TEXT, 'SemiBold', align='right')
    c.button(x3, y + 172, cw, 'Gerar 3 capítulos', icon='headphones')
    c.para(x3, y + 234, cw, 60, 'A geração roda em mimir.casa.lan. Você pode fechar o app e continuar lendo.', 12, MUTED, leading=18)
    y = head(c, x3, y + 296, 'Na fila agora')
    c.card(x3, y, cw, 92, S2)
    c.icon('sync', x3 + 16, y + 20, 20, WARN)
    c.text(x3 + 46, y + 28, 'Torto Arado · capítulo 6', 13, TEXT, 'Medium')
    c.text(x3 + 46, y + 48, 'Gerando · 62%', 12, MUTED)
    c.progress(x3 + 46, y + 66, cw - 62, .62, WARN, 4)
    return 800


SCREENS = [(n, 1280, f) for n, f in [
    ('G01 Conectar e entrar', g01),
    ('G02 Buscar com resultados', g02),
    ('G03 Coleções', g03),
    ('G03b Série', g03b),
    ('G04 Downloads e armazenamento', g04),
    ('G05 Leitor com controles', g05),
    ('G06 Seleção de texto', g06),
    ('G07 Aparência', g07),
    ('G08 Sumário', g08),
    ('G09 Ouvindo com destaque', g09),
    ('G10 Player e capítulos', g10),
    ('G11 Post-its pendentes', g11),
    ('G12 Cartão recebido', g12),
    ('G13 Pessoas', g13),
    ('G14 Estatísticas e metas', g14),
    ('G15 Configurações', g15),
    ('G16 Privacidade', g16),
    ('G17 Gerar narração', g17),
]]
