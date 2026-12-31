import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {copyFileSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,watch,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pathToFileURL} from 'node:url';

// Exercise the structured tool input after OpenCode substitutes a valid argument.
for(const [command,value] of [['check-gpu-mount','radeon'],['compare-gpu-mounts','radeon'],['research-hardware','static pressure']]){
  test(`${command} passes ${value} as one argument`,()=>{
    const template=readFileSync(new URL(`../.opencode/commands/${command}.md`,import.meta.url),'utf8');
    const request=template.replaceAll('$ARGUMENTS',value).match(/```json\s*([^`]+)```/);
    assert.ok(request,'Expected structured poyraz_lab input');
    const {action,argument}=JSON.parse(request[1]);
    assert.equal(action,command);
    assert.equal(argument,value);
    const run=spawnSync(process.execPath,['tools/lab.mjs',action,argument],{encoding:'utf8'});
    assert.equal(run.status,0,run.stderr);
    if(command==='research-hardware')assert.match(run.stdout,/hwc-pressure HWCooling/);
    else assert.match(JSON.parse(run.stdout).gpu,/9070/);
  });
}

// Keep the real CLI and replace only the expensive browser entry point.
function fixture(t,script){
  const root=mkdtempSync(join(tmpdir(),'lab-capture-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const dir of ['tools','portable','out/showcase'])mkdirSync(join(root,dir),{recursive:true});
  copyFileSync(new URL('./lab.mjs',import.meta.url),join(root,'tools/lab.mjs'));
  writeFileSync(join(root,'portable/capture-lab.mjs'),script);
  return root;
}
const capture=['tools/lab.mjs','capture-showcase'];

// Supply only OpenCode's registration API. Execute the real plugin and CLI.
async function loadTool(root){
  const plugin=join(root,'.opencode/plugins/poyraz-hardware-lab/index.mts');
  mkdirSync(join(root,'.opencode/plugins/poyraz-hardware-lab'),{recursive:true});
  mkdirSync(join(root,'node_modules/@opencode/plugin'),{recursive:true});
  writeFileSync(join(root,'node_modules/@opencode/plugin/index.js'),'exports.Plugin={define:plugin=>plugin};');
  copyFileSync(new URL('../.opencode/plugins/poyraz-hardware-lab/index.ts',import.meta.url),plugin);
  const {default:lab}=await import(pathToFileURL(plugin));
  let tool;
  lab.setup({tool:{transform:register=>register({add:value=>{tool=value}})}});
  return tool;
}

test('an explicit empty capture argument cannot bypass CLI validation',async t=>{
  const cwd=fixture(t,`import {writeFileSync} from 'node:fs';writeFileSync('out/showcase/unexpected','')`);
  const tool=await loadTool(cwd);
  await assert.rejects(tool.execute({action:'capture-showcase',argument:''},{signal:new AbortController().signal}),/Invalid/);
  assert.deepEqual(readdirSync(join(cwd,'out/showcase')),[]);
});

test('capture runs in the cancellable CLI process with the standalone script argv',t=>{
  const cwd=fixture(t,'console.log(JSON.stringify({pid:process.pid,argv:process.argv}))');
  const run=spawnSync(process.execPath,capture,{cwd,encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  const {pid,argv}=JSON.parse(run.stdout);
  assert.deepEqual(argv,[process.execPath,join(cwd,'portable/capture-lab.mjs'),'dist','out/showcase']);
  assert.equal(pid,run.pid);
});

test('aborting a running capture prevents subsequent showcase writes',async t=>{
  const cwd=fixture(t,`
    import {writeFileSync} from 'node:fs';
    // Emulate asynchronous browser shutdown on platforms that deliver SIGTERM.
    process.on('SIGTERM',()=>{
      clearTimeout(late);
      setTimeout(()=>writeFileSync('closed',''),50);
    });
    const late=setTimeout(()=>writeFileSync('out/showcase/late',''),300);
    writeFileSync('out/showcase/started','');
  `);
  const tool=await loadTool(cwd);
  const out=join(cwd,'out/showcase');
  const watcher=watch(out);
  const ready=once(watcher,'change',{signal:AbortSignal.timeout(5000)});
  const controller=new AbortController();
  const result=tool.execute({action:'capture-showcase'},{signal:controller.signal});
  try{await Promise.race([ready,result])}finally{watcher.close();controller.abort()}
  await assert.rejects(result,{name:'AbortError'});
  if(process.platform!=='win32')assert.ok(readdirSync(cwd).includes('closed'));
  await delay(450);
  assert.deepEqual(readdirSync(out),['started']);
});
