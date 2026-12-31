// Print the same numbered lessons and screenshots that readers see on GitHub.
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import pkg from './package.json' with {type:'json'};

const source = new URL('../docs/guide.md',import.meta.url);
const doc = await readFile(source,'utf8');
const pages = doc.split(/^## /m).slice(1);
const escape = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const inline = s => escape(s)
  .replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>')
  .replace(/`([^`]+)`/g,'<code>$1</code>')
  .replace(/\[([^\]]+)\]\((https:\/\/[^)]+)\)/g,'<a href="$2">$1</a>');
const css = `
@page{size:1500px 930px;margin:0}
*{box-sizing:border-box}body{margin:0;background:#091119;color:#e9f4ff;font:21px/1.5 Arial,sans-serif}
section{width:1500px;height:930px;break-after:page;padding:38px 50px;display:flex;flex-direction:column}
section:last-child{break-after:auto}header,footer{display:flex;align-items:center;justify-content:space-between;color:#adc7db}
header{font:20px monospace;letter-spacing:1.1px}strong{font:bold 32px Arial;letter-spacing:-1px;color:white}
em,a{color:#71edfc;font-style:normal}a{text-underline-offset:4px}
h1{font-size:48px;letter-spacing:-1.5px;line-height:1.1;margin:32px 0 28px}
main{display:grid;grid-template-columns:935px 1fr;gap:36px;align-items:center;flex:1}
img{display:block;max-width:100%;max-height:620px;margin:auto;border-radius:14px;border:1px solid #33485c}
p{margin:0 0 20px;color:#c4d6e5}p:last-child{margin:0}b{color:white}
p:last-child{padding:18px;border-left:4px solid #71edfc;background:#102331;border-radius:0 8px 8px 0}
footer{font-size:18px;padding-top:20px;border-top:1px solid #30404e;margin-top:26px}
.safety{display:grid;grid-template-columns:1fr 1fr;gap:20px;align-items:stretch}
.safety p{margin:0;padding:32px;background:#102331;border-radius:14px;font-size:24px}
code{color:#ffcc9e;font-size:.88em;overflow-wrap:anywhere}`;
let html = `<!doctype html><html lang="tr"><meta charset="utf-8"><title>Poyraz Flow ${pkg.version} · Kullanım kılavuzu</title><style>${css}</style><body>`;
const pad = n => String(n).padStart(2,'0');
for (const [i,section] of pages.entries()) {
  const [title,...lines] = section.trim().split('\n');
  const image = section.match(/!\[([^\]]+)\]\((rc\d+\/tour\/[\w-]+\.webp)\)/);
  if (image) assert.equal(image[2].split('/')[0], 'rc'+pkg.version.split('.').at(-1));
  const numbered = /^\d+\. /.test(title);
  assert.equal(!!image,numbered,title);
  const text = lines.filter(line=>numbered?line && !line.startsWith('!['):line.startsWith('- '))
    .map(line=>`<p>${inline(line.replace(/^- /,''))}</p>`).join('');
  html+=`<section><header><strong>Poyraz <em>Flow</em></strong> KULLANIM KILAVUZU  /  ${pkg.version} <em>${pad(i+1)} / ${pad(pages.length)}</em></header>
    <h1>${escape(title.replace(/^\d+\. /,''))}</h1>`;
  if(image){
    const encoded = (await readFile(new URL(image[2],source))).toString('base64');
    html+=`<main><img src="data:image/webp;base64,${encoded}" alt="${escape(image[1])}"><div>${text}</div></main>`;
  } else html+=`<main class="safety">${text}</main>`;
  html+=`<footer><a href="https://niqhtdevil35.github.io/airflow-studio/?lang=tr">Canlı deneyi aç</a>
    <span>Hızlı model · Sayısal tahminleri donanımda doğrulayın.</span>
    <a href="https://github.com/niqhtdevil35/airflow-studio/releases/tag/v${pkg.version}">İndirmeler ve video</a></footer></section>`;
}
const browser = await chromium.launch({channel:'chrome'});
try {
  const page = await browser.newPage({offline:true,viewport:{width:1500,height:930}});
  await page.setContent(html+'</body></html>');
  await page.evaluate(()=>Promise.all([...document.images].map(img=>img.decode())));
  const overflow = await page.locator('section').evaluateAll(items=>items.filter(el=>
    el.scrollWidth>el.clientWidth || el.querySelector('footer').getBoundingClientRect().bottom >
    el.getBoundingClientRect().bottom-20).map(el=>el.querySelector('h1').textContent));
  assert.deepEqual(overflow,[],'Guide layout: '+overflow.join(', '));
  await page.pdf({path:resolve(process.argv[2]),printBackground:true,preferCSSPageSize:true,tagged:true,outline:true});
  console.log(`${pages.length} pages · ${pages.length-1} illustrated lessons`);
} finally {
  await browser.close();
}
