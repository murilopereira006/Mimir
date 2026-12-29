"""Brand: original Mímir from the Norse myth (the wise head by the well)."""
from ui import *

TITLE = 'Marca · ícone e logo'

NIGHT = '#101f17'; DEEP = '#1e3b2c'; WATER = '#4f7a52'; FOAM = '#9dbf7e'
SKIN = '#c9d3c8'; SHADE = '#9fb0a8'; BEARD = '#f4efe4'; BEARD_D = '#b9b2a0'; INK = '#0b1416'
AMBER = '#f2631f'; CUT = '#8e3b32'; BONE = '#e9e4d6'


def head(c, ox, oy, k, flat=None, ink_color=NIGHT):
    """Head designed on a 1024 grid. flat = single colour version."""
    def P(d, fill, stroke=None, sw=0):
        c.path(d, fill=fill, stroke=stroke, sw=sw * k, ox=ox, oy=oy, k=k)
    skin, shade, beard, beard_d, ink, eye = (flat,) * 3 + (flat, ink_color, ink_color) if flat else (SKIN, SHADE, BEARD, BEARD_D, INK, AMBER)
    # severed neck (the Vanir sent the head to Odin): clean, stylised cut
    P('M436 640L588 640L604 790C560 812 464 812 420 790Z', shade)
    c.ops.append(('shape.ellipse', {'x': ox + 420 * k, 'y': oy + 766 * k, 'width': 184 * k, 'height': 52 * k}))
    c._paint(CUT if not flat else ink_color, None, 0)
    c.ops.append(('shape.ellipse', {'x': ox + 476 * k, 'y': oy + 778 * k, 'width': 72 * k, 'height': 24 * k}))
    c._paint(BONE if not flat else flat, None, 0)
    # cranium
    P('M512 150C385 150 312 244 312 380C312 440 320 500 336 540L688 540C704 500 712 440 712 380C712 244 639 150 512 150Z', skin)
    # ears
    P('M314 392C276 384 268 432 286 466C296 486 312 494 330 494Z', shade)
    P('M710 392C748 384 756 432 738 466C728 486 712 494 696 494Z', shade)
    # short beard, so the cut neck shows below it
    P('M322 470C326 560 350 630 408 672C444 698 480 708 512 712C544 708 580 698 616 672C674 630 698 560 702 470C660 512 610 520 570 508C548 500 530 490 512 490C494 490 476 500 454 508C414 520 364 512 322 470Z', beard)
    # moustache
    P('M512 500C486 482 438 494 420 530C402 566 378 590 344 594C380 628 446 624 478 590C494 572 504 560 512 548C520 560 530 572 546 590C578 624 644 628 680 594C646 590 622 566 604 530C586 494 538 482 512 500Z', beard_d if not flat else ink_color)
    if not flat:
        P('M512 500C486 482 438 494 420 530C402 566 378 590 344 594C380 620 440 612 470 578C486 560 500 540 512 532C524 540 538 560 554 578C584 612 644 620 680 594C646 590 622 566 604 530C586 494 538 482 512 500Z', BEARD)
    # two side braids
    for bx in (384, 640):
        for cy, rx, ry in ((682, 28, 32), (736, 22, 27), (782, 16, 21)):
            P(f'M{bx} {cy-ry}L{bx+rx} {cy}L{bx} {cy+ry}L{bx-rx} {cy}Z', beard)
        P(f'M{bx-20} 654L{bx+20} 654', None, AMBER if not flat else ink_color, 14)
    # nose
    P('M512 372L512 452C512 468 494 474 482 466', None, shade if not flat else ink_color, 14)
    # brows
    P('M354 362C384 336 434 336 472 366', None, ink, 24)
    P('M552 366C590 336 640 336 670 362', None, ink, 24)
    # closed eye (the one given to the well's story) and lit eye
    P('M378 408C400 426 430 426 452 408', None, ink, 16)
    P('M566 406C586 384 626 384 648 406C626 430 586 430 566 406Z', eye)
    if not flat:
        c.pixel_x(ox + 594 * k, oy + 393 * k, 26 * k, CREME)
    # forehead rune: the edux pixel x
    c.pixel_x(ox + 472 * k, oy + 216 * k, 80 * k, BRAND if not flat else ink_color)


def icon_detailed(c):
    c.rect(0, 0, 1024, 1024, c.gradient(DEEP, NIGHT, -90), 230)
    c.circle(512, 470, 390, WATER, None)
    c.ops.append(('object.setProps', {'opacity': 22}))
    head(c, 0, -20, 1.0)
    # well water ripples
    for y, a, col, sw in ((868, 250, FOAM, 18), (930, 176, WATER, 16)):
        c.path(f'M{512-a-90} {y-26}C{512-a-30} {y-4} {512-a+30} {y+8} {512-110} {y+14}', stroke=col, sw=sw)
        c.path(f'M{512+a+90} {y-26}C{512+a+30} {y-4} {512+a-30} {y+8} {512+110} {y+14}', stroke=col, sw=sw)
    return 1024


def app_icon(c, radius=0):
    """Approved icon (variant C): flat head on edux orange."""
    c.rect(0, 0, 1024, 1024, BRAND, radius)
    k = 0.42 * 1024 / 420
    head(c, 512 - 512 * k, 512 - 548 * k, k, flat='#fff4ea')


HEAD_W = 488 / 668  # width of the head mark relative to its height


def head_mark(c, x, y, h, color=BRAND, ink=NIGHT):
    """Logo symbol: the flat head of the icon, h tall, top-left at (x, y)."""
    k = h / 668
    head(c, x - 268 * k, y - 150 * k, k, flat=color, ink_color=ink)


def eye_mark(c, x, y, size, color=BRAND):
    """Simplified mark for small sizes: eye over the well."""
    k = size / 100
    c.path('M6 44C22 18 34 10 50 10s28 8 44 34c-16 26-28 34-44 34S22 70 6 44z', stroke=color, sw=8 * k, ox=x, oy=y, k=k)
    c.circle(x + 50 * k, y + 44 * k, 16 * k, color)
    c.pixel_x(x + 41.5 * k, y + 35.5 * k, 17 * k, CREME if color != CREME and color != '#ffffff' else BRAND)
    c.path('M28 92c14 8 30 8 44 0', stroke=color, sw=8 * k, ox=x, oy=y, k=k)


def icon_alt(c):
    """Alternatives for approval, 1600x720."""
    c.rect(0, 0, 1600, 720, '#121212')
    c.text(60, 76, 'B · Olho no poço (descartado)', 28, TEXT, 'SemiBold')
    c.rect(60, 110, 420, 420, c.gradient(DEEP, NIGHT, -90), 94)
    eye_mark(c, 120, 170, 300, AMBER)
    c.text(580, 76, 'C · Ícone do app (aprovado)', 28, TEXT, 'SemiBold')
    c.rect(580, 110, 420, 420, BRAND, 94)
    head(c, 580 + 210 - 512 * 0.42, 110 + 210 - 548 * 0.42, 0.42, flat='#fff4ea')
    c.text(1100, 76, 'Teste em tamanho pequeno', 28, TEXT, 'SemiBold')
    x = 1100
    for s in (96, 64, 48):
        c.rect(x, 120, s, s, NIGHT, s * 0.22)
        head(c, x + s / 2 - 512 * s / 940, 120 + s / 2 - 548 * s / 940, s / 940)
        c.rect(x, 260, s, s, NIGHT, s * 0.22)
        eye_mark(c, x + s * 0.18, 260 + s * 0.18, s * 0.64, AMBER)
        c.text(x + s / 2, 390, f'{s}px', 16, MUTED, align='center')
        x += s + 40
    c.text(60, 600, 'O ícone do app é o C. A cabeça detalhada (A) não foi a escolhida. A logo usa a cabeça do C.', 24, MUTED)
    return 720


def wordmark(c, x, y, size, color):
    c.text(x, y, 'mimir', size, color, 'Bold', font=DISPLAY)


def logo(c):
    c.rect(0, 0, 1600, 900, BG)
    # primary horizontal
    head_mark(c, 170, 120, 200)
    wordmark(c, 360, 290, 190, TEXT)
    c.text(368, 356, 'LEIA · MARQUE · LEMBRE', 30, BRAND, font=MONO)
    c.by_edux(1400, 260, 150)
    # on light
    c.rect(60, 460, 720, 380, L_BG, 24)
    head_mark(c, 200, 585, 120)
    wordmark(c, 314, 680, 110, L_TEXT)
    # stacked
    c.rect(820, 460, 340, 380, S1, 24)
    head_mark(c, 990 - 140 * HEAD_W / 2, 540, 140)
    c.text(990, 760, 'mimir', 64, TEXT, 'Bold', font=DISPLAY, align='center')
    # mono
    c.rect(1200, 460, 340, 380, BRAND, 24)
    head_mark(c, 1370 - 140 * HEAD_W / 2, 540, 140, '#ffffff', BRAND)
    c.text(1370, 760, 'mimir', 64, '#ffffff', 'Bold', font=DISPLAY, align='center')
    return 900


def icon(c):
    app_icon(c, 230)
    return 1024


SCREENS = [('Ícone', 1024, icon), ('Logo', 1600, logo), ('Ícone - alternativas', 1600, icon_alt),
           ('Ícone A - detalhado', 1024, icon_detailed)]
