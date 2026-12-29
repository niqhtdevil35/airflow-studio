import json
import math
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from rotor_foam import generate, bridge_edges
from rotor_report import report, rows


class RotorTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name) / 'rotor'
        self.args = json.loads((ROOT / 'config/rotor_example.json').read_text())

    def test_bad_inputs_do_not_create_case(self):
        for edit in [dict(rpm=0), dict(blades=5.5), dict(inlet=math.nan), dict(reverse=.5),
                     dict(size=80, hub=72), dict(skin=0)]:
            with self.assertRaises(ValueError):
                generate(self.folder, {**self.args, **edit}, 'mrf', 20)
            self.assertFalse(self.folder.exists())

    def test_mrf_and_moving_generation(self):
        for mode, expected in [('mrf', 'simpleFoam'), ('moving', 'pimpleFoam')]:
            folder = self.folder / mode
            solver, cells = generate(folder, self.args, mode, 600, sst=True)
            self.assertEqual(solver, expected)
            self.assertEqual(cells, 17030)
            const = folder / 'constant'
            self.assertEqual((const / 'dynamicMeshDict').exists(), mode == 'moving')
            self.assertEqual((const / 'MRFProperties').exists(), mode == 'mrf')
            mesh = const / 'polyMesh'
            owners = list(map(int, rows(mesh / 'owner')))
            neighbours = list(map(int, rows(mesh / 'neighbour')))
            self.assertEqual(len(owners), sum(1 for _ in rows(mesh / 'faces')))
            self.assertEqual(len(owners)+len(neighbours), 6*cells)
            self.assertTrue(all(0 <= a < b < cells for a,b in zip(owners,neighbours)))
            self.assertIn('kOmegaSST', (const / 'turbulenceProperties').read_text())
            with self.assertRaises(FileExistsError):
                generate(folder, self.args, mode, 1)
            with self.assertRaises((FileNotFoundError, ValueError)):
                report(folder)

    def test_repair_at_periodic_seam(self):
        solid = {(1, 9, 1), (1, 0, 2)}
        bridge_edges(solid, lambda i,j,k: abs(j), 10)
        self.assertEqual(solid, {(1, 9, 1), (1, 0, 2), (1, 0, 1)})
        self.assertEqual(generate(self.folder,self.args,'mrf',600,legacy=True)[1],17165)

    def test_archived_fluxes_and_rotation(self):
        cases = list((ROOT/'validation').glob('rotor-*/result.json'))
        self.assertTrue({'rotor-clean'+key+'5' for key in ('','fine','lam','lamfine','editor','editorfine','turn')}
                        <= {p.parent.name for p in cases})
        for path in cases:
            result = json.loads(path.read_text())
            data = json.loads((path.parent/'input.json').read_text())
            log = (path.parent/'log.checkMesh').read_text()
            meta = json.loads((path.parent/'run.json').read_text())
            last = (path.parent/'last-step.txt').read_text()
            self.assertEqual(float(last.splitlines()[0].split('=')[1]), result['time_or_iteration'])
            self.assertEqual(float(re.findall(r'Solving for p, Initial residual = ([^,]+)', last)[-1]),result['pressure_residual'])
            self.assertEqual(int(re.search(r'cells:\s+(\d+)',log)[1]), result['cells'])
            self.assertRegex(meta['solver_log_sha256'],r'^[a-f0-9]{64}$')
            self.assertEqual(meta['steps'],4616 if result['solver']=='pimpleFoam' else 600)
            self.assertIn('Mesh OK.', log)
            self.assertEqual(bool(result['non_manifold_points']), 'nonManifoldPoints' in log)
            if path.parent.name.startswith('rotor-clean'):
                self.assertEqual(result['non_manifold_points'], 0)
            error = abs(result['outlet_m3_s']/result['inlet_m3_s'] - 1)
            self.assertAlmostEqual(error, result['relative_imbalance'], places=12)
            self.assertLess(error, 1e-5)
            area = math.pi*((data['size']/2-data['rim'])**2-(data['hub']/2)**2)*1e-6
            self.assertLess(abs(result['inlet_m3_s']/(area*data['inlet'])-1), .001)
            if result['solver'] == 'pimpleFoam':
                self.assertAlmostEqual(result['turns'],data['rpm']*result['time_or_iteration']/60)
                self.assertLess(result['max_Co'],1)
                self.assertLess(result['point_error_m'],1e-7)

    def test_refinement_pairs_use_the_same_input(self):
        for family in ('','lam','editor'):
            folders = [ROOT/'validation'/('rotor-clean'+family+suffix+'5') for suffix in ('','fine')]
            coarse, fine = [json.loads((p/'result.json').read_text()) for p in folders]
            self.assertEqual((folders[0]/'input.json').read_bytes(), (folders[1]/'input.json').read_bytes())
            self.assertEqual(coarse.get('turbulence'), fine.get('turbulence'))
            self.assertGreater(fine['cells'],7*coarse['cells'])
            self.assertLess(abs(coarse['inlet_m3_s']/fine['inlet_m3_s']-1),.001)
            self.assertTrue(all(math.isfinite(x['static_rise_Pa']) for x in [coarse,fine]))
