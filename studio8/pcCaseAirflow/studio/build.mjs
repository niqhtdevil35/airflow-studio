import { build } from 'esbuild';
import { readFileSync as read, writeFileSync as write,mkdirSync } from 'node:fs';
const version=process.env.AIRFLOW_VERSION||'8.0-rc';
if(!/^8\.0\.0-rc\.\d+$/.test(version))throw Error('Use python portable/build.py dist from the repository root.');
import { execFileSync } from 'node:child_process';
const text = (p) => read(p, 'utf8');
// One source of truth for the command line and the browser's offline catalogue.
const catalog = execFileSync(
  process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
  [
    '-c',
    `import configure_pc as c,json; print(json.dumps({k:getattr(c,k.upper()+'_DATABASE') for k in ['case','cpu','gpu','fan','cooler']}))`,
  ],
  { cwd: '..', encoding: 'utf8' },
);
write('catalog.json', JSON.stringify(JSON.parse(catalog), null, 2));
const references = ['summary', 'aio_summary', 'aio_radiator_summary', 'dust_summary'].map((n) =>
  text(`example-reports/${n}.csv`),
);
const planes = {};
for (const name of ['cardMid', 'belowCard'])
  for (const i of [0, 1])
    for (const k of ['U', 'p', 'time', 'T', ...(i ? [] : ['geometry'])]) {
      const path = `${name}/data/0000000${i}/${k}`;
      planes[path] = read('example-planes/' + path).toString('base64');
    }
const bundle = await build({
  entryPoints: ['main.js'],
  loader:{'.csv':'text','.css':'text'},
  bundle: true,
  write: false,
  minify: true,
  target: 'es2021',
  define: { RELEASE:JSON.stringify(version),BUILTIN_CSV: JSON.stringify(references), EXAMPLE_PLANES: JSON.stringify(planes) },
  legalComments: 'inline',
});
const fonts = ['latin-ext', 'latin']
  .map(
    (x, i) =>
      `@font-face{font-family:Inter; font-weight:100 900; font-display:swap;src:url(data:font/woff2;base64,${read(`node_modules/@fontsource-variable/inter/files/inter-${x}-wght-normal.woff2`).toString('base64')});unicode-range:${i ? 'U+0000-00FF,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212' : 'U+0100-024F,U+1E00-1EFF'}}`,
  )
  .join('');
const license =
  ['three', 'lucide', '@fontsource-variable/inter']
    .map((p) => text('node_modules/' + p + '/LICENSE'))
    .join('\n') +
  '\n' +
  text('Database/LICENSE.txt') +
  '\nLIAN LI: O11 Vision, O11 Vision Compact, O11 Dynamic EVO XL, O11D MINI V2, O11 VISION-M, O11 VISION-M Digital, A3-mATX, Vector V100, SUP01, LANCOOL 207, 207 Digital, 217 and 217 INF simplified STEP assemblies. Redistribution rights unverified. ARCTIC CFD data: https://support.arctic.de/ . P12 Max Black performance measurements: Cybenetics, https://www.cybenetics.com/evaluations/fans/83/ . See studio/Database/README.md.' +
  '\nLIAN LI INDUSTRIAL CO., LTD: O11 Dynamic EVO RGB, simplified from the STP download at https://lian-li.com/product/o11d-evo-rgb/ . No redistribution license for the CAD model has been verified. Dataset licenses do not apply to the CAD model.' +
  '\nMarcos Ponce, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ · adapted dimensions and case limits: https://marcosponce.com/sff-gpu-dimensions-database/ https://marcosponce.com/data/sff-case-dimensions/';
const mark = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-21 -21 42 42" fill="#69e4f5"><rect x="-21" y="-21" width="42" height="42" rx="10" fill="#0c151f"/>${Array.from({length:6},(_,i)=>`<path transform="rotate(${i*60})" d="M-1 -4 Q-7 -10 2 -17 Q10 -18 14 -11 Q4 -15 3 -3Z"/>`).join('')}<circle r="2.8"/></svg>`;
const favicon = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(mark)}">`;
const out = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${favicon}<title>Poyraz Flow · Kasa simülatörü</title><style>${fonts}${text('style.css')}</style></head><body><div id="studio"></div><dialog id="dialog"></dialog><div id="toast" role="status"></div><script>${bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script><!--${license}--></body></html>`;
const dest=process.env.AIRFLOW_BUILD_DIR||'../../out/'+version;
mkdirSync(dest+'/pcCaseAirflow',{recursive:true});
for (const dir of [dest,dest+'/pcCaseAirflow']) write(dir + '/pc_airflow_studio.html', out);
const start = await build({entryPoints:['gallery/start.js'],loader:{'.css':'text'},bundle:true,
  write:false,minify:true,target:'es2021',legalComments:'inline'});
write(dest+'/Start.html',`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${favicon}<title>Poyraz Flow · PC cooling lab</title>
<meta name="description" content="Explore eight PC fan layouts. Adjust the rear fan, inspect exhaust flow, and open your profile in the offline 3D editor.">
<style>${fonts}body{margin:0;background:#090e14;color:#e9f3f7;font-family:Inter,system-ui,sans-serif}</style>
</head><body><main id="explorer"></main><noscript>Enable JavaScript to explore the builds. <a style="color:cyan" href="https://github.com/niqhtdevil35/airflow-studio/releases">Downloads</a></noscript>
<script>${start.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script><!--${license}--></body></html>`);
