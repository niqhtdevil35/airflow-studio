import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {publicReport} from '../portable/bench-rc8.mjs';
test('Do not republish identities from a prior renderer log',()=>{
  const text=publicReport({environment:{cpu:'PRIVATE',gpu:{devices:['PRIVATE']}},archived:{samples:[{frames:[10],renderer:'PRIVATE'}]},errors:['C:/Users/PRIVATE/file']});
  assert.doesNotMatch(text,/PRIVATE/);assert.deepEqual(JSON.parse(text).archived.samples,[{frames:[10]}]);
});
test('Followup can compare saved mount inputs without publishing adapter descriptions',()=>{
  const inputs={seed:771992,move:{slot:'bottom_front',dxMm:[15,0],rejectedDxMm:-2,
    reject:{code:'rail',description:'Fan ray sınırının 2 mm dışında.'}}};
  const data={environment:{},inputs:structuredClone(inputs),browserSolves:[{adapter:{description:'PRIVATE',fallback:false}}]};
  const saved=JSON.parse(publicReport(data));
  assert.deepEqual(saved.inputs,inputs);
  assert.deepEqual(saved.browserSolves,[{adapter:{fallback:false}}]);
});
test('Keep render measurements and historical fixture statistics, not device identities',()=>{
  const snapshot={viewport:[2560,1440],dpr:1,canvas:[1600,900],backend:'WebGL2',
    resources:{calls:42,triangles:1600},camera:{yaw:0,pitch:0,zoom:1},heap:123456};
  const environment={fixture:'RC8 replay',overallCpuBusyPercent:0,renderArgs:[],defaultRender:snapshot};
  const text=publicReport({environment:{...environment,logicalCpus:8,cpu:'PRIVATE',defaultRender:{
    ...snapshot,renderer:'PRIVATE',gpu:'PRIVATE',resources:{...snapshot.resources,description:'PRIVATE'}}}});
  assert.deepEqual(JSON.parse(text).environment,environment);
});
test('Legacy render metadata cannot disclose device details through version strings or numeric IDs',()=>{
  const snapshot={backend:'WebGL 2.0 (PRIVATE)',resources:{geometries:2,textures:1,vendorId:1234,deviceId:5678}};
  const saved=JSON.parse(publicReport({environment:{defaultRender:snapshot}}));
  assert.deepEqual(saved.environment.defaultRender,{backend:'WebGL2',resources:{geometries:2,textures:1}});
  const legacy=publicReport({environment:{fixture:{name:'PRIVATE'},overallCpuBusyPercent:'PRIVATE',
    defaultRender:{backend:'PRIVATE',viewport:['PRIVATE',100],resources:null}}});
  assert.doesNotMatch(legacy,/PRIVATE/);
  assert.equal(JSON.parse(legacy).environment.defaultRender.resources,null);
});
test('Distinguish network requests from local paths without publishing private URL data',()=>{
  const errors=['Network request: https://example.invalid/asset.js',
    'Network request: http://user:pass@private.invalid/home/private?token=secret#fragment',
    'open C:/Users/PRIVATE/file','read (d:\\PRIVATE\\file)','file:///tmp/PRIVATE','/home/PRIVATE','/Users/PRIVATE',
    'Context did not recover'];
  const saved=JSON.parse(publicReport({environment:{},errors}));
  assert.deepEqual(saved.errors,['Network request: https://[redacted]','Network request: http://[redacted]',
    '[local]','[local]','[local]','[local]','[local]','Context did not recover']);
});
const text = file => readFileSync(new URL('../.opencode/'+file,import.meta.url),'utf8');
test('Search offline with the complete Turkish question from the guide',()=>{
  const run=spawnSync(process.execPath,['tools/lab.mjs','research-hardware','Filtre takınca neden debi değişti?'],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  assert.match(run.stdout,/hwc-filter HWCooling/);
});
for (const args of [['unknown'],['research-hardware','https://outside.invalid'],['check-gpu-mount','../outside'],['capture-showcase','--run'],['compare-gpu-mounts','a','b']]) {
  test(`Reject ${args.join(' ')}`,()=>{
    const run=spawnSync(process.execPath,['tools/lab.mjs',...args],{encoding:'utf8'});
    assert.equal(run.status,2);
    assert.match(run.stderr,/Invalid/);
  });
}
for (const id of ['source-audit','benchmark-normalize','hardware-refresh','showcase-audit','vertical-fit','airflow-ab','visual-regression']) {
  test(`Discover ${id} with an executable example and a counterexample`,()=>{
    const doc=text(`skills/${id}/SKILL.md`);
    assert.ok(doc.startsWith(`---\nname: ${id}\ndescription: Use when `));
    for(const word of ['Input','Tools','Steps','Example','Output','Failure','Test']) assert.ok(doc.includes(word+':'),word);
  });
}
for(const id of ['source-curator','lab-data-reviewer','hardware-curator','mount-engineer','airflow-validator','product-artist','privacy-reviewer','release-qa']) {
  test('Discover scoped '+id,()=>assert.match(text(`agents/${id}.md`),/mode: subagent/));
}
for(const id of ['research-hardware','refresh-hardware','audit-showcase','check-gpu-mount','compare-gpu-mounts','capture-showcase']) {
  test('Discover command '+id,()=>assert.ok(text(`commands/${id}.md`).includes(`node tools/lab.mjs ${id}`)));
}
