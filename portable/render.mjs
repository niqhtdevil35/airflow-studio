// Refresh the gallery renders from a locally built Portable HTML file.
import { chromium } from 'playwright-core';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const models = JSON.parse(await readFile(new URL('../studio8/gallery/models.json', import.meta.url)));
const app = resolve(process.argv[2]);
const output = resolve(process.argv[3]);
await mkdir(output, {recursive:true});
const browser = await chromium.launch({channel:'chrome', args:['--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({offline:true, viewport:{width:1600, height:960}, reducedMotion:'reduce'});
  page.on('pageerror', error => {console.error(error); process.exitCode=1;});
  await page.goto(pathToFileURL(app).href);
  for (const {id} of models) {
    await page.click('#profiles');
    await page.setInputFiles('#jsonFile', fileURLToPath(new URL(`../studio8/profiles/${id}.json`, import.meta.url)));
    await page.locator('dialog[open]').waitFor({state:'hidden'});
    await page.click('#center');
    if (!await page.isVisible('#saveProduct')) await page.click('.sceneSettings summary');
    const [file] = await Promise.all([page.waitForEvent('download',{timeout:60000}),page.click('#saveProduct')]);
    await file.saveAs(join(output, `${id}.png`));
    console.log(id,await page.textContent('#caseLabel'));
  }
} finally {
  await browser.close();
}
