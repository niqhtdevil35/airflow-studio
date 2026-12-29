import csv
import gzip
import hashlib
import json
import math
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / 'validation'
sys.path.insert(0, str(ROOT))
from case6 import cells, generate, values
from case6_series import summary, report


class Case6Tests(unittest.TestCase):
    def setUp(self):
        self.cfg = json.loads((ARCHIVE/'case6.json').read_bytes())

    def test_fan_areas_and_face_order(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)/'case'
            faces, ranges, n, count = generate(self.cfg, folder, 26, 1500)
            self.assertEqual(count, 9418)
            self.assertTrue(all(0 <= i < j < count for i, j, *_ in faces[:n]))
            self.assertTrue(all(j == -1 for _, j, *_ in faces[n:]))
            self.assertEqual(len(faces)+n, count*6)
            self.assertEqual(len(ranges), 11)
            self.assertTrue(all(length > 0 for _, length in ranges.values()))
            self.assertIn('kOmegaSST', (folder/'constant/turbulenceProperties').read_text())
            self.assertIn('p 0.24;', (folder/'system/fvSolution').read_text())
            second=Path(tmp)/'conservative'
            self.assertEqual(generate(self.cfg, second, 26, 1500, True), (faces,ranges,n,count))
            self.assertIn('p 0.15;', (second/'system/fvSolution').read_text())

    def test_reject_incomplete_input_and_fields(self):
        for bad in [{'schema': 5}, {'watts': {}}, {'wires': [[1]]}, {'fans': []},
                    {'fans': [dict(self.cfg['fans'][0], hub=70)]}]:
            with tempfile.TemporaryDirectory() as tmp:
                folder = Path(tmp)/'case'
                with self.assertRaises(ValueError):
                    generate({**self.cfg, **bad}, folder, 16, 20)
                self.assertFalse(folder.exists())
        for raw in ['uniform nan;', 'nonuniform (0 1)', 'nonuniform (1 inf 2)']:
            with self.assertRaises(ValueError):
                values(raw, 3)

    def test_mesh_archives_mass_heat_and_iterations(self):
        for prefix, steps in [('dim6', 1500), ('long6', 4500), ('relax6', 4500)]:
            for resolution in ([26, 36, 38, 48] if prefix == 'long6' else [26, 36, 48]):
                path = ARCHIVE/f'{prefix}-{resolution}'
                with self.subTest(path=path):
                    self.assertEqual(json.loads((path/'input.json').read_bytes()), self.cfg)
                    result = json.loads((path/'result.json').read_text())
                    dims, _, air, solids = cells(self.cfg, resolution)
                    self.assertEqual(len(air), result['air'])
                    self.assertEqual(len(air)+len(solids), result['total_cells'])
                    self.assertIn('Mesh OK.', (path/'log.checkMesh').read_text())
                    self.assertAlmostEqual(result['heat_W'], 510, places=6)
                    self.assertAlmostEqual(result['out_W'], 510, places=6)
                    self.assertAlmostEqual(1204*result['out_m3s']*(result['outlet_C']-result['inlet_C']), 510, places=6)
                    self.assertAlmostEqual(abs(result['out_m3s']/result['in_m3s']-1), result['imbalance'])
                    self.assertLess(result['imbalance'], 1e-4)
                    with (path/'residuals.csv').open() as f:
                        trace = list(csv.DictReader(f))
                    self.assertEqual(len(trace), steps)
                    for i,row in enumerate(trace, 1):
                        self.assertEqual(int(row['iteration']), i)
                        self.assertTrue(all(math.isfinite(float(x)) for x in row.values()))
                    for field, value in result['residuals'].items():
                        self.assertEqual(float(trace[-1][field]), value)
                    if steps == 4500:
                        for name, field in [('flux.json.gz','flux_sha256'), ('log.simpleFoam.gz','log_sha256')]:
                            raw = gzip.decompress((path/name).read_bytes())
                            self.assertEqual(hashlib.sha256(raw).hexdigest(),result[field])
                        log=raw.decode()
                        for k in result['residuals']:
                            series=re.findall('Solving for '+k+', Initial residual = ([^,]+)',log)
                            self.assertEqual(list(map(float,series)),[float(row[k]) for row in trace])
                        peak = max(float(row[k]) for row in trace[-200:] for k in result['residuals'])
                        if prefix=='relax6':
                            self.assertEqual(result['relaxation'],dict(p=.15,U=.38,k=.35,omega=.35))
                            self.assertEqual(peak < 1e-5, resolution in (26, 36))
                        else:self.assertEqual(peak < 1e-5, resolution in (26, 38, 48))
                    with (path/'slice.csv').open() as f:
                        plane = list(csv.reader(f))
                    self.assertEqual(len(plane), dims[1])
                    self.assertTrue(all(len(row)==dims[0] and all(math.isfinite(float(x)) for x in row) for row in plane))

    def test_example_mesh_logs(self):
        directory = ARCHIVE/'assemblies6'
        inputs = sorted(directory.glob('*.json'))
        self.assertEqual(len(inputs), 14)
        for path in inputs:
            with self.subTest(case=path.stem):
                cfg = json.loads(path.read_bytes())
                log = path.with_suffix('.log').read_text()
                self.assertIn('Mesh OK.', log)
                self.assertNotIn('nonManifoldPoints', log)
                self.assertRegex(log, r'Number of regions:\s+1\b')
                dims, step, air, solid = cells(cfg, 36)
                self.assertEqual(set(solid.values()), set(cfg['blocks']))
                self.assertRegex(log, rf'\bcells:\s+{len(air)}\b')
                self.assertRegex(log, rf'boundary patches:\s+{len(cfg["fans"])+2}\b')
                for i in range(len(cfg['fans'])):
                    self.assertRegex(log, rf'\bfan{i}\s+[1-9]\d*\s+')

    def test_assembly_solutions(self):
        series = summary()
        self.assertEqual(series, json.loads((ARCHIVE/'series6.json').read_bytes()))
        self.assertEqual(report(series), (ARCHIVE/'assemblies6/README.md').read_text(encoding='utf8'))
        controls = [e['control'] for e in series if not e['converged']]
        self.assertEqual(len(controls), 12)
        for example in series + controls:
            with self.subTest(case=example['key'], steps=example['result']['steps']):
                cfg, r = example['input'], example['result']
                dims, _, air, solids = cells(cfg, 36)
                self.assertEqual(r['air'], len(air))
                self.assertEqual(r['total_cells'], len(air)+len(solids))
                self.assertEqual(list(dims), r['dims'])
                watts = sum(cfg['watts'].values())
                self.assertAlmostEqual(r['heat_W'], watts, places=6)
                self.assertAlmostEqual(r['out_W'], watts, places=6)
                self.assertAlmostEqual(1204*r['out_m3s']*(r['outlet_C']-r['inlet_C']), watts, places=6)
                self.assertAlmostEqual(r['imbalance'], abs(r['out_m3s']/r['in_m3s']-1))
                self.assertGreater(r['in_m3s'], 0)
                self.assertLess(r['max_energy_residual_W'], 1e-7)
                self.assertEqual(example['converged'], example['peak'] < 1e-5)
                if example['key'] == 'o11d' and r['steps']==1500:
                    first = json.loads((ARCHIVE/'dim6-36/result.json').read_bytes())
                    for k in ['outlet_C', 'pressure_span_Pa', 'in_m3s', 'out_m3s']:
                        self.assertAlmostEqual(r[k], first[k], places=8)

    def test_control_volume_energy(self):
        # Idealised through-flow: one inlet and one outlet at fixed volume rate.
        try:
            from case6_heat import thermal
        except ModuleNotFoundError as e:
            if e.name not in ('numpy','scipy'):
                raise
            self.skipTest('Needs NumPy and SciPy')
        cfg = dict(self.cfg, fans=[])
        _, _, air, _ = cells(cfg, 16)
        q = .04
        flow = dict(report={'res':16, 'air':len(air)}, nut=[0]*len(air),
                    faces=[[0,-1,0],[0,1,0],[1,-1,0]], phi=[-q,q,q])
        result, _, _ = thermal(cfg,flow)
        self.assertAlmostEqual(result['outlet_C'],cfg['room']+510/(1204*q),places=6)
        self.assertLess(result['max_energy_residual_W'],1e-7)
