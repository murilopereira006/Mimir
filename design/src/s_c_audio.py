from PIL import ImageFont
from ui import *

TITLE = 'C · Narração, Caderno e Post-its'

ICONS.update({
    'drag': 'M9 6h.5 M9 12h.5 M9 18h.5 M15 6h.5 M15 12h.5 M15 18h.5',
    'history': 'M4 12a8 8 0 1 0 2.5-5.8 M6 3v4h4 M12 8v5l3 2',
    'voice': 'M4 10v4 M8 7v10 M12 4v16 M16 7v10 M20 10v4',
    'queue': 'M4 6h16 M4 11h16 M4 16h9 M16 14l5 3.5-5 3.5z',
    'dot': 'M12 4a8 8 0 1 1 0 16a8 8 0 1 1 0-16',
    'doc': 'M6 3h9l4 4v14H6z M15 3v4h4 M9 12h7 M9 16h7',
})

# ---------- text measuring ----------
_F = {}


def tw(s, size, font=SERIF, weight='Regular'):
    path = '/usr/share/fonts/truetype/noto/' + ('NotoSerif-Regular.ttf' if font == SERIF else 'NotoSans-Regular.ttf')
    if path not in _F:
        _F[path] = ImageFont.truetype(path, 100)
    k = 1.0 if font == SERIF else (1.04 if weight == 'Regular' else 1.08)
    return _F[path].getlength(s) * size / 100 * k


def wrap(s, w, size, font=FONT):
    lines, cur = [], ''
    for word in s.split():
        t = (cur + ' ' + word).strip()
        if cur and tw(t, size, font) > w:
            lines.append(cur)
            cur = word
        else:
            cur = t
    return lines + [cur]


def block(c, x, y, w, s, size=13, color=TEXT, font=FONT, lead=None, weight='Regular'):
    """Wrapped lines from top y. Returns bottom y."""
    lead = lead or round(size * 1.5)
    for ln in wrap(s, w, size, font):
        c.text(x, y + lead * 0.72, ln, size, color, weight, font)
        y += lead
    return y


# ---------- small components ----------
def chips(c, y, items, on=0, x=16):
    for i, it in enumerate(items):
        label, ic = it if isinstance(it, tuple) else (it, None)
        x = c.chip(x, y, label, i == on, ic, h=36) + 8
    return y + 44


def hit(c, x, y, icon, color=TEXT, bg=None, size=22):
    """44px icon target, top-left at x, y."""
    if bg:
        c.circle(x + 22, y + 22, 22, bg)
    c.icon(icon, x + 22 - size / 2, y + 22 - size / 2, size, color)


def radio(c, x, y, on):
    c.circle(x, y, 10, None, ACCENT if on else EDGE, 2)
    if on:
        c.circle(x, y, 5, ACCENT)


def check(c, x, y, on):
    c.rect(x, y, 22, 22, ACCENT if on else None, 6, None if on else EDGE, 2)
    if on:
        c.icon('check', x + 3, y + 3, 16, ON_ACCENT, 3)


def label_icon(c, x, y, icon, label, color=MUTED, size=12):
    """Icon + text, y is the text baseline. Returns right x."""
    c.icon(icon, x, y - 11, 13, color, 2)
    c.text(x + 18, y, label, size, color, 'Medium')
    return x + 18 + tw(label, size, FONT, 'Medium')


def head(c, y, s, right=None):
    c.text(16, y + 20, s, 16, TEXT, 'SemiBold')
    if right:
        c.text(374, y + 20, right, 12, MUTED, align='right')
    return y + 34


TYPES = {'lapis': ('pencil', 'Lápis', ACCENT), 'retomar': ('rotate', 'Retomar', '#e8c85a'),
         'conversar': ('chat', 'Conversar', '#8fd39a'), 'pesquisar': ('search', 'Pesquisar', '#86c2ee'),
         'ideia': ('bulb', 'Ideia', '#f0a0bd'), 'audio': ('headphones', 'Marcador de áudio', TEXT)}


def note(c, y, kind, where, excerpt, comment=None, vis='Só eu', vicon='lock', when=None, x=16, w=358):
    """Notebook card. Returns next y."""
    ic, label, col = TYPES[kind]
    ex = wrap(excerpt, w - 44, 14, SERIF)
    cm = wrap(comment, w - 52, 13) if comment else []
    h = 40 + len(ex) * 22 + (len(cm) * 20 + 10 if cm else 0) + 38
    c.card(x, y, w, h, S2)
    label_icon(c, x + 14, y + 26, ic, label, col)
    if when:
        c.text(x + w - 14, y + 26, when, 12, MUTED, align='right')
    yy = y + 40
    c.rect(x + 14, yy + 2, 3, len(ex) * 22 - 4, col if kind == 'lapis' else S3, 1.5)
    for ln in ex:
        c.text(x + 28, yy + 16, ln, 14, TEXT, font=SERIF)
        yy += 22
    if cm:
        yy += 10
        c.icon('comment', x + 14, yy + 3, 14, MUTED)
        for ln in cm:
            c.text(x + 36, yy + 14, ln, 13, TEXT)
            yy += 20
    c.text(x + 14, y + h - 14, where, 12, MUTED)
    vx = x + w - 14 - tw(vis, 12) - 18
    label_icon(c, vx, y + h - 14, vicon, vis)
    return y + h + 12


def nav(c, h, key, player=False):
    if player:
        c.mini_player(h - 136)
    c.bottom_nav(h, key)


# ---------- reader ----------
SENT = [
    'A manhã chegou devagar sobre o terreiro, e o cheiro de café se espalhou pela casa antes de qualquer conversa.',
    'Minha avó arrumava as panelas sem pressa, como quem mede o dia pelo barulho do fogo.',
    'Lá fora, o vento mexia nas folhas secas e trazia notícia da chuva que ainda não vinha.',
    'Ninguém falava do assunto, mas todos olhavam para o céu quando pensavam que não eram vistos.',
    'Foi nesse silêncio que ela me chamou para perto e pediu que eu guardasse o que ia ouvir.',
    'Sentei no banco baixo, com os pés ainda sujos de terra, e esperei que a primeira palavra viesse.',
    'Ela demorou.',
    'Quando falou, falou baixo, e o resto da casa pareceu se inclinar para escutar junto com a gente.',
]
PARAS = [[0, 1], [2, 3, 4], [5, 6, 7]]
NOW = 3


def reader(c):
    c.rect(0, 0, 390, 844, BG)
    c.status_bar()
    hit(c, 4, 36, 'back')
    c.text(195, 56, 'Torto Arado', 14, TEXT, 'SemiBold', align='center')
    c.text(195, 74, 'Parte II · Capítulo 3', 12, MUTED, align='center')
    hit(c, 342, 36, 'type')
    y, lead, size, x0, width = 100, 30, 17, 28, 336
    for p in PARAS:
        words = [(w, i) for i in p for w in SENT[i].split()]
        lines, cur = [], []
        for wd in words:
            t = ' '.join(a for a, _ in cur + [wd])
            if cur and tw(t, size) > width:
                lines.append(cur)
                cur = [wd]
            else:
                cur.append(wd)
        lines.append(cur)
        for ln in lines:
            s = ' '.join(a for a, _ in ln)
            idx = [k for k, (_, i) in enumerate(ln) if i == NOW]
            if idx:
                pre = ' '.join(a for a, _ in ln[:idx[0]])
                pw = tw(pre + ' ', size) if pre else 0
                sw = tw(' '.join(ln[k][0] for k in idx), size)
                c.rect(x0 + pw - 3, y + 1, sw + 6, 28, '#14532d', 4)
                c.icon('headphones', 7, y + 7, 15, ACCENT, 2.2)
            c.text(x0, y + 21, s, size, TEXT, font=SERIF)
            y += lead
        y += 14
    # narration bar
    c.rect(8, 704, 374, 132, S2, 14)
    c.progress(24, 718, 342, 0.38, TEXT, 3)
    c.text(24, 740, '6:12', 11, MUTED)
    c.text(195, 740, 'Narração por IA · voz Clara', 11, MUTED, align='center')
    c.text(366, 740, '16:20', 11, MUTED, align='right')
    c.rect(18, 766, 58, 44, S3, 22)
    c.text(47, 793, '1,25×', 13, TEXT, 'SemiBold', align='center')
    hit(c, 96, 766, 'skipb')
    c.circle(195, 788, 28, ACCENT)
    c.icon('pause', 182, 775, 26, ON_ACCENT, 2.6)
    hit(c, 250, 766, 'skipf')
    hit(c, 326, 766, 'up', bg=S3)
    c.text(348, 825, 'Player', 10, MUTED, align='center')
    c.text(118, 825, 'Frase anterior', 10, MUTED, align='center')
    c.text(272, 825, 'Próxima frase', 10, MUTED, align='center')
    return 844


def player_base(c):
    c.status_bar()
    hit(c, 4, 36, 'down')
    c.text(195, 63, 'Ouvindo', 14, TEXT, 'SemiBold', align='center')
    hit(c, 342, 36, 'more')
    c.cover(75, 96, 240, 324, 1, 'Torto Arado', 10)
    c.text(24, 460, 'Torto Arado', 22, TEXT, 'SemiBold')
    c.text(24, 484, 'Itamar Vieira Junior · Parte II, capítulo 3', 13, MUTED)
    hit(c, 326, 448, 'bookmark')
    c.card(16, 500, 358, 72, S2)
    y = 510
    for ln in wrap(SENT[NOW], 326, 13, SERIF)[:2]:
        c.text(32, y + 20, ln, 13, TEXT, font=SERIF)
        y += 24
    c.slider(24, 598, 342, 0.38)
    c.text(24, 622, '6:12', 11, MUTED)
    c.text(366, 622, '-10:08', 11, MUTED, align='right')
    hit(c, 52, 636, 'skipb', size=26)
    c.text(74, 694, 'Frase anterior', 10, MUTED, align='center')
    c.circle(195, 660, 34, ACCENT)
    c.icon('pause', 180, 645, 30, ON_ACCENT, 2.6)
    hit(c, 294, 636, 'skipf', size=26)
    c.text(316, 694, 'Próxima frase', 10, MUTED, align='center')
    for i, (ic, lb) in enumerate([('gauge', '1,25×'), ('moon', 'Temporizador'), ('list', 'Capítulos'), ('book', 'Ler junto')]):
        cx = 16 + 358 / 4 * (i + .5)
        c.icon(ic, cx - 11, 724, 22, TEXT)
        c.text(cx, 764, lb, 11, MUTED, align='center')
    s = 'Voz de IA gerada no seu servidor · baixada'
    label_icon(c, 195 - (tw(s, 12) + 18) / 2, 812, 'server', s)


def player(c):
    player_base(c)
    return 844


def chapters(c):
    c.status_bar()
    c.topbar('Capítulos', actions=('bookmark',))
    y = 96
    c.card(16, y, 358, 92, S2)
    c.cover(28, y + 12, 46, 68, 1)
    c.text(88, y + 30, 'Torto Arado', 15, TEXT, 'SemiBold')
    c.text(88, y + 50, '5 de 12 capítulos com narração', 12, MUTED)
    c.progress(88, y + 66, 270, 5 / 12)
    y += 104
    c.button(16, y, 358, 'Gerar narração', 'primary', 'voice')
    y += 64
    parts = [('Parte II · Torto arado', [(1, 'done', '14 min · baixado'), (2, 'done', '18 min · baixado'), (3, 'now', 'Tocando · 6:12 de 16:20'), (4, 'done', '15 min · no servidor')]),
             ('Parte 2 · Torto arado', [(5, 'done', '17 min · no servidor'), (6, 'gen', 'Gerando · 62%'), (7, 'queue', 'Na fila · 1º'), (8, 'queue', 'Na fila · 2º')]),
             ('Parte 3 · Rio de sangue', [(9, 'none', 'Não gerado'), (10, 'none', 'Não gerado'), (11, 'fail', 'Falhou · toque para tentar de novo'), (12, 'none', 'Não gerado')])]
    for name, items in parts:
        y = head(c, y + 6, name)
        for n, st, sub in items:
            if st == 'now':
                c.rect(8, y, 374, 64, S2, 10)
            ic, col = {'done': ('check', ACCENT), 'now': ('voice', ACCENT), 'gen': ('sync', WARN),
                       'queue': ('clock', MUTED), 'none': ('dot', EDGE), 'fail': ('alert', DANGER)}[st]
            c.icon(ic, 20, y + 21, 22, col, 2)
            c.text(56, y + 28, f'Capítulo {n}', 14, ACCENT if st == 'now' else TEXT, 'Medium')
            c.text(56, y + 48, sub, 12, DANGER if st == 'fail' else MUTED)
            act = {'done': 'play', 'now': 'pause', 'gen': 'close', 'queue': 'close', 'none': 'plus', 'fail': 'rotate'}[st]
            hit(c, 330, y + 10, act, TEXT, S2 if st != 'now' else S3, 20)
            if st == 'gen':
                c.progress(56, y + 58, 250, .62, WARN, 3)
            y += 66
    h = max(844, y + 90)
    c.mini_player(h - 72)
    return h


def speed(c):
    player_base(c)
    y = c.sheet(416, 428, 'Velocidade')
    c.text(195, y + 44, '1,25×', 40, TEXT, 'SemiBold', align='center')
    for x, s in ((60, '−0,05'), (270, '+0,05')):
        c.rect(x, y + 10, 60, 44, S2, 22)
        c.text(x + 30, y + 37, s, 13, TEXT, 'SemiBold', align='center')
    c.slider(24, y + 80, 342, (1.25 - .5) / 2.5, ACCENT)
    c.text(24, y + 106, '0,5×', 11, MUTED)
    c.text(366, y + 106, '3×', 11, MUTED, align='right')
    for i, s in enumerate(['0,8×', '1×', '1,25×', '1,5×', '2×']):
        x = 16 + i * 73
        on = s == '1,25×'
        c.rect(x, y + 122, 66, 44, TEXT if on else S2, 22)
        c.text(x + 33, y + 149, s, 13, BG if on else TEXT, 'SemiBold', align='center')
    c.row(20, y + 182, 350, 'Só neste livro', 'Os outros continuam em 1×', right='on')
    c.text(20, y + 266, 'A altura da voz não muda com a velocidade.', 12, MUTED)
    return 844


def timer(c):
    player_base(c)
    y = c.sheet(216, 628, 'Temporizador')
    for lb, on in [('Desligado', False), ('5 minutos', False), ('15 minutos', False), ('30 minutos', True), ('45 minutos', False),
                   ('1 hora', False), ('Fim do capítulo', False)]:
        if on:
            c.rect(12, y, 366, 48, S2, 10)
        c.text(24, y + 29, lb, 14, TEXT, 'SemiBold' if on else 'Regular')
        if on:
            c.text(330, y + 29, 'restam 29:41', 12, ACCENT, align='right')
            c.icon('check', 344, y + 14, 20, ACCENT, 2.4)
        y += 49
    c.line(16, y + 6, 374, y + 6, S3)
    c.row(20, y + 14, 350, 'Baixar o volume aos poucos', 'Nos últimos 30 segundos', right='on')
    c.row(20, y + 74, 350, 'Sacudir para estender', 'Soma mais 5 minutos', right='on')
    c.button(16, y + 148, 358, 'Personalizar tempo', 'secondary', 'clock')
    return 844


def generate(c):
    c.status_bar()
    c.topbar('Gerar narração', actions=('queue',))
    y = 96
    c.cover(16, y, 40, 60, 1)
    c.text(68, y + 26, 'Torto Arado', 15, TEXT, 'SemiBold')
    c.text(68, y + 46, '7 capítulos ainda sem narração', 12, MUTED)
    y = head(c, y + 76, 'O que gerar')
    for lb, sub, on in [('Um capítulo', 'Capítulo 9', False), ('Capítulos escolhidos', '3 selecionados', True), ('Livro inteiro', 'Só os 7 que faltam', False)]:
        c.card(16, y, 358, 60, S2, ACCENT if on else None)
        radio(c, 40, y + 30, on)
        c.text(62, y + 26, lb, 14, TEXT, 'Medium')
        c.text(62, y + 45, sub, 12, MUTED)
        y += 68
    y += 4
    for n, dur, on in [(9, '≈ 16 min', True), (10, '≈ 19 min', True), (11, '≈ 14 min', True), (12, '≈ 21 min', False)]:
        check(c, 24, y + 11, on)
        c.text(62, y + 27, f'Capítulo {n}', 14, TEXT)
        c.text(366, y + 27, dur, 12, MUTED, align='right')
        y += 44
    y = head(c, y + 12, 'Voz')
    for v, sub, on in [('Clara', 'Feminina · pausada', True), ('Bento', 'Masculina · grave', False), ('Iara', 'Feminina · expressiva', False)]:
        radio(c, 30, y + 30, on)
        c.text(54, y + 27, v, 14, TEXT, 'Medium')
        c.text(54, y + 46, sub, 12, MUTED)
        hit(c, 326, y + 8, 'play', TEXT, S2, 18)
        y += 62
    y = head(c, y + 10, 'Estimativa')
    c.card(16, y, 358, 132, S2)
    for i, (k, v) in enumerate([('Duração do áudio', '≈ 49 min'), ('Tempo no servidor', '≈ 12 min'), ('Espaço no aparelho', '≈ 24 MB'), ('Começa', 'depois de 1 tarefa')]):
        c.text(32, y + 30 + i * 29, k, 13, MUTED)
        c.text(358, y + 30 + i * 29, v, 13, TEXT, 'SemiBold', align='right')
    y += 146
    c.row(20, y, 350, 'Baixar quando ficar pronto', 'Só no Wi-Fi, para ouvir sem conexão', right='on')
    y += 72
    c.button(16, y, 358, 'Gerar 3 capítulos', 'primary', 'voice')
    y += 68
    y = block(c, 24, y, 342, 'A geração roda em mimir.casa.lan. Você pode fechar o app e continuar lendo.', 12, MUTED)
    return max(844, y + 32)


def queue(c):
    c.status_bar()
    c.topbar('Fila de geração')
    y = 96
    label_icon(c, 16, y + 16, 'server', 'mimir.casa.lan · gerando 1 de 4')
    y = head(c, y + 32, 'Agora')
    c.card(16, y, 358, 136, S2)
    c.cover(28, y + 14, 36, 54, 1)
    c.text(76, y + 34, 'Torto Arado · Capítulo 6', 14, TEXT, 'SemiBold')
    c.text(76, y + 54, 'Voz Clara · faltam ≈ 2 min', 12, MUTED)
    c.progress(28, y + 82, 334, .62, ACCENT, 6)
    c.text(28, y + 114, '62% · 118 de 190 frases', 12, MUTED)
    c.rect(272, y + 92, 90, 36, None, 18, EDGE)
    c.text(317, y + 115, 'Cancelar', 13, TEXT, 'SemiBold', align='center')
    y = head(c, y + 152, 'Na sequência', 'Arraste para reordenar')
    for i, (t, sub) in enumerate([('Torto Arado · Capítulo 7', '≈ 4 min no servidor'), ('Torto Arado · Capítulo 8', '≈ 5 min no servidor'), ('Vidas Secas · livro inteiro', '13 capítulos · ≈ 38 min')]):
        hit(c, 8, y + 10, 'drag', MUTED)
        c.text(56, y + 27, t, 14, TEXT, 'Medium')
        c.text(56, y + 47, sub, 12, MUTED)
        hit(c, 330, y + 10, 'close', TEXT, S2, 18)
        y += 66
    y = head(c, y + 10, 'Concluídos hoje')
    for t, sub in [('Torto Arado · Capítulo 5', '17 min de áudio · baixado'), ('Torto Arado · Capítulo 4', '15 min de áudio · no servidor')]:
        c.icon('check', 20, y + 20, 22, ACCENT, 2.2)
        c.text(56, y + 27, t, 14, TEXT, 'Medium')
        c.text(56, y + 47, sub, 12, MUTED)
        hit(c, 330, y + 10, 'play', TEXT, S2, 18)
        y += 66
    c.toast(744, 'Sem conexão, a fila segue no servidor.')
    return 844


def pronounce(c):
    c.status_bar()
    c.topbar('Corrigir pronúncia')
    y = 100
    c.card(16, y, 358, 82, S2)
    c.text(32, y + 26, 'Palavra no texto', 12, MUTED)
    c.text(32, y + 58, 'Bibiana', 24, TEXT, font=SERIF)
    hit(c, 316, y + 19, 'play', TEXT, S3, 18)
    y = c.field(16, y + 100, 358, 'Falar como', 'Bi-bi-â-na')
    c.text(16, y + 4, 'Escreva como se lê. Hífens separam as sílabas.', 12, MUTED)
    c.button(16, y + 20, 358, 'Ouvir correção', 'secondary', 'play')
    y = head(c, y + 90, 'Aplicar em')
    for lb, sub, on in [('Só neste livro', 'Torto Arado', True), ('Em todos os livros', 'Vale para as próximas narrações', False)]:
        radio(c, 30, y + 28, on)
        c.text(56, y + 25, lb, 14, TEXT, 'Medium')
        c.text(56, y + 44, sub, 12, MUTED)
        y += 58
    c.card(16, y + 8, 358, 74, S2)
    c.icon('info', 30, y + 24, 20, MUTED)
    block(c, 62, y + 22, 298, '42 frases em 3 capítulos serão geradas de novo. O áudio atual toca até o novo ficar pronto.', 12, TEXT)
    y += 98
    c.button(16, y, 358, 'Salvar e gerar de novo')
    y = head(c, y + 72, 'Correções salvas', '2')
    for w, s in [('Itamar', 'I-ta-már · todos os livros'), ('Kahneman', 'Cá-ne-man · Rápido e Devagar')]:
        c.text(16, y + 25, w, 14, TEXT, 'Medium')
        c.text(16, y + 45, s, 12, MUTED)
        hit(c, 286, y + 10, 'play', TEXT, S2, 18)
        hit(c, 334, y + 10, 'edit', TEXT, S2, 18)
        y += 64
    return max(844, y + 24)


def marks(c):
    c.status_bar()
    c.topbar('Marcadores de áudio', actions=('upload',))
    y = 96
    c.text(16, y + 14, 'Torto Arado · 5 marcadores', 13, MUTED)
    c.button(16, y + 28, 358, 'Marcar este momento (6:12)', 'secondary', 'bookmark')
    y += 92
    for ch, items in [('Capítulo 3', [('2:47', 'Minha avó arrumava as panelas sem pressa, como quem mede o dia.', 'Voltar aqui: a imagem do fogo.'), ('6:12', 'Ninguém falava do assunto, mas todos olhavam para o céu.', None)]),
                      ('Capítulo 2', [('11:05', 'O caminho até o rio parecia mais curto quando a gente ia calada.', 'Perguntar à Marina o que ela achou.')]),
                      ('Capítulo 1', [('0:38', 'Havia uma mala antiga guardada onde ninguém costumava mexer.', None), ('9:14', 'A tarde caiu inteira de uma vez sobre o quintal.', None)])]:
        y = head(c, y, ch)
        for t, ex, cm in items:
            lines = wrap(ex, 258, 13, SERIF)
            cl = wrap(cm, 240, 12) if cm else []
            h = 38 + len(lines) * 20 + (len(cl) * 18 + 8 if cl else 0) + 6
            c.card(16, y, 358, h, S2)
            hit(c, 26, y + 12, 'play', ON_ACCENT, ACCENT, 18)
            label_icon(c, 82, y + 24, 'bookmark', t, TEXT)
            hit(c, 326, y + 2, 'more', MUTED)
            yy = y + 34
            for ln in lines:
                c.text(82, yy + 15, ln, 13, TEXT, font=SERIF)
                yy += 20
            if cl:
                yy += 6
                c.icon('comment', 82, yy + 3, 13, MUTED)
                for ln in cl:
                    c.text(102, yy + 13, ln, 12, MUTED)
                    yy += 18
            y += h + 10
        y += 8
    y = block(c, 24, y, 342, 'Marcadores são privados e também aparecem no Caderno.', 12, MUTED)
    h = max(844, y + 100)
    c.mini_player(h - 72)
    return h


# ---------- Caderno ----------
def notebook_head(c, filtered=False):
    c.status_bar()
    c.title(48, 'Caderno')
    hit(c, 286, 48, 'upload', TEXT, S2, 20)
    hit(c, 336, 48, 'more', TEXT, S2, 20)
    c.field(16, 108, 302, None, icon='search', hint='Buscar nas anotações')
    hit(c, 330, 110, 'filter', TEXT, S2, 20)
    chips(c, 170, ['Tudo', ('Lápis', 'pencil'), ('Post-its', 'postit'), ('Áudio', 'headphones')])
    return 224


def notebook(c):
    y = notebook_head(c)
    c.text(16, y + 8, '214 anotações em 9 livros · mais recentes', 12, MUTED)
    y = head(c, y + 24, 'Hoje')
    y = note(c, y, 'lapis', 'Torto Arado · cap. 3', 'Minha avó arrumava as panelas sem pressa, como quem mede o dia pelo barulho do fogo.', 'O tempo aqui é contado pelo trabalho.', 'Trecho: clube', 'users', '08:52')
    y = note(c, y, 'conversar', 'Torto Arado · cap. 3', 'Ninguém falava do assunto, mas todos olhavam para o céu.', 'Levar para o clube na quinta.', 'Clube de leitura', 'users', '08:47')
    y = head(c, y + 4, 'Ontem')
    y = note(c, y, 'pesquisar', 'Rápido e Devagar · cap. 11', 'Um número visto por acaso pode puxar a estimativa para perto dele, mesmo sem relação.', 'Procurar estudos de replicação sobre ancoragem.', when='22:10')
    y = note(c, y, 'audio', 'Torto Arado · cap. 2 · 11:05', 'O caminho até o rio parecia mais curto quando a gente ia calada.', when='18:31')
    y = note(c, y, 'lapis', 'Vidas Secas · cap. 1', 'A estrada seguia sem sombra, e cada passo pedia outro antes de terminar.', when='07:15')
    y = head(c, y + 4, '21 de dezembro')
    y = note(c, y, 'ideia', 'Duna · cap. 4', 'Quem controla o recurso escasso decide o ritmo de todos os outros.', 'Serve de abertura para o ensaio sobre água.')
    y = note(c, y, 'retomar', 'Rápido e Devagar · cap. 7', 'Aquilo que vemos primeiro costuma parecer tudo o que existe.', 'Reler com calma no fim de semana.')
    c.button(16, y, 358, 'Carregar mais antigas', 'secondary')
    h = y + 48 + 24 + 136
    nav(c, h, 'caderno', True)
    return h


def filters(c):
    y = notebook_head(c)
    y = note(c, y + 20, 'lapis', 'Torto Arado · cap. 3', 'Minha avó arrumava as panelas sem pressa, como quem mede o dia.')
    nav(c, 844, 'caderno')
    y = c.sheet(48, 796, 'Filtros')

    def group(y, name, rows):
        c.text(20, y + 14, name, 13, MUTED, 'Medium')
        y += 24
        for row in rows:
            x = 16
            for lb, ic, on in row:
                x = c.chip(x, y, lb, on, 'check' if on else ic, h=44) + 8
            y += 52
        return y + 8

    y = group(y, 'Tipo', [[('Lápis', 'pencil', True), ('Post-it', 'postit', True), ('Áudio', 'headphones', False)]])
    y = group(y, 'Categoria de post-it', [[('Retomar', 'rotate', False), ('Conversar', 'chat', True)], [('Pesquisar', 'search', False), ('Ideia', 'bulb', False)]])
    y = group(y, 'Situação', [[('Pendentes', 'clock', True), ('Resolvidos', 'history', False)]])
    y = group(y, 'Quem pode ver', [[('Só eu', 'lock', False), ('Compartilhadas', 'users', False)]])
    c.row(20, y, 350, 'Livro', 'Todos os livros', 'book')
    c.row(20, y + 56, 350, 'Período', 'Qualquer data', 'clock')
    c.row(20, y + 112, 350, 'Ordenar por', 'Mais recentes', 'list')
    c.button(16, 772, 110, 'Limpar', 'outline')
    c.button(138, 772, 236, 'Ver 38 anotações')
    return 844


def book_notebook(c):
    c.status_bar()
    c.topbar('Caderno do livro', actions=('search', 'filter', 'upload'))
    y = 100
    c.cover(16, y, 72, 108, 1, 'Torto Arado')
    c.text(104, y + 24, 'Torto Arado', 18, TEXT, 'SemiBold')
    c.text(104, y + 44, 'Itamar Vieira Junior', 13, MUTED)
    label_icon(c, 104, y + 72, 'pencil', '31 lápis')
    label_icon(c, 196, y + 72, 'postit', '9 post-its')
    label_icon(c, 104, y + 96, 'headphones', '5 marcadores')
    y = chips(c, y + 124, ['Tudo', ('Lápis', 'pencil'), ('Post-its', 'postit'), ('Áudio', 'headphones')])
    y = head(c, y + 8, 'Capítulo 1', 'na ordem do livro')
    y = note(c, y, 'lapis', 'posição 4%', 'Havia uma mala antiga guardada onde ninguém costumava mexer.')
    y = note(c, y, 'ideia', 'posição 7%', 'A tarde caiu inteira de uma vez sobre o quintal.', 'A luz marca a passagem de cena sem avisar.')
    y = head(c, y + 4, 'Capítulo 2')
    y = note(c, y, 'audio', 'áudio em 11:05', 'O caminho até o rio parecia mais curto quando a gente ia calada.', 'Perguntar à Marina o que ela achou.')
    y = note(c, y, 'lapis', 'posição 15%', 'Cada um carregava o seu pedaço do silêncio de volta para casa.')
    y = head(c, y + 4, 'Capítulo 3')
    y = note(c, y, 'lapis', 'posição 21%', 'Minha avó arrumava as panelas sem pressa, como quem mede o dia pelo barulho do fogo.', 'O tempo aqui é contado pelo trabalho.', 'Trecho: clube', 'users')
    y = note(c, y, 'conversar', 'posição 23%', 'Ninguém falava do assunto, mas todos olhavam para o céu.', 'Levar para o clube na quinta.', 'Clube de leitura', 'users')
    y = note(c, y, 'retomar', 'posição 24%', 'Quando falou, falou baixo, e o resto da casa pareceu se inclinar para escutar.')
    h = max(844, y + 88)
    nav(c, h, 'caderno')
    return h


def detail(c):
    c.status_bar()
    c.topbar('Anotação', actions=('more', 'share'))
    y = 100
    label_icon(c, 16, y + 14, 'pencil', 'Lápis', ACCENT, 13)
    c.text(374, y + 14, 'Hoje, 08:52', 12, MUTED, align='right')
    lines = wrap('Minha avó arrumava as panelas sem pressa, como quem mede o dia pelo barulho do fogo.', 318, 17, SERIF)
    h = len(lines) * 29 + 24
    y += 28
    c.card(16, y, 358, h, S2)
    c.rect(28, y + 14, 3, h - 28, ACCENT, 1.5)
    for i, ln in enumerate(lines):
        c.text(42, y + 34 + i * 29, ln, 17, TEXT, font=SERIF)
    y += h + 12
    c.text(16, y + 14, 'Torto Arado · Itamar Vieira Junior · cap. 3 · 21%', 12, MUTED)
    c.button(16, y + 28, 358, 'Abrir no livro', 'primary', 'book')
    y = head(c, y + 104, 'Comentário')
    hit(c, 330, y - 44, 'edit', TEXT, S2, 18)
    c.card(16, y, 358, 68, S2)
    block(c, 30, y + 12, 330, 'O tempo aqui é contado pelo trabalho, não pelo relógio. Comparar com o capítulo 1.', 13)
    y = head(c, y + 84, 'Quem pode ver')
    c.card(16, y, 358, 128, S2)
    for i, (t, s, ic) in enumerate([('Trecho', 'Clube de leitura · 4 pessoas', 'users'), ('Comentário', 'Só eu', 'lock')]):
        yy = y + 2 + i * 62
        c.text(30, yy + 26, t, 14, TEXT, 'Medium')
        label_icon(c, 30, yy + 48, ic, s)
        c.rect(268, yy + 10, 92, 44, S3, 22)
        c.text(314, yy + 37, 'Alterar', 13, TEXT, 'SemiBold', align='center')
    c.line(30, y + 64, 360, y + 64, S3)
    y = head(c, y + 144, 'Histórico de versões', '3 versões')
    for i, (t, s) in enumerate([('Versão atual', 'Hoje, 09:10 · celular · comentário editado'), ('Versão 2', 'Hoje, 08:55 · celular · comentário criado'), ('Versão 1', 'Hoje, 08:52 · celular · trecho marcado')]):
        c.circle(28, y + 26, 6, ACCENT if i == 0 else S3, None if i == 0 else EDGE)
        if i < 2:
            c.line(28, y + 34, 28, y + 80, S3, 2)
        c.text(48, y + 24, t, 14, TEXT, 'Medium')
        c.text(48, y + 44, s, 12, MUTED)
        if i:
            hit(c, 330, y + 8, 'undo', TEXT, S2, 18)
        y += 60
    c.button(16, y + 20, 358, 'Mover para a lixeira', 'danger', 'trash')
    return max(844, y + 100)


# ---------- Post-its ----------
def postit_head(c, tab):
    c.status_bar()
    c.title(48, 'Post-its')
    hit(c, 286, 48, 'search', TEXT, S2, 20)
    hit(c, 336, 48, 'settings', TEXT, S2, 20)
    c.rect(16, 108, 358, 48, S2, 24)
    for i, t in enumerate(['Por categoria', 'Pessoa ou projeto']):
        on = i == tab
        if on:
            c.rect(20 + i * 175, 112, 175, 40, TEXT, 20)
        c.text(107 + i * 175, 137, t, 13, BG if on else TEXT, 'SemiBold', align='center')
    return 172


def sticky(c, y, kind, action, excerpt, where, who=None):
    fill, _, ic, label = POSTIT[kind]
    a = wrap(action, 326, 14)
    e = wrap(excerpt, 326, 12, SERIF)
    h = 40 + len(a) * 21 + 6 + len(e) * 19 + 64
    c.card(16, y, 358, h, fill)
    label_icon(c, 30, y + 26, ic, label, TEXT)
    if who:
        c.text(360, y + 26, who, 12, '#dddddd', align='right')
    yy = y + 38
    for ln in a:
        c.text(30, yy + 16, ln, 14, TEXT, 'SemiBold')
        yy += 21
    yy += 6
    for ln in e:
        c.text(30, yy + 14, ln, 12, '#dddddd', font=SERIF)
        yy += 19
    c.text(30, y + h - 25, where, 12, '#dddddd')
    c.rect(258, y + h - 52, 104, 44, BG, 22)
    c.icon('check', 275, y + h - 39, 18, ACCENT, 2.4)
    c.text(322, y + h - 25, 'Resolver', 13, TEXT, 'SemiBold', align='center')
    return y + h + 10


def group_head(c, y, ic, label, n):
    c.icon(ic, 16, y + 6, 20, TEXT, 2)
    c.text(44, y + 22, label, 16, TEXT, 'SemiBold')
    c.text(374, y + 22, f'{n} pendentes' if n != 1 else '1 pendente', 12, MUTED, align='right')
    return y + 38


def pending(c):
    y = postit_head(c, 0)
    c.text(16, y + 12, '11 pendentes · 23 resolvidos', 12, MUTED)
    c.text(374, y + 12, 'Ver resolvidos', 12, ACCENT, 'SemiBold', align='right')
    y = group_head(c, y + 28, 'rotate', 'Retomar', 3)
    y = sticky(c, y, 'retomar', 'Reler com calma no fim de semana', 'Aquilo que vemos primeiro costuma parecer tudo o que existe.', 'Rápido e Devagar · cap. 7')
    y = sticky(c, y, 'retomar', 'Voltar depois de terminar a parte 1', 'Quando falou, falou baixo, e a casa se inclinou para escutar.', 'Torto Arado · cap. 3')
    y = sticky(c, y, 'retomar', 'Reler o fim da parte 1', 'Cada um carregava o seu pedaço do silêncio de volta para casa.', 'Torto Arado · cap. 2', 'Clube de leitura')
    y = group_head(c, y + 8, 'chat', 'Conversar', 4)
    y = sticky(c, y, 'conversar', 'Levar para o clube na quinta', 'Todos olhavam para o céu quando pensavam que não eram vistos.', 'Torto Arado · cap. 3', 'Clube de leitura')
    y = sticky(c, y, 'conversar', 'Perguntar à Marina o que ela achou', 'O caminho até o rio parecia mais curto quando a gente ia calada.', 'Torto Arado · cap. 2', 'Marina')
    y = sticky(c, y, 'conversar', 'Emprestar o exemplar', 'A estrada seguia sem sombra, e cada passo pedia outro.', 'Vidas Secas · cap. 1', 'Marina')
    y = sticky(c, y, 'conversar', 'Discutir o exemplo dos preços', 'O primeiro valor dito costuma guiar o resto da conversa.', 'Rápido e Devagar · cap. 11', 'Caio')
    y = group_head(c, y + 8, 'search', 'Pesquisar', 2)
    y = sticky(c, y, 'pesquisar', 'Procurar estudos de replicação', 'Um número visto por acaso pode puxar a estimativa para perto dele.', 'Rápido e Devagar · cap. 11')
    y = sticky(c, y, 'pesquisar', 'Dados sobre a seca', 'A chuva não vinha, e o chão rachava um pouco mais a cada tarde.', 'Vidas Secas · cap. 2', 'Ensaio: água')
    y = group_head(c, y + 8, 'bulb', 'Ideia', 2)
    y = sticky(c, y, 'ideia', 'Abrir o ensaio sobre água com isto', 'Quem controla o recurso escasso decide o ritmo de todos.', 'Duna · cap. 4', 'Ensaio: água')
    y = sticky(c, y, 'ideia', 'Sugerir para o próximo mês', 'O deserto ensina a contar cada gota antes de gastar.', 'Duna · cap. 2', 'Marina')
    h = y + 140
    nav(c, h, 'postits')
    c.toast(h - 120, 'Post-it resolvido', 'Desfazer')
    return h


def by_person(c):
    y = postit_head(c, 1)
    y = chips(c, y, ['Todos', ('Pessoas', 'user'), ('Projetos', 'target')])

    def block_of(y, title, sub, items, initials=None, i=0):
        h = 70 + len(items) * 64
        c.card(16, y, 358, h, S2)
        if initials:
            c.avatar(46, y + 36, 20, initials, i)
        else:
            c.circle(46, y + 36, 20, S3)
            c.icon('target', 35, y + 25, 22, TEXT)
        c.text(78, y + 33, title, 15, TEXT, 'SemiBold')
        c.text(78, y + 52, sub, 12, MUTED)
        hit(c, 322, y + 14, 'next', MUTED)
        yy = y + 70
        for kind, action, where in items:
            fill, _, ic, label = POSTIT[kind]
            c.line(30, yy, 360, yy, S3)
            c.rect(28, yy + 14, 36, 36, fill, 8)
            c.icon(ic, 36, yy + 22, 20, TEXT, 2)
            c.text(76, yy + 28, action, 13, TEXT, 'Medium')
            c.text(76, yy + 48, f'{label} · {where}', 12, MUTED)
            hit(c, 322, yy + 10, 'check', ACCENT, S3, 20)
            yy += 64
        return y + h + 12

    y = head(c, y + 4, 'Pessoas')
    y = block_of(y, 'Marina', '3 pendentes', [('conversar', 'Perguntar o que ela achou', 'Torto Arado'), ('conversar', 'Emprestar o exemplar', 'Vidas Secas'), ('ideia', 'Sugerir para o próximo mês', 'Duna')], 'MA', 1)
    y = block_of(y, 'Caio', '1 pendente', [('conversar', 'Discutir o exemplo dos preços', 'Rápido e Devagar')], 'CA', 2)
    y = head(c, y + 8, 'Projetos')
    y = block_of(y, 'Clube de leitura', '2 pendentes · quinta-feira', [('conversar', 'Levar a cena do céu', 'Torto Arado'), ('retomar', 'Reler o fim da parte 1', 'Torto Arado')])
    y = block_of(y, 'Ensaio: água', '2 pendentes', [('ideia', 'Abrir o ensaio com o trecho', 'Duna'), ('pesquisar', 'Dados sobre a seca', 'Vidas Secas')])
    c.button(16, y + 4, 358, 'Novo projeto', 'secondary', 'plus')
    h = y + 52 + 90
    nav(c, h, 'postits')
    return h


CATS = [('retomar', '12 post-its · 3 pendentes'), ('conversar', '10 post-its · 4 pendentes'),
        ('pesquisar', '7 post-its · 2 pendentes'), ('ideia', '5 post-its · 2 pendentes')]


def categories_base(c):
    c.status_bar()
    c.topbar('Categorias de post-it')
    y = block(c, 16, 96, 358, 'A ordem daqui é a ordem dos botões ao marcar um trecho. Arraste para reordenar.', 13, MUTED) + 16
    for i, (k, sub) in enumerate(CATS):
        fill, _, ic, label = POSTIT[k]
        c.card(16, y, 358, 72, S2)
        hit(c, 20, y + 14, 'drag', MUTED)
        c.rect(68, y + 16, 40, 40, fill, 8)
        c.icon(ic, 77, y + 25, 22, TEXT, 2)
        c.text(120, y + 33, label, 15, TEXT, 'SemiBold')
        c.text(120, y + 53, sub, 12, MUTED)
        hit(c, 322, y + 14, 'edit', TEXT, S3, 18)
        y += 82
    return y


def categories(c):
    y = categories_base(c)
    c.button(16, y + 8, 358, 'Nova categoria', 'primary', 'plus')
    y = head(c, y + 80, 'Toque único')
    c.row(20, y, 350, 'Categoria padrão', 'Usada ao tocar em "Post-it"', right='next')
    c.text(338, y + 35, 'Retomar', 13, TEXT, align='right')
    return 844


def edit_category(c):
    categories_base(c)
    y = c.sheet(220, 624, 'Editar categoria')
    y = c.field(16, y, 358, 'Nome', 'Conversar')
    c.text(16, y + 14, 'Ícone', 13, TEXT, 'Medium')
    for i, ic in enumerate(['chat', 'rotate', 'search', 'bulb', 'heart', 'flame', 'target']):
        x = 16 + i * 52
        c.rect(x, y + 24, 46, 46, S2, 10, ACCENT if ic == 'chat' else None, 2)
        c.icon(ic, x + 12, y + 36, 22, TEXT)
    y += 88
    c.text(16, y + 14, 'Cor do papel', 13, TEXT, 'Medium')
    for i, (col, nm) in enumerate([('#5a4a14', 'Amarelo'), ('#274a2c', 'Verde'), ('#1f4460', 'Azul'), ('#5c2c40', 'Rosa'), ('#4a2a66', 'Roxo'), ('#6a3214', 'Laranja')]):
        x = 16 + i * 61
        c.rect(x, y + 24, 52, 46, col, 10, TEXT if nm == 'Verde' else None, 2)
        if nm == 'Verde':
            c.icon('check', x + 16, y + 37, 20, TEXT, 2.6)
        c.text(x + 26, y + 88, nm, 11, MUTED, align='center')
    y += 104
    c.card(16, y, 358, 74, POSTIT['conversar'][0])
    label_icon(c, 30, y + 28, 'chat', 'Conversar', TEXT)
    c.text(30, y + 54, 'Assim o post-it vai aparecer.', 13, TEXT)
    y += 88
    c.button(16, y, 358, 'Salvar')
    c.button(16, y + 54, 358, 'Excluir categoria', 'ghost', 'trash')
    return 844


def export(c):
    c.status_bar()
    c.topbar('Exportar')
    y = head(c, 96, 'O que exportar')
    for lb, sub, on in [('Todo o Caderno', '214 anotações · 9 livros', True), ('Um livro', 'Escolher', False), ('Resultado dos filtros', '38 anotações', False)]:
        radio(c, 30, y + 28, on)
        c.text(56, y + 25, lb, 14, TEXT, 'Medium')
        c.text(56, y + 44, sub, 12, MUTED)
        y += 58
    y = head(c, y + 10, 'Formato')
    for lb, sub, ic, on in [('Markdown (Obsidian)', 'Um arquivo por livro, em um .zip', 'doc', True), ('JSON', 'Tudo em um arquivo, com histórico', 'file', False)]:
        c.card(16, y, 358, 66, S2, ACCENT if on else None)
        c.icon(ic, 30, y + 22, 22, TEXT)
        c.text(64, y + 29, lb, 14, TEXT, 'Medium')
        c.text(64, y + 49, sub, 12, MUTED)
        radio(c, 348, y + 33, on)
        y += 74
    y = head(c, y + 10, 'Incluir')
    for lb, on in [('Trechos marcados', True), ('Comentários', True), ('Propriedades no topo (front matter)', True), ('Links [[ ]] entre livros e projetos', True), ('Itens da lixeira', False)]:
        c.text(16, y + 30, lb, 14, TEXT)
        c.switch(334, y + 13, on)
        y += 50
    y = head(c, y + 10, 'Prévia')
    md = ['---', 'titulo: Torto Arado', 'autor: Itamar Vieira Junior', '---', '', '## Capítulo 3', '> Minha avó arrumava as panelas', '> sem pressa.', '',
          'O tempo é contado pelo trabalho.', '#lapis']
    c.card(16, y, 358, len(md) * 18 + 24, BG, S3)
    for i, ln in enumerate(md):
        if ln:
            c.text(30, y + 26 + i * 18, ln, 12, MUTED, font='Noto Sans Mono')
    y += len(md) * 18 + 40
    y = block(c, 16, y, 358, 'O arquivo inclui também o que é privado. Cuidado ao compartilhar.', 12, MUTED)
    c.button(16, y + 14, 358, 'Salvar no aparelho', 'primary', 'download')
    c.button(16, y + 72, 358, 'Compartilhar arquivo', 'secondary', 'share')
    return max(844, y + 144)


def trash(c):
    c.status_bar()
    c.topbar('Lixeira')
    y = 96
    c.card(16, y, 358, 62, S2)
    c.icon('info', 30, y + 21, 20, MUTED)
    block(c, 62, y + 12, 296, 'Cada item fica aqui por 30 dias e depois é apagado de vez.', 13)
    y += 76
    for kind, ex, where, left in [('lapis', 'A tarde caiu inteira de uma vez sobre o quintal.', 'Torto Arado · cap. 1', 'Apaga em 29 dias'),
                                  ('conversar', 'Ninguém quis ser o primeiro a levantar da mesa.', 'Torto Arado · cap. 2', 'Apaga em 21 dias'),
                                  ('audio', 'A estrada seguia sem sombra até onde a vista ia.', 'Vidas Secas · cap. 1', 'Apaga em 12 dias'),
                                  ('pesquisar', 'A primeira impressão costuma responder antes da pergunta.', 'Rápido e Devagar · cap. 2', 'Apaga amanhã')]:
        ic, label, col = TYPES[kind]
        ls = wrap(ex, 330, 13, SERIF)
        h = 40 + len(ls) * 20 + 80
        c.card(16, y, 358, h, S2)
        label_icon(c, 30, y + 26, ic, label, col)
        warn = 'amanhã' in left
        label_icon(c, 360 - tw(left, 12) - 18, y + 26, 'alert' if warn else 'clock', left, DANGER if warn else MUTED)
        for i, ln in enumerate(ls):
            c.text(30, y + 54 + i * 20, ln, 13, TEXT, font=SERIF)
        yy = y + 40 + len(ls) * 20
        c.text(30, yy + 14, where, 12, MUTED)
        c.rect(30, yy + 26, 160, 44, S3, 22)
        c.icon('undo', 58, yy + 39, 18, TEXT, 2)
        c.text(122, yy + 53, 'Restaurar', 13, TEXT, 'SemiBold', align='center')
        c.text(360, yy + 53, 'Apagar de vez', 13, DANGER, 'SemiBold', align='right')
        y += h + 12
    c.button(16, y + 8, 358, 'Esvaziar lixeira', 'danger', 'trash')
    return max(844, y + 88)


def empty_notebook(c):
    c.status_bar()
    c.title(48, 'Caderno')
    hit(c, 336, 48, 'more', TEXT, S2, 20)
    y = c.empty(200, 'notebook', 'Seu Caderno está vazio',
                'Selecione um trecho durante a leitura\ne toque em Lápis ou Post-it.\nTudo o que você marcar aparece aqui.')
    c.button(75, y + 4, 240, 'Continuar lendo', 'primary', 'book')
    c.button(75, y + 62, 240, 'Restaurar da lixeira', 'ghost', 'trash')
    s = 'Anotações são privadas por padrão'
    label_icon(c, 195 - (tw(s, 12) + 18) / 2, y + 146, 'lock', s)
    nav(c, 844, 'caderno')
    return 844


SCREENS = [(n, 390, f) for n, f in [
    ('C01 Ouvindo no leitor', reader), ('C02 Player completo', player), ('C03 Capítulos', chapters),
    ('C04 Velocidade', speed), ('C05 Temporizador', timer), ('C06 Gerar narração', generate),
    ('C06b Fila de geração', queue), ('C07 Corrigir pronúncia', pronounce), ('C08 Marcadores de áudio', marks),
    ('C09 Caderno', notebook), ('C10 Filtros do Caderno', filters), ('C11 Caderno do livro', book_notebook),
    ('C12 Anotação', detail), ('C13 Post-its pendentes', pending), ('C14 Post-its por pessoa', by_person),
    ('C15 Categorias de post-it', categories), ('C15b Editar categoria', edit_category), ('C16 Exportar', export),
    ('C17 Lixeira', trash), ('C18 Caderno vazio', empty_notebook)]]
