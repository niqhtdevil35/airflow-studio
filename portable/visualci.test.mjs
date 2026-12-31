import test from 'node:test';
import assert from 'node:assert/strict';
import {checkPixels, checkRepeat, checkScene, checkFlow} from './visualci-checks.mjs';

test('two-color airflow requires visible intake and exhaust even at full peak brightness', () => {
  const cold = [39,230,255,160], hot = [255,133,72,160];
  const paths = color => Array(200).fill(color).flat();
  checkFlow([...paths(cold),...paths(hot)]);
  for (const color of [cold,hot,[0,0,0,255],[0,0,0,0]])
    assert.throws(() => checkFlow(paths(color)), /airflow/);
});

test('missing canvas layers and cloned GPU poses fail', () => {
  const a = Array.from({length:1024}, (_,i) => i%4 === 3 ? 255 : i%256);
  assert.throws(() => checkScene(0, []), /layers/);
  assert.throws(() => checkScene(1, [a]), /layers/);
  assert.throws(() => checkScene(2, []), /missing/);
  assert.throws(() => checkScene(2, [a,a,a,a,a]), /duplicate/);
  checkScene(2, [a]);
});

test('a blank, black or uniform frame fails even when WebGL reports triangles', () => {
  for (const color of [[0,0,0,0], [0,0,0,255], [43,64,88,255]]) {
    assert.throws(() => checkPixels(new Uint8Array(Array(256).fill(color).flat())), /blank/);
  }
  const pixels = Uint8Array.from({length:1024}, (_,i) => i%4 === 3 ? 255 : i%256);
  checkPixels(pixels);
});

test('a changed or missing repeat cannot be uploaded as stable', () => {
  const a = Buffer.from([1,2,3]);
  checkRepeat('front', a, Buffer.from(a));
  assert.throws(() => checkRepeat('front', a, Buffer.from([1,2,4])), /front/);
  assert.throws(() => checkRepeat('front', a, undefined), /front/);
});
