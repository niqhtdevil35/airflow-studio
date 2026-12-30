// Optional RC audit. Requires locally installed Playwright browser binaries.
import { chromium, firefox, webkit } from 'playwright-core';
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [root, output] = process.argv.slice(2);
if (!root || !output) throw Error('Usage: node portable/check-mounts.mjs <build> <results.json>');
const results = [];
for (const [name, type] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await type.launch({args: name === 'chromium' ? ['--enable-unsafe-swiftshader','--use-angle=swiftshader'] : []});
  try {
    for (const dpr of [1, 2]) {
      const lang = dpr === 1 ? 'tr' : 'en';
      const page = await browser.newPage({ offline:true, viewport:{width:1440,height:900}, deviceScaleFactor:dpr,
        locale:lang === 'tr' ? 'tr-TR' : 'en-US', reducedMotion:'reduce' });
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      await page.goto(pathToFileURL(join(root,'PoyrazFlow.html')).href+`?lang=${lang}#build/o11d/950`);
      await page.waitForSelector('#showBuilds');
      await page.evaluate(() => { location.hash = 'metrics'; });
      await page.reload();
      await page.waitForSelector('#showBuilds');
      assert.equal(await page.locator('#caseLabel').textContent(), 'Lian Li O11D EVO RGB');
      const camera = () => page.evaluate(() => window.sceneCamera());
      const start = await camera();
      assert.equal(await page.evaluate(() => devicePixelRatio), dpr);
      const canvas = page.locator('#view canvas').last();
      const box = await canvas.boundingBox();
      assert.ok(box);
      const before = await canvas.screenshot();
      await page.mouse.move(box.x+box.width*.45, box.y+box.height*.45);
      await page.mouse.down();
      await page.mouse.move(box.x+box.width*.7, box.y+box.height*.58, {steps:12});
      await page.mouse.up();
      const rotated = await canvas.screenshot();
      const end = await camera();
      assert.ok(end.yaw < start.yaw && end.pitch > start.pitch && end.zoom === start.zoom);
      assert.ok(!before.equals(rotated), 'Camera drag did not change the overlay');
      await page.locator('#mountMode').click();
      assert.deepEqual(await camera(), end);
      assert.ok(!rotated.equals(await canvas.screenshot()), 'Mount overlay did not change');
      await page.locator('[data-fan="rear"]').click();
      await page.locator('#mountDetails summary').press('Enter');
      await page.locator('#delta0').fill('20');
      const note = await page.locator('#mountNote').textContent();
      assert.match(note, /MOUNT_RAIL_ALIGNMENT.*20 mm.*1 mm/);
      assert.match(note, lang === 'tr' ? /CFD engellendi/ : /CFD blocked/);
      await page.locator('#zeroMount').press('Enter');
      assert.equal(await page.locator('#delta0').inputValue(), '0');
      await page.keyboard.press('Escape');
      for (const [width,height] of [[320,700],[375,812],[1024,768]]) {
        await page.setViewportSize({width,height});
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
      }
      assert.deepEqual(errors, []);
      const row = {browser:name,version:browser.version(),dpr,lang,threeDDrag:'PASS',mountPreview:'PASS',responsiveViewports:'PASS',errors};
      results.push(row);
      console.log(row);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
await writeFile(output, JSON.stringify({generated:new Date().toISOString(),results}, null, 2)+'\n');
