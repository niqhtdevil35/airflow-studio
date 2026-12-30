"""Bounded RC4 flow experiment and small, public numerical evidence."""
import argparse
import gzip
import hashlib
import json
import math
import os
import re
import shutil
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
V6 = ROOT / 'studio6/pcCaseAirflow'
V8 = ROOT / 'studio8/pcCaseAirflow'
sys.path[:0] = [str(V8), str(V6)]
import case6
import case8

CONTROLS = {
    'pressure38': ('fvSolution', 'p 0.15;', 'p 0.10;'),
    'bounded38': ('fvSchemes', 'div(phi,U) Gauss upwind;', 'div(phi,U) bounded Gauss upwind;'),
}


def read(path):
    return json.loads(path.read_bytes())


def write(path, obj):
    path.write_text(json.dumps(obj, indent=2, allow_nan=False) + '\n', encoding='utf-8', newline='\n')


def experiment(out):
    grid = {'channel': 24, 'graded26': 26, 'graded38': 38, 'graded48': 48,
            'pressure38': 38, 'bounded38': 38}[out.name]
    channel = out.name == 'channel'
    steps = 600 if channel else 4500
    cfg = (dict(case8.duct('single'), channel8=True) if channel else
           dict(read(V6 / 'validation/case6.json'), refine8=True))
    return grid, channel, steps, cfg


def solve(out):
    grid, channel, steps, cfg = experiment(out)

    def prepare(folder, ranges, faces):
        if channel:
            case8.channel(folder, 'single')
        # Keep the last three states for independent one-way heat solves.
        control = folder / 'system/controlDict'
        old = f'writeInterval {steps};'
        text = control.read_text()
        if text.count(old) != 1:
            raise ValueError('unexpected write interval')
        control.write_text(text.replace(old, 'writeInterval 100; purgeWrite 3;'))
        if out.name in CONTROLS:
            filename, old, new = CONTROLS[out.name]
            path = folder / 'system' / filename
            text = path.read_text()
            if text.count(old) != 1:
                raise ValueError('unexpected control dictionary')
            path.write_text(text.replace(old, new))

    out.mkdir()
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp) / 'case'
        try:
            case6.run(cfg, folder, grid, steps, conservative=True, prepare=prepare)
        finally:
            for name in ('input.json', 'curve', 'log.checkMesh', '0/U', '0/p',
                         'system/fvSolution', 'system/fvSchemes', 'system/controlDict'):
                if (folder / name).exists():
                    shutil.copyfile(folder / name, out / Path(name).name)
            for name in ('log.simpleFoam', 'flux.json'):
                if (folder / name).exists():
                    raw = (folder / name).read_bytes()
                    if name == 'flux.json' and out.name == 'pressure38':
                        flow = json.loads(raw)
                        flow['report']['relaxation']['p'] = .10
                        raw = json.dumps(flow).encode()
                    (out / (name + '.gz')).write_bytes(gzip.compress(raw, compresslevel=2, mtime=0))
        for i in (steps - 200, steps - 100):
            for field in ('phi', 'nut'):
                raw = (folder / str(i) / field).read_bytes()
                (out / f'{i}.{field}.gz').write_bytes(gzip.compress(raw, compresslevel=2, mtime=0))
        log = (folder / 'log.simpleFoam').read_text()
        _, converged = case8.residuals(log, steps)
        if '1912' not in log[:2000] or (channel and (not converged or
                sample(cfg, read(folder / 'flux.json'), steps)['massError'] > .001)):
            raise ValueError('solver version or channel convergence')


def issues(row):
    """Apply the archived case8_heat acceptance criteria, including strict <."""
    bad = [k for k in case8.fields if not 0 <= row['last200'][k] < 1e-5]
    if not row['meshOK']:
        bad.append('mesh')
    if not 0 <= row['massError'] <= .001:
        bad.append('mass')
    if row['heat_W'] and not 0 <= row['heatError'] <= .01:
        bad.append('heat')
    return bad


def archives():
    results = {}
    for path in sorted((ROOT / 'studio8/results').glob('*.json')):
        row = read(path)
        bad = issues(row)
        if row['passed'] != (not bad) or not row['foam1912']:
            raise ValueError(f'archive inconsistency: {path.stem}')
        results[path.stem] = dict(steps=row['steps'], grid=row['grid'], air=row['air'],
                                  peak=max(row['last200'].values()), failed=bad,
                                  massError=row['massError'], heatError=row.get('heatError'),
                                  gpu_C=row.get('blocks_C', {}).get('gpu'))
    if len(results) != 16:
        raise ValueError('expected 16 Studio 8 summaries')
    return results


def unpack(path):
    return gzip.decompress(path.read_bytes())


def snapshot(folder, step, flow):
    """Read the same face order used by case6.run, including fixed-value patches."""
    fields = [unpack(folder / f'{step}.{key}.gz').decode() for key in ('phi', 'nut')]
    phi, nut = [text.split('internalField', 1)[1].strip() for text in fields]
    values = case6.values(phi, min(a for a, _ in flow['ranges'].values()))
    for name, (start, count) in flow['ranges'].items():
        if start != len(values):
            raise ValueError('non-contiguous face ranges')
        patch = re.split(r'\b' + name + r'\s*\{', phi)[1]
        values += case6.values(re.split(r'\bvalue\s+', patch, maxsplit=1)[1], count)
    return dict(flow, phi=values, nut=case6.values(nut, flow['report']['air']))


def sample(cfg, flow, step, probe=()):
    flux = flow['phi']
    first = min(a for a, _ in flow['ranges'].values())
    incoming = sum(max(0., -q) for q in flux[first:])
    outgoing = sum(max(0., q) for q in flux[first:])
    if not incoming > 0 or not outgoing > 0:
        raise ValueError('no through flow')
    start, count = flow['ranges']['fan0']
    s = dict(step=step, in_m3s=incoming, out_m3s=outgoing,
             fan0_m3s=-sum(flux[start:start + count]), massError=abs(incoming-outgoing)/incoming)
    start, count = flow['ranges']['vent']
    vent = flux[start:start + count]
    s.update(ventIn_m3s=sum(max(0., -q) for q in vent), ventOut_m3s=sum(max(0., q) for q in vent))
    if sum(cfg['watts'].values()):
        from case6_heat import thermal
        report, temps, _ = thermal(cfg, flow)
        # Same upward-only cross-section as case8_heat.summarize. Unlike an
        # imposed port flow, this can vary as internal circulation changes.
        q = sum(max(flux[f], 0.) for f, _ in probe)
        heat = sum(max(flux[f], 0.) * temps[i] for f, i in probe)
        s.update(gpuIntake_m3s=q if probe else None, gpuIntake_C=float(heat/q) if q else None)
        s.update(gpu_C=report['solid_avg_C']['gpu'], outlet_C=report['outlet_C'],
                 out_W=report['out_W'], heatError=abs(report['out_W']/report['heat_W']-1),
                 maxLocal_m3s=report['max_local_m3s'], maxEnergyResidual_W=report['max_energy_residual_W'])
    return s


def mesh_info(folder, cfg, flow):
    text = (folder / 'log.checkMesh').read_text()
    def number(label):
        return float(re.search(re.escape(label) + r'\s*([-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)', text)[1])

    d, h, air, solids = case6.cells(cfg, flow['report']['res'])
    if not (number('cells:') == number('hexahedra:') == len(air) == flow['report']['air']
            and number('Number of regions:') == 1 and 'Mesh OK.' in text
            and 'nonManifoldPoints' not in text):
        raise ValueError('inconsistent mesh or topology')
    axes = (case6.grid8(cfg, d) if cfg.get('refine8') else
            [[i*dx for i in range(n+1)] for dx, n in zip(h, d)])
    widths = [[b-a for a, b in zip(ax, ax[1:])] for ax in axes]
    pos = list(air)
    ports = []
    for index, fan in enumerate(cfg['fans']):
        a, n = flow['ranges']['fan'+str(index)]
        ideal = math.pi * (fan['radius']**2 - fan['hub']**2)
        area = sum(math.prod(widths[t][pos[i][t]] for t in range(3) if t != axis)
                   for i, _, axis in flow['faces'][a:a+n])
        port = dict(panel=fan['panel'], faces=n, area_mm2=area, areaError=area/ideal-1)
        if not cfg.get('channel8'):
            q = -sum(flow['phi'][a:a+n])
            port.update(flow_m3s=q, relativeFlowError=abs(q/fan['flow']-1))
        ports.append(port)
    info = dict(dims=d, air=len(air), min_mm=[min(w) for w in widths], max_mm=[max(w) for w in widths],
                maxSkew=number('Max skewness ='), maxAspect=number('Max aspect ratio ='),
                maxNonOrtho_deg=number('Mesh non-orthogonality Max:'), minVolume_m3=number('Min volume ='),
                ports=ports, maxPortError=max(abs(p['areaError']) for p in ports))
    probe = []
    if solids:
        # Probe through GPU centroid towards rear (x=0). Count fluid cells before the first GPU cell.
        _, y, z = cfg['blocks']['gpu']['p']
        j, k = [next(i for i, edge in enumerate(ax[1:]) if edge > x) for ax, x in zip(axes[1:], (y, z))]
        i = next(i for i in range(d[0]) if solids.get((i,j,k)) == 'gpu')
        info.update(rearGapCells=sum((x,j,k) in air for x in range(i)), rearGap_mm=axes[0][i],
                    boardLayers=len({p[2] for p, name in solids.items() if name == 'board'}))
        gpu = cfg['blocks']['gpu']
        cut = y - gpu['size'][1]/2 - 15
        centers = [[(a+b)/2 for a, b in zip(axis, axis[1:])] for axis in axes]
        for f, (owner, neighbour, axis) in enumerate(flow['faces']):
            if neighbour < 0 or axis != 1:
                continue
            p = pos[owner]
            if (centers[1][p[1]] <= cut < centers[1][p[1]+1] and
                    all(abs(centers[t][p[t]]-gpu['p'][t]) < gpu['size'][t]/2 for t in (0, 2))):
                probe.append((f, owner))
        info['gpuProbeFaces'] = len(probe)
    return info, probe


def inspect(folder):
    cfg = read(folder / 'input.json')
    raw = unpack(folder / 'flux.json.gz')
    flow = json.loads(raw)
    report = flow['report']
    grid, _, steps, expected = experiment(folder)
    if (cfg != expected or grid != report['res'] or steps != report['steps'] or
            report['relaxation']['p'] != (.10 if folder.name == 'pressure38' else .15)):
        raise ValueError('experiment configuration mismatch')
    log = unpack(folder / 'log.simpleFoam.gz')
    if hashlib.sha256(log).hexdigest() != report['log_sha256'] or b'OPENFOAM=1912 patch=200626' not in log[:1500]:
        raise ValueError('solver log or version mismatch')
    peak, _ = case8.residuals(log.decode(), steps)
    history = [float(x) for x in re.findall(rb'Solving for p, Initial residual = ([^,]+)', log)]
    mesh, probe = mesh_info(folder, cfg, flow)
    seconds, rss = folder.with_suffix('.time').read_text().split()
    samples = [sample(cfg, snapshot(folder, i, flow), i, probe) for i in (steps-200, steps-100)]
    samples.append(sample(cfg, flow, steps, probe))
    row = dict(id='rc8-' + folder.name, steps=steps, last200=peak, meshOK=True, mesh=mesh,
               seconds=float(seconds), peakRSS_KiB=int(rss), samples=samples,
               pressureSpan_Pa=report['pressure_span_Pa'], relaxation=report['relaxation'],
               pPeaks100=[float(f'{max(history[i:i+100]):.5g}') for i in range(0, steps, 100)],
               massError=samples[-1]['massError'], heat_W=sum(cfg['watts'].values()),
               heatError=samples[-1].get('heatError'), log_sha256=report['log_sha256'],
               flux_sha256=hashlib.sha256(raw).hexdigest(),
               input_sha256=hashlib.sha256((folder / 'input.json').read_bytes()).hexdigest(),
               meshLog_sha256=hashlib.sha256((folder / 'log.checkMesh').read_bytes()).hexdigest(),
               fvSolution_sha256=hashlib.sha256((folder / 'fvSolution').read_bytes()).hexdigest(),
               fvSchemes_sha256=hashlib.sha256((folder / 'fvSchemes').read_bytes()).hexdigest())
    row['failed'] = issues(row)
    write(folder / 'summary.json', row)
    print(row['id'], row['failed'] or 'PASS', 'peak', max(peak.values()), 'GPU', samples[-1].get('gpu_C'))
    return row


def chart(data):
    """Draw failed points explicitly; no extrapolation through invalid grids."""
    lines = ['<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="768" viewBox="0 0 1080 768" role="img" aria-labelledby="title desc">',
             '<title id="title">O11D • Basınç artığı ve GPU blok sıcaklığı</title>',
             '<desc id="desc">Her 100 iterasyonun en büyük ilk basınç artığı. Çarpı işareti sayısal kontrolü geçemeyen koşuları gösterir.</desc>',
             '<rect width="1080" height="768" fill="#101c25"/>',
             '<g font-family="system-ui,sans-serif" fill="#e1edf4">']

    def text(x, y, value, size=16, color='#d7e5ed', align='start'):
        lines.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{color}" text-anchor="{align}">{value}</text>')

    def line(x, y, x2, y2, color='#344653', width=1):
        lines.append(f'<path d="M{x} {y} L{x2} {y2}" stroke="{color}" stroke-width="{width}"/>')

    def marker(x, y, color, failed):
        if failed:
            line(x-6, y-6, x+6, y+6, color, 3)
            line(x-6, y+6, x+6, y-6, color, 3)
        else:
            lines.append(f'<circle cx="{x}" cy="{y}" r="6" fill="{color}"/>')

    text(42, 48, 'O11D EVO RGB  /  Ağ hassasiyeti', 29, '#ffffff')
    text(42, 79, 'OpenFOAM 1912  ·  510 W  ·  k–ω SST  ·  4.500 iterasyon  ·  yeni çözümler')
    text(42, 128, 'Basınç artığı  /  100 iterasyonluk tepe', 19)
    text(731, 128, 'GPU blok ortalaması  /  °C', 19)
    for i in range(0, 10):
        y = 160 + 30*i
        line(93, y, 675, y, '#e6b473' if i == 5 else '#344653')
        text(80, y+5, '1' if not i else f'1e−{i}', 14, align='end')
    for i in (0, 1000, 2000, 3000, 4000, 4500):
        text(round(93 + 582*i/4500), 456, str(i), 14, align='middle')
    for t in range(48, 61, 2):
        y = 430 - (t-48)*22.5
        text(766, y+5, str(t), 14, align='end')
        line(777, y, 1040, y)
    colors = ['#53ddcb', '#ff997d', '#80baff', '#dbc3ff', '#ffda76']
    for i, (name, row) in enumerate(list(data['runs'].items())[1:]):
        color = colors[i]
        failed = bool(row['failed'])
        points = [(round(93+582*(n+1)/45, 1), round(160-30*math.log10(max(v, 1e-9)), 1))
                  for n, v in enumerate(row['pPeaks100'])]
        coords = ' '.join(f'{x},{y}' for x, y in points)
        dash = {3: ' stroke-dasharray="5 4"', 4: ' stroke-dasharray="2 4"'}.get(i, '')
        lines.append(f'<polyline points="{coords}" fill="none" stroke="{color}" stroke-width="2.6"{dash}/>')
        marker(*points[-1], color, failed)
        marker(58+123*i, 498, color, failed)
        label = {3: '38 / αp=0,10', 4: '38 / bounded U'}.get(i, name[-2:])
        text(73+123*i, 503, label, 15, color)
        if i < 3:
            temp = row['samples'][-1]['gpu_C']
            x, y = 817+94*i, round(430-(temp-48)*22.5, 1)
            marker(x, y, color, failed)
            text(x, y-15, f'{temp:.2f}'.replace('.', ','), 17, color, 'middle')
            text(x, 456, label, 14, align='middle')
    text(730, 502, 'Yalnız temel ağlar • αp=0,15', 15)
    text(42, 548, '×  Kontrol başarısız     ●  Kontrol geçti     ─  Artık sınırı 1e−5 (son 200 iterasyon)', 16, '#e6b473')
    gap = f"{data['gap_C']:.2f}".replace('.', ',')
    text(42, 579, f"38 → 48 farkı: {gap} °C  /  hedef ≤ 1 °C  /  {data['meshTarget']}", 17)
    line(42, 606, 1038, 606)
    passed = sum(not r['failed'] for r in data['archives'].values())
    text(42, 642, f'Arşiv  /  16 özetin {passed} tanesi geçti', 19)
    for i, (name, row) in enumerate(data['archives'].items()):
        x, y = 50 + (i % 8)*126, 682 + (i // 8)*42
        failed = bool(row['failed'])
        marker(x, y, colors[int(failed)], failed)
        text(x+13, y+5, name, 14)
    return '\n'.join(lines + ['</g>', '</svg>', ''])


def sources():
    paths = [V8/'case6.py', V8/'case8.py', V6/'rotor_foam.py', V6/'validation/case6.json',
             V8/'case6_heat.py', ROOT/'examples/requirements.txt']
    return {p.relative_to(ROOT).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in paths}


def pair_result(rows):
    a, b = [rows[f'graded{n}'] for n in (38, 48)]
    gap = abs(a['samples'][-1]['gpu_C'] - b['samples'][-1]['gpu_C'])
    valid = not (a['failed'] or b['failed'])
    return dict(gap_C=gap, validPair=valid, meshTarget='PASS' if valid and gap <= 1 else 'FAIL')


def verify(dest):
    """Fast check of the published summary; does not rerun the solvers."""
    data = read(dest / 'foam.json')
    rows = data['runs']
    if data['archives'] != archives() or data['sources'] != sources():
        raise ValueError('archive or source drift')
    names = ['channel', 'graded26', 'graded38', 'graded48']
    if list(rows) not in (names, names + list(CONTROLS)):
        raise ValueError('incomplete study')
    for name, row in rows.items():
        grid, channel, steps, cfg = experiment(Path(name))
        samples = row['samples']
        if (row['id'] != 'rc8-' + name or row['steps'] != steps or row['mesh']['dims'][0] != grid
                or row['heat_W'] != sum(cfg['watts'].values()) or row['failed'] != issues(row)
                or row['massError'] != samples[-1]['massError'] or row['heatError'] != samples[-1].get('heatError')
                or [s['step'] for s in samples] != [steps-200, steps-100, steps]
                or len(row['pPeaks100']) != steps//100
                or not math.isclose(max(row['pPeaks100'][-2:]), row['last200']['p'], rel_tol=5e-5)):
            raise ValueError(f'inconsistent result: {name}')
        for s in samples:
            if s['massError'] != abs(s['in_m3s']-s['out_m3s'])/s['in_m3s']:
                raise ValueError('inconsistent flow balance')
            if not channel and not math.isclose(s['heatError'], abs(s['out_W']/row['heat_W']-1), abs_tol=1e-14):
                raise ValueError('inconsistent energy balance')
    if any(data[k] != v for k, v in pair_result(rows).items()):
        raise ValueError('grid target mismatch')
    if (dest / 'convergence.svg').read_text(encoding='utf-8') != chart(data):
        raise ValueError('plot drift')
    print('Summary consistent. Numerical grid target:', data['meshTarget'])


def report(study, control, dest):
    hashes = sources()
    for run in (study, control) if control else (study,):
        files = [line.split() for line in (run / 'source.sha256').read_text().splitlines()]
        if {name: digest for digest, name in files} != dict(list(hashes.items())[:4]):
            raise ValueError('flow source changed since run')
    rows = {}
    for name in ['channel', 'graded26', 'graded38', 'graded48'] + (list(CONTROLS) if control else []):
        folder = (control if name in CONTROLS else study) / name
        rows[name] = inspect(folder)
    if len({row['input_sha256'] for name, row in rows.items() if name != 'channel'}) != 1:
        raise ValueError('O11D input changed across runs')
    for key, (filename, old, new) in (CONTROLS.items() if control else []):
        base = study / 'graded38'
        other = control / key
        for name in ['U', 'p', 'fvSchemes', 'controlDict', 'fvSolution']:
            a, b = (base / name).read_text(), (other / name).read_text()
            if name == filename:
                a = a.replace(old, new)
            if a != b:
                raise ValueError(f'uncontrolled change: {name}')
    data = dict(solver='OpenFOAM 1912 patch 200626', sources=hashes,
                archives=archives(), runs=rows, **pair_result(rows))
    dest.mkdir(parents=True, exist_ok=True)
    write(dest / 'foam.json', data)
    (dest / 'convergence.svg').write_text(chart(data), encoding='utf-8', newline='\n')
    verify(dest)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('command', choices=['solve', 'inspect', 'report', 'verify'])
    parser.add_argument('output', type=Path)
    parser.add_argument('--control', type=Path)
    parser.add_argument('--dest', type=Path)
    args = parser.parse_args()
    os.environ['OPENBLAS_NUM_THREADS'] = '1'
    if args.command == 'report':
        report(args.output, args.control, args.dest or args.output)
    else:
        {'solve': solve, 'inspect': inspect, 'verify': verify}[args.command](args.output.resolve())
