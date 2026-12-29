from ui import *

TITLE = 'A · Entrada e biblioteca'


ICONS['drive'] = 'M4 5h16v14H4z M4 14h16 M7 16.5h.5 M10 16.5h.5'
ICONS['phone'] = 'M7 3h10v18H7z M11 18h2'
ICONS['grid'] = 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z'
ICONS['wifi'] = 'M2 9c6-5.5 14-5.5 20 0 M5.5 12.5c4-3.5 9-3.5 13 0 M9 16c2-1.6 4-1.6 6 0 M12 19.5h.5'
ICONS['stack'] = 'M12 3 2 8l10 5 10-5z M3 13l9 4.5 9-4.5 M3 17l9 4.5 9-4.5'

LINK = '#f5f5f5'


def head(c, title, actions=()):
    c.status_bar()
    return c.topbar(title, actions=actions)


def check_badge(c, cx, cy, r=10, icon='check', fill=ACCENT, fg=ON_ACCENT):
    c.circle(cx, cy, r, fill)
    c.icon(icon, cx - r * 0.65, cy - r * 0.65, r * 1.3, fg, 2.6)


def tag(c, x, y, icon, label, color=MUTED, size=12):
    """icon + small label; y is the text baseline."""
    c.icon(icon, x, y - size + 0.5, size + 1, color, 2)
    c.text(x + size + 7, y, label, size, color)


def wrap_chips(c, y, items, x0=16, maxx=374, h=40, gap=8):
    x = x0
    for label, on, icon in items:
        w = len(label) * 7.4 + 26 + (20 if icon else 0)
        if x + w > maxx:
            x, y = x0, y + h + gap
        x = c.chip(x, y, label, on, icon, h) + gap
    return y + h


def tabs(c, y, active):
    names = ['Todos', 'Coleções', 'Séries', 'Baixados', 'Favoritos']
    widths = [58, 82, 66, 82, 82]
    x = 10
    c.line(16, y + 44, 374, y + 44, S3)
    for n, w in zip(names, widths):
        on = n == active
        c.text(x + w / 2, y + 28, n, 13, TEXT if on else MUTED, 'SemiBold' if on else 'Regular', align='center')
        if on:
            c.rect(x + 10, y + 42, w - 20, 3, ACCENT, 1.5)
        x += w
    return y + 56


def thumb(c, x, y, i, w=44):
    c.cover(x, y, w, w * 1.5, i, None, 4)


def grid(c, y, books, x0=16, cols=3):
    """books: (title, author, cover, progress, downloaded). Returns bottom."""
    w = (358 - (cols - 1) * 12) / cols
    bottom = y
    for n, (t, a, i, p, dl) in enumerate(books):
        col, row = n % cols, n // cols
        x = x0 + col * (w + 12)
        yy = y + row * (w * 1.5 + 62)
        c.book(x, yy, w, i, t, a, p)
        if dl:
            check_badge(c, x + w - 16, yy + w * 1.5 - 16, 11, 'download', '#080808', TEXT)
        bottom = yy + w * 1.5 + 62
    return bottom


def player(c, y):
    c.mini_player(y, title='Duna', sub='Capítulo 7 · narração local')
    c.cover(16, y + 8, 34, 48, 3)


# ---------- A01 ----------
def a01(c):
    c.status_bar()
    c.logo_mark(155, 96, 80)
    c.by_edux(195, 800, 52)
    c.text(195, 216, 'Mimir', 34, TEXT, 'SemiBold', align='center')
    c.text(195, 246, 'Seus livros, no seu servidor.', 15, MUTED, align='center')
    c.text(195, 268, 'Ou só neste aparelho.', 15, MUTED, align='center')

    def option(y, icon, title, l1, l2, primary):
        c.card(16, y, 358, 108, S2, ACCENT if primary else '#3a3a3a')
        c.circle(56, y + 54, 22, ACCENT if primary else S3)
        c.icon(icon, 45, y + 43, 22, ON_ACCENT if primary else TEXT)
        c.text(92, y + 38, title, 15, TEXT, 'SemiBold')
        c.text(92, y + 62, l1, 12, MUTED)
        c.text(92, y + 80, l2, 12, MUTED)
        c.icon('next', 344, y + 44, 20, MUTED)

    option(420, 'server', 'Conectar a um servidor', 'Biblioteca, progresso e anotações',
           'sincronizados entre aparelhos.', True)
    option(540, 'phone', 'Usar só neste aparelho', 'Importe seus EPUBs. Nada sai',
           'do aparelho. Sem conta.', False)
    c.icon('info', 40, 698, 16, MUTED)
    c.text(64, 711, 'Dá para conectar um servidor depois.', 13, MUTED)
    c.icon('lock', 40, 728, 16, MUTED)
    c.text(64, 741, 'Suas anotações são privadas por padrão.', 13, MUTED)
    return 844


# ---------- A02 ----------
def address_screen(c, value):
    y = head(c, 'Conectar ao servidor')
    c.para(16, y + 8, 358, 44, 'Digite o endereço do Mimir que roda na sua casa ou na sua rede.', 13, MUTED, leading=19)
    y = c.field(16, y + 60, 358, 'Endereço do servidor', value, 'globe')
    return y


def a02(c):
    y = address_screen(c, 'https://mimir.casa.lan')
    c.button(16, y, 358, 'Testar conexão', 'secondary', 'sync')
    y += 68
    c.card(16, y, 358, 150, S2, ACCENT)
    check_badge(c, 42, y + 30, 12)
    c.text(64, y + 35, 'Conexão estabelecida', 15, TEXT, 'SemiBold')
    for i, (k, v) in enumerate([('Servidor', 'Mimir da casa'), ('Versão', '0.4.0 · compatível'),
                                ('Acesso', 'HTTPS · 38 ms')]):
        yy = y + 70 + i * 26
        c.text(32, yy, k, 13, MUTED)
        c.text(358, yy, v, 13, TEXT, 'Medium', align='right')
    y += 166
    c.button(16, y, 358, 'Continuar')
    y += 80
    c.text(16, y, 'Encontrados nesta rede', 15, TEXT, 'SemiBold')
    c.row(16, y + 12, 358, 'Mimir da casa', 'mimir.casa.lan', 'server', 'next')
    return 844


def a02b(c):
    y = address_screen(c, 'http://mimir.casa.lan:8080')
    c.button(16, y, 358, 'Testar novamente', 'secondary', 'sync')
    y += 68
    c.card(16, y, 358, 128, S2, DANGER)
    c.icon('alert', 30, y + 18, 24, DANGER)
    c.text(64, y + 35, 'Não foi possível conectar', 15, TEXT, 'SemiBold')
    c.para(32, y + 52, 326, 96, 'O servidor não respondeu. Confira o endereço e a porta, se o Mimir está ligado e se o aparelho está na mesma rede (ou na VPN).', 13, MUTED, leading=20)
    y += 144
    c.card(16, y, 358, 76, S1, WARN)
    c.icon('lock', 30, y + 26, 22, WARN)
    c.text(64, y + 32, 'Endereço sem HTTPS', 13, TEXT, 'SemiBold')
    c.text(64, y + 52, 'A senha trafegaria sem criptografia.', 12, MUTED)
    y += 96
    c.button(16, y, 358, 'Usar só neste aparelho', 'outline', 'phone')
    return 844


# ---------- A03 ----------
def a03(c):
    y = head(c, 'Entrar')
    c.card(16, y + 8, 358, 68, S2)
    c.icon('server', 30, y + 31, 22, MUTED)
    c.text(64, y + 37, 'Mimir da casa', 14, TEXT, 'Medium')
    c.text(64, y + 57, 'mimir.casa.lan', 12, MUTED)
    c.text(358, y + 47, 'Trocar', 13, ACCENT, 'SemiBold', align='right')
    y += 108
    y = c.field(16, y, 358, 'Usuário', 'murilo', 'user')
    y = c.field(16, y + 6, 358, 'Senha', icon='lock', secret=True)
    c.icon('eye', 338, y - 48, 20, MUTED)
    c.row(16, y + 4, 358, 'Manter conectado', 'Permite ler offline neste aparelho', None, 'on')
    y += 88
    c.button(16, y, 358, 'Entrar')
    y += 80
    c.text(195, y, 'Esqueceu a senha ou não tem conta?', 13, MUTED, align='center')
    c.text(195, y + 22, 'Fale com quem administra o servidor.', 13, MUTED, align='center')
    return 844


# ---------- A04 ----------
def a04(c):
    y = head(c, '')
    c.text(16, y + 28, 'Quem está lendo?', 28, TEXT, 'SemiBold')
    c.text(16, y + 54, 'Contas salvas neste aparelho', 13, MUTED)
    y += 76

    def acct(y, name, server, initials, i, state_icon, state, on=False):
        c.card(16, y, 358, 92, S2, ACCENT if on else None)
        if initials:
            c.avatar(56, y + 46, 24, initials, i)
        else:
            c.circle(56, y + 46, 24, S3)
            c.icon('phone', 45, y + 35, 22, TEXT)
        c.text(94, y + 30, name, 15, TEXT, 'SemiBold')
        c.text(94, y + 50, server, 12, MUTED)
        tag(c, 94, y + 73, state_icon, state, ACCENT if on else MUTED)
        if on:
            check_badge(c, 346, y + 46, 11)
        else:
            c.icon('next', 336, y + 36, 20, MUTED)
        return y + 104

    y = acct(y, 'Murilo', 'mimir.casa.lan', 'M', 0, 'check', 'Em uso · sincronizado', True)
    y = acct(y, 'Lia', 'mimir.casa.lan', 'L', 4, 'lock', 'Pede senha')
    y = acct(y, 'Murilo (clube)', 'livros.clube.lan', 'M', 2, 'cloudoff', 'Sem conexão · baixados disponíveis')
    y = acct(y, 'Só neste aparelho', 'Biblioteca local, sem conta', None, 0, 'book', '12 livros')
    y += 12
    c.button(16, y, 358, 'Adicionar conta ou servidor', 'outline', 'userplus')
    c.button(16, y + 56, 358, 'Gerenciar contas', 'ghost', 'settings', h=44)
    return 844


# ---------- A05 ----------
def a05(c):
    c.status_bar()
    y = c.title(44, 'Início')
    c.avatar(352, 68, 20, 'M', 0)
    tag(c, 16, y + 8, 'sync', 'Sincronizado há 2 min')
    y += 30

    y = c.section(16, y, 'Continuar lendo')
    c.card(16, y, 358, 132, S2)
    c.cover(28, y + 12, 72, 108, 0, 'Torto Arado')
    c.text(116, y + 34, 'Torto Arado', 16, TEXT, 'SemiBold')
    c.text(116, y + 54, 'Itamar Vieira Junior', 12, MUTED)
    c.progress(116, y + 70, 242, 0.42)
    c.text(116, y + 94, '42% · 8 min no capítulo', 12, MUTED)
    tag(c, 116, y + 116, 'download', 'Baixado')
    check_badge(c, 340, y + 108, 18, 'book')
    y += 140
    c.card(16, y, 358, 84, S2)
    thumb(c, 28, y + 9, 1)
    c.text(84, y + 28, 'Rápido e Devagar', 14, TEXT, 'Medium')
    c.text(84, y + 48, 'Daniel Kahneman · 17%', 12, MUTED)
    c.progress(84, y + 60, 230, 0.17)
    c.icon('next', 344, y + 32, 20, MUTED)
    y += 108

    y = c.section(16, y, 'Continuar ouvindo')
    c.card(16, y, 358, 96, S2)
    thumb(c, 28, y + 12, 3, 48)
    c.text(88, y + 30, 'Duna', 15, TEXT, 'SemiBold')
    c.text(88, y + 50, 'Tocando agora · cap. 7', 12, MUTED)
    c.progress(88, y + 62, 212, 0.58)
    c.text(88, y + 83, 'Faltam 14 min no capítulo', 12, MUTED)
    check_badge(c, 340, y + 48, 22, 'pause')
    y += 120

    y = c.section(16, y, 'Adicionados recentemente')
    y = grid(c, y, [('Vidas Secas', 'Graciliano Ramos', 6, None, False),
                    ('O Alienista', 'Machado de Assis', 7, None, True),
                    ('A Hora da Estrela', 'Clarice Lispector', 4, None, False)]) + 16

    y = c.section(16, y, 'Suas listas')
    for i, (n, s, ic) in enumerate([('Quero ler', '23 livros', 'bookmark'), ('Favoritos', '11 livros', 'heart'),
                                    ('Clássicos brasileiros', '8 livros', 'stack'), ('Clube de janeiro', '3 livros', 'users')]):
        x = 16 + (i % 2) * 183
        yy = y + (i // 2) * 76
        c.card(x, yy, 175, 68, S2)
        c.icon(ic, x + 12, yy + 23, 22, MUTED)
        c.text(x + 42, yy + 30, n if len(n) < 18 else 'Clássicos BR', 13, TEXT, 'Medium')
        c.text(x + 42, yy + 49, s, 12, MUTED)
    y += 168

    y = c.section(16, y, 'Atividade dos amigos')
    for name, ini, i, l1, l2, ic in [
            ('Lia', 'L', 4, 'Lia concluiu Vidas Secas', 'há 2 h', 'check'),
            ('Beto', 'B', 6, 'Beto publicou uma nota em Duna', 'ontem · visível para amigos', 'comment'),
            ('Caio', 'C', 1, 'Caio quer ler Torto Arado', 'há 3 dias', 'bookmark')]:
        c.card(16, y, 358, 68, S2)
        c.avatar(48, y + 34, 18, ini, i)
        c.text(78, y + 30, l1, 13, TEXT, 'Medium')
        c.text(78, y + 50, l2, 12, MUTED)
        c.icon(ic, 340, y + 24, 20, MUTED)
        y += 76

    h = y + 156
    player(c, h - 136)
    c.bottom_nav(h, 'inicio')
    return h


# ---------- A06 ----------
BOOKS = [('Torto Arado', 'Itamar Vieira Junior', 0, .42, True), ('Rápido e Devagar', 'Daniel Kahneman', 1, .17, True),
         ('Duna', 'Frank Herbert', 3, .58, True), ('Vidas Secas', 'Graciliano Ramos', 6, None, False),
         ('Dom Casmurro', 'Machado de Assis', 5, 1, False), ('A Hora da Estrela', 'Clarice Lispector', 4, None, False),
         ('O Alienista', 'Machado de Assis', 7, None, True), ('Quarto de Despejo', 'Carolina Maria de Jesus', 2, None, False),
         ('Sapiens', 'Yuval Noah Harari', 1, .08, False), ('Quincas Borba', 'Machado de Assis', 0, None, False),
         ('Capitães da Areia', 'Jorge Amado', 6, 1, False), ('O Cortiço', 'Aluísio Azevedo', 3, None, False)]


def library_top(c):
    c.status_bar()
    y = c.title(44, 'Biblioteca')
    for i, ic in enumerate(['search', 'plus']):
        x = 292 + i * 48
        c.circle(x + 12, 68, 22, S2)
        c.icon(ic, x + 1, 57, 22, TEXT)
    y = tabs(c, y, 'Todos')
    c.text(16, y + 20, '214 livros', 13, TEXT, 'Medium')
    c.text(16, y + 39, 'Adicionados recentemente', 12, MUTED)
    c.rect(226, y + 4, 96, 44, S2, 22)
    c.icon('filter', 240, y + 17, 18, TEXT)
    c.text(266, y + 31, 'Filtrar', 13, TEXT, 'Medium')
    c.rect(330, y + 4, 44, 44, S2, 22)
    c.icon('list', 342, y + 16, 20, TEXT)
    return y + 62


def a06(c):
    y = library_top(c)
    y = grid(c, y, BOOKS)
    h = y + 152
    player(c, h - 136)
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A07 ----------
def a07(c):
    y = library_top(c)
    grid(c, y, BOOKS[:6])
    y = c.sheet(92, 752, 'Filtros e ordenação')
    c.icon('close', 346, 126, 22, TEXT)

    def label(y, s):
        c.text(20, y + 14, s, 13, MUTED, 'SemiBold')
        return y + 24

    y = label(y, 'Ordenar por')
    for name, on in [('Adicionados recentemente', True), ('Título (A–Z)', False),
                     ('Autor (A–Z)', False), ('Lidos recentemente', False)]:
        c.text(20, y + 27, name, 14, TEXT, 'SemiBold' if on else 'Regular')
        if on:
            c.circle(358, y + 22, 10, None, ACCENT, 2)
            c.circle(358, y + 22, 5, ACCENT)
        else:
            c.circle(358, y + 22, 10, None, EDGE, 1.5)
        y += 44
    y = label(y + 10, 'Status de leitura')
    y = wrap_chips(c, y, [('Quero ler', False, None), ('Lendo', True, 'check'), ('Concluído', False, None),
                          ('Abandonado', False, None)], 20, 370)
    y = label(y + 16, 'Disponibilidade')
    y = wrap_chips(c, y, [('Baixados', False, None), ('Com narração pronta', False, None)], 20, 370)
    y = label(y + 16, 'Anotações')
    y = wrap_chips(c, y, [('Com lápis', False, None), ('Com post-it pendente', True, 'check')], 20, 370)
    c.button(20, 776, 110, 'Limpar', 'outline')
    c.button(142, 776, 228, 'Mostrar 6 livros')
    return 844


# ---------- A08 / A09 ----------
def search_bar(c, value=None):
    c.status_bar()
    c.icon('back', 10, 54, 24, TEXT)
    c.rect(48, 42, 326, 48, S2, 24, '#3a3a3a')
    c.icon('search', 62, 56, 20, MUTED)
    if value:
        c.text(92, 71, value, 14, TEXT)
        c.line(96 + len(value) * 9, 56, 96 + len(value) * 9, 76, ACCENT, 1.5)
        c.icon('close', 342, 56, 20, MUTED)
    else:
        c.text(92, 71, 'Título, autor, série ou anotação', 14, MUTED)
    return 104


def a08(c):
    y = search_bar(c)
    y = c.section(16, y, 'Buscas recentes', 'Limpar')
    for s in ['machado de assis', 'duna', 'memória']:
        c.icon('clock', 16, y + 13, 20, MUTED)
        c.text(52, y + 28, s, 14, TEXT)
        c.icon('close', 354, y + 14, 18, MUTED)
        y += 48
    y = c.section(16, y + 16, 'Gêneros', None)
    for i, (g, n) in enumerate([('Romance', 64), ('Ficção científica', 31), ('Não ficção', 48),
                                ('Contos', 22), ('História', 19), ('Poesia', 12)]):
        x = 16 + (i % 2) * 183
        yy = y + (i // 2) * 84
        c.rect(x, yy, 175, 76, c.gradient(*COVERS[i]), 10)
        c.text(x + 14, yy + 34, g, 15, '#ffffff', 'SemiBold')
        c.text(x + 14, yy + 56, f'{n} livros', 12, '#ffffff')
    c.bottom_nav(844, 'biblioteca')
    return 844


def a09(c):
    y = search_bar(c, 'machado')
    wrap_chips(c, y, [('Tudo', True, None), ('Livros', False, None), ('Autores', False, None), ('Anotações', False, None)])
    y += 58
    y = c.section(16, y, 'Autores', None)
    c.avatar(44, y + 32, 26, 'MA', 5)
    c.text(84, y + 29, 'Machado de Assis', 15, TEXT, 'Medium')
    c.text(84, y + 49, 'Autor · 9 livros', 12, MUTED)
    c.icon('next', 354, y + 22, 20, MUTED)
    y += 80
    y = c.section(16, y, 'Livros', 'Ver os 9')
    for t, sub, i, ic, st in [('Dom Casmurro', 'Machado de Assis', 5, 'check', 'Concluído'),
                              ('Quincas Borba', 'Machado de Assis', 0, 'bookmark', 'Quero ler'),
                              ('O Alienista', 'Machado de Assis', 7, 'download', 'Baixado'),
                              ('Memórias Póstumas de Brás Cubas', 'Machado de Assis', 2, 'cloudoff', 'Só no servidor')]:
        thumb(c, 16, y, i, 48)
        c.text(78, y + 20, t, 14, TEXT, 'Medium')
        c.text(78, y + 40, sub, 12, MUTED)
        tag(c, 78, y + 63, ic, st)
        c.icon('more', 350, y + 26, 22, MUTED)
        y += 88
    y = c.section(16, y + 8, 'Coleções', None)
    mosaic(c, 16, y, 56, [5, 0, 7, 2])
    c.text(86, y + 24, 'Clássicos brasileiros', 14, TEXT, 'Medium')
    c.text(86, y + 44, '8 livros · 4 de Machado', 12, MUTED)
    c.icon('next', 354, y + 18, 20, MUTED)
    y += 80
    y = c.section(16, y, 'Nas suas anotações', None)
    c.card(16, y, 358, 112, S2)
    c.icon('pencil', 30, y + 14, 18, MUTED)
    c.text(56, y + 28, 'Lápis em Dom Casmurro · cap. 12', 12, MUTED)
    c.para(30, y + 42, 330, 46, 'Comparar este narrador de Machado com o do conto lido na semana passada.', 13, TEXT, leading=19)
    tag(c, 30, y + 98, 'lock', 'Só você vê', size=11)
    y += 128
    h = y + 80
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A10 ----------
def a10(c):
    y = head(c, '', ('heart', 'share', 'more'))
    c.cover(111, y, 168, 252, 3, None, 8)
    c.para(133, y + 26, 130, 60, 'DUNA', 30, '#ffffff', 'Bold')
    y += 284
    c.text(195, y, 'Duna', 26, TEXT, 'SemiBold', align='center')
    c.text(195, y + 26, 'Frank Herbert  ›', 14, TEXT, align='center')
    c.text(195, y + 48, 'Crônicas de Duna · livro 1 de 6  ›', 13, MUTED, align='center')
    y += 68
    c.button(16, y, 136, 'Ler', 'primary', 'book')
    c.button(160, y, 106, 'Ouvir', 'secondary', 'headphones')
    c.button(274, y, 100, 'Baixar', 'secondary', 'download')
    y += 64
    c.card(16, y, 358, 80, S2)
    c.text(30, y + 28, '42% lido', 14, TEXT, 'SemiBold')
    c.text(360, y + 28, 'Cap. 7 · há 1 h', 12, MUTED, align='right')
    c.progress(30, y + 42, 330, 0.42)
    c.text(30, y + 66, 'Cerca de 9 h restantes de leitura', 12, MUTED)
    y += 100

    c.text(16, y + 16, 'Status', 15, TEXT, 'SemiBold')
    y += 28
    for i, (s, ic) in enumerate([('Quero ler', 'bookmark'), ('Lendo', 'book'), ('Concluído', 'check'), ('Abandonado', 'close')]):
        x = 16 + (i % 2) * 183
        yy = y + (i // 2) * 52
        on = s == 'Lendo'
        c.rect(x, yy, 175, 44, S2, 10, ACCENT if on else None, 1.5)
        c.icon(ic, x + 14, yy + 13, 18, ACCENT if on else MUTED)
        c.text(x + 42, yy + 27, s, 13, TEXT, 'SemiBold' if on else 'Regular')
        if on:
            check_badge(c, x + 155, yy + 22, 9)
    y += 120

    y = c.section(16, y, 'Sobre', None)
    c.para(16, y, 358, 70, 'Num planeta deserto que guarda o recurso mais disputado do universo, um jovem herdeiro precisa sobreviver a uma traição.', 13, MUTED, leading=21)
    y += 70
    c.text(16, y + 8, 'Ler mais', 13, TEXT, 'SemiBold')
    y += 30
    for k, v in [('Publicação original', '1965'), ('Idioma', 'Português'), ('Gênero', 'Ficção científica'),
                 ('Arquivo', 'EPUB · 2,4 MB'), ('Adicionado', '12 dez. 2026'), ('Narração local', 'Disponível')]:
        c.text(16, y + 22, k, 13, MUTED)
        c.text(374, y + 22, v, 13, TEXT, align='right')
        c.line(16, y + 36, 374, y + 36)
        y += 36
    y += 24

    y = c.section(16, y, 'Suas anotações', 'Ver no Caderno')
    c.card(16, y, 358, 116, S2)
    for i, (ic, n, lab) in enumerate([('pencil', '14', 'lápis'), ('postit', '5', 'post-its'), ('bookmark', '2', 'marcadores')]):
        cx = 76 + i * 119
        c.icon(ic, cx - 26, y + 16, 20, MUTED)
        c.text(cx + 6, y + 34, n, 20, TEXT, 'SemiBold')
        c.text(cx, y + 58, lab, 12, MUTED, align='center')
    c.line(30, y + 72, 360, y + 72, S3)
    tag(c, 30, y + 98, 'clock', '2 pendentes', TEXT)
    c.icon('lock', 278, y + 87, 13, MUTED, 2)
    c.text(360, y + 98, 'Só você vê', 12, MUTED, align='right')
    y += 140

    y = c.section(16, y, 'Notas públicas de amigos', None)
    for who, ini, i, where, txt in [
            ('Beto', 'B', 6, 'cap. 3', 'Vale reparar em como a água vira moeda e medida de respeito.'),
            ('Lia', 'L', 4, 'cap. 9 · contém spoiler', None)]:
        hh = 104 if txt else 96
        c.card(16, y, 358, hh, S2)
        c.avatar(44, y + 28, 14, ini, i)
        c.text(66, y + 26, who, 13, TEXT, 'SemiBold')
        c.text(66, y + 43, where, 11, MUTED)
        tag(c, 300, y + 28, 'users', 'Amigos', size=11)
        if txt:
            c.para(30, y + 56, 330, 44, txt, 13, TEXT, leading=19)
        else:
            c.rect(30, y + 52, 330, 34, S3, 8)
            c.icon('eye', 130, y + 61, 16, TEXT)
            c.text(154, y + 74, 'Tocar para revelar', 12, TEXT, 'Medium')
        y += hh + 10
    y += 14

    y = c.section(16, y, 'Nesta série', 'Ver série')
    y = grid(c, y, [('Duna', '1 · Lendo', 3, .42, False), ('Messias de Duna', '2 · Quero ler', 1, None, False),
                    ('Filhos de Duna', '3 · Baixado', 7, None, False)])
    h = y + 92
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A11 ----------
def mosaic(c, x, y, s, idx):
    half = (s - 2) / 2
    for n, i in enumerate(idx):
        c.rect(x + (n % 2) * (half + 2), y + (n // 2) * (half + 2), half, half, c.gradient(*COVERS[i]), 3)


def a11(c):
    y = head(c, 'Coleções') + 8
    c.button(16, y, 358, 'Nova coleção', 'secondary', 'plus')
    y += 68
    cols = [('Clássicos brasileiros', '8 livros', 'lock', 'Só você', [5, 0, 7, 2]),
            ('Para pensar melhor', '5 livros', 'lock', 'Só você', [1, 6, 3, 4]),
            ('Clube de janeiro', '3 livros', 'users', 'Com amigos', [0, 4, 6, 1]),
            ('Ficção científica', '17 livros', 'lock', 'Só você', [3, 7, 2, 5]),
            ('Para as férias', '6 livros', 'lock', 'Só você', [6, 1, 5, 0]),
            ('Recomendados da Lia', '4 livros', 'users', 'De Lia', [4, 2, 1, 7])]
    for i, (n, q, ic, vis, idx) in enumerate(cols):
        x = 16 + (i % 2) * 185
        yy = y + (i // 2) * 244
        mosaic(c, x, yy, 173, idx)
        c.text(x, yy + 195, n, 13, TEXT, 'Medium')
        c.text(x, yy + 214, q, 12, MUTED)
        tag(c, x, yy + 232, ic, vis, size=11)
    h = y + 3 * 244 + 88
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A12 ----------
def a12(c):
    y = head(c, '', ('share', 'more'))
    mosaic(c, 115, y, 160, [5, 0, 7, 2])
    y += 192
    c.text(195, y, 'Clássicos brasileiros', 22, TEXT, 'SemiBold', align='center')
    c.text(195, y + 26, '8 livros · 2 concluídos · só você vê', 13, MUTED, align='center')
    y += 46
    c.button(16, y, 175, 'Baixar tudo', 'primary', 'download')
    c.button(199, y, 175, 'Adicionar livros', 'secondary', 'plus')
    y += 68
    for t, a, i, ic, st in [('Dom Casmurro', 'Machado de Assis', 5, 'check', 'Concluído'),
                            ('Vidas Secas', 'Graciliano Ramos', 6, 'bookmark', 'Quero ler'),
                            ('O Alienista', 'Machado de Assis', 7, 'download', 'Baixado'),
                            ('A Hora da Estrela', 'Clarice Lispector', 4, 'bookmark', 'Quero ler'),
                            ('Quincas Borba', 'Machado de Assis', 0, 'bookmark', 'Quero ler'),
                            ('Capitães da Areia', 'Jorge Amado', 2, 'check', 'Concluído'),
                            ('O Cortiço', 'Aluísio Azevedo', 3, 'cloudoff', 'Só no servidor'),
                            ('Quarto de Despejo', 'Carolina Maria de Jesus', 1, 'cloudoff', 'Só no servidor')]:
        thumb(c, 16, y, i, 48)
        c.text(78, y + 20, t, 14, TEXT, 'Medium')
        c.text(78, y + 40, a, 12, MUTED)
        tag(c, 78, y + 63, ic, st)
        c.icon('more', 350, y + 26, 22, MUTED)
        y += 88
    h = y + 84
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A13 ----------
def a13(c):
    y = head(c, '', ('more',))
    c.avatar(195, y + 56, 56, 'MA', 5)
    y += 144
    c.text(195, y, 'Machado de Assis', 24, TEXT, 'SemiBold', align='center')
    c.text(195, y + 26, '9 livros na biblioteca · 2 concluídos', 13, MUTED, align='center')
    c.para(24, y + 42, 342, 66, 'Escritor carioca (1839–1908), autor de romances, contos, crônicas e poemas. Foi o primeiro presidente da Academia Brasileira de Letras.', 13, MUTED, leading=20)
    y += 122
    c.button(16, y, 358, 'Baixar todos', 'secondary', 'download')
    y += 72
    y = c.section(16, y, 'Livros', 'Por publicação')
    y = grid(c, y, [('Ressurreição', '1872', 4, None, False), ('A Mão e a Luva', '1874', 6, None, False),
                    ('Helena', '1876', 1, None, False), ('Iaiá Garcia', '1878', 2, None, False),
                    ('Memórias Póstumas de Brás Cubas', '1881', 3, .3, False), ('O Alienista', '1882', 7, None, True),
                    ('Quincas Borba', '1891', 0, None, False), ('Dom Casmurro', '1899', 5, 1, False),
                    ('Esaú e Jacó', '1904', 6, None, False)])
    h = y + 84
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A14 ----------
def a14(c):
    y = head(c, '', ('more',))
    c.text(16, y + 28, 'Crônicas de Duna', 26, TEXT, 'SemiBold')
    c.text(16, y + 54, 'Frank Herbert  ›', 14, TEXT)
    c.text(16, y + 80, '6 livros · 5 na biblioteca · 0 concluídos', 13, MUTED)
    y += 96
    c.button(16, y, 358, 'Continuar: Duna, cap. 7', 'primary', 'book')
    y += 72
    for n, (t, i, ic, st, p) in enumerate([
            ('Duna', 3, 'book', 'Lendo · 42%', .42),
            ('Messias de Duna', 1, 'bookmark', 'Quero ler', None),
            ('Filhos de Duna', 7, 'download', 'Baixado', None),
            ('Imperador Deus de Duna', 4, 'cloudoff', 'Só no servidor', None),
            ('Hereges de Duna', 0, 'cloudoff', 'Só no servidor', None),
            ('As Herdeiras de Duna', None, 'info', 'Não está na biblioteca', None)]):
        c.text(24, y + 46, str(n + 1), 16, MUTED, 'SemiBold', align='center')
        if i is None:
            c.rect(44, y, 56, 84, None, 4, EDGE, 1)
            c.icon('book', 61, y + 31, 22, MUTED)
        else:
            thumb(c, 44, y, i, 56)
        c.text(114, y + 30, t, 14, TEXT if i is not None else MUTED, 'Medium')
        tag(c, 114, y + 54, ic, st)
        if p:
            c.progress(114, y + 66, 180, p)
        if i is not None:
            c.icon('next', 354, y + 32, 20, MUTED)
        y += 100
    h = y + 84
    if h < 844:
        h = 844
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A15 ----------
def a15(c):
    y = head(c, 'Downloads') + 8
    c.card(16, y, 358, 76, S2)
    c.text(30, y + 28, '1,8 GB usados pelo Mimir', 13, TEXT, 'Medium')
    c.text(360, y + 28, '24 GB livres', 12, MUTED, align='right')
    c.progress(30, y + 42, 330, 0.07, TEXT, 6)
    c.text(30, y + 66, 'Livros 210 MB · narração 1,6 GB', 11, MUTED)
    y += 84
    c.row(16, y, 358, 'Baixar só no Wi-Fi', None, 'wifi', 'on', 52)
    y += 68

    def cancel(y):
        c.rect(264, y, 96, 44, None, 22, EDGE)
        c.icon('close', 276, y + 14, 16, TEXT, 2)
        c.text(298, y + 27, 'Cancelar', 12, TEXT, 'SemiBold')

    y = c.section(16, y, 'Baixando', None)
    c.card(16, y, 358, 132, S2)
    thumb(c, 28, y + 12, 1, 48)
    c.text(90, y + 30, 'Rápido e Devagar', 14, TEXT, 'Medium')
    c.text(90, y + 50, 'Livro e narração', 12, MUTED)
    c.text(90, y + 70, 'Daniel Kahneman', 12, MUTED)
    c.progress(28, y + 98, 222, 0.63)
    c.text(28, y + 120, '63% · 148 de 235 MB', 12, MUTED)
    cancel(y + 80)
    y += 140
    c.card(16, y, 358, 68, S2)
    c.icon('clock', 30, y + 23, 22, MUTED)
    c.text(64, y + 30, 'Sapiens', 14, TEXT, 'Medium')
    c.text(64, y + 50, 'Na fila · 3,1 MB', 12, MUTED)
    cancel(y + 12)
    y += 76
    c.card(16, y, 358, 120, S2, DANGER)
    c.icon('alert', 30, y + 18, 22, DANGER)
    c.text(64, y + 26, 'Vidas Secas', 14, TEXT, 'Medium')
    c.text(64, y + 46, 'Falhou: a conexão caiu aos 40%', 12, MUTED)
    c.button(64, y + 62, 160, 'Tentar de novo', 'outline', 'rotate', h=44)
    c.button(232, y + 62, 128, 'Descartar', 'ghost', h=44)
    y += 140

    y = c.section(16, y, 'Neste aparelho', None)
    for t, s, i in [('Torto Arado', 'Livro e narração · 412 MB', 0), ('Duna', 'Livro e narração · 1,1 GB', 3),
                    ('O Alienista', 'Só o livro · 0,4 MB', 7)]:
        thumb(c, 16, y, i, 44)
        c.text(74, y + 28, t, 14, TEXT, 'Medium')
        c.text(74, y + 48, s, 12, MUTED)
        c.icon('trash', 344, y + 22, 22, MUTED)
        y += 78
    c.icon('info', 16, y + 6, 16, MUTED)
    c.para(40, y + 4, 334, 44, 'Remover um download não apaga seu progresso nem suas anotações.', 12, MUTED, leading=18)
    y += 56
    h = y + 80
    c.bottom_nav(h, 'biblioteca')
    return h


# ---------- A16 ----------
def a16(c):
    y = head(c, 'Importar EPUB') + 8
    c.rect(16, y, 358, 176, S2, RADIUS, EDGE)
    c.icon('upload', 181, y + 16, 28, MUTED)
    c.button(35, y + 58, 320, 'Escolher arquivos', 'primary', 'file', h=44)
    c.button(35, y + 110, 320, 'Escolher uma pasta', 'outline', 'library', h=44)
    c.text(195, y + 170, 'EPUB sem DRM · não precisa de áudio', 11, MUTED, align='center')
    y += 192
    y = c.row(16, y, 358, 'Downloads', 'Pasta do aparelho · 4 EPUBs', 'download')
    y = c.row(16, y, 358, 'Outros lugares', 'Documentos, cartão SD, nuvem', 'drive') + 12
    y = c.section(16, y, '4 arquivos', None)

    def item(y, h, name, stroke=None):
        c.card(16, y, 358, h, S2, stroke)
        c.text(64, y + 28, name, 14, TEXT, 'Medium')

    item(y, 68, 'o-alienista.epub')
    check_badge(c, 40, y + 34, 12)
    c.text(64, y + 50, 'Importado de Downloads · só texto', 12, MUTED)
    c.text(360, y + 40, 'Abrir', 13, ACCENT, 'SemiBold', align='right')
    y += 76
    item(y, 76, 'vidas-secas.epub')
    c.icon('sync', 29, y + 23, 22, TEXT)
    c.text(64, y + 50, 'Lendo capa e metadados…', 12, MUTED)
    c.progress(64, y + 62, 260, 0.6)
    c.icon('close', 340, y + 24, 20, MUTED)
    y += 84
    item(y, 112, 'livro-loja.epub', DANGER)
    c.icon('lock', 29, y + 18, 22, DANGER)
    c.text(64, y + 50, 'Recusado: protegido por DRM', 12, DANGER, 'SemiBold')
    c.para(64, y + 62, 294, 62, 'O Mimir não abre nem remove DRM. Use uma cópia sem proteção. O arquivo original não foi alterado.', 12, MUTED, leading=18)
    y += 120
    item(y, 112, 'notas-antigas.epub', DANGER)
    c.icon('alert', 29, y + 18, 22, DANGER)
    c.text(64, y + 50, 'Recusado: arquivo inválido', 12, DANGER, 'SemiBold')
    c.para(64, y + 62, 294, 42, 'Não é um EPUB válido ou está corrompido. Tente copiá-lo de novo.', 12, MUTED, leading=18)
    y += 128
    c.row(16, y, 358, 'Enviar também ao servidor', 'Opcional, se houver um conectado', 'server', 'off')
    y += 76
    c.button(16, y, 358, 'Concluir')
    return max(844, y + 72)


# ---------- A17 ----------
def a17(c):
    c.status_bar()
    y = c.title(44, 'Biblioteca')
    tag(c, 16, y + 8, 'check', 'Conectado a mimir.casa.lan')
    c.empty(220, 'book', 'Sua biblioteca está vazia',
            'Importe um EPUB deste aparelho ou\ncoloque livros na pasta do servidor.')
    c.button(55, 442, 280, 'Importar EPUB', 'primary', 'upload')
    c.button(55, 502, 280, 'Atualizar do servidor', 'outline', 'sync')
    c.text(195, 586, 'Somente EPUB sem DRM.', 12, MUTED, align='center')
    c.bottom_nav(844, 'biblioteca')
    return 844


# ---------- A18 ----------
def a18(c):
    y = head(c, 'Pastas de livros') + 8
    c.para(16, y, 358, 40, 'O Mimir só lê as pastas que você escolher.', 13, MUTED, leading=19)
    y += 36
    y = c.section(16, y, 'Acompanhadas', None)
    y = c.row(16, y, 358, 'Downloads', '4 livros · importa os novos', 'download', 'on', 68)
    y = c.row(16, y, 358, 'Documentos/Livros', '11 livros · importa os novos', 'library', 'on', 68)
    y = c.row(16, y, 358, 'Cartão SD/ebooks', 'Cartão não encontrado', 'drive', 'off', 68) + 12
    y = c.button(16, y, 358, 'Adicionar pasta', 'secondary', 'plus') + 24
    c.icon('info', 16, y, 18, MUTED)
    c.para(44, y, 330, 80, 'Os arquivos originais não são movidos nem alterados. Desligar uma pasta mantém os livros já importados.', 12, MUTED, leading=18)
    return 844


# ---------- A19 ----------
def a19(c):
    c.status_bar()
    y = c.title(44, 'Biblioteca')
    tag(c, 16, y + 8, 'phone', 'Só neste aparelho · sem servidor')
    y = tabs(c, y + 24, 'Todos')
    y = grid(c, y, [('Vidas Secas', 'Graciliano Ramos', 1, 0.42, False), ('O Alienista', 'Machado de Assis', 7, 0.1, False),
                    ('Iracema', 'José de Alencar', 2, None, False), ('Dom Casmurro', 'Machado de Assis', 4, 1.0, False),
                    ('O Cortiço', 'Aluísio Azevedo', 5, None, False), ('Kindred', 'Octavia E. Butler', 6, None, False)])
    c.button(16, y + 8, 358, 'Importar EPUB', 'primary', 'upload')
    c.button(16, y + 68, 358, 'Pastas de livros', 'outline', 'library')
    h = max(844, y + 68 + 48 + 24 + 64)
    c.bottom_nav(h, 'biblioteca')
    return h


SCREENS = [(n, 390, f) for n, f in [
    ('A01 Primeira execução', a01), ('A02 Conectar ao servidor', a02), ('A02b Falha na conexão', a02b),
    ('A03 Entrar', a03), ('A04 Quem está lendo', a04), ('A05 Início', a05), ('A06 Biblioteca', a06),
    ('A07 Filtros e ordenação', a07), ('A08 Buscar', a08), ('A09 Resultados da busca', a09),
    ('A10 Detalhes do livro', a10), ('A11 Coleções', a11), ('A12 Detalhe da coleção', a12), ('A13 Autor', a13),
    ('A14 Série', a14), ('A15 Downloads', a15), ('A16 Importar EPUB', a16), ('A17 Biblioteca vazia', a17),
    ('A18 Pastas de livros', a18), ('A19 Biblioteca sem servidor', a19)]]
