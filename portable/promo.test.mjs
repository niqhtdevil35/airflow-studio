import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exportStyle} from './export-style.mjs';

test('the product button renders in product lighting regardless of the editor style',()=>{
  for(const style of ['classic','product']){
    assert.equal(exportStyle('#saveProduct',style),'product');
    assert.equal(exportStyle('#saveAnalysis',style),style);
  }
});
