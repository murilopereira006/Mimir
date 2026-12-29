from PIL import ImageFont
from ui import *

TITLE = 'B · Leitor'

ICONS['star'] = 'M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z'
ICONS['copy'] = 'M8 8h12v13H8z M16 8V4H4v13h4'
ICONS['minus'] = 'M5 12h14'

_F = {}


def tw(s, size=19, style='Regular'):
    k = (size, style)
    if k not in _F:
        _F[k] = ImageFont.truetype(f'/usr/share/fonts/truetype/noto/NotoSerif-{style}.ttf', size * 10)
    return _F[k].getlength(s) / 10


# reader themes
TH = {
    'escuro': dict(bg='#121212', text='#d9d9d9', muted=MUTED, post=0, acc=ACCENT, line=LINE),
    'oled': dict(bg='#000000', text='#c9c9c9', muted=MUTED, post=0, acc=ACCENT, line=LINE),
    'claro': dict(bg=L_BG, text=L_TEXT, muted=L_MUTED, post=1, acc=L_ACCENT, line=L_S2),
    'sepia': dict(bg=SEPIA_BG, text=SEPIA_TEXT, muted=SEPIA_MUTED, post=1, acc=L_ACCENT, line='#d9c8a5'),
}

# own placeholder prose (nothing quoted from any book)
P = [
    'A manhã começou com o cheiro de terra molhada entrando pelas frestas. Minha avó já estava de pé, '
    'separando as sementes sobre um pano velho, sem pressa nenhuma, como quem conta uma história antiga.',
    'Ninguém falava da chuva em voz alta, para não espantar. Mas todos olhavam o céu de tempos em tempos '
    'e voltavam ao serviço com o rosto um pouco mais leve do que antes.',
    'No caminho do rio, meu irmão contou que o vizinho pretendia erguer outra cerca. Fiquei calada. '
    'Havia assuntos que só se resolviam à noite, perto do fogo, quando os mais velhos decidiam ouvir.',
    'Voltamos com os cestos cheios e os pés cansados. A casa de barro guardava o frescor do dia, e o '
    'silêncio dela parecia saber de coisas que nenhum de nós ainda tinha coragem de perguntar.',
    'Depois do jantar, a conversa demorou a engatar. Foi a mais nova quem perguntou pelo documento, e '
    'a mesa inteira ficou quieta por um bom tempo antes que alguém se levantasse para responder.',
]
S_POST = 'todos olhavam o céu de tempos em tempos'
S_PEN = 'assuntos que só se resolviam à noite, perto do fogo'


class Flow:
    """Wrapped serif paragraphs with real character positions, so marks sit on the words."""

    def __init__(self, x, y, w, paras, size=19, lh=30, indent=24, gap=6, maxy=None):
        self.size, self.lh, self.x, self.w = size, lh, x, w
        self.lines = []  # (x, baseline, text, start offset)
        self.full = ''
        base = y
        for p in paras:
            off = len(self.full)
            self.full += p + ' '
            cur, start, ind, pos = '', 0, indent, 0
            for word in p.split(' '):
                t = (cur + ' ' + word) if cur else word
                if cur and tw(t, size) > w - ind:
                    self.lines.append((x + ind, base, cur, off + start))
                    base += lh
                    start, cur, ind = pos, word, 0
                else:
                    cur = t
                pos += len(word) + 1
            self.lines.append((x + ind, base, cur, off + start))
            base += lh + gap
        if maxy:
            self.lines = [ln for ln in self.lines if ln[1] <= maxy]
        self.bottom = self.lines[-1][1]

    def rects(self, sub):
        """(x, baseline, width) per line covered by the substring."""
        a = self.full.index(sub)
        b = a + len(sub)
        out = []
        for x, base, t, s in self.lines:
            i, j = max(a - s, 0), min(b - s, len(t))
            if i < j:
                x0 = x + tw(t[:i], self.size)
                out.append((x0, base, x + tw(t[:j], self.size) - x0))
        return out

    def fill(self, c, sub, color, opacity=None, stroke=None):
        k = self.size / 19
        for x, b, w in self.rects(sub):
            c.rect(x - 2, b - 19 * k, w + 4, 26 * k, color, 3, stroke, 1.2, opacity)

    def under(self, c, sub, color):
        for x, b, w in self.rects(sub):
            c.line(x, b + 5, x + w, b + 5, color, 1.4)

    def draw(self, c, color):
        for x, b, t, _ in self.lines:
            c.text(x, b, t, self.size, color, font=SERIF)


def post_fill(cat, th):
    return POSTIT[cat][th['post']]


def tab(c, y, cat, th, side='r', count=None):
    """Margin tab: lives in the outer margin, never over text."""
    w = c.w
    x = w - 30 if side == 'r' else 0
    c.rect(x, y, 30, 44, post_fill(cat, th), 8)
    c.rect(w - 8 if side == 'r' else 0, y, 8, 44, post_fill(cat, th), 0)
    fg = '#ffffff' if th['post'] == 0 else '#121212'
    if count:
        c.icon(POSTIT[cat][2], x + 7, y + 6, 16, fg)
        c.text(x + 15, y + 37, str(count), 12, fg, 'SemiBold', align='center')
    else:
        c.icon(POSTIT[cat][2], x + 6, y + 13, 18, fg)


def page(c, th, h=844, top=62, marks=True, maxy=778, progress=True, paras=None):
    """Phone reading page. Text column 24..348; 348..390 is the tab margin."""
    c.rect(0, 0, c.w, h, th['bg'])
    f = Flow(24, top, 324, paras or P, maxy=maxy)
    if marks:
        f.fill(c, S_POST, post_fill('retomar', th))
    f.draw(c, th['text'])
    if marks:
        f.under(c, S_PEN, th['muted'])
        tab(c, f.rects(S_POST)[0][1] - 22, 'retomar', th)
    if progress:
        c.text(c.w / 2, h - 22, '42% · 8 min no capítulo', 12, th['muted'], align='center')
    return f


def immersive(theme):
    def fn(c):
        page(c, TH[theme])
        return 844
    return fn


# ---------- B02 ----------
def controls(c):
    page(c, TH['escuro'], progress=False)
    c.rect(0, 0, 390, 96, S2)
    c.status_bar()
    c.icon('back', 14, 52, 24, TEXT)
    c.text(52, 61, 'Torto Arado', 16, TEXT, 'SemiBold')
    c.text(52, 80, 'Parte II · Capítulo 3', 12, MUTED)
    c.icon('bookmark', 300, 53, 22, TEXT)
    c.icon('more', 350, 53, 22, TEXT, 2.8)
    c.rect(0, 660, 390, 184, S2)
    c.text(24, 690, '42% do livro', 13, TEXT, 'SemiBold')
    c.text(366, 690, '8 min no capítulo', 13, MUTED, align='right')
    c.slider(24, 718, 342, 0.42, ACCENT)
    c.text(24, 744, 'Página 111 de 264', 12, MUTED)
    c.line(0, 760, 390, 760, S3)
    for i, (ic, lab) in enumerate([('list', 'Sumário'), ('type', 'Aparência'), ('search', 'Buscar'), ('headphones', 'Ouvir')]):
        cx = 390 / 4 * i + 390 / 8
        c.icon(ic, cx - 12, 774, 24, TEXT)
        c.text(cx, 820, lab, 12, TEXT, 'Medium', align='center')
    return 844


# ---------- B03 / B04 ----------
SEL = 'o vizinho pretendia erguer outra cerca. Fiquei calada.'


def selection(c):
    th = TH['escuro']
    c.rect(0, 0, 390, 844, th['bg'])
    f = Flow(24, 62, 324, P, maxy=778)
    f.fill(c, S_POST, post_fill('retomar', th))
    f.fill(c, SEL, ACCENT, opacity=32)
    f.draw(c, th['text'])
    tab(c, f.rects(S_POST)[0][1] - 22, 'retomar', th)
    r = f.rects(SEL)
    x0, b0, _ = r[0]
    x1, b1, w1 = r[-1]
    c.line(x0 - 2, b0 - 19, x0 - 2, b0 + 7, ACCENT, 2)
    c.circle(x0 - 6, b0 - 25, 8, ACCENT)
    c.line(x1 + w1 + 2, b1 - 19, x1 + w1 + 2, b1 + 7, ACCENT, 2)
    c.circle(x1 + w1 + 6, b1 + 13, 8, ACCENT)
    # toolbar below the selection (the native Android menu opens above)
    y = b1 + 32
    c.rect(16, y, 358, 120, S2, 14, '#4a4a4a')
    items = [('pencil', 'Lápis', None), ('rotate', 'Retomar', 'retomar'), ('chat', 'Conversar', 'conversar'), ('more', 'Mais', None)]
    for i, (ic, lab, cat) in enumerate(items):
        cx = 16 + 358 / 4 * i + 358 / 8
        c.circle(cx, y + 28, 18, POSTIT[cat][0] if cat else S3)
        c.icon(ic, cx - 10, y + 18, 20, TEXT, 2.8 if ic == 'more' else 1.8)
        c.text(cx, y + 63, lab, 12, TEXT, 'Medium', align='center')
    c.line(16, y + 74, 374, y + 74, S3)
    c.line(195, y + 74, 195, y + 120, S3)
    c.text(105, y + 102, 'Frase inteira', 13, TEXT, align='center')
    c.text(284, y + 102, 'Parágrafo', 13, TEXT, align='center')
    c.text(195, 822, '42% · 8 min no capítulo', 12, th['muted'], align='center')
    return 844


def saved(c):
    th = TH['escuro']
    c.rect(0, 0, 390, 844, th['bg'])
    f = Flow(24, 62, 324, P, maxy=748)
    f.fill(c, S_POST, post_fill('retomar', th))
    f.fill(c, SEL, post_fill('conversar', th))
    f.draw(c, th['text'])
    f.under(c, S_PEN, th['muted'])
    tab(c, f.rects(S_POST)[0][1] - 22, 'retomar', th)
    tab(c, f.rects(SEL)[0][1] - 18, 'conversar', th)
    c.rect(12, 764, 366, 64, S3, 12)
    c.icon('chat', 24, 785, 20, ACCENT)
    c.text(52, 793, 'Salvo em Conversar', 13, TEXT, 'Medium')
    c.text(52, 810, 'Privado', 11, MUTED)
    c.text(233, 801, 'Desfazer', 13, ACCENT, 'SemiBold', align='center')
    c.text(326, 801, 'Comentar', 13, ACCENT, 'SemiBold', align='center')
    c.progress(24, 823, 250, 0.7, MUTED, 2)
    return 844


# ---------- B05 ----------
def more_sheet(c):
    page(c, TH['escuro'])
    y = c.sheet(232, 612, 'Marcar como')
    c.text(20, y + 2, '“o vizinho pretendia erguer outra cerca…”', 13, MUTED, font=SERIF)
    y += 20
    subs = {'retomar': 'Voltar a este ponto depois', 'conversar': 'Falar com alguém sobre isto',
            'pesquisar': 'Procurar mais sobre o assunto', 'ideia': 'Algo que o trecho fez pensar'}
    for k, (dark, _, ic, lab) in POSTIT.items():
        c.rect(16, y, 358, 60, S2, 10)
        c.rect(26, y + 10, 40, 40, dark, 8)
        c.icon(ic, 36, y + 20, 20, TEXT)
        c.text(80, y + 27, lab, 15, TEXT, 'Medium')
        c.text(80, y + 46, subs[k], 12, MUTED)
        if k in ('retomar', 'conversar'):
            c.text(360, y + 35, 'Na barra', 11, MUTED, align='right')
        y += 68
    y += 4
    c.line(20, y, 370, y, S3)
    y += 6
    y = c.row(20, y, 350, 'Marcar e escrever um comentário', icon='comment', h=52)
    y = c.row(20, y, 350, 'Marcador nesta página', icon='bookmark', right=None, h=52)
    y = c.row(20, y, 350, 'Copiar trecho', icon='copy', right=None, h=52)
    y = c.row(20, y, 350, 'Organizar categorias e favoritas', icon='settings', h=52)
    return 844


# ---------- B06 ----------
def editor(c):
    c.status_bar()
    c.topbar('Editar post-it', actions=('trash',))
    y = 104
    c.card(16, y, 358, 112, S2)
    c.rect(28, y + 14, 4, 56, POSTIT['conversar'][0], 2)
    c.para(44, y + 10, 316, 66, '“o vizinho pretendia erguer outra cerca. Fiquei calada.”', 15, TEXT, font=SERIF, leading=24)
    c.text(44, y + 96, 'Torto Arado · Parte II, cap. 3 · 42%', 12, MUTED)
    y += 132
    c.text(16, y + 13, 'Categoria', 13, TEXT, 'Medium')
    y += 24
    for i, (k, (dark, _, ic, lab)) in enumerate(POSTIT.items()):
        x, yy = 16 + (i % 2) * 183, y + (i // 2) * 56
        on = k == 'conversar'
        c.rect(x, yy, 175, 48, dark if on else S2, 10, TEXT if on else None, 1.5)
        c.icon(ic, x + 14, yy + 14, 20, TEXT)
        c.text(x + 44, yy + 29, lab, 14, TEXT, 'Medium')
        if on:
            c.icon('check', x + 143, yy + 15, 18, TEXT, 2.4)
    y += 124
    y = c.field(16, y, 358, 'Título (opcional)', 'A cerca do vizinho')
    c.text(16, y + 13, 'Comentário', 13, TEXT, 'Medium')
    y += 22
    c.rect(16, y, 358, 112, S2, 10, '#3a3a3a')
    c.para(30, y + 12, 330, 92, 'Perguntar para a Bia se ela leu essa passagem como um aviso do que vem depois.', 14, TEXT, leading=22)
    y += 128
    y = c.field(16, y, 358, 'Pessoa', 'Bia Nogueira', 'user')
    y = c.field(16, y, 358, 'Projeto', 'Clube do livro de janeiro', 'notebook')
    c.text(16, y + 13, 'Tags', 13, TEXT, 'Medium')
    y += 24
    x = 16
    for t in ['terra', 'família']:
        w = tw(t, 13) + 54
        c.rect(x, y, w, 44, S2, 22)
        c.text(x + 16, y + 27, t, 13, TEXT, 'Medium')
        c.icon('close', x + w - 28, y + 15, 14, MUTED)
        x += w + 8
    c.rect(x, y, 124, 44, None, 22, EDGE)
    c.icon('plus', x + 14, y + 13, 18, TEXT)
    c.text(x + 40, y + 27, 'Nova tag', 13, TEXT, 'Medium')
    y += 68
    c.text(16, y + 13, 'Visibilidade', 13, TEXT, 'Medium')
    y += 24
    for on, ic, lab, sub in [(True, 'lock', 'Privado', 'Só você vê, em todos os seus aparelhos'),
                             (False, 'globe', 'Público', 'Quem segue você, conforme a Privacidade')]:
        c.rect(16, y, 358, 64, S2, 10, ACCENT if on else None, 1.5)
        c.icon(ic, 30, y + 21, 22, TEXT)
        c.text(64, y + 28, lab, 14, TEXT, 'SemiBold')
        c.text(64, y + 47, sub, 12, MUTED)
        c.circle(348, y + 32, 10, None, ACCENT if on else EDGE, 2)
        if on:
            c.circle(348, y + 32, 5, ACCENT)
        y += 72
    y += 12
    y = c.button(16, y, 358, 'Salvar', icon='check')
    return max(844, y + 32)


# ---------- B07 / B08 ----------
def seg(c, x, y, w, opts, on, h=44):
    c.rect(x, y, w, h, S2, 10)
    step = w / len(opts)
    for i, o in enumerate(opts):
        if i == on:
            c.rect(x + step * i + 3, y + 3, step - 6, h - 6, S3, 8, TEXT)
        c.text(x + step * (i + 0.5), y + h / 2 + 5, o, 13, TEXT if i == on else MUTED,
               'SemiBold' if i == on else 'Medium', align='center')
    return y + h


def labelled_slider(c, y, label, value, p):
    c.text(20, y + 13, label, 13, TEXT, 'Medium')
    c.text(370, y + 13, value, 13, MUTED, align='right')
    y += 22
    c.icon('minus', 24, y + 12, 20, TEXT)
    c.slider(66, y + 22, 258, p, ACCENT)
    c.icon('plus', 346, y + 12, 20, TEXT)
    return y + 48


def basics(c, y, theme_on=2):
    themes = [('Claro', L_BG, L_TEXT), ('Sépia', SEPIA_BG, SEPIA_TEXT), ('Escuro', '#121212', '#d9d9d9'), ('OLED', '#000000', '#c9c9c9')]
    for i, (n, bg, fg) in enumerate(themes):
        x = 20 + i * 89
        on = i == theme_on
        c.rect(x, y, 83, 60, bg, 10, ACCENT if on else EDGE, 2.5 if on else 1)
        c.text(x + 41.5, y + 29, 'Aa', 18, fg, font=SERIF, align='center')
        c.text(x + 41.5, y + 50, n, 11, fg, 'SemiBold', align='center')
        if on:
            c.circle(x + 72, y + 11, 8, ACCENT)
            c.icon('check', x + 66, y + 5, 12, ON_ACCENT, 3)
    y += 68
    y = c.row(20, y, 350, 'Seguir o tema do sistema', right='off', h=44) + 10
    c.text(20, y + 13, 'Fonte', 13, TEXT, 'Medium')
    y += 22
    for row in [[('Original do livro', 134), ('Literata', 94), ('Inter', 102)],
                [('Atkinson Hyperlegible', 180), ('OpenDyslexic', 162)]]:
        x = 20
        for name, w in row:
            on = name == 'Literata'
            c.rect(x, y, w, 44, TEXT if on else S2, 22)
            c.text(x + w / 2, y + 27, name, 13, BG if on else TEXT, 'SemiBold' if on else 'Medium', align='center')
            x += w + 10
        y += 52
    y += 4
    y = labelled_slider(c, y, 'Tamanho do texto', '19', 0.45)
    y = labelled_slider(c, y, 'Entrelinha', '1,6', 0.5)
    c.text(20, y + 13, 'Margens', 13, TEXT, 'Medium')
    y = seg(c, 20, y + 22, 350, ['Estreitas', 'Médias', 'Largas'], 1)
    return y + 14


def appearance(c):
    page(c, TH['escuro'], progress=False)
    y = c.sheet(128, 716)
    c.text(20, y + 16, 'Aparência', 18, TEXT, 'SemiBold')
    c.icon('close', 346, y - 2, 22, TEXT)
    y = basics(c, y + 34)
    y = c.button(20, y, 350, 'Restaurar padrão', 'outline', 'undo', h=44) + 6
    c.row(20, y, 350, 'Avançado', icon='settings', right='down', h=48)
    return 844


def advanced(c):
    c.status_bar()
    c.topbar('Aparência')
    y = basics(c, 100)
    c.line(20, y, 370, y, S3)
    y = c.row(20, y + 4, 350, 'Avançado', icon='settings', right='up', h=52) + 6

    def group(y, label, opts, on, hint=None):
        c.text(20, y + 13, label, 13, TEXT, 'Medium')
        y = seg(c, 20, y + 22, 350, opts, on)
        if hint:
            c.text(20, y + 20, hint, 12, MUTED)
            y += 24
        return y + 16

    y = group(y, 'Modo de leitura', ['Paginado', 'Rolagem'], 0)
    y = group(y, 'Colunas', ['Automático', 'Uma', 'Duas'], 0, 'Duas só com 45 caracteres ou mais por coluna.')
    y = group(y, 'Alinhamento', ['Do livro', 'Esquerda', 'Justificado'], 1)
    y = group(y, 'Virada de página', ['Deslizar', 'Nenhuma'], 0)
    y = labelled_slider(c, y, 'Espaço entre parágrafos', '6', 0.25)
    y = labelled_slider(c, y, 'Espaço entre letras', '0', 0.2)
    y = labelled_slider(c, y, 'Brilho no leitor', 'do sistema', 0.6)
    for t, sub, v in [('Hifenização', 'Divide palavras no fim da linha', 'off'),
                      ('Recuo no início do parágrafo', None, 'on'),
                      ('Botões de volume viram a página', None, 'off'),
                      ('Modo canhoto', 'Abas e controles mudam de lado', 'off'),
                      ('Manter a tela ligada', None, 'on'),
                      ('Mostrar progresso na página', 'Porcentagem e tempo do capítulo', 'on')]:
        y = c.row(20, y, 350, t, sub, right=v, h=60)
    y += 12
    y = group(y, 'Contagem de leitura', ['Padrão', 'Leitura rápida'], 0, 'Tempo mínimo na tela para contar como lido.')
    y = c.button(20, y + 4, 350, 'Restaurar padrão', 'outline', 'undo')
    return int(y + 32)


# ---------- B11 ----------
def toc(c):
    c.status_bar()
    c.topbar('Sumário', actions=('search',))
    c.text(20, 112, 'Torto Arado · 42% lido · 14 marcas', 13, MUTED)
    y = 128
    parts = [
        ('Parte I · Fio de corte', [(1, 2, 1, 0), (2, 0, 0, 0), (3, 3, 0, 1), (4, 0, 1, 0), (5, 0, 0, 0)]),
        ('Parte II · Torto arado', [(1, 1, 2, 0), (2, 0, 0, 0), (3, 1, 1, 1), (4, 0, 0, 0), (5, 0, 0, 0)]),
        ('Parte III · Rio de sangue', [(1, 0, 0, 0), (2, 0, 0, 0), (3, 0, 0, 0), (4, 0, 0, 0)]),
    ]
    for pi, (name, chs) in enumerate(parts):
        c.text(20, y + 30, name, 16, TEXT, 'SemiBold')
        y += 44
        for n, pen, post, mark in chs:
            here = pi == 1 and n == 3
            h = 68 if here else 52
            if here:
                c.rect(12, y, 366, h, S2, 10)
                c.rect(12, y + 10, 4, h - 20, ACCENT, 2)
                c.text(28, y + 29, f'Capítulo {n}', 14, ACCENT, 'SemiBold')
                c.text(28, y + 50, 'Você está aqui', 12, MUTED)
            else:
                c.text(28, y + 31, f'Capítulo {n}', 14, TEXT)
            x = 366
            for cnt, ic in [(mark, 'bookmark'), (post, 'postit'), (pen, 'pencil')]:
                if cnt:
                    c.text(x, y + h / 2 + 5, str(cnt), 12, MUTED, align='right')
                    c.icon(ic, x - 28, y + h / 2 - 9, 18, MUTED)
                    x -= 48
            y += h
        y += 8
    c.line(20, y, 370, y, S3)
    y += 24
    for ic, lab, x in [('pencil', 'Lápis', 20), ('postit', 'Post-it', 110), ('bookmark', 'Marcador', 210)]:
        c.icon(ic, x, y - 13, 16, MUTED)
        c.text(x + 24, y, lab, 12, MUTED)
    return max(844, int(y + 32))


# ---------- B12 ----------
def search(c):
    c.status_bar()
    c.icon('back', 14, 52, 24, TEXT)
    c.rect(52, 40, 322, 48, S2, 24)
    c.icon('search', 68, 54, 20, MUTED)
    c.text(98, 69, 'chuva', 15, TEXT)
    c.icon('close', 340, 55, 18, MUTED)
    c.text(20, 118, '7 resultados neste livro · funciona sem conexão', 13, MUTED)
    y = 134
    groups = [('Parte I · Capítulo 2', [('Esperamos a', ' chuva', ' sentados na soleira.'),
                                        ('Sem', ' chuva', ', o barro rachava cedo.')]),
              ('Parte I · Capítulo 4', [('O cheiro de', ' chuva', ' vinha do morro.')]),
              ('Parte II · Capítulo 3', [('Ninguém falava da', ' chuva', ' em voz alta.'),
                                         ('Depois da', ' chuva', ', o rio mudou de cor.')]),
              ('Parte III · Capítulo 1', [('A', ' chuva', ' de março não esperou.'),
                                          ('Guardou a roupa antes da', ' chuva', '.')])]
    for g, res in groups:
        c.text(20, y + 26, g, 13, TEXT, 'SemiBold')
        if 'II ·' in g and 'III' not in g:
            c.text(370, y + 26, 'Capítulo atual', 12, ACCENT, align='right')
        y += 38
        for a, m, b in res:
            c.card(16, y, 358, 56)
            x = 30
            xa = x + tw(a + ' ', 15) - tw(' ', 15)
            c.rect(xa + tw(' ', 15) - 2, y + 16, tw(m.strip(), 15, 'Bold') + 4, 24, '#5a4a14', 4)
            c.text(x, y + 34, a, 15, TEXT, font=SERIF)
            c.text(xa + tw(' ', 15), y + 34, m.strip(), 15, TEXT, 'Bold', SERIF)
            c.text(xa + tw(' ', 15) + tw(m.strip(), 15, 'Bold'), y + 34, b, 15, TEXT, font=SERIF)
            y += 64
        y += 4
    return max(844, int(y + 24))


# ---------- B13 ----------
def footnote(c):
    th = TH['escuro']
    paras = [P[0], P[1].replace('para não espantar.', 'para não espantar.³')] + P[2:]
    page(c, th, paras=paras)
    y = c.sheet(560, 284)
    c.text(20, y + 16, 'Nota 3', 18, TEXT, 'SemiBold')
    c.icon('close', 346, y - 2, 22, TEXT)
    c.para(20, y + 32, 350, 100, 'Nota de exemplo da edição: crença popular de que anunciar a chuva antes da hora '
           'pode afastá-la. Este texto é apenas ilustrativo.', 16, TEXT, font=SERIF, leading=26)
    c.button(20, y + 150, 350, 'Voltar para onde eu estava', 'secondary', 'undo')
    return 844


# ---------- B14 ----------
def overlap(c):
    th = TH['escuro']
    c.rect(0, 0, 390, 844, th['bg'])
    f = Flow(24, 62, 324, P, maxy=480)
    para = P[1]
    sentence = 'Mas todos olhavam o céu de tempos em tempos e voltavam ao serviço com o rosto um pouco mais leve do que antes.'
    f.fill(c, para, post_fill('retomar', th))
    f.fill(c, sentence, post_fill('conversar', th), stroke=TEXT)
    f.draw(c, th['text'])
    f.under(c, S_POST, TEXT)
    tab(c, f.rects(para)[0][1] - 20, 'conversar', th, count=2)
    y = c.sheet(500, 344, '3 marcas neste trecho')
    c.text(20, y, 'Da menor para a maior', 12, MUTED)
    y += 14
    for bg, ic, lab, ex in [(S3, 'pencil', 'Lápis', '“todos olhavam o céu de tempos em tempos”'),
                            (POSTIT['conversar'][0], 'chat', 'Conversar', '“Mas todos olhavam o céu… do que antes.”'),
                            (POSTIT['retomar'][0], 'rotate', 'Retomar', 'Parágrafo inteiro · “Ninguém falava…”')]:
        c.rect(16, y, 358, 68, S2, 10)
        c.rect(28, y + 14, 40, 40, bg, 8)
        c.icon(ic, 38, y + 24, 20, TEXT)
        c.text(82, y + 30, lab, 14, TEXT, 'SemiBold')
        c.text(82, y + 50, ex, 12, MUTED)
        c.icon('next', 346, y + 24, 20, MUTED)
        y += 76
    return 844


# ---------- B15 ----------
def conflict(c):
    c.status_bar()
    c.icon('close', 16, 48, 24, TEXT)
    c.circle(195, 130, 34, S2)
    c.icon('sync', 179, 114, 32, TEXT)
    c.text(195, 200, 'Você parou em dois lugares', 21, TEXT, 'SemiBold', align='center')
    c.text(195, 226, 'O tablet leu sem conexão e sincronizou agora.', 13, MUTED, align='center')
    y = 250
    for ic, who, when, where, pct, p, btn, kind in [
            ('book', 'Este celular', 'Hoje, 08:12', 'Parte II · Capítulo 3 · página 111', '42%', 0.42,
             'Continuar em 42%', 'primary'),
            ('server', 'Tablet da sala', 'Ontem, 22:47', 'Parte II · Capítulo 5 · página 135', '51%', 0.51,
             'Ir para 51%', 'secondary')]:
        c.card(16, y, 358, 196, S1, S3)
        c.text(32, y + 34, who, 16, TEXT, 'SemiBold')
        c.text(358, y + 34, when, 13, TEXT, 'Medium', align='right')
        c.text(32, y + 60, where, 13, MUTED)
        c.progress(32, y + 80, 270, p, TEXT, 6)
        c.text(358, y + 88, pct, 15, TEXT, 'SemiBold', align='right')
        c.button(32, y + 124, 326, btn, kind)
        c.text(32, y + 111, 'Lido por último' if who == 'Este celular' else 'Mais adiante no livro', 12, ACCENT if who == 'Este celular' else MUTED)
        y += 212
    c.icon('info', 20, y + 8, 18, MUTED)
    c.para(48, y + 6, 322, 66, 'Nada é apagado: o outro ponto fica no histórico de posições e o progresso registrado não diminui.',
           13, MUTED, leading=20)
    return 844


# ---------- B16 ----------
def ask_done(c):
    page(c, TH['escuro'], marks=False, progress=False)
    y = c.sheet(560, 284)
    c.text(20, y + 16, 'Você terminou Torto Arado?', 18, TEXT, 'SemiBold')
    c.text(20, y + 44, '97% lido. O restante pode ser nota ou apêndice.', 13, MUTED)
    c.button(20, y + 72, 350, 'Sim, concluir o livro', icon='check')
    c.button(20, y + 130, 350, 'Ainda não', 'secondary')
    c.text(195, y + 214, 'Não perguntaremos de novo nesta leitura.', 12, MUTED, align='center')
    return 844


def done(c):
    c.status_bar()
    c.icon('close', 16, 48, 24, TEXT)
    c.cover(135, 84, 120, 180, 0, 'Torto Arado', 8)
    c.text(195, 304, 'Livro concluído', 24, TEXT, 'SemiBold', align='center')
    c.text(195, 328, '2 a 28 de dezembro · 9 h 40 min · 14 marcas', 13, MUTED, align='center')
    c.text(195, 372, 'Sua nota: 4 de 5', 14, TEXT, 'Medium', align='center')
    for i in range(5):
        x = 79 + i * 48
        c.icon('star', x + 6, 390, 32, WARN if i < 4 else EDGE, 1.8, WARN if i < 4 else None)
    c.button(16, 446, 175, 'Ver marcas', 'secondary', 'notebook')
    c.button(199, 446, 175, 'Reler', 'secondary', 'rotate')
    c.text(16, 536, 'Próximo livro', 19, TEXT, 'SemiBold')
    c.card(16, 552, 358, 190, S2)
    c.cover(32, 568, 72, 108, 1, 'Rápido e Devagar')
    c.text(120, 592, 'Rápido e Devagar', 15, TEXT, 'SemiBold')
    c.text(120, 614, 'Daniel Kahneman', 13, MUTED)
    c.text(120, 640, 'Na sua fila de leitura', 12, MUTED)
    c.icon('check', 120, 654, 16, ACCENT, 2.4)
    c.text(142, 667, 'Baixado neste aparelho', 12, TEXT)
    c.button(32, 690, 326, 'Começar a ler', icon='book', h=44)
    c.text(195, 790, 'Escolher outro na biblioteca', 14, TEXT, 'Medium', align='center')
    return 844


# ---------- B17 ----------
def error(c):
    c.status_bar()
    c.topbar('Torto Arado')
    y = c.empty(130, 'alert', 'Não foi possível abrir o livro',
                'O arquivo neste aparelho parece corrompido.\nSuas 14 marcas continuam salvas.')
    y += 8
    y = c.button(24, y, 342, 'Baixar de novo do servidor', icon='download') + 12
    y = c.button(24, y, 342, 'Tentar abrir outra vez', 'secondary', 'rotate') + 12
    y = c.button(24, y, 342, 'Voltar à biblioteca', 'ghost') + 24
    c.card(24, y, 342, 108, S2)
    c.text(40, y + 28, 'Detalhes do erro', 13, TEXT, 'SemiBold')
    c.icon('copy', 330, y + 14, 20, TEXT)
    c.text(40, y + 52, 'Falha ao renderizar text/cap04.xhtml', 12, MUTED)
    c.text(40, y + 72, 'O conteúdo não confere com o arquivo original.', 12, MUTED)
    c.text(40, y + 92, 'Servidor: mimir.casa.lan', 12, MUTED)
    return 844


# ---------- tablet ----------
MORE = [
    'Na semana seguinte, o caminhão trouxe notícias da cidade. Havia promessa de escola, de estrada e de '
    'luz, todas ditas com a mesma facilidade. Os mais velhos agradeceram e não acreditaram em nenhuma.',
    'Eu anotava o que podia num caderno de capa mole. Não sabia ainda para que serviria, mas sentia que '
    'alguém, um dia, ia precisar lembrar o nome das coisas e a ordem em que elas tinham acontecido.',
    'Quando a lua apareceu, fomos ver a plantação. O milho tinha crescido mais do que se esperava, e a '
    'alegria veio miúda, cuidadosa, como tudo o que ali custava tanto para vingar e tão pouco para se perder.',
    'Na volta, ninguém quis acender a lamparina. Ficamos no escuro escutando os bichos, cada um com seu '
    'pensamento, até que o sono resolvesse o que a conversa não tinha conseguido resolver.',
    'De manhã, o terreiro amanheceu varrido pelo vento. Alguém já tinha acendido o fogo, e o dia recomeçava '
    'como se nada tivesse sido dito na véspera, embora todos soubessem que não era bem assim.',
]


def tablet_two(c):
    th = TH['escuro']
    c.rect(0, 0, 1280, 800, th['bg'])
    left = Flow(96, 80, 496, P + MORE[:1], maxy=722)
    left.fill(c, S_POST, post_fill('retomar', th))
    left.draw(c, th['text'])
    left.under(c, S_PEN, th['muted'])
    right = Flow(688, 80, 496, MORE, maxy=722)
    conv = 'alguém, um dia, ia precisar lembrar o nome das coisas'
    right.fill(c, conv, post_fill('conversar', th))
    right.draw(c, th['text'])
    tab(c, left.rects(S_POST)[0][1] - 22, 'retomar', th, side='l')
    tab(c, right.rects(conv)[0][1] - 22, 'conversar', th)
    c.text(96, 36, 'Torto Arado', 12, th['muted'])
    c.text(1184, 36, 'Parte II · Capítulo 3', 12, th['muted'], align='right')
    c.line(640, 72, 640, 728, th['line'])
    c.text(640, 772, '42% · 8 min no capítulo', 12, th['muted'], align='center')
    return 800


def tablet_panel(c):
    th = TH['escuro']
    c.rect(0, 0, 1280, 800, th['bg'])
    f = Flow(132, 112, 600, P + MORE[:1], maxy=722)
    f.fill(c, S_POST, post_fill('retomar', th))
    f.fill(c, SEL, post_fill('conversar', th))
    f.draw(c, th['text'])
    f.under(c, S_PEN, th['muted'])
    for sub, cat in [(S_POST, 'retomar'), (SEL, 'conversar')]:
        y = f.rects(sub)[0][1] - 22
        c.rect(834, y, 30, 44, post_fill(cat, th), 8)
        c.rect(856, y, 8, 44, post_fill(cat, th))
        c.icon(POSTIT[cat][2], 840, y + 13, 18, '#ffffff')
    c.icon('back', 24, 24, 24, TEXT)
    c.text(64, 42, 'Torto Arado · Parte II · Capítulo 3', 14, TEXT, 'Medium')
    for i, ic in enumerate(['list', 'type', 'search', 'headphones']):
        c.icon(ic, 652 + i * 48, 25, 22, TEXT)
    c.rect(838, 14, 44, 44, S2, 8)
    c.icon('notebook', 849, 25, 22, ACCENT, 2.2)
    c.text(448, 772, '42% · 8 min no capítulo', 12, th['muted'], align='center')

    c.rect(888, 8, 384, 784, S1, RADIUS)
    c.text(908, 48, 'Anotações', 20, TEXT, 'SemiBold')
    c.icon('close', 1232, 30, 22, TEXT)
    c.text(908, 72, 'Neste capítulo · 3', 13, MUTED)
    x = c.chip(908, 88, 'Todas', True, h=44) + 8
    x = c.chip(x, 88, 'Post-its', icon='postit', h=44) + 8
    c.chip(x, 88, 'Lápis', icon='pencil', h=44)
    y = 148
    for bg, ic, lab, ex, note, pct in [
            (POSTIT['retomar'][0], 'rotate', 'Retomar', '“todos olhavam o céu de tempos em tempos”', None, '41%'),
            (POSTIT['conversar'][0], 'chat', 'Conversar', '“o vizinho pretendia erguer outra cerca. Fiquei calada.”',
             'Perguntar para a Bia se ela leu isso como um aviso.', '42%'),
            (S3, 'pencil', 'Lápis', '“assuntos que só se resolviam à noite, perto do fogo”', None, '42%')]:
        h = 164 if note else 128
        c.card(900, y, 360, h, S2)
        c.rect(914, y + 12, 28, 28, bg, 6)
        c.icon(ic, 920, y + 18, 16, TEXT)
        c.text(952, y + 31, lab, 13, TEXT, 'SemiBold')
        c.text(1246, y + 31, pct, 12, MUTED, align='right')
        c.para(914, y + 48, 332, 48, ex, 14, TEXT, font=SERIF, leading=22)
        yy = y + 100
        if note:
            c.para(914, yy, 332, 36, note, 12, MUTED, leading=17)
            yy += 36
        c.icon('lock', 914, yy + 4, 14, MUTED)
        c.text(934, yy + 16, 'Privado', 11, MUTED)
        y += h + 12
    c.button(900, 728, 360, 'Abrir o Caderno do livro', 'outline', 'notebook')
    return 800


SCREENS = [
    ('B01 Leitura imersiva', 390, immersive('escuro')),
    ('B02 Leitor com controles', 390, controls),
    ('B03 Seleção de texto', 390, selection),
    ('B04 Marca salva', 390, saved),
    ('B05 Mais categorias', 390, more_sheet),
    ('B06 Editor de post-it', 390, editor),
    ('B07 Aparência', 390, appearance),
    ('B08 Aparência avançada', 390, advanced),
    ('B09 Tema claro', 390, immersive('claro')),
    ('B10 Tema sépia', 390, immersive('sepia')),
    ('B11 Sumário', 390, toc),
    ('B12 Busca no livro', 390, search),
    ('B13 Nota de rodapé', 390, footnote),
    ('B14 Várias marcas no trecho', 390, overlap),
    ('B15 Conflito de progresso', 390, conflict),
    ('B16 Livro concluído', 390, done),
    ('B16b Perguntar conclusão', 390, ask_done),
    ('B17 Erro ao abrir o livro', 390, error),
    ('B18 Tablet duas colunas', 1280, tablet_two),
    ('B19 Tablet com anotações', 1280, tablet_panel),
]
