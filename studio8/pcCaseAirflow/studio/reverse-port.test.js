import {test} from 'node:test';
import assert from 'node:assert/strict';
import o11d from '../../profiles/o11d.json' with {type:'json'};
import {caseInput,case8Input} from './case-input.js';
import {controlDefaults} from './design.js';

for(const [key,settings,label] of [
  ['rear',{dir:1,rpm:400,mountMode:'bracket'},'Arka'],
  ['side_high',{rpm:400,curve:[[0,.1],[1,0]]},'Yan üst'],
]){
  const profile=structuredClone(o11d.studio);
  Object.assign(profile.fans[key],settings);

  test(`O11D ${key}: reverse flow retains the shutoff head and installed direction`,()=>{
    const fan=case8Input(profile).fans.find(f=>f.key===key);
    assert.equal(fan.direction,1);
    assert.ok(fan.flow<0);
    assert.ok(fan.curve[0][1]>0);
    assert.equal(fan.headPa,fan.curve[0][1]);
  });

  test(`O11D ${key}: geometry survives without a partial reference box`,()=>{
    const input=case8Input(profile);
    assert.equal(input.fans.length,10);
    assert.equal(input.box,null);
    assert.equal(input.solver,'geometry only');
    assert.ok(input.warnings.some(text=>text.includes(label)));
  });

  test(`O11D ${key}: standard box rejects a missing active port`,()=>{
    assert.throws(()=>caseInput(profile),{code:'CFD_BOX_MISSING_PORT',fans:[key]});
  });
}

test('O11D: forward exhaust retains its operating head and all reference ports',()=>{
  const input=case8Input(o11d.studio),rear=input.fans[0];
  assert.equal(rear.direction,-1);
  assert.ok(rear.flow<0);
  assert.ok(rear.headPa>0&&rear.headPa<rear.curve[0][1]);
  assert.equal(input.box.fans.length,10);
  assert.deepEqual(input.box,caseInput(o11d.studio));
});

test('O11D: the standard box still allows a controller-stopped fan',()=>{
  const profile=structuredClone(o11d.studio);
  profile.fans.rear.control={...controlDefaults,stop:80};
  const input=case8Input(profile);
  assert.equal(input.fans[0].rpm,0);
  assert.equal(input.box,null);
  assert.equal(caseInput(profile).fans.length,9);
});
