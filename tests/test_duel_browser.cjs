// A full practice game launched from the extracted folder while Chrome is offline.
'use strict';
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CT_CHROMIUM || '/usr/bin/chromium', headless: true });
  const errors = [], requests = [];
  try {
    const p = await browser.newPage({ viewport:{ width:1366, height:768 }, reducedMotion:'reduce', offline:true });
    p.setDefaultTimeout(5000);
    p.on('pageerror', e => errors.push(e.message));
    p.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
    p.on('websocket', s => requests.push(s.url()));
    p.on('requestfailed', r => errors.push(r.url()));
    const click = s => p.locator(s).first().click();
    const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('ct.offline.duel.1'))?.state);
    const shot = async name => {
      if (!process.env.CT_DUEL_SHOTS) return;
      await p.mouse.move(2, 2);
      await p.screenshot({path:path.join(process.env.CT_DUEL_SHOTS, 'jumpstart-' + name + '.jpg'),quality:90});
    };
    await p.addInitScript(() => {
      let seed = 123;
      Math.random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
    });
    await p.goto(pathToFileURL(path.resolve(__dirname,'../duel.html')).href);
    assert.equal(await p.locator('.duel-packs article').count(),10);
    assert.equal(await p.locator('#pair button').count(),2);
    await shot('computer');
    await click('[data-term="green"]');
    await click('.js-definition [data-term="landfall"]');
    assert.equal(await p.locator('.js-definition').count(),2);
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await click('[data-do="list"]');
    await click('.duel-catalog summary');
    assert.ok(await p.locator('.duel-catalog details[open] .duel-facts').isVisible());
    await p.keyboard.press('Escape');
    await click('#terms');
    await p.locator('input[type=search]').fill('deathtouch');
    await p.locator('.js-vocab [data-term="deathtouch"]').waitFor();
    await p.keyboard.press('Escape');
    await p.selectOption('#coaching','guided');
    await click('#startDuel');
    assert.equal((await saved()).players[0].hand.length,7);
    await click('.duel-card.suggest [data-do=card]');
    assert.equal((await saved()).players[0].lands.length,1);
    await click('[data-do=undo]');
    assert.equal((await saved()).players[0].lands.length,0);
    await click('.duel-suggest');
    await p.reload();
    await click('#startDuel');
    await p.locator('.w-confirm-text').waitFor();
    await p.keyboard.press('Escape');
    await click('[data-do=resume]');
    assert.equal((await saved()).players[0].lands.length,1);
    await p.selectOption('#coaching','free');
    assert.equal(await p.locator('.duel-suggest').count(),0);
    await p.selectOption('#coaching','guided');
    let combat = false;
    for (let count=0;count<500;count++) {
      const state = await saved();
      if (!state) break;
      if (state.phase === 'tricks' && !combat && state.turn > 3) {
        await shot('duel');
        combat = true;
      }
      // Exercise the public UI, including inspecting wounded creatures.
      await p.evaluate(() => {
        for (const card of document.querySelectorAll('.duel-field [data-do=card]')) card.dispatchEvent(new Event('pointerover',{bubbles:true}));
        document.querySelector('.duel-suggest').click();
      });
    }
    assert.equal(await saved(),undefined);
    assert.ok(combat);
    assert.match(await p.locator('.duel-step').innerText(), /match complete/i);
    await click('[data-do=log]');
    assert.match(await p.locator('.offline-pop').innerText(), /Computer casts/);
    await p.keyboard.press('Escape');
    await click('[data-do=start]');
    assert.equal((await saved()).turn,1);
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log('PASS offline browser • linked glossary, card details, undo, save, resume, complete guided game, rematch, zero remote requests');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode=1; });
