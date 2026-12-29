// Exercise the inline script with lightweight controls, without a network connection.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html = fs.readFileSync('legacy_studio.html', 'utf8');
const controls = {};
for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) controls[id] = {};
for (const [,id,value] of html.matchAll(/<input [^>]*id="([^"]+)"[^>]*value="([^"]+)"/g)) controls[id].value = value;
for (const [,id,options] of html.matchAll(/<select id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) {
  controls[id].value = (options.match(/value="([^"]+)" selected/) || options.match(/value="([^"]+)"/))[1];
}
controls.cfdCanvas.getContext = () => new Proxy({}, {get: () => () => {}});
const app = {document: {getElementById: id => controls[id]}, requestAnimationFrame() {}};
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0], app);
const results = [];
function capture() {
  assert.ok(Number.isFinite(parseFloat(controls['kpi-pressure'].innerText)));
  results.push({cli: controls['cli-preview'].innerText, layout: app.buildModel().layouts.custom_personal});
}
capture();
assert.equal(controls['kpi-pressure'].innerText, '+0.16 Pa');
controls['input-room-temp'].value = 25.5;
controls['sel-gpu'].value = 'rtx_5090';
app.onHardwareChange();
controls['input-cpu-power'].value = 120;
for (const name of ['arctic_liquid_freezer_280', 'asus_rog_ryujin_360', 'viewer_reversed', 'noctua_nh_d15']) {
  controls['sel-cooler'].value = name;
  app.onHardwareChange();
  assert.equal(controls['input-cpu-power'].value, 120);
  capture();
}
controls['sel-cpu'].value = 'custom_cpu';
controls['sel-gpu'].value = 'custom_gpu';
app.onHardwareChange();
app.setRearFan('intake');
capture();
console.log(JSON.stringify(results));
