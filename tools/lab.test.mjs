import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {publicReport} from '../portable/bench-rc8.mjs';
test('Do not republish identities from a prior renderer log',()=>{
  const text=publicReport({environment:{cpu:'PRIVATE',gpu:{devices:['PRIVATE']}},archived:{samples:[{frames:[10],renderer:'PRIVATE'}]},errors:['C:/Users/PRIVATE/file']});
  assert.doesNotMatch(text,/PRIVATE/);assert.deepEqual(JSON.parse(text).archived.samples,[{frames:[10]}]);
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
