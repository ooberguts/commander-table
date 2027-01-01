// The same creature can have two printed keywords, plus a temporary or Aura grant.
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.resolve(__dirname,'../duel.html')).href;
const names=el=>el.getAnimations({subtree:true}).map(a=>a.animationName);
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CT_CHROMIUM || '/usr/bin/chromium'});
  const errors=[];
  try {
    const p=await browser.newPage({offline:true,hasTouch:true,reducedMotion:'no-preference',viewport:{width:1366,height:768}});
    p.setDefaultTimeout(6000);
    p.on('pageerror',e=>errors.push(e.message));
    await p.addInitScript(()=>{
      let seed=8;
      Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    });
    await p.goto(url+'?help=guided&packs=learn_venom,learn_wings');
    const click=sel=>p.locator(sel).first().click();
    const save=()=>p.evaluate(()=>localStorage.getItem('ct.offline.duel.1'));
    const escape=()=>p.keyboard.press('Escape');
    const card=p.locator('.home .units .duel-card:has([aria-label^="Midnight Assassin"])');
    const flying=card.getByRole('button',{name:'Explain Flying'});
    const skull=card.getByRole('button',{name:'Explain Deathtouch'});
    const next=()=>p.evaluate(()=>document.querySelector('.duel-suggest').click());
    await click('#startDuel');
    await p.mouse.move(0,0);
    await p.evaluate(()=>{for(let i=0;i<10;i++)document.querySelector('.duel-suggest').click();});
    const hand=p.locator('.home .duel-hand .duel-card.legal:has([aria-label^="Midnight Assassin"])');
    const before=await save();
    await hand.locator('[data-term=deathtouch]').click();
    await p.locator('.js-definition[aria-label="Deathtouch"]').waitFor();
    await escape();
    assert.equal(await save(),before,'Reading a legal card should not cast it');
    await p.mouse.move(0,0);
    await next();
    const played=await save();
    assert.ok((await flying.evaluate(names)).includes('ja-flap'));
    assert.ok((await skull.evaluate(names)).includes('ja-venom'));
    await p.locator('.duel-traits .awaken').first().waitFor({state:'detached'});
    await flying.hover();
    assert.ok((await flying.evaluate(names)).includes('ja-flap'),'hover can replay the cue');
    await p.locator('.js-definition[aria-label=Flying]').waitFor();
    await flying.click();
    await click('.js-definition [data-term=reach]');
    assert.equal(await p.locator('.js-definition').count(),2);
    await escape(); await escape();
    await skull.press('Enter');
    assert.match(await p.locator('.js-definition[aria-label=Deathtouch]').innerText(),/1 damage/);
    await escape();
    assert.equal(await save(),played);

    for(const [width,height] of [[1920,1080],[390,844]]) {
      await p.setViewportSize({width,height});
      assert.ok(await card.locator('.duel-skill').evaluateAll(els=>els.length===2 && els.every(b=>
        b.innerText.trim() && b.clientWidth>=b.scrollWidth-1 && b.clientHeight>=b.scrollHeight-1)));
    }
    await flying.tap();
    await p.locator('.js-definition[aria-label=Flying] [data-close]').tap();
    assert.equal(await save(),played);
    await p.setViewportSize({width:1366,height:768});
    await p.emulateMedia({reducedMotion:'reduce'});
    await skull.hover();
    assert.deepEqual(await skull.evaluate(names),[]);
    await p.emulateMedia({reducedMotion:'no-preference'});
    await click('[data-do=settings]');
    await p.selectOption('#effectSpeed','off');
    await escape();
    await flying.hover();
    assert.deepEqual(await flying.evaluate(names),[]);

    // Restore a creature with one attached Aura and a one-turn combat trick.
    await p.evaluate(()=>{
      const key='ct.offline.duel.1', saved=JSON.parse(localStorage.getItem(key));
      const player=saved.state.players[0], creature=player.creatures.find(c=>c.name==='Walking Corpse');
      creature.auras=[{...player.library.pop(),name:'One With the Wind'}];
      creature.gained=['trample'];
      localStorage.setItem(key,JSON.stringify(saved));
    });
    await p.reload();
    await click('[data-do=resume]');
    const enchanted=p.locator('.home .units .duel-card:has(.duel-aura)');
    assert.equal(await enchanted.locator('.duel-skill.gained').count(),2);
    await enchanted.locator('.duel-info').click();
    const details=await p.locator('.offline-pop .duel-facts').innerText();
    assert.match(details,/flying from One With the Wind/i);
    assert.match(details,/trample until end of turn/i);
    assert.doesNotMatch(details,/No special abilities/);
    assert.deepEqual(errors,[]);
    console.log('PASS ability cues, linked definitions, keyboard, touch, legal cards, motion settings and grants');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
