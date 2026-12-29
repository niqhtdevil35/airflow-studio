import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {db,initial} from './engine.js';
import {selectPart} from './compatibility.js';
import {caseStyle} from './case-body.js';
import {library} from './hardware.js';
import {cardStyle} from './card-body.js';
import sup from '../../Airflow_Studio_6_Profiller/sup01.json' with {type:'json'};
// Chrome verifies texture painting separately; these tests inspect merged Three.js geometry.
const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]??(()=>{})});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {chassis}=await import('./view.js');
const card=(id,vertical=false)=>{const s=selectPart(initial(),'gpu',id);s.detail=2;s.design.vertical=vertical;return s};
function inspect(s,n){
  const {group,geo,rotors}=chassis(s,'gpu');
  const b=new T.Box3().setFromObject(group,true);
  const name=db.gpu[s.gpu].name;
  for(let j=0;j<3;j++){
    const delta=Math.max(geo.gpu.p[j]-geo.gpu.size[j]/2-b.min.getComponent(j),b.max.getComponent(j)-geo.gpu.p[j]-geo.gpu.size[j]/2);
    assert.ok(delta<=.011,`${name} axis ${j}: ${delta}`);
  }
  assert.equal(rotors.length,n,name);
  for(const {rotor} of rotors){
    assert.ok(Math.abs(rotor.scale.x-rotor.scale.y)<1e-6);
    const normal=new T.Vector3(0,0,1).applyQuaternion(rotor.quaternion);
    assert.ok(Math.abs(normal.getComponent(geo.frontCard?0:s.design.vertical?2:1))>.9999);
  }
  for(const m of group.children){m.geometry.dispose();m.material.dispose()}
}
test('GPU preview: horizontal, riser and SUP01 placement, dimensions and rotor planes',()=>{
  for(const vertical of [false,true]){
    inspect(card('v4_1crfukz_6kjbvd',vertical),3);
    inspect(card('v5_gpu_vcg4070s12dfxpb1_o',vertical),2);
  }
  inspect(sup.studio,3);
});
test('GPU preview: manual cooler variants and rear fan on air-cooled Astral',()=>{
  for(const [type,n] of Object.entries({single:1,dual:2,triple:3,quad:4,pass:2,blower:0,hybrid:1})){
    const s=initial();s.design.type=type;inspect(s,n);
  }
  const id=library.gpu.find(k=>/ROG Astral OC.*5090/i.test(db.gpu[k].name));inspect(card(id),4);
  assert.notEqual(cardStyle({name:'ASUS ROG Astral LC OC RTX 5090'},'triple').family,'astral');
});
test('Case skins preserve STEP priority and window types',()=>{
  for(const id of library.case){const m=db.case[id];if(m.step||/lian li/i.test(m.name))assert.equal(caseStyle(m,id),null)}
  for(const [name,family] of [['Fractal Design North XL','north'],['Corsair 4000D Airflow','airflow'],['HYTE Y70 Touch Infinite','hyte'],['Antec C8 Wood','c8'],['Asus Prime AP201','ap201']]){
    const id=library.case.find(k=>db.case[k].name===name),style=caseStyle(db.case[id],id);
    assert.equal(style.family,family);if(family==='ap201')assert.equal(style.side,'mesh');
    const s=selectPart(initial(),'case',id);const {group}=chassis(s,'case');
    const box=new T.Box3().setFromObject(group,true);assert.ok(box.getSize(new T.Vector3()).toArray().every(x=>x>0&&Number.isFinite(x)));
    for(const m of group.children){m.geometry.dispose();m.material.dispose()}
  }
});
