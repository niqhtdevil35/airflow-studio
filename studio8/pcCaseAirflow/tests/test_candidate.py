import unittest,json,tempfile,math
from pathlib import Path
from case8 import residuals,disk,fields,rho
from case6 import grid8
from release_check import check_candidate

class Candidate(unittest.TestCase):
    def test_tamper(self):
        with tempfile.TemporaryDirectory() as tmp:
            p=Path(tmp)
            for name in ['AirflowStudio.exe','pc_airflow_studio.html','pcCaseAirflow/pc_airflow_studio.html','KULLANIM.md','TEST.md','CFD.md','DEGISIKLIKLER.md','olcum.csv','Kaynak/pcCaseAirflow/studio/engine.js','Kaynak/pcCaseAirflow/case8.py','Gorseller/once/desktop.jpg','Gorseller/sonra/desktop.jpg','Profiller/demo.json']:
                file=p/name;file.parent.mkdir(parents=True,exist_ok=True);file.write_bytes(b'8.0-rc test')
            file.write_text('{"version":8,"studio":{"fans":{"rear":{}}}}')
            self.assertEqual(check_candidate(p,write=True),check_candidate(p))
            (p/'TEST.md').write_text('modified after build')
            with self.assertRaisesRegex(ValueError,'Manifest mismatch'):check_candidate(p)
            (p/'pc_airflow_studio.html').write_text('changed')
            with self.assertRaisesRegex(ValueError,'HTML'):check_candidate(p,write=True)

    def test_last_200_strict(self):
        step=''.join(f'Solving for {name}, Initial residual = 1e-6,\n' for name in fields)
        bad=step.replace('1e-6','1e-5',1)
        self.assertFalse(residuals(bad+step*199,200)[1]);self.assertTrue(residuals(bad+step*200,201)[1])
        self.assertFalse(residuals(step*199,199)[1])
        with self.assertRaises(ValueError):residuals(step,2)

    def test_mesh_and_pressure(self):
        cfg=json.loads((Path(__file__).resolve().parents[1]/'validation/case6.json').read_bytes())
        for ax,end in zip(grid8(cfg,(26,26,16)),cfg['mm']):
            self.assertEqual((ax[0],ax[-1]),(0,end));self.assertTrue(all(x<y for x,y in zip(ax,ax[1:])))
        fan=dict(cfg['fans'][0],normal=[1,0,0],thickness=25)
        first,c1,_=disk(cfg,38,fan);fan['center'][0]+=20;second,c2,_=disk(cfg,38,fan)
        self.assertNotEqual(first,second);self.assertGreater(c2[0],c1[0]);self.assertAlmostEqual(10*rho,11.96)
