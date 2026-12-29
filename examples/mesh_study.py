"""Compare the four archived O11D grids. Python standard library only."""
import argparse
import csv
import json
import math
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / 'studio6' / 'pcCaseAirflow' / 'validation'
FIGURE = ROOT / 'docs' / 'mesh-study.svg'
FIELDS = ('p', 'Ux', 'Uy', 'Uz', 'k', 'omega')
LIMIT = 1e-5


def peak(path, steps):
    # A single bad iteration in the last 200 invalidates the residual test.
    window = deque(maxlen=200)
    with path.open(encoding='utf-8', newline='') as source:
        for index, row in enumerate(csv.DictReader(source), start=1):
            values = [float(row[k]) for k in FIELDS]
            if int(row['iteration']) != index or not all(math.isfinite(v) and v >= 0 for v in values):
                raise ValueError(f'Invalid residual at step {index}: {path}')
            window.append(max(values))
    if len(window) != 200 or index != steps:
        raise ValueError(f'Incomplete residual history: {path}')
    return max(window)


def study():
    reference = json.loads((ARCHIVE / 'long6-26/input.json').read_bytes())
    for resolution in (26, 36, 38, 48):
        folder = ARCHIVE / f'long6-{resolution}'
        if json.loads((folder / 'input.json').read_bytes()) != reference:
            raise ValueError(f'Inputs changed: {folder}')
        result = json.loads((folder / 'result.json').read_bytes())
        if ((result['res'], result['steps']) != (resolution, 4500)
                or not math.isclose(result['heat_W'], 510, rel_tol=0, abs_tol=1e-9)):
            raise ValueError(f'Unexpected experiment: {folder}')
        with (folder / 'slice.csv').open(encoding='utf-8', newline='') as source:
            plane = [[float(value) for value in row] for row in csv.reader(source)]
        nx, ny, _ = result['dims']
        if len(plane) != ny or any(len(row) != nx for row in plane):
            raise ValueError(f'Slice dimensions changed: {folder}')
        yield (resolution, result['air'], result['solid_avg_C']['gpu'],
               peak(folder / 'residuals.csv', result['steps']), plane)


def colour(value):
    # Fixed scale across all panels; clip only the display, never the statistic.
    if not math.isfinite(value):
        raise ValueError('Non-finite temperature')
    stops = [(20, 38, 78), (22, 115, 149), (64, 203, 181), (250, 213, 112), (253, 109, 82)]
    level = max(0, min(4, (value - 22) / 10))
    i = min(3, int(level))
    return '#%02x%02x%02x' % tuple(round(a + (level-i)*(b-a)) for a,b in zip(stops[i], stops[i+1]))


def figure(rows):
    parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 520" width="1200" height="520" role="img">',
             '<title>O11D: archived thermal slices and GPU block averages at four grid sizes</title>',
             '<rect width="1200" height="520" rx="18" fill="#0a1526"/>',
             '<g font-family="Arial, sans-serif" fill="#f1f6fc">']

    def label(x, y, text, size=20, ink='#f1f6fc', weight=400):
        parts.append(f'<text x="{x}" y="{y}" fill="{ink}" font-size="{size}" font-weight="{weight}">{text}</text>')

    label(32, 45, 'O11D   /   510 W   /   4,500 iterations', 28, weight=700)
    label(32, 78, 'GPU block mean  ·  residual check below each grid', 19, '#b4cbe3')
    label(778, 51, '22 °C', 18)
    for j in range(80):
        parts.append(f'<rect x="{838+3*j}" y="37" width="3" height="14" fill="{colour(22+40*j/79)}"/>')
    label(1093, 51, '62+ °C', 18)
    for index, (grid, cells, mean, residual, plane) in enumerate(rows):
        x = 32 + index * 292
        label(x, 123, f'{grid}   /   {cells:,} air cells', 20, '#b4cbe3')
        # Compact paths group equal colours. The archive already stores the top row first.
        paths = {}
        for j, line in enumerate(plane):
            for i, value in enumerate(line):
                paths.setdefault(colour(value), []).append(f'M{i} {j}h1v1h-1z')
        parts.append(f'<svg x="{x}" y="141" width="260" height="256" viewBox="0 0 {len(plane[0])} {len(plane)}" preserveAspectRatio="none" shape-rendering="crispEdges">')
        for fill, commands in paths.items():
            parts.append(f'<path fill="{fill}" d="{"".join(commands)}"/>')
        parts.append('</svg>')
        label(x, 446, f'{mean:.2f} °C', 34, weight=700)
        passed = residual < LIMIT
        label(x, 484, f'{"PASS" if passed else "FAIL"}   /   {residual:.2e}', 20, '#6ce1c5' if passed else '#ffb983', 700)
    return '\n'.join(parts + ['</g>', '</svg>', ''])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument('--write', action='store_true', help='regenerate docs/mesh-study.svg')
    group.add_argument('--check', action='store_true', help='fail if the checked-in figure is stale')
    args = parser.parse_args()
    runs = list(study())
    for grid, cells, mean, residual, _ in runs:
        print(f'{grid}: {cells:5d} air cells | {mean:.2f} C | {residual:.3e} |',
              'PASS' if residual < LIMIT else 'FAIL')
    print(f'GPU block mean, fine minus coarse: {runs[-1][2]-runs[0][2]:.2f} C')
    if args.write:
        FIGURE.parent.mkdir(exist_ok=True)
        FIGURE.write_bytes(figure(runs).encode('utf-8'))
    if args.check and FIGURE.read_bytes() != figure(runs).encode('utf-8'):
        raise SystemExit('Figure differs from the archive; review before regenerating.')
