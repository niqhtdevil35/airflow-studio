"""Run from pcCaseAirflow with python -m unittest discover -s tests -v."""
import csv
import json
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


class AirflowTests(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        for folder in ('config', 'scripts'):
            shutil.copytree(ROOT / folder, self.root / folder, ignore=shutil.ignore_patterns('__pycache__'))
        shutil.copy(ROOT / 'configure_pc.py', self.root)
        shutil.copy(ROOT / 'studio_cfd.py', self.root)
        self.model = self.root / 'config/model.json'

    def invoke(self, *args, success=True):
        proc = subprocess.run([sys.executable, '-X', 'utf8', *args], cwd=self.root,
                              capture_output=True, encoding='utf8')
        self.assertEqual(proc.returncode == 0, success, proc.stdout + proc.stderr)
        return proc.stdout

    def test_invalid_values_leave_config_untouched(self):
        original = self.model.read_bytes()
        for args in (['--layout', '..'], ['--gpu-watts', 'nan'], ['--fan-rpm', '-50'],
                     ['--mpi-ranks', '1'], ['--bottom-fans', '2'], ['--top-fans', '3']):
            self.invoke('configure_pc.py', *args, success=False)
            self.assertEqual(original, self.model.read_bytes())

    def test_case_generation(self):
        for variant in ('', 'aio', 'pump', 'viewer'):
            folder = self.root / 'mesh' / variant / 'constant/polyMesh'
            folder.mkdir(parents=True)
            for f in ('boundary', 'points', 'faces', 'owner', 'neighbour'):
                (folder / f).touch()
        cfg = json.loads(self.model.read_text())
        for name in cfg['layouts']:
            self.invoke('scripts/make_case.py', name)
        self.invoke('scripts/make_case.py', 'positive', '--dust')
        self.assertTrue((self.root / 'runs/positive_dust/0/dustU').is_file())
        self.invoke('configure_pc.py', '--room-temp', '25', '--cooler', 'arctic_liquid_freezer_280')
        self.invoke('scripts/make_case.py', 'custom_personal')
        run = self.root / 'runs/custom_personal'
        self.assertIn('internalField uniform 298.15;', (run / '0/T').read_text())
        self.assertNotIn('fan_top_mid', (run / '0/U').read_text())
        self.assertEqual(cfg['roomTemperature_K'], json.loads(self.model.read_text())['roomTemperature_K'])
        self.invoke('scripts/make_case.py', 'custom_personal', '--dust', success=False)

    def test_incomplete_and_complete_records(self):
        base = self.root / 'runs/custom_personal/postProcessing'
        out = self.root / 'results/summary.csv'
        out.parent.mkdir()
        out.write_text('layout,samples\ncustom_personal,101\n')
        for times in ((0.02, 0.04), (6, 7, 8)):
            for q in ['gpuIntake', 'cpuIntake', 'casePressure'] + [f'vent_{v}_{s}' for v in ('front','top','slots') for s in ('net','absolute')]:
                folder = base / q / '0'
                folder.mkdir(parents=True, exist_ok=True)
                f = 'volFieldValue.dat' if q == 'casePressure' else 'surfaceFieldValue.dat'
                value = 300.15 if q.endswith('Intake') else 0
                (folder / f).write_text(''.join(f'{t} {value}\n' for t in times))
            self.invoke('scripts/summarize.py')
            with out.open() as f:
                row = next(csv.DictReader(f))
            if times[-1] < 6:
                self.assertEqual(row['samples'], '101')
            else:
                self.assertAlmostEqual(float(row['gpu_rise_C']), 5)
                self.assertEqual(row['samples'], '3')

    @unittest.skipUnless(shutil.which('node'), 'Node.js required')
    def test_v2_to_openfoam(self):
        code = """
        import {initial,fit,foamLayout,db} from './engine.js';
        const items=[];
        for(const cooler of Object.keys(db.cooler))for(const frontRad of [false,true]){
            if(frontRad&&db.cooler[cooler].radiator_size!==360)continue;
            const studio={...initial(),cooler,frontRad};fit(studio,true);
            items.push({version:2,studio,layout:foamLayout(studio)});
        }
        console.log(JSON.stringify(items));
        """
        items = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', code], cwd=ROOT/'studio'))
        file = self.root / 'test.json'
        for item in items:
            file.write_text(json.dumps(item))
            before = json.loads(self.model.read_text())['layouts']
            self.invoke('studio_cfd.py', str(file))
            after = json.loads(self.model.read_text())['layouts']
            name, = after.keys() - before.keys()
            self.assertEqual(after.pop(name), item['layout'])
            self.assertEqual(before, after)
            mesh = self.root / 'mesh' / item['layout']['geometry'] / 'constant/polyMesh'
            mesh.mkdir(parents=True, exist_ok=True)
            for f in ('boundary', 'points', 'faces', 'owner', 'neighbour'):
                (mesh / f).touch()
            self.invoke('scripts/make_case.py', name)
            self.assertTrue((self.root/'runs'/name/'0/U').exists())
        before = self.model.read_bytes()
        for change in ({'design': dict(item['studio']['design'], gx=15)}, {'calibration': [.1, .2]}, {'mesh': 'abc'},
                       {'gpu': 'v4_gpu'}, {'cooler': 'local_aio'}, {'board': 'v4_board'}, {'pull': False},
                       {'fans': {'rear': {'model': 'local_fan'}}}):
            file.write_text(json.dumps(dict(item, studio=dict(item['studio'], **change))))
            self.invoke('studio_cfd.py', str(file), success=False)
        del item['studio']['design']  # V2 exports predate the design settings.
        file.write_text(json.dumps(item))
        self.invoke('studio_cfd.py', str(file), '--check')
        self.assertEqual(before, self.model.read_bytes())
        item['layout']['roomTemperature_K'] = 'invalid'
        file.write_text(json.dumps(item))
        self.invoke('studio_cfd.py', str(file), success=False)
        self.assertEqual(before, self.model.read_bytes())

    @unittest.skipUnless(shutil.which('node'), 'Node.js required')
    def test_studio_commands_match_json(self):
        data = subprocess.check_output(['node', 'tests/studio.js'], cwd=ROOT, encoding='utf8')
        for example in json.loads(data):
            self.invoke(*example['cli'].split()[1:])
            self.assertEqual(example['layout'], json.loads(self.model.read_text())['layouts']['custom_personal'])
