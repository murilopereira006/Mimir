from ui import *

TITLE = 'F · Complementares e futuro (fora da v1)'

ICONS.update({
    'grip': 'M9 6h.5 M9 12h.5 M9 18h.5 M15 6h.5 M15 12h.5 M15 18h.5',
    'copy': 'M9 9h11v11H9z M15 9V4H4v11h5',
    'zoomin': 'M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14 M16.2 16.2 21 21 M8 11h6 M11 8v6',
    'zoomout': 'M11 4a7 7 0 1 1 0 14a7 7 0 1 1 0-14 M16.2 16.2 21 21 M8 11h6',
    'speaker': 'M4 9v6h4l5 4V5L8 9z M16.5 9a4 4 0 0 1 0 6 M19 6.5a8 8 0 0 1 0 11',
    'shield': 'M12 3l8 3v6c0 5-3.5 8-8 9c-4.500-1-8-4-8-9V6z M8.500 12l2.500 2.500 4.500-5',
    'swap': 'M4 8h14 M14 4l4 4-4 4 M20 16H6 M10 12l-4 4 4 4',
    'fit': 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
})


# ---------- helpers ----------
def fora(c, right, y):
    """'Fora da v1' chip, right aligned at x=right, 28 high."""
    w = 104
    x = right - w
    c.rect(x, y, w, 28, S2, 14, WARN)
    c.icon('clock', x + 9, y + 6, 16, WARN)
    c.text(x + 31, y + 18.5, 'Fora da v1', 12, WARN, 'SemiBold')


def seg(c, y, labels, on, x=16, w=358, icons=None):
    c.rect(x, y, w, 48, S2, 24)
    sw = (w - 4) / len(labels)
    for i, l in enumerate(labels):
        sx = x + 2 + i * sw
        if i == on:
            c.rect(sx, y + 2, sw, 44, TEXT, 22)
        fg = BG if i == on else TEXT
        cx = sx + sw / 2
        if i == on:
            half = len(l) * 3.6
            c.icon('check', cx - half - 14, y + 16, 16, fg, 2.4)
            c.text(cx + 10, y + 29, l, 13, fg, 'SemiBold', align='center')
        else:
            c.text(cx, y + 29, l, 13, fg, 'Medium', align='center')
    return y + 48


def lines(c, x, y, rows, size=17, color=TEXT, lead=29):
    for i, s in enumerate(rows):
        c.text(x, y + i * lead, s, size, color, font=SERIF)
    return y + len(rows) * lead


def note(c, y, icon, rows, x=20):
    c.icon(icon, x, y, 18, MUTED)
    for i, s in enumerate(rows):
        c.text(x + 28, y + 13 + i * 18, s, 12, MUTED)
    return y + 18 * len(rows) + 8


PAGE_A = ['A manhã chegou devagar ao povoado, e',
          'ninguém teve pressa de abrir as janelas.',
          'O cheiro de café atravessava o quintal',
          'enquanto a vizinha contava os dias que',
          'faltavam para a chuva. Era um costume',
          'antigo, que passava de mãe para filha',
          'sem que alguém pedisse explicação.']
PAGE_B = ['Depois do almoço, o caminho até o rio',
          'parecia mais comprido. Cada pedra tinha',
          'um nome dado por quem passou antes, e',
          'esses nomes guardavam pequenas brigas,',
          'promessas e alguns arrependimentos.',
          'Quem sabia ouvir aprendia depressa.']


# ---------- F01 ----------
def f01(c):
    c.status_bar()
    c.topbar('Torto Arado', actions=('list', 'bookmark'))
    y = lines(c, 20, 124, PAGE_A)
    lines(c, 20, y + 14, PAGE_B[:4])
    c.rect(0, 476, 390, 388, S1, 20)
    # go back
    c.rect(16, 492, 358, 56, S2, 12, ACCENT)
    c.icon('undo', 30, 509, 22, ACCENT)
    c.text(64, 516, 'Voltar para onde eu estava', 14, TEXT, 'SemiBold')
    c.text(64, 535, 'Capítulo 9 · p. 112 · 38%', 12, MUTED)
    c.icon('close', 340, 510, 20, MUTED)
    c.text(195, 582, 'Capítulo 14', 17, TEXT, 'SemiBold', align='center')
    c.text(195, 602, 'Parte 2 · 7 min para o fim do capítulo', 12, MUTED, align='center')
    c.slider(28, 638, 334, 0.57, ACCENT)
    for t in (0.0, 0.12, 0.27, 0.41, 0.54, 0.68, 0.83, 1.0):
        c.rect(28 + 334 * t - 1, 649, 2, 6, EDGE)
    c.circle(28 + 334 * 0.38, 638, 4, TEXT)
    c.text(28, 674, 'p. 168 de 294', 12, MUTED)
    c.text(362, 674, '57%', 12, TEXT, 'SemiBold', align='right')
    c.rect(16, 694, 173, 48, S2, 24)
    c.icon('back', 34, 709, 18, TEXT)
    c.text(112, 723, 'Capítulo 13', 13, TEXT, 'Medium', align='center')
    c.rect(201, 694, 173, 48, S2, 24)
    c.text(278, 723, 'Capítulo 15', 13, TEXT, 'Medium', align='center')
    c.icon('next', 338, 709, 18, TEXT)
    c.button(16, 758, 358, 'Sumário', 'outline', 'list')
    return 844


# ---------- F02 ----------
def f02(c):
    c.status_bar()
    c.topbar('Marcadores', actions=('filter',))
    c.text(20, 112, 'Torto Arado · 5 marcadores neste livro', 13, MUTED)
    c.button(16, 128, 358, 'Marcar a página atual', 'secondary', 'plus')
    items = [('Capítulo 2', 'p. 24 · 8%', '12 de dez.', 'A manhã chegou devagar ao povoado…'),
             ('Capítulo 5', 'p. 61 · 21%', '14 de dez.', 'Depois do almoço, o caminho até o…'),
             ('Capítulo 9', 'p. 112 · 38%', '19 de dez.', 'Ninguém quis falar sobre a mudança…'),
             ('Capítulo 11', 'p. 140 · 48%', '22 de dez.', 'A conversa na varanda durou até…'),
             ('Capítulo 14', 'p. 168 · 57%', 'ontem', 'O vento virou antes que a tarde…')]
    y = 192
    for ch, pos, when, snip in items:
        c.card(16, y, 358, 92, S2)
        c.icon('bookmark', 28, y + 16, 22, BRAND, fill=BRAND)
        c.text(62, y + 30, ch, 15, TEXT, 'SemiBold')
        c.text(62, y + 49, f'{pos} · {when}', 12, MUTED)
        c.text(62, y + 74, snip, 13, TEXT, font=SERIF)
        c.icon('more', 336, y + 18, 24, MUTED, 3)
        y += 104
    c.toast(776, 'Marcador removido', 'Desfazer')
    return 844


# ---------- F03 ----------
def f03(c):
    c.status_bar()
    c.topbar('Quero ler', actions=('plus',))
    c.text(20, 112, '6 livros · arraste para mudar a ordem', 13, MUTED)
    x = c.chip(16, 126, 'Minha ordem', True, 'check', h=44) + 8
    x = c.chip(x, 126, 'Adicionados', h=44) + 8
    c.chip(x, 126, 'Título', h=44)
    items = [('Vidas Secas', 'Graciliano Ramos', 'No aparelho', 'check'),
             ('Duna', 'Frank Herbert', 'No servidor', 'server'),
             ('Grande Sertão: Veredas', 'João Guimarães Rosa', 'No aparelho', 'check'),
             ('Sapiens', 'Yuval Noah Harari', 'No servidor', 'server'),
             ('A Hora da Estrela', 'Clarice Lispector', 'Baixando 60%', 'download'),
             ('Fundação', 'Isaac Asimov', 'No servidor', 'server')]
    y = 190
    for i, (t, a, st, ic) in enumerate(items):
        c.icon('grip', 14, y + 36, 24, MUTED, 3)
        c.cover(46, y + 6, 56, 84, i + 2)
        c.text(116, y + 30, t, 15, TEXT, 'SemiBold')
        c.text(116, y + 50, a, 12, MUTED)
        c.icon(ic, 116, y + 62, 16, MUTED)
        c.text(138, y + 74, st, 12, MUTED)
        c.icon('more', 344, y + 36, 24, MUTED, 3)
        c.line(46, y + 102, 374, y + 102)
        y += 108
    h = y + 90
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- F04 ----------
def _f04_head(c, on, hint):
    c.status_bar()
    c.topbar('Autores e séries')
    seg(c, 96, ['Autores', 'Séries'], on)
    c.field(16, 156, 358, None, icon='search', hint=hint)
    return 218


def f04a(c):
    y = _f04_head(c, 0, 'Buscar autor')
    c.text(20, y + 16, '48 autores · A–Z', 13, MUTED)
    y += 28
    groups = [('A', [('Aluísio Azevedo', 2), ('Ariano Suassuna', 3)]),
              ('C', [('Carolina Maria de Jesus', 1), ('Clarice Lispector', 7), ('Conceição Evaristo', 4)]),
              ('D', [('Daniel Kahneman', 2)]),
              ('F', [('Frank Herbert', 6)]),
              ('G', [('Graciliano Ramos', 4)]),
              ('I', [('Isaac Asimov', 9), ('Itamar Vieira Junior', 3)]),
              ('J', [('J. R. R. Tolkien', 5), ('João Guimarães Rosa', 3)]),
              ('M', [('Machado de Assis', 11)])]
    k = 0
    for letter, rows in groups:
        c.text(20, y + 26, letter, 14, BRAND, 'SemiBold')
        y += 36
        for name, n in rows:
            parts = [p for p in name.split() if p[0].isupper()]
            c.avatar(40, y + 28, 20, parts[0][0] + parts[-1][0], k)
            c.text(72, y + 26, name, 14, TEXT, 'Medium')
            c.text(72, y + 45, f'{n} livro' + ('s' if n > 1 else ''), 12, MUTED)
            c.icon('next', 354, y + 18, 20, MUTED)
            y += 58
            k += 1
    h = y + 92
    c.bottom_nav(h, 'biblioteca')
    return h


def f04b(c):
    y = _f04_head(c, 1, 'Buscar série')
    c.text(20, y + 16, '9 séries · A–Z', 13, MUTED)
    y += 30
    items = [('Duna', 'Frank Herbert', 6, 1), ('Fundação', 'Isaac Asimov', 7, 3),
             ('Harry Potter', 'J. K. Rowling', 7, 7), ('O Senhor dos Anéis', 'J. R. R. Tolkien', 3, 2),
             ('O Tempo e o Vento', 'Erico Verissimo', 3, 0)]
    for i, (s, a, n, done) in enumerate(items):
        c.card(16, y, 358, 108, S2)
        for j in (2, 1, 0):
            c.cover(28 + j * 14, y + 12 + j * 3, 52, 84 - j * 6, i + j + 1)
        c.text(122, y + 32, s, 15, TEXT, 'SemiBold')
        c.text(122, y + 51, a, 12, MUTED)
        c.progress(122, y + 66, 214, done / n)
        lab = 'Série completa' if done == n else f'{done} de {n} lidos'
        c.text(122, y + 89, lab, 12, MUTED)
        c.icon('next', 346, y + 44, 20, MUTED)
        y += 120
    h = max(844, y + 92)
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- F05 ----------
def f05(c):
    c.status_bar()
    c.topbar('Editar dados do livro')
    y = 100
    c.cover(20, y, 96, 144, 0, 'Torto Arado')
    c.button(132, y + 20, 242, 'Trocar capa', 'secondary', 'upload')
    c.button(132, y + 80, 242, 'Usar a do arquivo', 'outline', 'file')
    y += 164
    y = c.field(16, y, 358, 'Título', 'Torto Arado')
    y = c.field(16, y, 358, 'Autor', 'Itamar Vieira Junior')
    c.field(16, y, 250, 'Série', hint='Nenhuma')
    y = c.field(278, y, 96, 'Volume', hint='—')
    c.field(16, y, 173, 'Ano', '2019')
    y = c.field(201, y, 173, 'Idioma', 'Português')
    y = c.field(16, y, 358, 'Editora', 'Todavia')
    c.text(16, y + 13, 'Gêneros', 13, TEXT, 'Medium')
    y += 24
    x = c.chip(16, y, 'Romance', icon='close', h=44) + 8
    x = c.chip(x, y, 'Brasileiro', icon='close', h=44) + 8
    c.chip(x, y, 'Adicionar', icon='plus', h=44)
    y += 62
    c.text(16, y + 13, 'Sinopse', 13, TEXT, 'Medium')
    y += 22
    c.rect(16, y, 358, 112, S2, 10, '#3a3a3a')
    for i, s in enumerate(['Texto de exemplo da sinopse, escrito para',
                           'este desenho. Aqui vai um resumo curto',
                           'do livro, que pode ter várias linhas e',
                           'ser editado livremente.']):
        c.text(30, y + 28 + i * 22, s, 14, TEXT)
    y += 130
    y = note(c, y, 'info', ['As mudanças ficam no servidor Mimir.', 'O arquivo EPUB original não é alterado.'])
    y += 10
    c.text(195, y + 12, '1 alteração não salva', 12, WARN, 'Medium', align='center')
    y = c.button(16, y + 24, 358, 'Salvar', icon='check')
    y = c.button(16, y + 8, 358, 'Restaurar dados do arquivo', 'ghost')
    return y + 24


# ---------- F06 ----------
def f06(c):
    c.status_bar()
    c.topbar('Revisão de destaques', actions=('settings',))
    c.progress(16, 100, 358, 0.3)
    c.text(16, 126, '3 de 10 de hoje', 13, MUTED)
    c.text(374, 126, 'Sem pressa: pule quando quiser', 12, MUTED, align='right')
    c.card(16, 142, 358, 430, S2)
    c.cover(32, 160, 40, 60, 1)
    c.text(84, 182, 'Rápido e Devagar', 15, TEXT, 'SemiBold')
    c.text(84, 202, 'Daniel Kahneman · capítulo 7', 12, MUTED)
    rows = ['Quando a resposta vem fácil', 'demais, vale parar um instante', 'e perguntar qual pergunta foi',
            'de fato respondida.']
    for i, s in enumerate(rows):
        yy = 270 + i * 34
        c.text(32, yy, s, 19, TEXT, font=SERIF)
        c.line(32, yy + 8, 32 + [258, 292, 282, 180][i], yy + 8, ACCENT, 2.5)
    c.icon('pencil', 32, 402, 18, ACCENT)
    c.text(58, 416, 'Lápis · marcado há 3 semanas', 12, MUTED)
    c.line(32, 436, 358, 436, S3)
    c.text(32, 462, 'Sua nota', 12, MUTED, 'Medium')
    c.text(32, 486, 'Testar isso na próxima decisão do', 14, TEXT)
    c.text(32, 506, 'projeto da estante.', 14, TEXT)
    c.button(32, 520, 326, 'Abrir no livro', 'outline', 'book', h=44)
    c.button(16, 592, 173, 'Virar post-it', 'secondary', 'postit')
    c.button(201, 592, 173, 'Favoritar', 'secondary', 'heart')
    c.button(16, 654, 358, 'Próximo destaque', icon='next')
    c.button(16, 712, 358, 'Não revisar mais este', 'ghost', 'eye')
    note(c, 776, 'lock', ['O destaque continua no Caderno.', 'Nada é apagado na revisão.'], 60)
    return 844


# ---------- F07 ----------
def f07(c):
    c.status_bar()
    c.topbar('Compartilhar citação')
    c.rect(36, 100, 318, 318, c.gradient('#2a1b6b', '#b04f74'), 16)
    c.text(60, 160, '“', 56, '#ffffff', font=SERIF)
    for i, s in enumerate(['Quando a resposta vem', 'fácil demais, vale parar', 'um instante e perguntar',
                           'o que foi respondido.']):
        c.text(60, 184 + i * 32, s, 21, '#ffffff', font=SERIF)
    c.text(60, 340, 'Rápido e Devagar', 14, '#ffffff', 'SemiBold')
    c.text(60, 360, 'Daniel Kahneman', 12, '#ffffff')
    c.circle(289, 388, 4, '#ffffff')
    c.text(330, 392, 'Mimir', 12, '#ffffff', 'SemiBold', align='right')
    c.text(16, 446, 'Estilo', 13, TEXT, 'Medium')
    seg(c, 456, ['Capa', 'Escuro', 'Sépia'], 0)
    c.text(16, 530, 'Formato', 13, TEXT, 'Medium')
    seg(c, 540, ['Quadrado', 'Retrato', 'Story'], 0)
    c.row(16, 596, 358, 'Mostrar título e autor', icon='book', right='on', h=52)
    c.row(16, 648, 358, 'Incluir minha nota', 'A nota é privada; só sai se você ligar', icon='lock', right='off', h=56)
    c.button(16, 718, 358, 'Compartilhar imagem', icon='share')
    c.button(16, 774, 173, 'Salvar', 'secondary', 'download')
    c.button(201, 774, 173, 'Copiar texto', 'secondary', 'copy')
    return 844


# ---------- F08 ----------
def f08(c):
    c.status_bar()
    c.topbar('Resumo do ano', actions=('share',))
    c.rect(16, 100, 358, 200, c.gradient('#7a2e12', '#f2a65a'), 16)
    c.text(36, 140, 'Seu 2026 em leituras', 14, '#ffffff', 'Medium')
    c.text(36, 222, '23', 72, '#ffffff', 'SemiBold')
    c.text(132, 222, 'livros', 22, '#ffffff', 'SemiBold')
    c.text(36, 254, 'terminados até 28 de dezembro', 14, '#ffffff')
    c.text(36, 280, '5 a mais que em 2025', 13, '#ffffff', 'SemiBold')
    y = 312
    for i, (ic, v, l) in enumerate([('clock', '142 h', 'lendo e ouvindo'), ('file', '6.480', 'páginas'),
                                    ('flame', '41 dias', 'maior sequência'), ('headphones', '38 h', 'de narração local')]):
        x, yy = 16 + (i % 2) * 185, y + (i // 2) * 116
        c.card(x, yy, 173, 104, S2)
        c.icon(ic, x + 16, yy + 16, 22, BRAND)
        c.text(x + 16, yy + 68, v, 24, TEXT, 'SemiBold')
        c.text(x + 16, yy + 89, l, 12, MUTED)
    y += 250
    y = c.section(16, y, 'Mês a mês', None)
    c.card(16, y, 358, 190, S2)
    vals = [2, 1, 2, 3, 1, 2, 4, 2, 1, 2, 2, 1]
    for i, (v, m) in enumerate(zip(vals, 'JFMAMJJASOND')):
        x = 32 + i * 28
        bh = v * 23
        c.rect(x, y + 148 - bh, 18, bh, ACCENT if v == 4 else EDGE, 4)
        c.text(x + 9, y + 140 - bh, str(v), 11, TEXT, align='center')
        c.text(x + 9, y + 170, m, 11, MUTED, align='center')
    c.text(32, y + 26, 'Livros por mês · recorde em julho (4)', 12, MUTED)
    y += 214
    y = c.section(16, y, 'Os que mais ficaram', None)
    for i, (t, a, s) in enumerate([('Torto Arado', 'Itamar Vieira Junior', '34 destaques'),
                                   ('Rápido e Devagar', 'Daniel Kahneman', '28 destaques'),
                                   ('Vidas Secas', 'Graciliano Ramos', '17 destaques')]):
        c.text(24, y + 46, str(i + 1), 22, BRAND, 'SemiBold', align='center')
        c.cover(48, y + 4, 48, 72, i)
        c.text(110, y + 30, t, 15, TEXT, 'SemiBold')
        c.text(110, y + 50, a, 12, MUTED)
        c.text(110, y + 68, s, 12, MUTED)
        y += 88
    y = c.section(16, y + 8, 'Quem te acompanhou', None)
    for i, (n, ini, s) in enumerate([('Machado de Assis', 'MA', '4 livros'), ('Clarice Lispector', 'CL', '3 livros')]):
        c.avatar(40, y + 28, 22, ini, i + 3)
        c.text(76, y + 26, n, 14, TEXT, 'Medium')
        c.text(76, y + 45, s, 12, MUTED)
        y += 60
    y = c.section(16, y + 12, 'Seu caderno em 2026', None)
    c.card(16, y, 358, 176, S2)
    c.row(32, y + 8, 326, 'Marcas de lápis', icon='pencil', right='312', h=40)
    c.row(32, y + 48, 326, 'Post-its criados', icon='postit', right='87', h=40)
    c.row(32, y + 88, 326, 'Pendências resolvidas', icon='check', right='54', h=40)
    c.row(32, y + 128, 326, 'Categoria mais usada', icon='bulb', right='Ideia', h=40)
    y += 196
    y = c.button(16, y, 358, 'Compartilhar resumo', icon='share')
    y = note(c, y + 16, 'lock', ['Só você vê este resumo. A imagem',
                                 'compartilhada não leva notas nem destaques.'], 40)
    h = y + 92
    c.bottom_nav(h, 'perfil')
    return h


# ---------- F09 ----------
def _f09(c):
    c.status_bar()
    c.topbar('Usuários e convites')
    c.icon('shield', 20, 96, 18, BRAND)
    c.text(46, 110, 'Administração · mimir.casa.lan', 13, MUTED)
    c.button(16, 126, 173, 'Criar usuário', icon='userplus')
    c.button(201, 126, 173, 'Convidar', 'secondary', 'share')
    y = c.section(16, 194, 'Usuários (4)', None)
    for i, (n, ini, role, sub) in enumerate([
            ('Murilo (você)', 'M', 'Administrador', 'Todas as bibliotecas'),
            ('Ana Exemplo', 'AE', 'Leitora', '2 bibliotecas · ativa hoje'),
            ('Beto Fictício', 'BF', 'Leitor', '1 biblioteca · há 3 dias'),
            ('Clara Teste', 'CT', 'Desativada', 'Dados guardados no servidor')]):
        c.card(16, y, 358, 76, S2)
        c.avatar(52, y + 38, 22, ini, i + 1)
        c.text(86, y + 33, n, 14, TEXT, 'SemiBold')
        c.text(86, y + 54, sub, 12, MUTED)
        ic = {'Administrador': 'shield', 'Desativada': 'lock'}.get(role, 'book')
        c.icon(ic, 254, y + 19, 14, MUTED)
        c.text(272, y + 30, role, 11, MUTED, 'Medium')
        c.icon('next', 348, y + 40, 18, MUTED)
        y += 86
    y = c.section(16, y + 10, 'Convites pendentes (2)', None)
    for n, s in [('Para Davi Exemplo', 'Expira em 5 dias'), ('Sem nome', 'Expira em 12 horas')]:
        c.card(16, y, 358, 76, S2)
        c.icon('clock', 32, y + 27, 22, WARN)
        c.text(68, y + 33, n, 14, TEXT, 'Medium')
        c.text(68, y + 54, s, 12, MUTED)
        c.icon('copy', 296, y + 27, 22, TEXT)
        c.icon('trash', 338, y + 27, 22, DANGER)
        y += 86
    y = note(c, y + 8, 'lock', ['Anotações são privadas: nem o administrador',
                                'vê lápis ou post-its de outra pessoa.'], 32)
    return y


def f09(c):
    y = _f09(c)
    h = max(844, y + 92)
    c.bottom_nav(h, 'perfil')
    return h


def f09b(c):
    _f09(c)
    y = c.sheet(380, 464, 'Convite criado')
    c.text(20, y + 6, 'Envie o link a quem vai usar o servidor.', 13, MUTED)
    c.rect(16, y + 22, 358, 52, S2, 10, '#3a3a3a')
    c.text(30, y + 53, 'mimir.casa.lan/convite/7Q4K-M2', 14, TEXT)
    c.icon('copy', 338, y + 37, 22, TEXT)
    c.row(20, y + 88, 350, 'Validade', icon='clock', right='7 dias', h=52)
    c.row(20, y + 140, 350, 'Bibliotecas', icon='library', right='Ficção', h=52)
    c.row(20, y + 192, 350, 'Uso único', icon='user', right='on', h=52)
    c.button(16, y + 262, 358, 'Compartilhar link', icon='share')
    c.button(16, y + 318, 358, 'Concluir', 'ghost')
    return 844


# ---------- F10 ----------
def f10(c):
    c.status_bar()
    c.topbar('Editar usuário')
    c.avatar(195, 140, 36, 'AE', 2)
    y = 194
    y = c.field(16, y, 358, 'Nome', 'Ana Exemplo')
    y = c.field(16, y, 358, 'Nome de usuário', 'ana')
    y = c.button(16, y, 358, 'Gerar senha temporária', 'outline', 'lock') + 20
    c.text(16, y + 13, 'Papel', 13, TEXT, 'Medium')
    seg(c, y + 24, ['Leitor', 'Administrador'], 0)
    y += 96
    y = c.section(16, y, 'Bibliotecas que pode ver', None)
    for n, s, on in [('Ficção', '214 livros', 'on'), ('Não ficção', '96 livros', 'on'),
                     ('Infantil', '38 livros', 'off'), ('Técnicos', '51 livros', 'off')]:
        y = c.row(16, y, 358, n, s, 'library', on)
    y = c.section(16, y + 16, 'Permissões', None)
    for t, s, ic, on in [('Baixar para ler offline', 'Guarda cópias no aparelho', 'download', 'on'),
                         ('Enviar livros', 'Adiciona arquivos ao servidor', 'upload', 'off'),
                         ('Editar dados dos livros', 'Título, autor, capa e série', 'edit', 'off')]:
        y = c.row(16, y, 358, t, s, ic, on)
    y = note(c, y + 12, 'lock', ['Anotações desta pessoa são privadas', 'e não aparecem para o administrador.'])
    y = c.button(16, y + 16, 358, 'Salvar alterações', icon='check')
    y = c.button(16, y + 12, 358, 'Desativar acesso', 'danger', 'lock')
    c.text(195, y + 22, 'Livros e anotações ficam guardados.', 12, MUTED, align='center')
    return max(844, y + 48)


# ---------- F11 ----------
def f11(c):
    c.status_bar()
    c.cover(95, 60, 200, 300, 0, 'Torto Arado')
    y = c.sheet(96, 748, 'Fila de reprodução')
    c.icon('close', 346, 124, 22, TEXT)
    c.text(20, y + 8, 'Tocando agora', 12, MUTED, 'Medium')
    c.card(16, y + 18, 358, 72, S2)
    c.cover(28, y + 26, 38, 56, 0)
    c.text(80, y + 50, 'Capítulo 3', 14, ACCENT, 'SemiBold')
    c.text(80, y + 70, 'Torto Arado · faltam 12 min', 12, MUTED)
    c.icon('pause', 334, y + 43, 22, ACCENT, 2.4)
    y += 122
    c.text(20, y, 'A seguir', 16, TEXT, 'SemiBold')
    c.text(374, y, 'Limpar fila', 13, MUTED, align='right')
    y += 12
    for t, s, i in [('Capítulo 4', 'Torto Arado · 18 min', 0), ('Capítulo 5', 'Torto Arado · 15 min', 0),
                    ('Capítulo 6', 'Torto Arado · 21 min', 0), ('Vidas Secas', 'Livro inteiro · 3 h 40 min', 2),
                    ('A Hora da Estrela', 'Livro inteiro · 2 h 05 min', 4)]:
        c.icon('grip', 14, y + 18, 24, MUTED, 3)
        c.cover(46, y + 6, 32, 48, i)
        c.text(92, y + 27, t, 14, TEXT, 'Medium')
        c.text(92, y + 46, s, 12, MUTED)
        c.icon('close', 346, y + 20, 20, MUTED)
        y += 62
    c.line(20, y + 8, 370, y + 8, S3)
    c.row(20, y + 16, 350, 'Continuar com o próximo', 'Segue a série quando a fila acabar', 'list', 'on')
    c.row(20, y + 76, 350, 'Parar no fim do capítulo', icon='moon', right='off', h=52)
    c.button(16, 776, 358, 'Adicionar à fila', 'secondary', 'plus')
    return 844


# ---------- future ----------
def _reader(c, sel=None):
    c.status_bar()
    c.topbar('Torto Arado', actions=('type',))
    if sel == 'word':
        c.rect(18, 165, 77, 24, '#1f4460', 4)
    if sel == 'phrase':
        for yy, w in ((165, 330), (194, 284)):
            c.rect(19, yy, w, 24, '#1f4460', 4)
    rows = ['A manhã chegou devagar ao povoado, e',
            'ninguém teve pressa de abrir as janelas.',
            'alpendre onde a vizinha contava os dias',
            'que faltavam para a chuva chegar.']
    if sel == 'word':
        rows[2] = 'Alpendre cheio, a vizinha contava dias'
    lines(c, 20, 124, rows[:2])
    lines(c, 20, 182, rows[2:])
    lines(c, 20, 254, PAGE_B)


def f12(c):
    _reader(c, 'word')
    y = c.sheet(420, 424, 'Dicionário')
    fora(c, 374, 446)
    c.text(20, y + 20, 'alpendre', 28, TEXT, font=SERIF)
    c.text(20, y + 44, 'al·pen·dre · substantivo masculino', 12, MUTED)
    c.circle(352, y + 24, 22, S2)
    c.icon('speaker', 341, y + 13, 22, TEXT)
    for i, s in enumerate(['1. Cobertura saliente à entrada de uma casa,',
                           'apoiada em colunas ou pilares.',
                           '2. Varanda coberta; telheiro.']):
        c.text(20 if i != 1 else 36, y + 82 + i * 24, s, 14, TEXT)
    c.text(20, y + 168, 'Dicionário offline · Português', 12, MUTED)
    c.button(16, y + 188, 358, 'Salvar no vocabulário', icon='plus')
    c.button(16, y + 246, 173, 'Traduzir', 'secondary', 'globe')
    c.button(201, y + 246, 173, 'Buscar no livro', 'secondary', 'search')
    return 844


def f13(c):
    _reader(c, 'phrase')
    y = c.sheet(356, 488, 'Tradutor')
    fora(c, 374, 382)
    c.rect(16, y, 148, 44, S2, 22)
    c.text(90, y + 27, 'Português', 13, TEXT, 'Medium', align='center')
    c.icon('swap', 184, y + 11, 22, TEXT)
    c.rect(226, y, 148, 44, S2, 22)
    c.text(300, y + 27, 'Inglês', 13, TEXT, 'Medium', align='center')
    c.text(20, y + 74, 'Trecho selecionado', 12, MUTED, 'Medium')
    lines(c, 20, y + 100, ['alpendre onde a vizinha contava os dias',
                           'que faltavam para a chuva chegar.'], 15, MUTED, 24)
    c.card(16, y + 144, 358, 112, S2)
    c.text(32, y + 170, 'Tradução', 12, MUTED, 'Medium')
    lines(c, 32, y + 198, ['porch where the neighbor counted the days', 'left until the rain would arrive.'], 14, TEXT, 24)
    note(c, y + 268, 'cloudoff', ['Traduzido no aparelho. Nada sai da sua rede.'])
    c.button(16, y + 304, 358, 'Copiar tradução', icon='copy')
    c.button(16, y + 360, 358, 'Guardar como post-it', 'secondary', 'postit')
    return 844


def f14(c):
    c.status_bar()
    c.topbar('Vocabulário')
    fora(c, 374, 46)
    seg(c, 96, ['Todas', 'Aprendendo', 'Sabidas'], 0)
    c.field(16, 156, 358, None, icon='search', hint='Buscar palavra')
    c.text(20, 234, '18 palavras · só você vê', 13, MUTED)
    y = 248
    for w, d, b, st in [('alpendre', 'Cobertura à entrada da casa', 'Torto Arado · cap. 3', 0),
                        ('heurística', 'Atalho mental para decidir', 'Rápido e Devagar · cap. 9', 0),
                        ('caatinga', 'Vegetação do semiárido', 'Vidas Secas · cap. 1', 1),
                        ('vereda', 'Caminho estreito; várzea úmida', 'Grande Sertão · p. 40', 0),
                        ('viés', 'Tendência que distorce o juízo', 'Rápido e Devagar · cap. 11', 1)]:
        c.card(16, y, 358, 88, S2)
        c.text(32, y + 30, w, 18, TEXT, font=SERIF)
        c.text(32, y + 52, d, 13, TEXT)
        c.text(32, y + 73, b, 12, MUTED)
        ic, lab = ('check', 'Sabida') if st else ('rotate', 'Aprendendo')
        lx = 358 - (44 if st else 68)
        c.text(358, y + 28, lab, 11, ACCENT if st else MUTED, 'Medium', align='right')
        c.icon(ic, lx - 18, y + 16, 14, ACCENT if st else MUTED)
        c.icon('speaker', 334, y + 48, 22, MUTED)
        y += 98
    c.button(16, y + 12, 358, 'Praticar 12 palavras', icon='play')
    return max(844, y + 80)


def f15(c):
    c.rect(0, 0, 390, 844, BG)
    c.status_bar()
    c.topbar('Atenção e memória.pdf', actions=('search',))
    fora(c, 374, 92)
    c.text(16, 111, 'Leitor PDF', 13, MUTED)
    c.rect(16, 128, 358, 540, '#fbfbfe', 4)
    ink = '#121212'
    c.text(36, 168, 'Atenção e memória', 20, ink, 'SemiBold', SERIF)
    c.text(36, 190, 'Notas de um grupo de estudo (texto de exemplo)', 11, L_MUTED)
    import random
    r = random.Random(3)
    for yy, w in ((389, 150), (401, 150), (413, 104)):
        c.rect(34, yy - 3, w + 4, 10, '#f6e3a1', 2)
    for col in (36, 204):
        for i in range(30):
            yy = 210 + i * 12
            if col == 204 and i < 10:
                continue
            c.rect(col, yy, 150 if i % 7 != 6 else 70 + r.randint(0, 30), 4, '#9a9aa8', 2)
    c.rect(204, 210, 150, 108, L_S2, 4)
    for j, h in enumerate((40, 66, 30, 82, 54)):
        c.rect(218 + j * 26, 302 - h, 16, h, '#55556b', 2)
    c.text(195, 652, '7', 11, L_MUTED, align='center')
    c.rect(0, 680, 390, 164, S1, 16)
    c.slider(24, 708, 342, 0.28, ACCENT)
    c.text(24, 736, 'Página 7 de 24', 12, MUTED)
    c.text(366, 736, '28%', 12, MUTED, align='right')
    for i, (ic, l) in enumerate([('zoomout', 'Reduzir'), ('zoomin', 'Ampliar'), ('fit', 'Ajustar'),
                                 ('list', 'Páginas'), ('pencil', 'Lápis')]):
        cx = 39 + i * 78
        c.icon(ic, cx - 12, 760, 24, TEXT)
        c.text(cx, 804, l, 11, MUTED, align='center')
    return 844


def f16(c):
    c.rect(0, 0, 390, 844, BG)
    c.status_bar()
    c.topbar('O Farol de Sal · vol. 2', actions=('settings',))
    fora(c, 374, 92)
    c.text(16, 111, 'Leitor de quadrinhos', 13, MUTED)
    c.rect(12, 128, 366, 564, '#f1e4cc', 4)
    ink = '#121212'

    def balloon(x, y, w, rows):
        c.rect(x, y, w, 16 + 16 * len(rows), '#ffffff', 14, ink, 1.5)
        for i, s in enumerate(rows):
            c.text(x + w / 2, y + 21 + i * 16, s, 11, ink, 'Medium', align='center')

    def person(x, y, k, col):
        c.circle(x, y, 14 * k, col)
        c.rect(x - 18 * k, y + 17 * k, 36 * k, 40 * k, col, 14 * k)

    # panel 1
    c.rect(22, 138, 346, 210, c.gradient('#102a52', '#4a90d9', -90), 2, ink, 2)
    c.circle(316, 180, 20, '#f6e3a1')
    c.path('M100 346 L112 220 L140 220 L152 346 Z', fill='#f5f5f5', stroke=ink, sw=2)
    c.rect(108, 198, 36, 22, '#f2631f', 3, ink, 2)
    balloon(176, 154, 120, ['A luz apagou', 'outra vez.'])
    # panel 2
    c.rect(22, 358, 168, 180, c.gradient('#7a2e12', '#f2a65a', -90), 2, ink, 2)
    person(80, 456, 1.3, '#3b1f12')
    balloon(78, 370, 102, ['Vamos subir?'])
    # panel 3
    c.rect(200, 358, 168, 180, c.gradient('#0f3d3e', '#4fb89a', -90), 2, ink, 2)
    person(316, 456, 1.3, '#102a2a')
    balloon(210, 370, 102, ['Só com a', 'lanterna.'])
    # panel 4
    c.rect(22, 548, 346, 134, c.gradient('#2a1b6b', '#8f7bff', -90), 2, ink, 2)
    person(96, 604, 1.1, '#140c38')
    person(150, 612, 1.0, '#140c38')
    balloon(204, 566, 140, ['Degrau por degrau…'])
    c.rect(0, 702, 390, 142, S1, 16)
    c.slider(24, 730, 342, 0.4, ACCENT)
    c.text(24, 756, 'Página 18 de 46', 12, MUTED)
    c.text(366, 756, 'Esquerda para direita', 12, MUTED, align='right')
    seg(c, 776, ['Página', 'Quadro a quadro', 'Rolagem'], 0)
    return 844


SCREENS = [
    ('F01 Navegação por posição', 390, f01),
    ('F02 Marcadores do livro', 390, f02),
    ('F03 Quero ler', 390, f03),
    ('F04 Todos os autores', 390, f04a),
    ('F04b Todas as séries', 390, f04b),
    ('F05 Editar metadados', 390, f05),
    ('F06 Revisão de destaques', 390, f06),
    ('F07 Compartilhar citação', 390, f07),
    ('F08 Resumo do ano', 390, f08),
    ('F09 Usuários e convites', 390, f09),
    ('F09b Convite criado', 390, f09b),
    ('F10 Editar usuário', 390, f10),
    ('F11 Fila de reprodução', 390, f11),
    ('F12 Dicionário (futuro)', 390, f12),
    ('F13 Tradutor (futuro)', 390, f13),
    ('F14 Vocabulário (futuro)', 390, f14),
    ('F15 Leitor PDF (futuro)', 390, f15),
    ('F16 Leitor de quadrinhos (futuro)', 390, f16),
]
