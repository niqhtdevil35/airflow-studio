import unittest,json,tempfile,math
from unittest.mock import patch
from pathlib import Path
from case8 import residuals,disk,fields,rho,solve
from case6 import grid8
from release_check import check_candidate

class Candidate(unittest.TestCase):
    def test_js_rear_port_to_python(self):
        import subprocess
        from case8 import check_disk
        script = '''
            import {case8Input} from './case-input.js';
            import profile from '../../profiles/o11d.json' with {type:'json'};
            const inputs=[];
            for(const [mode,values] of [['rail',[-.01,-.009999,0,.009999,.01]],
                                        ['bracket',[0,.000001,.01,20,29.999999,30]]]){
                const s=structuredClone(profile.studio);
                s.fans.rear.mountMode=mode;
                for(const x of values){s.mounts={rear:[x,0,0]};inputs.push(case8Input(s))}
            }
            console.log(JSON.stringify(inputs));
        '''
        raw=subprocess.check_output(['node','--input-type=module','-e',script],
                                    cwd=Path(__file__).resolve().parents[1]/'studio')
        inputs=json.loads(raw)
        self.assertEqual(len(inputs),11)
        for item in inputs:
            fan=item['fans'][0]
            with self.subTest(mode=fan['mode'],x=fan['center'][0]):
                self.assertEqual(fan['key'],'rear')
                check_disk(item['box'],fan)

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
        rear=cfg['fans'][0]
        self.assertEqual(rear['center'],[16.5,325.5,214.24])
        fan=dict(rear,center=rear['center'].copy(),normal=[1,0,0],thickness=25)
        first,c1,_=disk(cfg,38,fan);fan['center'][0]+=20;second,c2,_=disk(cfg,38,fan)
        self.assertNotEqual(first,second);self.assertGreater(c2[0],c1[0]);self.assertAlmostEqual(10*rho,11.96)
        fan['center'][0]=46.5  # +30 mm inclusive
        self.assertTrue(disk(cfg,38,fan)[0])
        self.assertEqual(rear['center'],[16.5,325.5,214.24])

    def test_rear_disk_offset_before_grid(self):
        cfg=json.loads((Path(__file__).resolve().parents[1]/'validation/case6.json').read_bytes())
        rear=cfg['fans'][0]
        for offset in [(-1,0,0),(31,0,0),(100,0,0),(20,1,0),(20,0,1),(math.nan,0,0)]:
            with self.subTest(offset=offset):
                center=[x+d for x,d in zip(rear['center'],offset)]
                fan=dict(rear,center=center,normal=[1,0,0],thickness=25)
                with patch('case8.case6.cells',side_effect=AssertionError('grid requested before validation')):
                    with self.assertRaises(ValueError):disk(cfg,38,fan)

    def test_solve_validates_disk_before_run(self):
        box=json.loads((Path(__file__).resolve().parents[1]/'validation/case6.json').read_bytes())
        fan=dict(box['fans'][0],key='rear',mode='disk',normal=[1,0,0],thickness=25)
        config=dict(schema=8,box=box,fans=[fan])
        with tempfile.TemporaryDirectory() as tmp, patch('case8.case6.run',side_effect=RuntimeError('stop before CFD')) as run:
            for i,center in enumerate([[116.5,325.5,214.24],[36.5,326.5,214.24],[math.nan,325.5,214.24]]):
                with self.subTest(center=center):
                    fan['center']=center
                    with self.assertRaises(ValueError):solve('disk',Path(tmp)/str(i),38,550,config)
            run.assert_not_called()
            fan['center']=[36.5,325.5,214.24]
            with self.assertRaisesRegex(RuntimeError,'stop before CFD'):solve('disk',Path(tmp)/'valid',38,550,config)
            self.assertEqual(run.call_args.args[0]['fans'][0]['center'],[16.5,325.5,214.24])

    def test_rear_reference_must_still_be_seated(self):
        from case8 import check_disk
        cfg=json.loads((Path(__file__).resolve().parents[1]/'validation/case6.json').read_bytes())
        rear=cfg['fans'][0]
        for thickness in [24,25,28]:
            rear['center']=[4+thickness/2,326.5,214.24]
            check_disk(cfg,dict(rear,normal=[1,0,0],thickness=thickness))
        # case8Input preserves both inclusive endpoints of the 25 mm fan seat.
        for x in [16.49,16.490001,16.5,16.509999,16.51]:
            rear['center']=[x,325.5,214.24]
            for shift in [0,.000001,29.999999,30]:
                with self.subTest(x=x,shift=shift):
                    check_disk(cfg,dict(rear,center=[x+shift,325.5,214.24],normal=[1,0,0],thickness=25))
            for shift in [-.000001,30.000001]:
                with self.subTest(x=x,shift=shift), self.assertRaisesRegex(ValueError,'0–30 mm'):
                    check_disk(cfg,dict(rear,center=[x+shift,325.5,214.24],normal=[1,0,0],thickness=25))
        for x in [16.4899,16.489999,16.510001,16.5101]:
            rear['center']=[x,325.5,214.24]
            with self.subTest(x=x), self.assertRaises(ValueError):
                check_disk(cfg,dict(rear,normal=[1,0,0],thickness=25))
        for center,normal,thickness in [([116.5,325.5,214.24],[1,0,0],25),
                                       ([16.5,350,214.24],[1,0,0],25),
                                       ([16.5,325.5,216],[1,0,0],25),
                                       ([16.5,325.5,214.24],[True,False,False],25),
                                       ([4.5,325.5,214.24],[1,0,0],True)]:
            rear['center']=center
            with self.subTest(center=center), self.assertRaises(ValueError):
                check_disk(cfg,dict(rear,normal=normal,thickness=thickness))
