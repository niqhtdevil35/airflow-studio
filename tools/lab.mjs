// All six commands are local. Never pass user input to a shell or use it as a path.
import {execFileSync} from 'node:child_process';
import {readFileSync,existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
const [command,arg,...extra]=process.argv.slice(2);
const invalid=()=>{console.error('Invalid lab operation or argument');process.exit(2)};
if(extra.length)invalid();
const run=(name,args)=>execFileSync(name,args,{encoding:'utf8',timeout:450000,windowsHide:true,maxBuffer:4*1024*1024});
const py=(...args)=>run(process.platform==='win32'?'python':'python3',['-B','-X','utf8',...args]);
const read=p=>readFileSync(p,'utf8');
const json=p=>JSON.parse(read(p));
const catalog='studio8/gallery/showcase.json';
const paths=['studio8/profiles','studio8/pcCaseAirflow/studio/showcase-parts.js',catalog,'docs/hardware/catalog.md'];
switch(command){
  case 'research-hardware':{
    if(arg!==undefined&&(arg.length>96||!/^[\p{L}\d][\p{L}\p{M}\d -]*\??$/u.test(arg)))invalid();
    console.log(py('tools/evidence.py',arg??'fan'));break;
  }
  case 'refresh-hardware':{
    if(arg!==undefined)invalid();
    console.log('Offline review · compare manufacturer revisions before adoption');
    for(const {id,model,gpu} of json(catalog)){
      if(!/^[a-z0-9-]+$/.test(id))invalid();
      const {studio:s}=json(`studio8/profiles/${id}.json`);
      console.log(id,model,gpu,s.cpu,s.gpu,s.board,s.psu);
    }
    console.log(run('git',['diff','HEAD','--',...paths]).slice(0,12000)||'No tracked changes');break;
  }
  case 'audit-showcase':{
    if(arg!==undefined)invalid();
    const files=['README.md','README.tr.md','CHANGELOG.md','docs/builds.md','docs/guide.md',
      'docs/rc3/sonuclar.json','docs/rc8/performance.json','docs/rc8/acceptance.jsonl','docs/rc8/progress.md','docs/rc8/performance.md',
      'studio8/gallery/explorer.js',catalog,'portable/README.md',...readdirSync('docs/hardware').filter(n=>/\.(md|json)$/.test(n)).map(n=>'docs/hardware/'+n)];
    const signatures=/rx\s*vega\s*56|radeon rx vega|[a-z]:[\\/]+users[\\/]|\/home\/[^/\s]+\/|benim sistemim|my personal pc|"(?:deviceId|driverVersion|subSysId)"\s*:/i;
    const builds=existsSync(catalog)?json(catalog):[];
    if(builds[0]?.id!=='flagship'||new Set(builds.map(m=>m.id)).size<8)process.exitCode=1;
    for(const {id} of builds){
      if(!/^[a-z0-9-]+$/.test(id))invalid();
      files.push(`studio8/profiles/${id}.json`);
      const mid=json(`studio8/profiles/${id}.json`).studio.fans.bottom_mid;
      for(const suffix of mid&&!mid.rad&&!mid.locked?['','-toggle']:['']){
        const path=`studio8/gallery/${id}${suffix}.webp`;
        if(!existsSync(path)||readFileSync(path).toString('ascii',8,12)!=='WEBP'){console.error('Missing image:',path);process.exitCode=1;}
      }
    }
    for(const p of files)if(!existsSync(p)||signatures.test(read(p))){console.error('Inspect:',p);process.exitCode=1;}
    console.log(process.exitCode?'FAIL':'PASS',files.length,'active text files;',builds.length,'builds. Inspect image pixels and saved drafts separately.');break;
  }
  case 'check-gpu-mount':case 'compare-gpu-mounts':{
    const id=arg??'flagship';
    if(!/^[a-z0-9-]{1,48}$/.test(id)||!existsSync(`studio8/profiles/${id}.json`))invalid();
    console.log(py('tools/mount-report.py',command,id));break;
  }
  case 'capture-showcase':{
    if(arg!==undefined)invalid();
    // Keep the writer in the process cancelled by OpenCode. The standalone
    // capture entry point reads its paths from argv during module evaluation.
    const capture=new URL('../portable/capture-lab.mjs',import.meta.url);
    const argv=process.argv;
    const timeout=setTimeout(()=>{console.error('Capture timed out');process.exit(1)},450000).unref();
    process.argv=[process.execPath,fileURLToPath(capture),'dist','out/showcase'];
    try{await import(capture)}finally{process.argv=argv;clearTimeout(timeout)}
    break;
  }
  default:invalid();
}
