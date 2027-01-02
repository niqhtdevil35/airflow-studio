import {test} from 'node:test';
import assert from 'node:assert/strict';
import {db,initial,solve,copy,validate,fanPressure,adjustableRow,bottomRow,fit,foamLayout} from './engine.js';
import {lattice} from './lbm.js';
import {spec} from './engineering.js';
import {library,register} from './hardware.js';
import {layout} from './design.js';
import {selectPart,selectAssembly,assess,clearance} from './compatibility.js';
import {curves,dataFor,fanData,settings,pumps,measuredNoise,pressureComparison} from './twin-settings.js';
import {components,aging,candidates,spectrum,calibrate,water,cables} from './twin.js';
import {enclosureCAD,surfaces} from './cad.js';
import {caseInput,sameCaseInput} from './case-input.js';
import {simulate} from './volume.js';
import {recordSample,sampleCSV} from './measurements.js';
import {shop} from './analysis.js';
import demo from '../../O11D_RTX4090.json' with {type:'json'};
import reference from '../validation/case6.json' with {type:'json'};

const profile=(extra={})=>validate({...copy(demo.studio),twin:{...settings,...extra}});
const close=(x,y,tol=1e-8)=>assert.ok(Math.abs(x-y)<tol,`${x} vs ${y}`);

test('Archive match checks every serialized CFD field and tolerates floating point rounding',()=>{
  const input=copy(reference);
  input.finArea.gpu+=Number.EPSILON;
  assert.ok(sameCaseInput(input,reference));
  assert.ok(!sameCaseInput({...input,extra:1},reference));
  assert.ok(!sameCaseInput({...input,glass:0},reference));
  assert.ok(!sameCaseInput({...input,fans:{...input.fans}},reference));
  input.fans[0].flow+=1e-7;
  assert.ok(!sameCaseInput(input,reference));
});

test('Twin is opt-in; malformed profiles and unsupported case boundaries are rejected',()=>{
  const old=validate(copy(demo.studio)),before=solve(old);
  assert.equal(before.fans.rear.evidence,undefined);
  for(const bad of [{humidity:101},{source:1.5},{speed:NaN},{other:3},{months:undefined}])assert.throws(()=>profile(bad));
  assert.throws(()=>caseInput(profile({wires:1})),/kablo/);
  const s=profile();delete s.twin;assert.deepEqual(solve(s),before);
  assert.deepEqual(caseInput(profile()),reference);
  assert.equal(reference.fans.length,9);close(Object.values(reference.watts).reduce((a,b)=>a+b),510);
});

test('Raw laboratory and manufacturer points are preserved; RPM, pressure and rotor diameters use matching sources',()=>{
  const raw=copy(curves),models=library.fan.filter(k=>dataFor(db.fan[k]));
  assert.equal(models.length,8);assert.equal(raw.bench.points.flat().length,80);
  for(const id of models){
    const m=db.fan[id],data=dataFor(m),t=spec(profile(),'fan',id);
    close(m.size-2*(t.rim+t.tip),data.diameter);close(t.hub,data.hub);
    for(const source of [1,2])for(const rpm of [800,1250,1700,2500,3300]){
      const {points}=fanData(m,rpm,source);
      assert.equal(points.at(-1)[1],0);
      assert.ok(points.every(([q,p],i)=>!i||q>points[i-1][0]&&p<points[i-1][1]));
    }
  }
  const s=profile({source:2}),r=solve(s),f=r.fans.rear;
  assert.equal(f.evidence.setting,30);close(fanPressure(f,0),1.20*9.80665*(f.rpm/1323)**2);
  assert.equal(curves.bench.noise.length,12);close(measuredNoise(1810),24.7);
  assert.equal(measuredNoise(400),null);close(f.labNoise,measuredNoise(f.rpm));
  assert.ok(spectrum(s,r).rows.find(row=>row.key==='rear').power>0);
  s.tuning={[f.model]:{root:44}};assert.equal(solve(s).fans.rear.evidence,undefined);
  s.fans.rear.curve=[[0,17],[40,0]];assert.deepEqual(solve(validate(s)).fans.rear.curve,s.fans.rear.curve);
  assert.deepEqual(curves,raw);
});

test('P12 Max pressure predictions at 80 measured operating points match independent interpolation',()=>{
  const {rows,overall,groups}=pressureComparison();
  assert.equal(overall.n,80);assert.equal(groups.length,10);
  close(overall.bias,-2.25508338437);close(overall.mae,3.17529194403);close(overall.rmse,4.51216318644);
  close(overall.peak,14.02172169097);
  const f=solve(profile()).fans.rear;
  for(const row of rows)close(fanPressure({...f,rpm:row.rpm},row.cfm),row.predicted);
});

test('STEP assemblies have removable panels, finite coordinates, valid masks and distinct mounting rules',()=>{
  const cases=library.case.filter(k=>db.case[k].step);
  assert.equal(cases.length,14);assert.equal(library.case.filter(k=>db.case[k].limits).length,132);
  for(const key of cases){
    const s=validate(selectPart({...initial(),twin:{...settings}},'case',key)),g=layout(s),{assembly}=db.case[key];
    const parts=enclosureCAD(false,4,false,assembly),open=enclosureCAD(true,4,false,assembly);
    assert.equal(parts.length,open.length+1);
    const glass=parts.find(([name])=>name==='glass')[1];glass.computeBoundingBox();
    assert.ok(glass.boundingBox.max.z>g.W*.8,assembly||key);
    for(const [,mesh] of parts){assert.ok(mesh.attributes.position.array.every(Number.isFinite));mesh.dispose();}
    for(const [,mesh] of open)mesh.dispose();
    if(assembly==='sup01')assert.deepEqual(g.collisions,['CPU · kasa sınırı']);
    else assert.deepEqual(g.collisions,[]);
    if(['compact','vision','xl11'].includes(assembly))assert.ok(s.fans.rear_low);
    if(['l207','d207'].includes(assembly))assert.deepEqual(g.fans.filter(a=>a.panel==='front').map(a=>a.diameter),[140,140]);
    if(assembly==='v100')assert.equal(g.fans.filter(a=>a.panel==='side').length,3);
    if(assembly==='a3')assert.ok(g.fans.filter(a=>a.panel==='side').every(a=>a.horizontal&&a.normal[2]===-1));
    const mask=surfaces(s,g,[g.D/24,g.H/24,g.W/16],[24,24,16],4);
    assert.ok(mask.includes(1)&&mask.includes(0));
  }
});

test('Mini V2 tilts the intake and lowers compatible boards; Vision-M keeps the mixed rear chamber row',()=>{
  let mini=selectAssembly(profile(),'v6_mini2');
  const bottom=layout(mini).fans.find(f=>f.panel==='bottom');
  close(bottom.normal[2],Math.sin(Math.PI/18));
  close(bottom.normal[1]*bottom.p[1]+bottom.normal[2]*bottom.p[2],60.4+bottom.thickness/2);
  mini=selectPart(mini,'cooler','arctic_liquid_freezer_280');
  assert.match(assess(mini).error,/Micro ATX/);
  assert.throws(()=>validate(mini));
  mini=validate(selectPart(mini,'board','v4_1fwelyn_ey0fa1'));
  close(layout(mini).board.p[1]+122,375.7-20.32);
  for(const id of ['v6_vm','v6_vmd']){
    const s=validate(selectAssembly({...initial(),twin:{...settings}},id));
    const bank=layout(s).fans.filter(a=>a.panel==='bank');
    assert.deepEqual(bank.map(f=>f.diameter),[140,120,120]);
    assert.equal(s.fans.bank_rear.dir,1);assert.equal(s.fans.bank_front.dir,0);
    assert.equal(adjustableRow(s,'bank_rear'),false);
    assert.ok(s.fans.rear_low&&s.fans.top_mid);
    s.fans.bank_front.dir=1;s.fans.side_mid.dir=1;
    assert.throws(()=>caseInput(s),/izdüşümleri/);
  }
});

test('STEP picker moves a top AIO to the Vision side and back for a front glass case',()=>{
  const id=name=>library.case.find(k=>db.case[k].assembly===name);
  const s=profile(),vision=validate(selectAssembly(s,id('vision')));
  assert.ok(vision.frontRad&&vision.fans.side_high.rad&&!vision.fans.top_rear);
  const next=validate(selectAssembly(vision,id('v100')));
  assert.ok(!next.frontRad&&next.fans.top_rear.rad&&!next.fans.front_low);
  assert.deepEqual(caseInput(s),reference);
  const a3=validate(selectAssembly(s,id('a3')));
  assert.ok(assess(a3).issues.some(x=>x.includes('daha küçük anakart')));
  assert.throws(()=>caseInput(a3),/çakışma/);
});

test('SUP01 front GPU and rear fan, and 217 INF factory fan dimensions follow the assemblies',()=>{
  const sup=validate(selectAssembly(profile(),'v4_19oqlmn_137kdj7')),g=layout(sup);
  assert.deepEqual(g.gpu.size,[70.1,357.6,149.3]);assert.deepEqual(assess(sup).issues,[]);
  assert.equal(g.occupied.filter(a=>a.normal[2]===1&&sup.fans[a.key].dir===-1).length,6);
  assert.ok(g.occupied.find(a=>a.key==='rear').fanCenter[0]<0);
  assert.equal(caseInput(sup).fans.filter(f=>f.panel==='side').length,6);
  sup.fans.bank_mid.dir=1;assert.ok(Number.isFinite(aging(sup).at(-1).collected));
  const inf=validate(selectAssembly(sup,'v6_inf217'));
  assert.equal(inf.fans.rear.model,'v6_inf140');assert.equal(inf.fans.front_mid.model,'v6_inf170');
  assert.deepEqual(layout(inf).fans.filter(a=>a.panel==='front').map(a=>a.p[1]),[358.6,145.4]);
  assert.throws(()=>selectPart(inf,'fan','standard_140','front_mid'));
  assert.ok(assess(inf).issues.length);assert.throws(()=>caseInput(inf),/çakışma/);
});

test('quick rows respect documented panels and diameter alternatives without a twin',()=>{
  const errors=[];
  for(const id of library.case){
    const c=db.case[id];if(!c.limits)continue;
    const s=validate(selectPart(initial(),'case',id)),g=layout(s),counts={};
    for(const a of g.fans){
      const row=a.panel==='bottom'&&c.limits.shroud120?'shroud':a.panel==='floor'?'bottom':a.panel;
      const key=row+a.diameter;
      counts[key]=(counts[key]??0)+1;
    }
    for(const [key,n] of Object.entries(counts))if(n>(c.limits[key]??0))errors.push([c.name,key,n,c.limits[key]]);
    if(!c.step)assert.deepEqual(layout(validate({...copy(s),twin:{...settings}})).fans,g.fans);
  }
  assert.deepEqual(errors,[]);
});

test('North TG clearance ignores subtraction roundoff but blocks a real 0.04 mm deficit',()=>{
  const s=selectPart(initial(),'case',library.case.find(k=>db.case[k].name==='Fractal Design North'&&db.case[k].window==='Tempered Glass'));
  for(const [cpuDepth,cz,blocked] of [[135,35,false],[134.9,35.1,false],[134.94,35.1,true]]){
    Object.assign(s.design,{cpuDepth,cz});
    const r=clearance(validate(s));
    const issue=r.findings.find(f=>f.code==='CLEARANCE_DEFICIT'&&f.description.includes('CPU / kapak'));
    assert.equal(!!issue,blocked,`${cpuDepth} + ${cz}`);
    assert.equal(r.checks.find(([k])=>k==='CPU / kapak')[1],blocked?-.04:0);
    if(blocked)assert.equal(issue.blocksCfd,true);
  }
});

test('local case based on Y60 does not inherit the stock riser or GPU limits',()=>{
  const base=library.case.find(k=>db.case[k].name==='HYTE Y60');
  const id=register({kind:'case',base,name:'Local mesh test',fields:{width:300,depth:510,height:490,panel:'mesh'}});
  const s=selectPart(initial(),'case',id);
  assert.equal(s.design.vertical,false);
  for(const key of ['verticalOnly','maxGpuThickness','recommendedGpuThickness'])assert.ok(!db.case[id][key]);
  assert.ok(!assess(s).findings.some(f=>['MOUNT_RISER_UNKNOWN','MOUNT_VERTICAL_REQUIRED'].includes(f.code)));
  assert.equal(db.case[base].verticalOnly,true);
  assert.equal(db.case[base].maxGpuThickness,75);
});

test('Y60 stock riser: new selections are vertical, horizontal drafts stay intact and block CFD',()=>{
  const start=initial(),id=library.case.find(k=>db.case[k].name==='HYTE Y60');
  const s=validate(selectPart(start,'case',id));
  assert.equal(start.design.vertical,false);
  assert.equal(s.design.vertical,true);
  assert.deepEqual(layout(s).gpu.size.slice(1),[161,52]);
  assert.equal(assess(s).status,'UNKNOWN');
  assert.ok(!assess(s).issues.some(x=>x.includes('Kablo payı')));
  const old=copy(s);old.design.vertical=false;
  const draft=validate(old);
  assert.equal(draft.design.vertical,false);
  assert.ok(assess(draft).findings.some(f=>f.code==='MOUNT_VERTICAL_REQUIRED'&&f.blocksCfd));
  assert.throws(()=>caseInput(draft),{code:'CFD_MECHANICAL_BLOCKED'});
});

test('Y60 stock GPU thickness separates the 60 mm cooling advice from the 75 mm maximum',()=>{
  const s=selectPart(initial(),'case',library.case.find(k=>db.case[k].name==='HYTE Y60'));
  s.design.vertical=true;
  for(const thick of [60,61,75,76]){
    s.design.thick=thick;
    const report=assess(validate(s));
    const limit=report.findings.find(f=>f.code==='MOUNT_GPU_THICKNESS');
    assert.equal(!!limit,thick>75);
    if(limit)assert.deepEqual([limit.actual,limit.allowed,limit.unit,limit.blocksCfd],[76,75,'mm',true]);
    const unknown=report.findings.find(f=>f.code==='MOUNT_RISER_UNKNOWN');
    assert.equal(unknown?.status,'UNKNOWN');assert.equal(unknown.level,'WARNING');
    assert.equal(unknown.description.includes('60 mm'),thick>60);
    assert.ok(!report.issues.some(x=>x.includes('GPU emiş payı')));
    assert.throws(()=>caseInput(s),{code:'CFD_MECHANICAL_BLOCKED'});
  }
  s.design.glass=true;
  assert.ok(assess(validate(s)).findings.some(f=>f.code==='MOUNT_GPU_THICKNESS'));
});

test('H6 Flow distinguishes the estimated side plug margin from rear cable routing space',()=>{
  for(const name of ['NZXT H6 Flow','NZXT H6 Flow RGB']){
    const s=selectPart(initial(),'case',library.case.find(k=>db.case[k].name===name));
    const issue=assess(s).findings.find(f=>f.code==='CLEARANCE_DEFICIT');
    assert.equal(issue.actual,3);assert.match(issue.description,/tahmini/);
    assert.equal(issue.blocksCfd,true);
    s.design.breadth=158;
    assert.ok(!assess(s).issues.some(x=>x.includes('Kablo payı')));
    s.design.breadth=158.04;
    const report=assess(validate(s));
    const deficit=report.findings.find(f=>f.code==='CLEARANCE_DEFICIT');
    assert.equal(report.status,'FAIL');
    assert.equal(deficit.estimated,true);
    close(deficit.actual,.04);
    assert.equal(report.checks.find(([label])=>label.includes('Kablo payı'))[1],-.04);
    assert.throws(()=>caseInput(s),{code:'CFD_MECHANICAL_BLOCKED'});
  }
});

test('manufacturer rows: dual chambers, North TG and compact quick presets',()=>{
  const get=name=>validate(selectPart(initial(),'case',library.case.find(id=>db.case[id].name===name)));
  const sizes=(s,panel)=>layout(s).fans.filter(a=>a.panel===panel).map(a=>a.diameter);
  for(const [name,dims,side,top,bottom] of [
    ['HYTE Y60',[456,462,285],2,[120,120,120],[120,120]],
    ['HYTE Y70',[470,470,320],3,[140,140],[120,120,120]],
    ...['NZXT H6 Flow','NZXT H6 Flow RGB'].map(name=>[name,[415,435,287],3,[140,140],[140,140]]),
  ]){
    const s=get(name),g=layout(s);
    assert.deepEqual([g.D,g.H,g.W],dims,name);
    assert.deepEqual(sizes(s,'front'),[]);assert.deepEqual(sizes(s,'side'),Array(side).fill(120));
    assert.deepEqual(sizes(s,'top'),top);assert.deepEqual(sizes(s,'bottom'),bottom);
    assert.equal(adjustableRow(s,'side_mid'),!name.includes('H6'));
  }
  const north=get('Fractal Design North');
  assert.deepEqual(sizes(north,'side'),[]);
  assert.deepEqual(sizes(validate(selectPart(north,'fan','standard_140','front_mid')),'front'),[140,140]);
  for(const [id,assembly] of [['lian_li_a3_matx','a3'],['lian_li_lancool_207','l207']]){
    const x=validate(selectPart(initial(),'case',id)),y=get(db.case[library.case.find(k=>db.case[k].assembly===assembly)].name);
    assert.deepEqual(Object.keys(x.fans),Object.keys(y.fans));
    const row=s=>layout(s).fans.filter(a=>a.panel===(assembly==='a3'?'side':'bottom')).map(a=>[a.normal,a.p[0]]);
    assert.deepEqual(row(x),row(y));
  }
});

test('legacy quick profile keeps user settings and blocks an overpopulated row for CFD',()=>{
  const s=initial();s.case=library.case.find(k=>db.case[k].name==='Fractal Design Pop Air');
  s.fans.front_mid.rpm=975;s.mounts={front_mid:[0,0,0]};
  const old=validate(copy(s));assert.deepEqual(old.fans,s.fans);assert.deepEqual(old.mounts,s.mounts);
  assert.ok(assess(old).findings.some(f=>f.code==='MOUNT_CAPACITY'&&f.blocksCfd));
  const next=validate(selectPart(old,'case',old.case));
  assert.equal(next.fans.front_high,undefined);assert.equal(next.fans.front_mid.rpm,975);
});

test('legacy V100 quick rows remain editable and blocked until reselected',()=>{
  const s=initial();s.case='v4_1xgmbx2_iq3dh8';
  s.fans.rear.rpm=950;
  const old=validate(copy(s));
  assert.deepEqual(old.fans.front_mid,s.fans.front_mid);
  assert.ok(assess(old).findings.some(f=>f.code==='MOUNT_CAPACITY'&&f.blocksCfd));
  const edited=validate(selectPart(old,'fan','standard_140','rear'));
  assert.deepEqual(edited.fans.front_mid,s.fans.front_mid);
  assert.equal(edited.fans.rear.model,'standard_140');
  const next=validate(selectPart(old,'case',old.case));
  assert.equal(next.fans.front_mid,undefined);
  assert.ok(next.fans.side_mid);
  assert.equal(next.fans.rear.rpm,950);
});

test('legacy Compact accepts a single updated roof row without replacing other rows',()=>{
  const old=selectPart(initial(),'case','v4_1d3or5w_h0da9s');
  delete old.fans.rear_low;
  old.fans.side_mid.rpm=975;
  const changed=validate(selectPart(validate(old),'fan','standard_120','top_rear'));
  assert.equal(changed.fans.top_mid.dir,0);
  assert.deepEqual(changed.fans.side_mid,old.fans.side_mid);
  assert.equal(changed.fans.rear_low,undefined);
  assert.deepEqual(validate(selectPart(changed,'fan','standard_140','top_rear')).fans,old.fans);
  delete changed.fans.top_front;
  assert.throws(()=>validate(changed));
});

for(const [id,label,slot,model] of [
  ['v4_p67e0n_199nnkd','A3','side_mid','standard_140'],
  ['v4_1vc1h8a_1w4575i','EVO XL','top_rear','standard_120'],
])test(`legacy ${label} changes one diameter without refitting other panels`,()=>{
  // RC9 quick picks had two 140 mm roof slots and a single rear exhaust.
  const old=initial();
  old.case=id;
  const intake=old.fans.front_mid;
  for(const suffix of ['high','mid','low']){
    delete old.fans['front_'+suffix];
    if(label!=='A3'||suffix!=='high')old.fans['side_'+suffix]={...intake};
  }
  old.fans.rear.rpm=975;
  old.mounts={rear:[0,0,0]};
  const before=copy(validate(old)),panel=slot.split('_')[0];
  const other=s=>Object.fromEntries(Object.entries(s.fans).filter(([key])=>!key.startsWith(panel+'_')));
  const changed=validate(selectPart(copy(before),'fan',model,slot));
  assert.deepEqual(other(changed),other(before));
  assert.deepEqual(changed.mounts,before.mounts);
  const row=Object.entries(changed.fans).filter(([key])=>key.startsWith(panel+'_'));
  assert.deepEqual(row.map(([,f])=>f.model),Array(label==='A3'?2:3).fill(model));
  if(label==='EVO XL')assert.equal(changed.fans.top_mid.dir,0);
});

test('legacy quick A3 opens unsupported roof 280 as a blocked draft',async()=>{
  const old=selectPart(initial(),'case','lian_li_a3_matx');
  for(const key of ['side_high','side_mid','side_low','top_mid'])delete old.fans[key];
  const aio=selectPart(initial(),'cooler','arctic_liquid_freezer_280');
  old.cooler=aio.cooler;
  for(const key of ['front_mid','front_low','top_rear','top_front'])old.fans[key]=aio.fans[key];
  const s=validate(copy(old));
  assert.deepEqual(s.fans,old.fans);
  assert.equal(assess(s).cfdBlocked,true);
  assert.throws(()=>caseInput(s),{code:'CFD_MECHANICAL_BLOCKED'});
  await assert.rejects(simulate(s,16),{code:'CFD_MECHANICAL_BLOCKED'});
  assert.throws(()=>validate(selectPart(selectPart(initial(),'case',old.case),'cooler',old.cooler)));
});

test('legacy SUP01 intake AIO retains direction but cannot run CFD',()=>{
  const old=selectPart(initial(),'cooler','asus_rog_ryujin_360',null,true);
  old.case='v4_19oqlmn_137kdj7';
  const s=validate(copy(old));
  assert.equal(s.fans.front_mid.dir,1);
  assert.ok(assess(s).cfdBlocked);
});

test('H6 front-right rejects radiators and thick top radiators block CFD',()=>{
  const h6=selectPart(initial(),'case','v4_15bydgz_ybksyn');
  const thick=library.cooler.find(k=>db.cooler[k].radiator_size===360&&db.cooler[k].radDepth>30);
  assert.throws(()=>validate(selectPart(h6,'cooler',thick,null,true)));
  const report=assess(selectPart(h6,'cooler',thick,null,false));
  assert.ok(report.findings.some(f=>f.code==='RADIATOR_THICKNESS'&&f.allowed===30&&f.blocksCfd));
  const old={...h6};delete old.panelLayout;
  const draft=selectPart(old,'cooler','asus_rog_ryujin_360',null,true);
  assert.equal(assess(validate(draft)).cfdBlocked,true);
  assert.ok(draft.fans.side_mid.rad);
});

test('All 118 panel templates follow published row counts, including diameter changes',()=>{
  const ids=library.case.filter(id=>db.case[id].limits&&!db.case[id].step);
  assert.equal(ids.length,118);
  const original={...initial(),twin:{...settings}},saved=copy(original);
  function check(s){
    const table=db.case[s.case].limits,g=layout(validate(copy(s)));
    for(const panel of ['front','rear','bottom','side','top']){
      const row=g.fans.filter(a=>a.panel===panel);
      const source=panel==='bottom'&&table.shroud120?'shroud':panel;
      if(!row.length){assert.ok(!table[source+'120']&&!table[source+'140']);continue;}
      assert.equal(row.length,table[source+row[0].diameter],db.case[s.case].name+' '+panel);
      assert.ok(row.every(a=>a.diameter===row[0].diameter&&a.p.every(Number.isFinite)));
      assert.equal(new Set(row.map(a=>a.p.join(','))).size,row.length);
    }
    assert.ok(Number.isFinite(solve(s).gpuT));
  }
  for(const id of ids){
    const s=selectAssembly(original,id,true);check(s);
    for(const [key,f] of Object.entries(s.fans)){
      if(!original.fans[key])assert.equal(f.dir,0);
      if(!adjustableRow(s,key))continue;
      const next=selectPart(s,'fan',db.fan[f.model].size===120?'standard_140':'standard_120',key);
      check(next);check(selectPart(next,'fan',f.model,key));
    }
    assert.equal(validate(selectPart(s,'case',original.case)).panelLayout,undefined);
  }
  assert.deepEqual(original,saved);
  assert.throws(()=>validate({...profile(),panelLayout:true}));
});

test('Flux Pro exposes the same three shroud intakes from quick, library and panel selection',()=>{
  const catalog=library.case.find(k=>db.case[k].name==='Antec FLUX PRO');
  const keys=['bottom_rear','bottom_mid','bottom_front'];
  for(const [id,table] of [['antec_flux_pro',false],[catalog,false],[catalog,true]]){
    let s=selectAssembly(table?{...initial(),twin:{...settings}}:initial(),id,table);
    assert.deepEqual(bottomRow(s),{keys,size:120,shroud:true});
    assert.ok(keys.every(k=>s.fans[k].dir===0));
    assert.throws(()=>selectPart(s,'fan','standard_140','bottom_rear'),/çapı/);
    const before=solve(s);
    for(const k of keys)s=validate(selectPart(s,'fan','standard_120',k));
    const r=solve(s),g=layout(s),{grid,w}=lattice(s,r);
    assert.ok(solve(s,true).input>solve({...s,fans:Object.fromEntries(Object.entries(s.fans).map(([k,f])=>[k,keys.includes(k)?{...f,dir:0}:f]))},true).input);
    assert.ok(r.net.internal>before.net.internal);
    close(r.input,Object.values(r.fans).filter(f=>f.dir===1&&f.external).reduce((v,f)=>v+f.q,0));
    assert.equal(assess(s).issues.some(v=>v.includes('Alt:')),false);
    const row=g.occupied.filter(a=>a.panel==='bottom');
    assert.equal(new Set(row.map(a=>a.p[0])).size,3);
    for(const fan of row){
      assert.deepEqual(fan.normal,[0,1,0]);
      assert.ok(r.fans[fan.key].q>0);
      assert.ok(grid[4*((Math.round(g.floor/4)-1)*w+Math.round(fan.p[0]/4))+2]>0);
    }
    s.fans.bottom_front.rpm=875;
    for(const front of [false,true]){
      const aio=validate(selectPart(s,'cooler','arctic_liquid_freezer_360',null,front));
      for(const k of keys)assert.deepEqual(aio.fans[k],s.fans[k]);
    }
    const legacy=copy(s);delete legacy.fans.bottom_mid;
    assert.equal(validate(legacy).fans.bottom_mid.dir,0);
    assert.equal(legacy.fans.bottom_front.rpm,875);
  }
  const old={...initial(),case:'antec_flux_pro'};
  const before=solve(old);validate(old);
  assert.deepEqual(solve(old).fans,before.fans);
});

test('Lower fan rows: every documented size, compact cases, JSON and 3-to-2 changes',()=>{
  let records=0;
  for(const id of library.case){
    const s=selectPart(initial(),'case',id),c=db.case[id],row=bottomRow(s);
    if(c.limits?.bottom120||c.limits?.shroud120)assert.ok(row,c.name);
    if(!row)continue;
    records++;
    if(c.limits?.bottom120||c.limits?.shroud120)assert.equal(row.keys.length,c.limits.shroud120||c.limits.bottom120,c.name);
    const sizes=adjustableRow(s,'bottom_rear')?[120,140]:[row.size];
    for(const size of sizes){
      let x=selectPart(s,'fan','standard_'+size,'bottom_rear');
      for(const k of bottomRow(x).keys)x=selectPart(x,'fan','standard_'+size,k);
      const occupied=layout(validate(copy(x))).occupied.filter(a=>a.panel==='bottom');
      assert.equal(occupied.length,bottomRow(x).keys.length,c.name);
      assert.ok(occupied.every(f=>f.diameter===size&&x.fans[f.key].dir===1),c.name);
      assert.ok(Number.isFinite(solve(x).input));
    }
  }
  assert.ok(records>=89);
  const get=name=>selectPart(initial(),'case',library.case.find(id=>db.case[id].name===name));
  const y70=get('HYTE Y70');y70.mounts={bottom_mid:[3,0,0]};
  const pair=validate(selectPart(y70,'fan','standard_140','bottom_rear'));
  assert.equal(pair.fans.bottom_mid,undefined);assert.equal(pair.mounts,undefined);
  assert.equal(validate(selectPart(pair,'fan','standard_120','bottom_front')).fans.bottom_mid.dir,0);
  const h6=get('NZXT H6 Flow');assert.equal(h6.fans.bottom_front.model,'standard_140');
  assert.throws(()=>selectPart(h6,'fan','standard_120','bottom_front'),/çapı/);
  assert.equal(bottomRow(get('Fractal Design Focus G')).keys.length,1);
  assert.equal(bottomRow(get('NZXT H7 Flow (2022)')),undefined);
});

test('Manual lower row is profile-local, bounded, and cannot override published rows or the CFD mesh',()=>{
  const s=initial();s.lowerOverride={count:3,size:120};fit(s);
  assert.equal(bottomRow(validate(copy(s))).manual,true);
  assert.equal(s.fans.bottom_mid.dir,0);
  s.fans.bottom_mid.dir=1;
  assert.throws(()=>foamLayout(s));
  const x=validate(selectPart(s,'cooler','arctic_liquid_freezer_360'));
  assert.equal(x.fans.bottom_mid.dir,1);
  const flux=validate(selectPart(x,'case','antec_flux_pro'));
  assert.equal(flux.lowerOverride,undefined);
  assert.throws(()=>validate({...flux,lowerOverride:s.lowerOverride}));
  assert.throws(()=>validate({...s,lowerOverride:{count:4,size:120}}));
  assert.throws(()=>validate({...s,lowerOverride:{count:2,size:170}}));
  const itx=selectPart(initial(),'case','itx');
  assert.throws(()=>validate({...itx,lowerOverride:{count:3,size:140}}));
  assert.equal(bottomRow(initial()),undefined);
});

test('Panel-only AIO picker rejects missing rows and the advisor prices radiator pairs',()=>{
  const s=profile(),id=library.case.find(k=>db.case[k].name==='Fractal Design Core 1100');
  assert.throws(()=>selectAssembly(s,id,true),/Tabloda/);
  s.design.pushPull=true;
  assert.match(assess(s).issues.join(' '),/83\.5 mm/); // 25 + 38 + 25 mm, upper position
  assert.equal(shop(s,{standard_120:10},30,'cpu').length,0);
  s.boardLow=true; // 103.8 mm clearance
  const offers=shop(s,{standard_120:10},30,'cpu');
  assert.ok(offers.some(x=>x.price===20&&x.title.includes('2 ×')));
});

test('Hoses and cables affect the volume mesh and follow the route editor',()=>{
  const s=profile(),g=layout(s),dims=[34,34,20],cell=[g.D/34,g.H/34,g.W/20];
  const mask=()=>surfaces(s,g,cell,dims,4);
  const before=mask();assert.equal(cables(s).length,2);
  assert.ok(cables(s).every(r=>r.length<r.available&&r.margin>0&&r.bend>0));
  s.twin.hoseY=-75;const after=mask();assert.notDeepEqual(after,before);
  s.twin.wires=1;assert.notDeepEqual(mask(),after);assert.equal(cables(s).length,5);
  s.twin.bend=80;assert.ok(cables(s)[0].margin<0);
});

test('Series and parallel hydraulics, pressure losses, block power and radiator heat conservation',()=>{
  const s=profile(),r=solve(s),c=components(s,r);close(c.die+c.vram+c.vrm,r.g);
  for(const {head,free} of pumps)for(const parallel of [0,1])for(const rad2 of [0,360]){
    const h=water({...settings,head,free,parallel,rad2},r);
    close(h.drop,h.losses.reduce((a,b)=>a+b));close(h.C*(h.hot-h.cold),r.w+r.g);
    if(parallel){close(h.cpuQ+h.gpuQ,h.q);close(h.cpuQ**2*settings.cpuK,h.gpuQ**2*settings.gpuK);}
    else close(h.cpuOut,h.hot);
    if(!rad2)close(h.afterRad1,h.cold);
  }
  assert.equal(water({...settings,speed:0},r),null);
});

test('Environmental response, dust mass and candidate feasibility are evaluated without mutating the profile',()=>{
  const s=profile(),saved=copy(s),h=aging(s);
  assert.ok(solve(profile({cabinet:1})).ambientIn>solve(s).ambientIn);
  assert.ok(h.at(-1).collected>0&&h.at(-1).q<h[0].q);
  assert.equal(aging(profile({dust:0})).at(-1).passed,0);
  const options=candidates(s);assert.ok(options.length>0);
  for(const x of options){assert.deepEqual(assess(validate(x.next)).issues,[]);assert.ok(x.energy>0);}
  assert.deepEqual(s,saved);
});

test('Sensor recording: names, units, run order and valid CSV round-trip with synthetic readings',()=>{
  const rows=[['cpu',50,'W'],['gpu',180,'W'],['t1',38,'°C'],['t2',42,'°C']];
  const ids=rows.map(r=>r[0]),samples=[];
  for(const invalid of [rows.slice(1),[...rows,rows[0]],[['cpu',10,'V'],...rows.slice(1)]])
    assert.throws(()=>recordSample(samples,invalid,ids,'A',22));
  assert.throws(()=>recordSample(samples,rows,ids,'B',22));
  assert.throws(()=>recordSample(samples,rows,ids,'A',NaN));
  assert.equal(samples.length,0);
  for(const phase of ['A','A','B','B'])recordSample(samples,[...rows].reverse(),ids,phase,22);
  assert.throws(()=>recordSample(samples,rows,ids,'A',22));
  assert.throws(()=>recordSample(samples,rows,['gpu','cpu','t1','t2'],'B',22));
  assert.equal(samples.length,4);assert.equal(calibrate(profile(),sampleCSV(samples)).test,2);
});

test('Automatic capture leaves two control rows available at the CSV limit',()=>{
  const rows=[['cpu',50,'W'],['gpu',180,'W'],['t1',38,'°C'],['t2',42,'°C']];
  const ids=rows.map(r=>r[0]),samples=[];
  const add=run=>recordSample(samples,rows,ids,run,22);
  for(let i=0;i<4998;i++)add('A');
  assert.throws(()=>add('A'),/B deneyi/);
  add('B');add('B');assert.throws(()=>add('B'),/5.000/);
  assert.equal(samples.length,5000);assert.equal(calibrate(profile(),sampleCSV(samples)).test,2);
});

test('Synthetic CSV regression: held-out measurements do not influence the fitted offsets',()=>{
  const s=profile(),train='run,room,cpuW,gpuW,cpuC,gpuC\nA,22,50,180,38,42\nA,22,60,200,40,45';
  assert.throws(()=>calibrate(s,train));assert.throws(()=>calibrate(s,train+'\nB,22,,200,40,45'));
  const first=calibrate(s,train+'\nB,23,50,180,39,43\nB,23,60,200,41,46');
  const second=calibrate(s,train+'\nC,23,50,180,50,51\nC,23,60,200,55,57');
  assert.deepEqual(first.offsets,second.offsets);assert.notDeepEqual(first.rmse,second.rmse);
  assert.ok(first.mae.every((x,i)=>x>=0&&x<=first.rmse[i]+1e-10));assert.notDeepEqual(first.mae,second.mae);
  assert.ok(first.rmse[2]<first.rmse[0]&&first.rmse[3]<first.rmse[1]);
});
