"""usage: python3 build.py OUT.vectorcraft module [module...] [--png DIR]
Each module is one row of artboards, one layer per screen. --png renders every artboard."""
import importlib, json, os, re, subprocess, sys
from ui import Canvas, S1

GAP_X, GAP_Y = 80, 200


def shift(cmd, p, dx, dy):
    p = dict(p)
    if p.pop('_local', False):
        def move(m):
            c, nums = m.group(1), m.group(2).split()
            v = [float(n) for n in nums]
            if c == 'H':
                v = [n + dx for n in v]
            elif c == 'V':
                v = [n + dy for n in v]
            elif c == 'A':
                v[5] += dx; v[6] += dy
            elif c.isupper():
                v = [n + (dx if i % 2 == 0 else dy) for i, n in enumerate(v)]
            return c + ' ' + ' '.join(f'{n:g}' for n in v)
        p['d'] = re.sub(r'([A-Za-z])((?: -?[\d.]+)*)', move, p['d'])
    elif 'x' in p:
        p['x'] += dx; p['y'] += dy
    return cmd, p


def main():
    args = sys.argv[1:]
    png = None
    if '--png' in args:
        i = args.index('--png'); png = args[i + 1]; del args[i:i + 2]
    out, mods = args[0], args[1:]
    rows, y = [], 0
    for name in mods:
        m = importlib.import_module(name)
        boards = []
        x = 0
        for title, w, fn in m.SCREENS:
            c = Canvas(w)
            h = fn(c)
            base = {390: 844, 1280: 800, 1440: 900}.get(w)
            if base:
                assert h >= base, f'{title}: height {h} < {base}'
            boards.append((title, x, y, w, h, c.ops))
            x += w + GAP_X
        rows.append((m.TITLE, y, boards))
        y += max(b[4] for b in boards) + GAP_Y

    steps = []
    first = True
    n = 0
    for title, ry, boards in rows:
        for name, x, by, w, h, ops in boards:
            if first:
                steps.append(('artboard.setProps', {'index': 0, 'name': name, 'x': x, 'y': by, 'width': w, 'height': h, 'color': '#121212'}))
                steps.append(('layer.setProps', {'name': name}))
                first = False
            else:
                steps.append(('artboard.new', {'name': name, 'x': x, 'y': by, 'width': w, 'height': h, 'color': '#121212'}))
                steps.append(('layer.new', {'name': name, 'top': True}))
            # painted background so exports of other tools keep it
            steps.append(shift('shape.rectangle', {'x': 0, 'y': 0, 'width': w, 'height': h}, x, by))
            steps.append(('paint.setFill', {'color': S1}))
            steps.append(('paint.setStroke', {'none': True}))
            steps += [shift(c, p, x, by) for c, p in ops]
            n += 1
        # row label, outside the artboards
        steps.append(('select.none', {}))
        steps.append(('text.create', {'x': 0, 'y': ry - 40, 'text': title, 'size': 48, 'font': 'Inter', 'style': 'Bold', 'color': '#f2631f'}))

    cmdfile = out + '.cmds.json'
    with open(cmdfile, 'w') as f:
        json.dump([{'command': c, 'params': p} for c, p in steps], f)
    r = subprocess.run(['vectorcraft-cli', 'run', '--cmd', 'file.new', '--params',
                        json.dumps({'width': 390, 'height': 844, 'units': 'Pixels'}),
                        '--commands', cmdfile, '--export', out], capture_output=True, text=True)
    bad = [l for l in r.stdout.splitlines() if '"error"' in l or '"warning"' in l]
    print(f'{len(steps)} steps, {n} artboards, exit {r.returncode}')
    print('\n'.join(l[:300] for l in bad[:8]))
    if r.returncode:
        print(r.stderr[-1500:]); sys.exit(1)
    os.remove(cmdfile)
    if png:
        os.makedirs(png, exist_ok=True)
        i = 0
        for _, _, boards in rows:
            for b in boards:
                fn = os.path.join(png, f'{i:02d}-' + re.sub(r'\W+', '-', b[0]) + '.png')
                subprocess.run(['vectorcraft-cli', 'convert', out, fn, '--artboard', str(i), '--replace-lossy'], capture_output=True)
                i += 1
        print('png in', png)


main()
