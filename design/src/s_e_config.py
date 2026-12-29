from ui import *

TITLE = 'E · Configurações, estados, tablet e web'

ICONS.update({
    'phone': 'M7 2h10v20H7z M11 18.5h2',
    'tablet': 'M5 3h14v18H5z M11 17.5h2',
    'monitor': 'M3 4h18v13H3z M8 21h8 M12 17v4',
    'wifioff': 'M3 3l18 18 M2 9c2-2 4-3 6-3.6 M12 5c4 0 7 1.5 10 4 M5.5 12.5c1-1 2.5-1.8 4-2.2 M15 11c1.3.4 2.5 1 3.5 1.8 M9 16c2-1.5 4-1.5 6 0 M12 19.5h.5',
    'drive': 'M4 6h16v12H4z M4 13h16 M7 15.5h.5',
    'copy': 'M9 9h11v11H9z M5 15H4V4h11v1',
    'mic': 'M9 4h6v9H9z M5 11c0 4 3 6 7 6s7-2 7-6 M12 17v4',
    'grid': 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
    'logout': 'M10 4H4v16h6 M14 8l4 4-4 4 M8 12h10',
})


# ---------- helpers ----------
def group(c, y, title, rows, x=16, w=358):
    """Titled card of rows. rows = (title, sub, icon, right[, color]). Returns next y."""
    if title:
        c.text(x, y + 16, title, 13, MUTED, 'SemiBold')
        y += 28
    hs = [60 if r[1] else 52 for r in rows]
    c.card(x, y, w, sum(hs) + 8, S2)
    yy = y + 4
    for i, (r, h) in enumerate(zip(rows, hs)):
        t, sub, ic, right = r[:4]
        color = r[4] if len(r) > 4 else TEXT
        if i:
            c.line(x + 16, yy, x + w - 16, yy, S3)
        yy = c.row(x + 16, yy, w - 32, t, sub, ic, right, h, color)
    return y + sum(hs) + 8 + 20


def back(c, title, actions=()):
    c.status_bar()
    return c.topbar(title, actions=actions) + 8


def banner(c, y, icon, color, title, lines, x=16, w=358, action=None):
    h = 36 + 18 * len(lines) + (62 if action else 0) + 6
    c.card(x, y, w, h, S2, color)
    c.icon(icon, x + 14, y + 14, 22, color)
    c.text(x + 48, y + 30, title, 14, TEXT, 'SemiBold')
    for i, ln in enumerate(lines):
        c.text(x + 48, y + 50 + i * 18, ln, 12, MUTED)
    if action:
        c.button(x + 48, y + h - 54, 170, action, 'outline', 'sync', h=44)
    return y + h


def scrim(c, h=844):
    c.rect(0, 0, c.w, h, '#000000', 0, opacity=65)


def tag(c, x, y, label, icon, color=MUTED):
    c.icon(icon, x, y - 11, 13, color, 2)
    c.text(x + 18, y, label, 12, color, 'Medium')


# ---------- phone ----------
def e01(c):
    y = back(c, 'Configurações')
    c.card(16, y, 358, 76, S2)
    c.avatar(52, y + 38, 22, 'M', 2)
    c.text(86, y + 34, 'Murilo', 16, TEXT, 'SemiBold')
    c.text(86, y + 54, 'mimir.casa.lan · conectado', 12, MUTED)
    c.icon('check', 342, y + 28, 20, ACCENT, 2.4)
    y += 96
    y = group(c, y, 'Conta e dados', [
        ('Servidores', 'Casa e mais 1', 'server', 'next'),
        ('Sincronização', 'Em dia · há 2 min', 'sync', 'next'),
        ('Armazenamento', '1,8 GB usados pelo Mimir', 'drive', 'next'),
        ('Dados que podem sair', 'Só administrador', 'lock', 'next')])
    y = group(c, y, 'Leitura', [
        ('Tema do leitor', None, 'sun', 'Sépia'),
        ('Fonte e tamanho', None, 'type', 'Noto Serif · 17'),
        ('Modo de página', None, 'book', 'Paginado'),
        ('Virar com botões de volume', None, None, 'on'),
        ('Manter a tela ligada', None, None, 'on')])
    y = group(c, y, 'Marcação', [
        ('Post-it de um toque', None, 'postit', 'Retomar'),
        ('Vibrar ao marcar', None, 'pencil', 'on')])
    y = group(c, y, 'Narração', [
        ('Voz', None, 'mic', 'Português (BR)'),
        ('Velocidade', None, 'gauge', '1,0×'),
        ('Destacar o trecho falado', None, 'eye', 'on'),
        ('Gerar o próximo capítulo', 'Antes de você chegar nele', 'headphones', 'on')])
    y = group(c, y, 'Downloads', [
        ('Só no Wi-Fi', 'Livros e áudio narrado', 'download', 'on')])
    y = group(c, y, 'Privacidade', [
        ('Anotações', 'Sempre privadas até você compartilhar', 'lock', None),
        ('Mostrar meu progresso', 'Visível para amigos', 'users', 'off')])
    y = group(c, y, 'Aplicativo', [
        ('Aparência', None, 'moon', 'Escuro'),
        ('Idioma', None, 'globe', 'Português (BR)'),
        ('Diagnóstico', None, 'info', 'next'),
        ('Sobre o Mimir', None, 'book', 'Versão 0.1.0')])
    c.button(16, y, 358, 'Sair da conta', 'outline', 'logout')
    c.text(195, y + 72, 'Seus livros baixados e anotações continuam aqui.', 12, MUTED, align='center')
    c.by_edux(195, y + 92)
    h = y + 72 + 24 + 64 + 24
    c.bottom_nav(h, 'perfil')
    return max(h, 844)


def server_card(c, y, name, url, user, status, icon, color, active, extra):
    h = 172
    c.card(16, y, 358, h, S2, ACCENT if active else None)
    c.icon('server', 32, y + 18, 22, TEXT)
    c.text(66, y + 30, name, 16, TEXT, 'SemiBold')
    c.text(66, y + 49, url, 12, MUTED)
    c.icon('more', 336, y + 20, 22, MUTED, 3)
    tag(c, 32, y + 80, status, icon, color)
    c.text(32, y + 102, user + ' · ' + extra, 12, MUTED)
    if active:
        c.rect(32, y + 116, 326, 44, S3, 22)
        c.icon('check', 143, y + 129, 18, ACCENT, 2.4)
        c.text(169, y + 143, 'Em uso', 14, TEXT, 'SemiBold')
    else:
        c.button(32, y + 116, 326, 'Usar este servidor', 'outline', h=44)
    return y + h + 12


def servers_body(c):
    y = back(c, 'Servidores')
    y = server_card(c, y, 'Casa', 'https://mimir.casa.lan', 'Murilo', 'Conectado', 'check', ACCENT, True, '48 livros')
    y = server_card(c, y, 'Clube do Livro', 'https://clube.exemplo.lan', 'murilo', 'Offline desde ontem', 'cloudoff', WARN, False, '12 livros')
    y += 4
    c.button(16, y, 358, 'Adicionar servidor', 'secondary', 'plus')
    y += 68
    c.para(16, y, 358, 80, 'Cada servidor guarda seus próprios livros, anotações e downloads. Trocar de servidor não apaga nada.', 13, MUTED)


def e02(c):
    servers_body(c)
    c.bottom_nav(844, 'perfil')
    return 844


def e02b(c):
    servers_body(c)
    y = c.sheet(380, 464, 'Remover “Clube do Livro”?')
    banner(c, y, 'alert', WARN, '2 alterações não enviadas', ['1 post-it e 1 marca de lápis só existem', 'neste aparelho.'])
    y += 94
    c.button(16, y, 358, 'Exportar essas anotações', 'primary', 'upload')
    c.button(16, y + 60, 358, 'Remover e apagar deste aparelho', 'danger', 'trash')
    c.button(16, y + 120, 358, 'Cancelar', 'ghost')
    c.para(16, y + 180, 358, 44, 'Os downloads deste servidor também serão apagados. O que já está no servidor continua lá.', 12, MUTED)
    return 844


def device_row(c, y, icon, name, sub, this=False):
    c.card(16, y, 358, 72, S2)
    c.icon(icon, 30, y + 24, 24, TEXT)
    c.text(68, y + 32, name, 14, TEXT, 'Medium')
    c.text(68, y + 52, sub, 12, MUTED)
    if this:
        c.text(358, y + 41, 'Este aparelho', 12, ACCENT, 'SemiBold', align='right')
    else:
        c.rect(280, y + 14, 82, 44, None, 22, DANGER)
        c.text(321, y + 41, 'Revogar', 13, DANGER, 'SemiBold', align='center')
    return y + 80


def sync_body(c):
    y = back(c, 'Sincronização')
    c.card(16, y, 358, 148, S2)
    c.icon('clock', 32, y + 20, 26, WARN)
    c.text(70, y + 32, '3 alterações na fila', 17, TEXT, 'SemiBold')
    c.text(70, y + 52, 'Última sincronização: hoje, 09:12', 12, MUTED)
    c.button(32, y + 84, 326, 'Sincronizar agora', 'primary', 'sync')
    y += 168
    y = c.section(16, y, 'Aguardando envio', None)
    y = group(c, y, None, [
        ('Post-it “Pesquisar”', 'Rápido e Devagar · 09:31', 'postit', 'clock'),
        ('Marca de lápis', 'Torto Arado · 09:28', 'pencil', 'clock'),
        ('Posição de leitura: 42%', 'Torto Arado · 09:40', 'bookmark', 'clock')])
    y = c.section(16, y - 4, 'Dispositivos', None)
    y = device_row(c, y, 'phone', 'Galaxy S8', 'Ativo agora', True)
    y = device_row(c, y, 'tablet', 'Tablet da sala', 'Visto ontem, 22:05')
    y = device_row(c, y, 'monitor', 'Firefox no Linux', 'Visto há 12 dias')
    return y


def e03(c):
    y = sync_body(c)
    c.para(16, y + 4, 358, 60, 'Revogar encerra o acesso do dispositivo à sua conta. Você pode entrar nele de novo com sua senha.', 12, MUTED)
    h = y + 60 + 80
    c.bottom_nav(h, 'perfil')
    return max(h, 844)


def e03b(c):
    sync_body(c)
    c.bottom_nav(844, 'perfil')
    y = c.sheet(488, 356, 'Revogar “Tablet da sala”?')
    c.para(20, y, 350, 90, 'O tablet precisará entrar novamente. O que ele ainda não enviou fica guardado nele e sobe no próximo login.', 14, MUTED)
    c.button(16, y + 104, 358, 'Revogar acesso', 'danger', 'lock')
    c.button(16, y + 164, 358, 'Cancelar', 'ghost')
    return 844


def e04(c):
    y = back(c, 'Armazenamento')
    c.card(16, y, 358, 184, S2)
    c.text(32, y + 40, '1,8 GB', 28, TEXT, 'SemiBold')
    c.text(32, y + 62, 'usados pelo Mimir · 11,4 GB livres', 12, MUTED)
    parts = [(206, ACCENT, 'Áudio narrado', '1,3 GB'), (68, BRAND, 'Livros e capas', '420 MB'), (16, TEXT, 'Anotações e índice', '80 MB')]
    x = 32
    for w, col, _, _ in parts:
        c.rect(x, y + 78, w, 10, col, 3)
        x += w + 3
    c.rect(x, y + 78, 358 - 16 - x, 10, S3, 3)
    for i, (_, col, lab, val) in enumerate(parts):
        yy = y + 114 + i * 24
        c.rect(32, yy - 9, 10, 10, col, 2)
        c.text(50, yy, f'{i + 1}. {lab}', 13, TEXT)
        c.text(358, yy, val, 13, MUTED, align='right')
    y += 204
    y = c.section(16, y, 'Baixados', 'Maiores primeiro')
    books = [('Rápido e Devagar', 'Texto e áudio · 712 MB', 1), ('Torto Arado', 'Texto e áudio · 486 MB', 0),
             ('Duna', 'Texto e áudio · 402 MB', 3), ('Vidas Secas', 'Só texto · 3 MB', 2),
             ('Memórias Póstumas de Brás Cubas', 'Só texto · 2 MB', 5)]
    for t, s, i in books:
        c.cover(16, y + 8, 34, 50, i)
        c.text(64, y + 29, t, 14, TEXT, 'Medium')
        c.text(64, y + 49, s, 12, MUTED)
        c.icon('trash', 344, y + 22, 22, MUTED)
        y += 68
    y += 8
    c.button(16, y, 358, 'Apagar áudio de livros terminados', 'secondary', 'headphones')
    y += 64
    c.icon('lock', 16, y, 16, MUTED, 2)
    c.text(40, y + 13, 'Apagar downloads nunca apaga suas anotações.', 12, MUTED)
    h = y + 40 + 64
    c.bottom_nav(h, 'perfil')
    return max(h, 844)


def e05(c):
    y = back(c, 'Diagnóstico')
    y = group(c, y, 'Conexão', [
        ('Servidor', 'mimir.casa.lan · responde em 18 ms', 'server', 'OK'),
        ('Certificado', 'Válido até 14/03/2027', 'lock', 'OK'),
        ('Versões', 'App 0.1.0 · servidor 0.1.0', 'info', 'OK')])
    y = group(c, y, 'Neste aparelho', [
        ('Banco local', 'Íntegro · 1.284 anotações', 'drive', 'OK'),
        ('Fila de envio', '3 alterações aguardando', 'clock', 'Ver'),
        ('Voz de narração', 'Português (BR) · instalada', 'mic', 'OK')])
    y = group(c, y, 'Último problema', [
        ('Tempo esgotado ao sincronizar', 'Ontem, 23:14 · resolvido sozinho', 'alert', None)])
    c.button(16, y, 358, 'Testar de novo', 'primary', 'sync')
    c.button(16, y + 60, 358, 'Copiar relatório', 'secondary', 'copy')
    c.para(16, y + 122, 358, 44, 'O relatório não inclui senhas, texto dos livros nem o conteúdo das suas anotações.', 12, MUTED)
    h = y + 122 + 44 + 80
    c.bottom_nav(h, 'perfil')
    return max(h, 844)


def shelf(c, y, items, dim=()):
    for n, (t, a, i, state, ic) in enumerate(items):
        x = 16 + n * 122
        c.cover(x, y, 110, 165, i, t)
        if n in dim:
            c.rect(x, y, 110, 165, '#000000', 6, opacity=60)
            c.icon('cloudoff', x + 41, y + 68, 28, TEXT)
        c.text(x, y + 184, a, 12, TEXT, 'Medium')
        tag(c, x, y + 204, state, ic)
    return y + 216


def e06(c):
    c.status_bar()
    y = c.title(48, 'Início')
    y = banner(c, y, 'server', WARN, 'Servidor offline', ['Não alcançamos mimir.casa.lan.', 'Seus livros baixados continuam funcionando.'], action='Tentar de novo') + 20
    y = c.section(16, y, 'Continuar lendo', None)
    c.card(16, y, 358, 112, S2)
    c.cover(28, y + 12, 58, 88, 0)
    c.text(100, y + 34, 'Torto Arado', 15, TEXT, 'SemiBold')
    c.text(100, y + 54, 'Itamar Vieira Junior', 12, MUTED)
    c.progress(100, y + 68, 258, 0.42)
    tag(c, 100, y + 94, '42% · baixado', 'download', ACCENT)
    y += 132
    y = c.section(16, y, 'Sua estante', None)
    shelf(c, y, [('Duna', 'Duna', 3, 'Baixado', 'download'), ('Vidas Secas', 'Vidas Secas', 2, 'Baixado', 'download'),
                 ('Dom Casmurro', 'Dom Casmurro', 4, 'No servidor', 'cloudoff')], dim=(2,))
    c.mini_player(708)
    c.bottom_nav(844, 'inicio')
    return 844


def e07(c):
    c.status_bar()
    y = c.title(48, 'Biblioteca')
    y = banner(c, y, 'wifioff', WARN, 'Sem internet', ['Ler, ouvir e marcar funcionam normalmente.', 'Enviamos tudo quando a conexão voltar.']) + 16
    x = c.chip(16, y, 'Baixados', True, 'check', h=44) + 8
    x = c.chip(x, y, 'Todos', h=44) + 8
    y += 60
    c.text(16, y + 12, '4 livros disponíveis offline', 13, MUTED)
    y += 28
    books = [('Torto Arado', 'Itamar Vieira Junior', 0, .42), ('Rápido e Devagar', 'Daniel Kahneman', 1, .18),
             ('Duna', 'Frank Herbert', 3, .77), ('Vidas Secas', 'Graciliano Ramos', 2, 1.0)]
    for n, (t, a, i, p) in enumerate(books):
        col, row = n % 2, n // 2
        bx, by = 16 + col * 184, y + row * 246
        c.cover(bx, by, 174, 180, i, t)
        c.progress(bx, by + 188, 174, p)
        c.text(bx, by + 212, t, 13, TEXT, 'Medium')
        c.text(bx, by + 230, a, 12, MUTED)
    c.bottom_nav(844, 'biblioteca')
    return 844


def e08(c):
    c.status_bar()
    c.logo_mark(171, 56, 48)
    c.text(195, 146, 'Sua sessão expirou', 22, TEXT, 'SemiBold', align='center')
    c.text(195, 172, 'Entre de novo para voltar a sincronizar.', 13, MUTED, align='center')
    y = banner(c, 198, 'check', ACCENT, 'Nada foi perdido', ['Seus downloads e 3 alterações ainda não', 'enviadas estão guardados neste aparelho.']) + 24
    y = c.field(16, y, 358, 'Servidor', 'mimir.casa.lan', 'server')
    y = c.field(16, y, 358, 'Usuário', 'Murilo', 'user')
    y = c.field(16, y, 358, 'Senha', '', 'lock', hint='Digite sua senha')
    y += 8
    c.button(16, y, 358, 'Entrar e sincronizar')
    c.button(16, y + 60, 358, 'Continuar lendo offline', 'outline', 'book')
    return 844


def e09(c):
    c.status_bar()
    y = c.topbar('Duna')
    c.cover(115, y + 16, 160, 240, 3, 'Duna')
    c.text(195, y + 290, 'Duna', 20, TEXT, 'SemiBold', align='center')
    c.text(195, y + 312, 'Frank Herbert', 13, MUTED, align='center')
    y = c.sheet(360, 484, 'Não há espaço suficiente')
    c.icon('alert', 342, 388, 24, WARN)
    c.text(20, y + 4, 'O download com áudio pede 402 MB.', 14, TEXT)
    c.text(20, y + 26, 'Há 120 MB livres no aparelho.', 14, TEXT)
    c.progress(20, y + 44, 350, 0.97, WARN, 8)
    c.text(20, y + 72, 'Nada foi apagado. Suas anotações continuam salvas.', 12, MUTED)
    y += 92
    c.button(16, y, 358, 'Baixar só o texto (3 MB)', 'primary', 'download')
    c.button(16, y + 60, 358, 'Liberar 640 MB de áudio já ouvido', 'secondary', 'trash')
    c.button(16, y + 120, 358, 'Gerenciar armazenamento', 'outline', 'drive')
    c.button(16, y + 180, 358, 'Cancelar', 'ghost')
    return 844


def e10(c):
    c.status_bar()
    y = c.title(48, 'Início')
    c.card(16, y, 358, 60, S2)
    c.icon('sync', 30, y + 14, 22, ACCENT, 2.2)
    c.text(64, y + 27, 'Sincronizando 7 de 12', 13, TEXT, 'SemiBold')
    c.text(358, y + 27, 'Pode continuar lendo', 12, MUTED, align='right')
    c.progress(64, y + 40, 294, 7 / 12)
    y += 80
    y = c.section(16, y, 'Continuar lendo')
    c.card(16, y, 358, 120, S2)
    c.cover(28, y + 12, 64, 96, 0, 'Torto Arado')
    c.text(108, y + 34, 'Torto Arado', 15, TEXT, 'SemiBold')
    c.text(108, y + 54, 'Itamar Vieira Junior', 12, MUTED)
    c.progress(108, y + 70, 250, 0.42)
    c.text(108, y + 98, '42% · 8 min no capítulo', 12, MUTED)
    y += 140
    y = c.section(16, y, 'Post-its pendentes')
    for cat, t, s in [('retomar', 'Voltar ao começo do capítulo', 'Torto Arado · cap. 3'),
                      ('pesquisar', 'Procurar sobre o viés de ancoragem', 'Rápido e Devagar · cap. 11')]:
        fill, _, ic, label = POSTIT[cat]
        c.card(16, y, 358, 76, fill)
        c.icon(ic, 30, y + 14, 18, TEXT)
        c.text(56, y + 28, label, 12, TEXT, 'SemiBold')
        c.text(30, y + 50, t, 14, TEXT)
        c.text(30, y + 68, s, 11, '#d0d0d0')
        y += 84
    y += 8
    y = c.section(16, y, 'Adicionados recentemente')
    for i, t in enumerate(['Duna', 'Vidas Secas', 'Dom Casmurro']):
        c.book(16 + i * 122, y, 110, i + 2, t, ['Frank Herbert', 'Graciliano Ramos', 'Machado de Assis'][i])
    h = y + 207 + 16 + 72 + 64
    c.mini_player(h - 136)
    c.bottom_nav(h, 'inicio')
    return max(h, 844)


# ---------- tablet (content x=256..1248) ----------
X, W = 264, 984


def rail_long(c, h, key):
    if h > 800:
        c.rect(0, 0, c.w, h, BG)
    c.side_rail(800, key)
    if h > 800:
        c.rect(0, 800, 240, h - 800, BG)
        c.rect(240, 8, c.w - 248, h - 16, S1, RADIUS)


def search_box(c, x, y, w, hint):
    c.rect(x, y, w, 44, S2, 22)
    c.icon('search', x + 14, y + 12, 20, MUTED)
    c.text(x + 44, y + 27, hint, 14, MUTED)


def postit(c, x, y, w, cat, text, sub):
    fill, _, ic, label = POSTIT[cat]
    c.card(x, y, w, 80, fill)
    c.icon(ic, x + 14, y + 12, 18, TEXT)
    c.text(x + 40, y + 26, label, 12, TEXT, 'SemiBold')
    c.text(x + 14, y + 50, text, 13, TEXT)
    c.text(x + 14, y + 69, sub, 11, '#d0d0d0')


def e11(c):
    c.side_rail(800, 'inicio')
    c.title(24, 'Início', x=X)
    search_box(c, X + W - 340, 28, 340, 'Buscar livros e anotações')
    y = c.section(X, 92, 'Continuar lendo', None, 612)
    c.card(X, y, 612, 232, S2)
    c.cover(X + 20, y + 20, 128, 192, 0, 'Torto Arado')
    tx = X + 176
    c.text(tx, y + 46, 'Torto Arado', 22, TEXT, 'SemiBold')
    c.text(tx, y + 70, 'Itamar Vieira Junior', 13, MUTED)
    c.text(tx, y + 104, 'Capítulo 3 · 8 min restantes', 13, TEXT)
    c.progress(tx, y + 118, 412, 0.42)
    c.text(tx, y + 144, '42% do livro', 12, MUTED)
    c.button(tx, y + 164, 200, 'Continuar lendo', icon='book')
    c.button(tx + 212, y + 164, 140, 'Ouvir', 'outline', 'headphones')
    px = X + 636
    py = c.section(px, 92, 'Post-its pendentes', 'Ver tudo', 348)
    postit(c, px, py, 348, 'retomar', 'Voltar ao começo do capítulo', 'Torto Arado · cap. 3')
    postit(c, px, py + 88, 348, 'conversar', 'Comentar esta ideia com a Lia', 'Duna · cap. 7')
    postit(c, px, py + 176, 348, 'pesquisar', 'Procurar sobre o viés de ancoragem', 'Rápido e Devagar · cap. 11')
    y = c.section(X, 398, 'Adicionados recentemente', 'Ver tudo', W)
    for i, (t, a) in enumerate([('Duna', 'Frank Herbert'), ('Vidas Secas', 'Graciliano Ramos'), ('Dom Casmurro', 'Machado de Assis'),
                                ('A Hora da Estrela', 'Clarice Lispector'), ('Sapiens', 'Yuval Noah Harari'), ('Ensaio sobre a Cegueira', 'José Saramago')]):
        c.book(X + i * 166, y, 154, i + 2, t, a)
    c.mini_player(720, X, W)
    return 800


LIB = [('Torto Arado', 'Itamar Vieira Junior', .42), ('Rápido e Devagar', 'Daniel Kahneman', .18), ('Vidas Secas', 'Graciliano Ramos', 1),
       ('Duna', 'Frank Herbert', .77), ('Dom Casmurro', 'Machado de Assis', 0), ('A Hora da Estrela', 'Clarice Lispector', 1),
       ('Sapiens', 'Yuval Noah Harari', .05), ('Ensaio sobre a Cegueira', 'José Saramago', 0), ('Grande Sertão: Veredas', 'João Guimarães Rosa', .3),
       ('Quarto de Despejo', 'Carolina Maria de Jesus', 1), ('Capitães da Areia', 'Jorge Amado', 0), ('O Cortiço', 'Aluísio Azevedo', 0),
       ('1984', 'George Orwell', 1), ('Fahrenheit 451', 'Ray Bradbury', 0), ('O Hobbit', 'J. R. R. Tolkien', .6),
       ('Frankenstein', 'Mary Shelley', 0), ('Iracema', 'José de Alencar', 0), ('Orgulho e Preconceito', 'Jane Austen', 1)]


def e12(c):
    rows = (len(LIB) + 5) // 6
    h = 220 + rows * 306 + 40
    rail_long(c, h, 'biblioteca')
    c.title(24, 'Biblioteca', x=X)
    search_box(c, X + W - 340, 28, 340, 'Buscar na biblioteca')
    x = X
    for lab, on in [('Todos', True), ('Lendo', False), ('Não iniciados', False), ('Terminados', False), ('Baixados', False)]:
        x = c.chip(x, 96, lab, on, 'check' if on else None, h=44) + 8
    c.icon('filter', X + W - 150, 108, 20, TEXT)
    c.text(X + W, 123, 'Recentes primeiro', 13, TEXT, align='right')
    c.text(X, 176, '48 livros', 13, MUTED)
    y = 192
    for n, (t, a, p) in enumerate(LIB):
        bx, by = X + (n % 6) * 166, y + (n // 6) * 306
        c.cover(bx, by, 154, 231, n, t)
        if p:
            c.progress(bx, by + 238, 154, p)
        c.text(bx, by + 260, t, 13, TEXT, 'Medium')
        c.text(bx, by + 278, a, 12, MUTED)
        c.text(bx, by + 295, 'Terminado' if p == 1 else f'{round(p * 100)}% lido' if p else 'Não iniciado', 11, MUTED)
    c.text(X + W / 2, h - 30, 'Role para carregar mais livros', 12, MUTED, align='center')
    return h


def e13(c):
    c.side_rail(800, 'biblioteca')
    c.icon('back', X, 30, 24, TEXT)
    c.text(X + 36, 48, 'Biblioteca', 14, MUTED, 'Medium')
    c.icon('share', X + W - 62, 30, 22, TEXT)
    c.icon('more', X + W - 22, 30, 22, TEXT, 3)
    c.cover(X, 84, 220, 330, 0, 'Torto Arado')
    c.button(X, 434, 220, 'Continuar lendo', icon='book')
    c.button(X, 492, 220, 'Ouvir', 'secondary', 'headphones')
    c.button(X, 550, 220, 'Remover download', 'outline', 'trash')
    tag(c, X + 40, 628, 'Baixado · 486 MB', 'download', ACCENT)
    tx = X + 252
    c.text(tx, 114, 'Torto Arado', 30, TEXT, 'SemiBold')
    c.text(tx, 140, 'Itamar Vieira Junior', 15, MUTED)
    c.text(tx, 174, 'Romance · Português · 2019', 13, MUTED)
    c.progress(tx, 196, 380, 0.42)
    c.text(tx, 222, '42% · cerca de 4 h 10 min restantes', 13, TEXT)
    c.text(tx, 266, 'Sobre o livro', 17, TEXT, 'SemiBold')
    c.para(tx, 280, 380, 130, 'Texto de exemplo para a sinopse: uma história de família, terra e memória, contada por vozes que se alternam ao longo dos anos.', 14, MUTED)
    c.text(tx, 420, 'Suas anotações', 17, TEXT, 'SemiBold')
    c.icon('lock', tx + 346, 406, 14, MUTED, 2)
    c.text(tx + 380, 418, '', 12, MUTED)
    for i, (ic, num, lab) in enumerate([('pencil', '23', 'marcas de lápis'), ('postit', '4', 'post-its pendentes')]):
        cx = tx + i * 196
        c.card(cx, 434, 184, 76, S2)
        c.icon(ic, cx + 16, 450, 20, TEXT)
        c.text(cx + 44, 468, num, 20, TEXT, 'SemiBold')
        c.text(cx + 16, 494, lab, 12, MUTED)
    postit(c, tx, 524, 380, 'retomar', 'Voltar ao começo do capítulo', 'Capítulo 3')
    c.text(tx, 634, 'Anotações são privadas.', 12, MUTED)
    rx = X + 656
    c.card(rx, 84, 328, 676, S2)
    c.text(rx + 20, 118, 'Capítulos', 17, TEXT, 'SemiBold')
    y = 134
    for i in range(1, 11):
        cur = i == 3
        if cur:
            c.rect(rx + 8, y + 4, 312, 52, S3, 8)
        c.text(rx + 20, y + 35, f'Capítulo {i}', 14, ACCENT if cur else TEXT, 'SemiBold' if cur else 'Regular')
        if i < 3:
            c.text(rx + 282, y + 35, 'Lido', 12, MUTED, align='right')
            c.icon('check', rx + 292, y + 20, 18, MUTED, 2)
        elif cur:
            c.text(rx + 282, y + 35, 'Lendo agora', 12, TEXT, align='right')
            c.icon('book', rx + 292, y + 20, 18, ACCENT, 2)
        y += 60
    return 800


def e14(c):
    c.side_rail(800, 'caderno')
    c.title(24, 'Caderno', x=X)
    search_box(c, X, 84, 400, 'Buscar nas anotações')
    x = c.chip(X, 140, 'Tudo', True, h=44) + 8
    x = c.chip(x, 140, 'Lápis', False, 'pencil', h=44) + 8
    x = c.chip(x, 140, 'Post-its', False, 'postit', h=44) + 8
    c.chip(x, 140, 'Notas', False, 'comment', h=44)
    items = [('pencil', 'Lápis', 'Torto Arado · cap. 3', 'Trecho de exemplo sobre a casa e a terra', 'Hoje, 09:28'),
             ('rotate', 'Retomar', 'Torto Arado · cap. 3', 'Voltar ao começo do capítulo', 'Hoje, 09:15'),
             ('search', 'Pesquisar', 'Rápido e Devagar · cap. 11', 'Procurar sobre o viés de ancoragem', 'Ontem'),
             ('chat', 'Conversar', 'Duna · cap. 7', 'Comentar esta ideia com a Lia', '22 dez'),
             ('bulb', 'Ideia', 'Vidas Secas · cap. 2', 'Usar esta imagem num texto meu', '18 dez'),
             ('pencil', 'Lápis', 'Duna · cap. 5', 'Outro trecho de exemplo marcado', '15 dez')]
    y = 200
    for n, (ic, kind, book, txt, when) in enumerate(items):
        c.card(X, y, 400, 88, S3 if n == 0 else S2, ACCENT if n == 0 else None)
        c.icon(ic, X + 14, y + 13, 18, TEXT)
        c.text(X + 40, y + 27, kind, 12, TEXT, 'SemiBold')
        c.text(X + 386, y + 27, when, 11, MUTED, align='right')
        c.text(X + 14, y + 52, txt, 13, TEXT)
        c.text(X + 14, y + 73, book, 11, MUTED)
        y += 96
    dx, dw = X + 424, W - 424
    c.card(dx, 24, dw, 752, S2)
    c.cover(dx + 24, 48, 44, 66, 0)
    c.text(dx + 84, 74, 'Torto Arado', 18, TEXT, 'SemiBold')
    c.text(dx + 84, 98, 'Capítulo 3 · marcado hoje, 09:28', 12, MUTED)
    tag(c, dx + dw - 92, 74, 'Privado', 'lock')
    c.text(dx + 24, 158, 'Trecho marcado', 13, MUTED, 'SemiBold')
    c.para(dx + 24, 174, dw - 48, 70, 'Parágrafo de exemplo escrito para o protótipo, sem texto do livro. A manhã chegava devagar sobre o terreiro.', 18, TEXT, font=SERIF, leading=30)
    c.line(dx + 24, 205, dx + 450, 205, EDGE, 2)
    c.para(dx + 24, 252, dw - 48, 70, 'Um segundo período ajuda a mostrar o contexto ao redor da marca, como na página do leitor.', 18, MUTED, font=SERIF, leading=30)
    c.line(dx + 24, 344, dx + dw - 24, 344, S3)
    c.text(dx + 24, 376, 'Sua nota', 13, MUTED, 'SemiBold')
    c.rect(dx + 24, 390, dw - 48, 110, S1, 10, '#3a3a3a')
    c.para(dx + 40, 406, dw - 80, 70, 'Reparar como a narradora apresenta a casa. Comparar com o capítulo 1.', 14, TEXT)
    c.text(dx + 24, 536, 'Post-its neste trecho', 13, MUTED, 'SemiBold')
    postit(c, dx + 24, 550, dw - 48, 'retomar', 'Voltar ao começo do capítulo', 'Pendente')
    c.button(dx + 24, 704, 180, 'Abrir no livro', icon='book')
    c.button(dx + 216, 704, 150, 'Compartilhar', 'outline', 'share')
    c.button(dx + dw - 144, 704, 120, 'Excluir', 'danger', 'trash')
    return 800


def e15(c):
    rail_long(c, 860, 'perfil')
    c.avatar(X + 36, 64, 34, 'M', 2)
    c.text(X + 88, 58, 'Murilo', 26, TEXT, 'SemiBold')
    c.text(X + 88, 82, 'mimir.casa.lan · lendo desde março de 2026', 13, MUTED)
    c.button(X + W - 190, 40, 190, 'Configurações', 'outline', 'settings')
    stats = [('flame', '12 dias', 'sequência atual'), ('clock', '146 h', 'de leitura em 2026'),
             ('book', '17', 'livros terminados'), ('pencil', '1.284', 'anotações')]
    for i, (ic, v, lab) in enumerate(stats):
        x = X + i * 249
        c.card(x, 124, 237, 96, S2)
        c.icon(ic, x + 18, 144, 22, TEXT)
        c.text(x + 52, 165, v, 24, TEXT, 'SemiBold')
        c.text(x + 18, 200, lab, 12, MUTED)
    c.card(X, 240, W, 256, S2)
    c.text(X + 20, 274, 'Dias de leitura em 2026', 17, TEXT, 'SemiBold')
    c.text(X + W - 20, 274, '214 dias lidos · média de 41 min por dia', 13, MUTED, align='right')
    for i, m in enumerate(['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']):
        c.text(X + 60 + i * 74.5, 304, m, 11, MUTED)
    for i, d in enumerate(['seg', 'qua', 'sex']):
        c.text(X + 20, 325 + i * 34, d, 11, MUTED)
    shades = [S3, '#14532d', '#15803d', '#1ed760', '#a7f3c0']
    for wk in range(52):
        for d in range(7):
            v = (wk * 37 + d * 17 + wk * d * 5) % 11
            lv = 0 if (wk < 9 or v < 4) else min(4, (v - 3) // 2 + 1)
            c.rect(X + 60 + wk * 17.2, 314 + d * 17, 13, 13, shades[lv], 3)
    c.text(X + 20, 472, 'Toque num dia para ver os minutos.', 12, MUTED)
    lx = X + W - 204
    c.text(lx, 472, 'menos', 11, MUTED, align='right')
    for i, s in enumerate(shades):
        c.rect(lx + 8 + i * 30, 462, 13, 13, s, 3)
    c.text(lx + 160, 472, 'mais', 11, MUTED)
    for i, lab in enumerate(['0', '15', '30', '60', '+']):
        c.text(lx + 14.5 + i * 30, 489, lab, 9, MUTED, align='center')
    y = c.section(X, 516, 'Meta de 2026', 'Editar', 480)
    c.card(X, y, 480, 132, S2)
    c.icon('target', X + 20, y + 20, 24, ACCENT)
    c.text(X + 56, y + 39, '17 de 20 livros', 18, TEXT, 'SemiBold')
    c.progress(X + 20, y + 68, 440, 17 / 20, h=8)
    c.text(X + 20, y + 108, 'Faltam 3 livros.', 13, MUTED)
    fx = X + 504
    y = c.section(fx, 516, 'Amigos', 'Ver tudo', 480)
    c.card(fx, y, 480, 132, S2)
    for i, (n, s, ini) in enumerate([('Lia', 'Terminou Duna', 'L'), ('Caio', 'Lendo Sapiens', 'C')]):
        c.avatar(fx + 36, y + 36 + i * 58, 20, ini, i + 4)
        c.text(fx + 68, y + 32 + i * 58, n, 14, TEXT, 'Medium')
        c.text(fx + 68, y + 51 + i * 58, s, 12, MUTED)
    y = c.section(X, 700, 'Terminados recentemente', 'Ver tudo', W)
    for i, t in enumerate(['Vidas Secas', 'A Hora da Estrela', '1984', 'Quarto de Despejo']):
        c.cover(X + i * 249, y, 48, 72, i + 2)
        c.text(X + i * 249 + 60, y + 32, t, 13, TEXT, 'Medium')
        c.text(X + i * 249 + 60, y + 52, 'Terminado', 12, MUTED)
    return 860


# ---------- web 1440x900 ----------
def web_shell(c, key):
    c.side_rail(804, key)
    c.rect(0, 804, 1440, 96, BG)
    c.line(8, 804, 1432, 804)
    c.cover(20, 830, 44, 56, 0)
    c.text(76, 852, 'Torto Arado', 13, TEXT, 'Medium')
    c.text(76, 871, 'Capítulo 3 · narração local', 12, MUTED)
    c.icon('bookmark', 280, 846, 20, TEXT)
    c.icon('skipb', 648, 827, 22, TEXT)
    c.circle(720, 838, 22, ACCENT)
    c.icon('pause', 710, 828, 20, ON_ACCENT, 2.4)
    c.icon('skipf', 770, 827, 22, TEXT)
    c.text(490, 880, '6:12', 12, MUTED, align='right')
    c.slider(502, 876, 436, 0.35)
    c.text(950, 880, '17:40', 12, MUTED)
    c.icon('gauge', 1210, 842, 20, TEXT)
    c.text(1238, 857, '1,0×', 13, TEXT)
    c.icon('moon', 1296, 842, 20, TEXT)
    c.icon('list', 1346, 842, 20, TEXT)
    c.icon('pencil', 1396, 842, 20, TEXT)


def web_top(c, hint):
    search_box(c, 256, 20, 448, hint)
    c.text(674, 47, '/', 13, MUTED, align='center')
    c.rect(662, 31, 24, 22, None, 5, EDGE)
    tag(c, 1268, 47, 'Sincronizado', 'check', ACCENT)
    c.avatar(1404, 42, 18, 'M', 2)


def e16(c):
    web_shell(c, 'inicio')
    web_top(c, 'O que você quer ler?')
    c.title(80, 'Início', x=264)
    y = c.section(264, 148, 'Continuar lendo', 'Ver tudo', 744)
    books = [('Torto Arado', 'Cap. 3 · 42%', .42, 0), ('Rápido e Devagar', 'Cap. 11 · 18%', .18, 1)]
    for i, (t, s, p, ci) in enumerate(books):
        x = 264 + i * 378
        c.card(x, y, 366, 164, S2)
        c.cover(x + 16, y + 16, 88, 132, ci, t)
        c.text(x + 120, y + 42, t, 16, TEXT, 'SemiBold')
        c.text(x + 120, y + 64, s, 12, MUTED)
        c.progress(x + 120, y + 78, 226, p)
        c.button(x + 120, y + 100, 140, 'Continuar', icon='book', h=44)
    py = c.section(1036, 148, 'Post-its pendentes', 'Ver tudo', 376)
    postit(c, 1036, py, 376, 'retomar', 'Voltar ao começo do capítulo', 'Torto Arado · cap. 3')
    postit(c, 1036, py + 88, 376, 'conversar', 'Comentar esta ideia com a Lia', 'Duna · cap. 7')
    y = c.section(264, 388, 'Adicionados recentemente', 'Ver tudo', 1148)
    for i, (t, a) in enumerate([('Duna', 'Frank Herbert'), ('Vidas Secas', 'Graciliano Ramos'), ('Dom Casmurro', 'Machado de Assis'),
                                ('A Hora da Estrela', 'Clarice Lispector'), ('Sapiens', 'Yuval Noah Harari'),
                                ('O Hobbit', 'J. R. R. Tolkien'), ('Iracema', 'José de Alencar')]):
        c.book(264 + i * 165, y, 153, i + 2, t, a)
    c.text(264, 740, '214 dias de leitura em 2026 · sequência de 12 dias', 13, MUTED)
    return 900


def e17(c):
    web_shell(c, 'biblioteca')
    web_top(c, 'Buscar na biblioteca')
    c.title(72, 'Biblioteca', x=264)
    x = 264
    for lab, on in [('Todos', True), ('Lendo', False), ('Não iniciados', False), ('Terminados', False), ('Baixados', False)]:
        x = c.chip(x, 136, lab, on, 'check' if on else None, h=44) + 8
    c.rect(1196, 136, 216, 44, S2, 22)
    c.icon('grid', 1218, 149, 18, MUTED)
    c.text(1244, 163, 'Grade', 13, MUTED)
    c.rect(1304, 140, 104, 36, S3, 18)
    c.icon('list', 1318, 149, 18, TEXT)
    c.text(1344, 163, 'Tabela', 13, TEXT, 'SemiBold')
    cols = [(272, 'Título'), (624, 'Autor'), (848, 'Progresso'), (1056, 'Anotações'), (1160, 'Disponibilidade'), (1308, 'Adicionado')]
    for cx, lab in cols:
        c.text(cx, 212, lab, 12, MUTED, 'SemiBold')
    c.icon('down', 1384, 201, 14, MUTED, 2)
    c.line(264, 224, 1412, 224, S3)
    notes = [27, 41, 12, 33, 0, 9, 2, 0, 15, 8, 0]
    dates = ['26 dez', '21 dez', '18 dez', '14 dez', '02 dez', '28 nov', '19 nov', '03 nov', '30 out', '12 out', '01 out']
    y = 228
    for n, (t, a, p) in enumerate(LIB[:10]):
        if n == 0:
            c.rect(264, y + 2, 1148, 48, S2, 8)
        c.cover(272, y + 6, 27, 40, n)
        c.text(312, y + 31, t, 14, TEXT, 'Medium')
        c.text(624, y + 31, a, 13, MUTED)
        c.progress(848, y + 24, 110, p)
        c.text(972, y + 31, 'Lido' if p == 1 else f'{round(p * 100)}%', 12, TEXT)
        c.text(1056, y + 31, str(notes[n]), 13, TEXT)
        if n in (0, 1, 2, 3):
            tag(c, 1160, y + 31, 'Baixado', 'download', ACCENT)
        else:
            tag(c, 1160, y + 31, 'No servidor', 'server')
        c.text(1308, y + 31, dates[n], 13, MUTED)
        c.icon('more', 1382, y + 16, 20, MUTED, 3)
        y += 52
    return 900


def e18(c):
    c.rect(0, 0, 1440, 900, BG)
    c.logo_mark(628, 72, 48)
    c.by_edux(720, 836, 60)
    c.text(688, 107, 'Mimir', 28, TEXT, 'SemiBold')
    c.card(490, 152, 460, 600)
    c.text(530, 208, 'Conectar e entrar', 24, TEXT, 'SemiBold')
    c.text(530, 234, 'Use o servidor Mimir da sua casa.', 13, MUTED)
    y = c.field(530, 262, 380, 'Endereço do servidor', 'https://mimir.casa.lan', 'server')
    tag(c, 530, y + 6, 'Servidor encontrado · Mimir 0.1.0', 'check', ACCENT)
    y = c.field(530, y + 28, 380, 'Usuário', 'Murilo', 'user')
    y = c.field(530, y, 380, 'Senha', 'x', 'lock', secret=True)
    c.icon('eye', 874, y - 48, 20, MUTED)
    c.text(530, y + 26, 'Manter conectado neste navegador', 13, TEXT)
    c.switch(870, y + 10, True)
    c.button(530, y + 60, 380, 'Entrar')
    c.text(720, y + 142, 'Não use “manter conectado” em computador compartilhado.', 12, MUTED, align='center')
    c.text(720, y + 176, 'Esqueceu a senha? Peça ao administrador do servidor.', 12, MUTED, align='center')
    c.text(720, 796, 'Seus livros e anotações ficam no seu servidor.', 13, MUTED, align='center')
    return 900


def e19(c):
    y = back(c, 'Dados que podem sair')
    c.card(16, y, 358, 92, S2)
    c.icon('lock', 30, y + 18, 22, ACCENT)
    c.text(62, y + 33, 'O servidor não é exposto', 14, TEXT, 'SemiBold')
    c.para(62, y + 44, 298, 44, 'Isto limita o cartão que cada pessoa pode entregar de um celular a outro.', 12, MUTED, leading=18)
    y += 108
    y = c.section(16, y, 'Pode entrar no cartão', None)
    for t, s, on in [('Nome e foto', 'Como a pessoa aparece', 'on'), ('Livros lidos', 'Só título e autor', 'on'),
                     ('Páginas por dia', 'Quantidade, sem o livro', 'on'), ('Sequência e totais', 'Números do ano', 'on'),
                     ('Notas públicas', 'Texto escrito pela pessoa', 'off'), ('Lendo agora', 'Livro e porcentagem', 'off')]:
        y = c.row(16, y, 358, t, s, None, on)
    y = c.section(16, y + 12, 'Nunca sai', None)
    for t in ('Endereço do servidor e e-mail', 'Trechos, anotações privadas e post-its', 'Arquivos dos livros'):
        y = c.row(16, y, 358, t, None, 'lock', None, 44, MUTED)
    y = c.button(16, y + 16, 358, 'Salvar', icon='check')
    c.text(195, y + 24, 'Vale para os próximos cartões.', 12, MUTED, align='center')
    return max(844, y + 48)


P, T, D = 390, 1280, 1440
SCREENS = [
    ('E01 Configurações', P, e01),
    ('E02 Servidores', P, e02),
    ('E02b Remover servidor', P, e02b),
    ('E03 Sincronização', P, e03),
    ('E03b Revogar dispositivo', P, e03b),
    ('E04 Armazenamento', P, e04),
    ('E05 Diagnóstico', P, e05),
    ('E06 Servidor offline', P, e06),
    ('E07 Sem internet', P, e07),
    ('E08 Sessão expirada', P, e08),
    ('E09 Armazenamento cheio', P, e09),
    ('E10 Sincronizando', P, e10),
    ('E11 Tablet Início', T, e11),
    ('E12 Tablet Biblioteca', T, e12),
    ('E13 Tablet Detalhes do livro', T, e13),
    ('E14 Tablet Caderno', T, e14),
    ('E15 Tablet Perfil', T, e15),
    ('E16 Web Início', D, e16),
    ('E17 Web Biblioteca tabela', D, e17),
    ('E18 Web Conectar e entrar', D, e18),
    ('E19 Admin - dados que podem sair', P, e19),
]
