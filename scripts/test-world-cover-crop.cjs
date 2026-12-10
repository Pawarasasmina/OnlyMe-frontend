/* global window, document */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('esbuild');
const { chromium } = require('@playwright/test');

(async () => {
  const root = path.resolve(__dirname, '..');
  const bundle = await build({ stdin: { contents: `import React from 'react'; import {createRoot} from 'react-dom/client'; import Cropper from './src/components/world/WorldCoverCropper.jsx'; const root=createRoot(document.getElementById('root')); window.saved=[]; window.mount=async()=>{ const canvas=document.createElement('canvas'); canvas.width=960;canvas.height=764; const ctx=canvas.getContext('2d');ctx.fillStyle='#73ACE8';ctx.fillRect(0,0,960,764);const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg'));const file=new File([blob],'cover.jpg',{type:'image/jpeg'});root.render(<Cropper file={file} onCancel={()=>root.render(null)} onSave={async crop=>{window.saved.push({crop,type:file.type,name:file.name});root.render(null)}}/>); };`, resolveDir: root, loader: 'jsx' }, bundle: true, write: false, outfile: 'cover-test.js', jsx: 'automatic', loader: { '.css': 'empty' } });
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setContent('<div id="root"></div>');
    await page.addStyleTag({ content: fs.readFileSync(path.join(root, 'src/components/world/WorldCoverCropper.css'), 'utf8') });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await page.evaluate(() => window.mount());
    await page.getByRole('button', { name: 'Use cover', exact: true }).waitFor();
    await page.waitForFunction(() => !document.querySelector('.world-cover-crop-save').disabled);
    await page.getByText('Original 960 × 764 px', { exact: true }).waitFor();
    const frame = page.getByRole('group', { name: 'Cover preview: drag to reposition, pinch or scroll to zoom' });
    const box = await frame.boundingBox();
    assert.ok(Math.abs(box.width / box.height - 16 / 9) < .01);
    await frame.hover(); await page.mouse.wheel(0, -250);
    await page.waitForFunction(() => !document.querySelector('.world-cover-cropper').textContent.includes('1.00×'));
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 20, { steps: 10 }); await page.mouse.up();
    await page.getByRole('button', { name: 'Use cover', exact: true }).click();
    await page.waitForFunction(() => window.saved.length === 1);
    const saved = await page.evaluate(() => window.saved[0]);
    assert.equal(saved.type, 'image/jpeg'); assert.equal(saved.name, 'cover.jpg');
    assert.ok(saved.crop.width < 1 && saved.crop.x >= 0 && saved.crop.y >= 0);
    assert.ok(Math.abs(960 * saved.crop.width / (764 * saved.crop.height) - 16 / 9) < 1e-8);
    await page.evaluate(() => window.mount());
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => window.saved.length), 1);
    await page.evaluate(() => window.mount());
    await page.waitForFunction(() => document.querySelector('.world-cover-crop-save') && !document.querySelector('.world-cover-crop-save').disabled);
    const touchBox = await frame.boundingBox(), x = touchBox.x + touchBox.width / 2, y = touchBox.y + touchBox.height / 2;
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x - 40, y, id: 1 }, { x: x + 40, y, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - 70, y, id: 1 }, { x: x + 70, y, id: 2 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.getByRole('button', { name: 'Use cover', exact: true }).click();
    await page.waitForFunction(() => window.saved.length === 2);
    assert.ok(await page.evaluate(() => window.saved[1].crop.width < .9), 'two-finger pinch changes the saved crop');
    await cdp.detach();
    assert.deepEqual(errors, []);
    console.log('PASS web cover metadata, 16:9 preview, wheel zoom, drag, touch pinch, normalized save and cancel');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
