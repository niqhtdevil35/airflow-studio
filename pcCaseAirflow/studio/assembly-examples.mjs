// Reproducible examples; generated profiles do not change a user's catalog or defaults.
import {writeFileSync, mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import {db,validate,copy,solve} from './engine.js';
import {selectAssembly,selectPart,assess} from './compatibility.js';
import {library} from './hardware.js';
import {cables} from './twin.js';
import {caseInput} from './case-input.js';
import {settings} from './twin-settings.js';
import demo from '../../O11D_RTX4090.json' with {type:'json'};

const target=new URL('../../Airflow_Studio_6_Profiller/',import.meta.url);
mkdirSync(target,{recursive:true});
const meshDir=new URL('../validation/assemblies6/',import.meta.url);
mkdirSync(meshDir,{recursive:true});
const lines=['# Airflow Studio 6.0 · Kasa örnekleri','',
  '**Profiller → İçe aktar** ile bir JSON seçin. Bu örnekler [Studio](../pc_airflow_studio.html) içindeki yerleşim ve hortum kontrollerinden geçti. Ölçülmüş performans veya fiziksel montaj garantisi sağlamaz. Farklı sistemlerin sıcaklıklarıyla kasa sıralaması yapmayın.','',
  'Tüm örnekler Ryzen 5 7600 ve 32 GB DDR5 kullanır. AIO sistemlerinde ASUS RTX 4090, ARCTIC Liquid Freezer III 360 ve MSI 1.000 W kullanıldı. Diğerlerinde PNY RTX 4070 SUPER, Thermalright Assassin X 120 Refined SE ve 850 W PSU seçildi. SFX için gerekebilecek adaptörü ve kablo payını kontrol edin.','',
  '[Toplu görünüm](../Airflow_Studio_6_Kasalar.jpg) · [OpenFOAM deneyleri ve yakınsama](../pcCaseAirflow/validation/assemblies6/README.md) · Son sütundaki JSON, OpenFOAM kutu modeli içindir. Studio’ya ilk sütundaki profili yükleyin.','',
  '| Kasa ve profil | GPU | Anakart | PSU | Panel fanı | Görüntü | CFD girdisi |','|---|---|---|---|---:|---|---|'];
for(const id of library.case.filter(id=>db.case[id].step)){
  const {name,assembly:key='o11d'}=db.case[id];
  const base=validate({...copy(demo.studio),detail:2,twin:{...settings,studio:1}});
  let s=selectAssembly(base,id);
  const aio=['o11d','vision','xl11','sup01'].includes(key);
  if(!aio){
    const parts={gpu:'v5_gpu_vcg4070s12dfxpb1_o',cooler:'v4_m5jlyl_1emt14h',
      psu:['a3','l207','d207'].includes(key)?'v4_1excboi_8ru3x2':'v4_1ftaw3d_1co7myj'};
    if(['a3','vm','vmd'].includes(key))parts.board='v4_1fwelyn_ey0fa1';
    for(const [kind,part] of Object.entries(parts))s=selectPart(s,kind,part);
    if(key==='a3')for(const [slot,fan] of Object.entries(s.fans))if(slot.startsWith('side_'))fan.dir=0;
  }
  if(key==='vision')Object.assign(s.twin,{hoseY:20,hoseZ:-48});
  if(key==='sup01')s.twin.hoseY=12;
  const r=solve(validate(s));
  assert.deepEqual(assess(s).issues,[],name);
  assert.ok(r.input>0&&r.output>0&&!r.unstable&&!r.limited,name);
  for(const h of cables(s))assert.ok(h.length<=h.available&&h.margin>=0&&h.bend>=3*h.diameter,name);
  const cfg=caseInput(s),count=cfg.fans.length;
  writeFileSync(new URL(key+'.json',meshDir),JSON.stringify(cfg,null,2)+'\n');
  writeFileSync(new URL(key+'.json',target),JSON.stringify({version:6,studio:s,parts:[]},null,2)+'\n');
  lines.push(`| [${name}](${key}.json) | ${aio?'RTX 4090':'RTX 4070 SUPER'} | ${db.board[s.board].form} | ${db.psu[s.psu].form} | ${count} | [4K](4K/${key}.png) | [JSON](../pcCaseAirflow/validation/assemblies6/${key}.json) |`);
  console.log(key,count);
}
writeFileSync(new URL('README.md',target),lines.join('\n')+'\n');
