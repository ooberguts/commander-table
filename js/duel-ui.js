/* The computer table deliberately has no deck resolver, room or relay.
 * It only uses the printed facts and artwork bundled with this copy. */
(function () {
  'use strict';
  const { esc } = UI;
  const { rich, term, terms } = CTGlossary;
  const $ = selector => document.querySelector(selector);
  const root = $('#duel');
  const decks = CTTeachingPacks;
  const art = {
    watch: 'celestial-realm', duelists: 'knights-vigil', wings: 'tranquil-shores', tides: 'arcane-study',
    fangs: 'haunted-ruins', venom: 'necromancers-dominion', rush: 'dragons-lair',
    raiders: 'mage-duel', canopy: 'into-nature', stampede: 'eldritch-horizon'
  };
  const colors = { W: 'White', U: 'Blue', B: 'Black', R: 'Red', G: 'Green' };
  const themes = Object.fromEntries(decks.map(p => [p.id, p]));
  const defaults = ['learn_watch', 'learn_canopy'];
  const params = new URLSearchParams(location.search);
  const pair = (params.get('packs') || '').split(',');
  const valid = ids => Array.isArray(ids) && ids.length === 2 && ids[0] !== ids[1] && ids.every(id => Object.hasOwn(themes, id));
  let selected = valid(pair) ? pair : defaults.slice();
  let opponent = 'mirror', tips = 'hints', state = null, bot = [], choices = [], history = [], past = null;
  const saveKey = 'ct.offline.duel.1';
  try {
    const stored = JSON.parse(localStorage.getItem(saveKey));
    const s = stored?.state;
    const validPlayer = p => Number.isInteger(p.life) && ['library','hand','lands','creatures','exile','graveyard'].every(zone =>
      Array.isArray(p[zone]) && p[zone].every(c => Number.isInteger(c.id) && Object.hasOwn(CTDuelCards, c.name)));
    if (valid(stored?.pair) && valid(stored.bot) && ['guided','hints','free'].includes(stored.tips) &&
        Number.isInteger(s?.turn) && Array.isArray(s.players) && s.players.length === 2 && s.players.every(validPlayer) &&
        Array.isArray(s.log) && Array.isArray(s.attackers) && Array.isArray(s.blocked) && s.blocks &&
        ['main1','attack','block','tricks','main2'].includes(s.phase) && CTDuel.actions(s).length) past = stored;
  } catch { /* A private window can still play a complete game. */ }
  function persist() {
    past = state.phase === 'over' ? null : { pair: selected, bot, state, tips };
    try {
      if (past) localStorage.setItem(saveKey, JSON.stringify(past));
      else localStorage.removeItem(saveKey);
    } catch { /* No persistent storage available. */ }
  }

  const title = ids => ids.map(id => themes[id].theme).join(' + ');
  const artStyle = p => `--picture:url('../assets/backgrounds/${art[p.id.slice(6)]}.webp')`;
  const artFor = c => themes[(c.owner ? bot : selected).find(id => themes[id].cards.some(([,n]) => n === c.name))] || decks.find(p => p.cards.some(([,n]) => n === c.name))
    // Unfinished games started before the pack update still have their old cards.
    || decks.find(p => p.colors === CTDuelCards[c.name].color);
  const color = c => `<i class="pip c${c}" aria-label="${colors[c]}" title="${colors[c]}">${c}</i>`;
  const cost = d => d.kind === 'land' ? color(d.color) : (d.cost > 1 ? `<i class="pip generic">${d.cost - 1}</i>` : '') + color(d.color);
  const label = name => name.replaceAll('-', ' ').replace(/^./, s => s.toUpperCase());
  const modal = (title, html, cls = '') => UI.modal({title, html, className: 'jump-window offline-pop ' + cls});
  function actions(el, handler) {
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-do]');
      if (b) handler(b.dataset.do, b.dataset.value, b);
    });
  }
  // The general glossary also serves the multiplayer table. Keep the
  // examples here accurate for the controls and timing of a solo duel.
  for (const [key, example] of Object.entries({
    tap: 'Watch your ready lands when you cast a spell. The game taps lands for you.',
    untap: 'At the start of your turn, your used lands become ready again automatically.',
    draw: 'You go first, so your first automatic draw is on round two.',
    hand: 'Click a lit card to play it. Practice duels let you keep more than seven cards.',
    attack: 'Select a ready creature, then confirm the attack. A tapped creature can’t block next turn.',
    life: 'Taking 3 damage at 20 life leaves you at 17. This table updates your life automatically.',
    mulligan: 'This practice game prepares seven cards with three basic lands instead of a mulligan.'
  })) terms.get(key).example = example;
  function setup() {
    $('#setup').hidden = true;
    root.className = 'duel-setup';
    root.innerHTML = `<header><h1>Jumpstart</h1><p>Choose two packs. Play a 40-card duel against the computer at 20 life.</p></header>
      <div class="duel-build">
        <section><div class="duel-heading"><h2>Teaching packs</h2><button data-do="shuffle">Pick for me</button></div>
          <div class="duel-packs">${Object.entries(colors).map(([key,name]) => `<section class="duel-color c${key}">
            <div>${term(name.toLowerCase())} · ${term(CTGlossary.colors[key][1].toLowerCase())}</div>
            ${decks.filter(p => p.colors === key).map(p => `<article class="c${p.colors}" style="${artStyle(p)}">
            <button data-do="pack" data-value="${p.id}" aria-pressed="${selected.includes(p.id)}">
            <span>${color(p.colors)} ${p.theme}</span><small>${p.lessons.map(label).join(' · ')}</small></button>
            <button data-do="list" data-value="${p.id}">View 20 cards ›</button></article>`).join('')}</section>`).join('')}</div>
          <p class="duel-note">Each pack includes 8 ${term('land','lands')}, 9 ${term('creature','creatures')} and 3 other ${term('spell','spells')}. Hover or tap an underlined word for help.</p>
        </section>
        <aside class="js-frame"><h2>Your deck</h2><div id="pair"></div>
          <label>Computer’s deck<select id="versus"><option value="mirror">Same as yours · Fair start</option>
            <option value="rush">Fire Rush + Dawn Watch</option><option value="fangs">Midnight Fangs + Stampede</option>
            <option value="random">Surprise me</option></select></label>
          <label>Help<select id="coaching">${tipOptions()}</select></label>
          <p id="tipSummary"></p>
          <button data-do="start" class="primary" id="startDuel">Play computer</button>
          ${past ? `<button data-do="resume">Resume round ${esc(past.state.turn)} · ${esc(title(past.pair))}</button>` : ''}
        </aside>
      </div><footer>Plays entirely on this device. No account, room or connection required. <button data-do="about">Credits</button></footer>`;
    $('#versus').value = opponent;
    $('#versus').onchange = e => { opponent = e.target.value; };
    const update = () => {
      $('#tipSummary').textContent = ({
        guided:'Follow the highlighted move, or choose your own.',
        hints:'See a short reminder at each step. You make every choice.',
        free:'Play without reminders. Legal moves stay available.'
      })[tips];
    };
    $('#coaching').onchange = e => { tips = e.target.value; update(); };
    update();
    selection();
  }
  function tipOptions() {
    return [['guided','Guided moves'],['hints','Light hints'],['free','Free play']].map(([v,name]) =>
      `<option value="${v}"${tips === v ? ' selected' : ''}>${name}</option>`).join('');
  }
  function selection() {
    root.querySelectorAll('[data-do=pack]').forEach(b => b.setAttribute('aria-pressed', selected.includes(b.dataset.value)));
    $('#pair').innerHTML = [0,1].map(i => {
      const p = themes[selected[i]];
      if (!p) return '<p>Choose a pack</p>';
      return `<button data-do="pack" data-value="${p.id}" aria-label="Remove ${p.theme}"><span style="${artStyle(p)}"></span>
        <b>${p.theme}</b> ×</button>`;
    }).join('');
    $('#startDuel').disabled = selected.length !== 2;
  }
  function randomPair() {
    const list = decks.slice();
    const take = () => list.splice(Math.floor(Math.random() * list.length),1)[0].id;
    return [take(),take()];
  }
  function details(name, card) {
    const d = CTDuelCards[name];
    const stats = card && d.kind === 'creature' ? CTDuel.stats(state, card) : d;
    const statsLine = d.kind === 'creature' ? ` · ${term('power')} ${esc(stats.p)} · ${term('toughness')} ${esc(stats.t)}` : '';
    const notes = card ? [card.tapped && 'Tapped', card.sick && !stats.abilities.includes('haste') && d.kind === 'creature' && 'Summoning sickness',
      card.frozen && 'Skips its next untap', card.damage && String(card.damage) + " damage", ...(card.auras || []).map(x => x.name)].filter(Boolean).join(' · ') : '';
    const rule = d.text || (d.kind === 'creature' ? 'This creature has no extra abilities.' : 'Play one land per turn.');
    return `<div class="duel-facts"><b>${cost(d)} ${esc(name)}</b><div>${rich(d.type)}${statsLine}</div><p>${rich(rule)}</p>
      ${notes ? `<div class="duel-status">${rich(notes)}</div>` : ''}</div>`;
  }
  function cardList(p) {
    const m = modal(p.theme, `<p>${rich(p.blurb)}</p><div class="duel-catalog">${p.cards.map(([n,name]) =>
      `<details><summary>${n} × ${esc(name)} ${cost(CTDuelCards[name])}</summary>${details(name)}</details>`).join('')}</div>`);
    m.el.querySelectorAll('details').forEach(d => d.name = 'card');
  }
  function glossary() {
    const m = modal('Glossary', '<input type="search" aria-label="Search glossary" placeholder="Find a word or rule…" autofocus><div class="js-vocab"></div>');
    const q = m.el.querySelector('input'), grid = m.el.querySelector('.js-vocab');
    q.oninput = () => {
      const match = q.value.toLowerCase().trim();
      grid.innerHTML = [...terms.keys()].sort().filter(k => (k+' '+terms.get(k).rule.toLowerCase()).includes(match)).map(k=>term(k)).join('') || 'Try a shorter word.';
    };
    q.oninput();
  }
  function rules() {
    modal('How to play', `<div class="duel-help">${[
      ['Build your deck','Choose two packs. You go first. Both players start at 20 life with seven cards including lands and an early creature. The computer plays its own turns.'],
      ['Main phase','Click a land to play it. Click a lit card to cast it. Choose a target if asked. Lands tap automatically to pay mana. Right-click a card or tap its info button for details.'],
      ['Attack','Choose attackers and confirm. The computer assigns blockers. Check the combat summary and play any available tricks before damage. You have another main phase after combat.'],
      ['Defend','Click one of your untapped creatures to choose which attacker to block. Check flying, reach and menace. You may take damage instead. Confirm your blocks, then resolve damage.'],
      ['Practice rules','This teaching game automatically handles untap, draw, mana and combat damage. Both opening hands are prepared. Spells resolve immediately, with limited targets and set times to play tricks. There is no hand limit. You win by reducing the opponent to zero life or when they try to draw from an empty library.']
    ].map(([h,t])=>`<section><h3>${h}</h3><p>${rich(t)}</p></section>`).join('')}</div>`);
  }
  async function start() {
    if (!valid(selected)) return;
    if (past && !await UI.confirm('Starting a new game will replace your saved duel on this device.', {
      title: 'Replace saved duel?', okLabel: 'Start new game', danger: true
    })) return;
    bot = opponent === 'rush' ? ['learn_rush','learn_watch'] : opponent === 'fangs' ? ['learn_fangs','learn_stampede'] :
      opponent === 'random' ? randomPair() : selected.slice();
    state = CTDuel.create(selected,bot);
    history = [];
    persist();
    render();
  }
  function resume() {
    if (!past) return;
    selected = past.pair.slice(); bot = past.bot.slice(); tips = past.tips; state = past.state;
    history = [];
    render();
  }

  // The only cards the view reads are in the player's hand and public zones.
  function publicCards() {
    return state.players.flatMap((p,i)=>[...(i ? [] : p.hand), ...p.creatures,...p.lands,...p.graveyard,...p.exile]);
  }
  function byId(id) { return publicCards().find(c => c.id === Number(id)); }
  function usable(id) { return choices.filter(a => a.id === id); }
  const isAttack = id => state.attackers.includes(id);
  const isBlock = id => state.blocks[id] != null;
  function piece(c, zone, pick) {
    const d = CTDuelCards[c.name], p = artFor(c);
    const active = usable(c.id).length > 0;
    const stats = zone === 'field' ? CTDuel.stats(state,c) : d;
    const keywords = stats.abilities.map(label).join(' · ');
    const text = d.kind === 'land' ? d.thriving ? 'Enters tapped' : 'Basic land' :
      c.auras?.map(a => a.name).join(' · ') || keywords || d.type.split(' — ')[0];
    const mark = isAttack(c.id) ? 'Attacking' : isBlock(c.id) ? 'Blocking' : c.frozen ? 'Frozen' : c.tapped ? 'Tapped' :
      zone === 'field' && c.sick && !stats.abilities.includes('haste') ? 'New' : '';
    return `<div class="duel-card c${d.color} ${active?'legal':''} ${pick?.id===c.id?'suggest':''} ${isAttack(c.id)?'attacking':''} ${isBlock(c.id)?'blocking':''}" style="${artStyle(p)}">
        <button data-do="card" data-value="${c.id}" aria-label="${esc(c.name)}${mark?' · '+mark:''}">
          <span class="duel-cost">${cost(d)}</span><strong>${esc(c.name)}</strong>
          <span class="duel-line">${esc(text)}</span>
          <span class="duel-bottom">${d.kind==='creature'?`<b>${esc(stats.p)}/${esc(stats.t)}</b>`:''}
            <small>${c.damage ? esc(c.damage)+' dmg ' : ''}${mark}</small></span>
        </button>
        <button class="duel-info" data-do="info" data-value="${c.id}" aria-label="Explain ${esc(c.name)}">i</button>
      </div>`;
  }
  function field(i, pick) {
    const p = state.players[i], available = p.lands.filter(c=>!c.tapped).length;
    return `<section class="duel-field ${i?'rival':'home'}">
        <header>
          <div><h3>${i?'Computer':'You'} <span class="hearts">♥ ${esc(p.life)}</span></h3>
          <small>${esc(title(i ? bot : selected))}</small></div>
          <div class="duel-resources">
            <button data-do="lands" data-value="${i}" title="Check lands">
              <span>${available} / ${p.lands.length} ready</span>
              <span>${p.lands.map(c=>`<span class="${c.tapped?'used':''}">${color(CTDuelCards[c.name].color)}</span>`).join('')}</span>
            </button>
            <span>Hand ${p.hand.length} · Library ${p.library.length}</span>
            <button data-do="grave" data-value="${i}">Graveyard ${p.graveyard.length}</button>
          </div>
        </header>
        <div class="duel-row">${p.creatures.map(c=>piece(c,'field',pick)).join('') || '<div class="duel-empty">No creatures yet</div>'}</div>
      </section>`;
  }
  function combatLines() {
    if (!state.attackers.length) return '';
    return `<div class="duel-lines">${state.attackers.map(id=>{
      const blockerNames = Object.entries(state.blocks).filter(([,target]) => +target===id).map(([bid])=>byId(bid)?.name);
      return `<div>${esc(byId(id)?.name)} → ${esc(blockerNames.join(' + ') || (state.blocked.includes(id) ? 'Blocked · blocker gone' : 'Unblocked'))}</div>`;
    }).join('')}</div>`;
  }
  function render() {
    $('#setup').hidden = false;
    choices = CTDuel.actions(state);
    const pick = tips === 'guided' ? CTDuel.suggest(state, choices) : null, over = state.phase === 'over';
    const me = state.players[0];
    const result = state.winner === 0 ? 'You won!' : state.winner === 1 ? 'Computer wins' : 'Draw';
    const phase = {main1:'First main phase',attack:'Choose attackers',block:'Choose blockers',tricks:'Before damage',main2:'Second main phase',over:result}[state.phase] || label(state.phase);
    const top = choices.map((a,i)=>['all','next'].includes(a.kind) ?
      `<button class="${a.kind==='next'?'primary':''} ${pick===a?'suggest':''}" data-do="go" data-value="${i}" data-kind="${a.kind}">${esc(a.label)}</button>`:'').join('');
    root.className = 'duel-board';
    root.innerHTML = `<div class="duel-play">
        ${field(1,pick)}
        <section class="duel-step">
          <div><span class="js-label">Round ${esc(state.turn)} · ${over?'Match complete':state.active?'Computer’s turn':'Your turn'}</span><h2>${esc(phase)}</h2></div>
          <div>${over?'<button data-do="start" class="primary">Play again</button>':top}</div>
        </section>
        ${field(0,pick)}
        <section class="duel-hand">
          <div class="duel-heading"><b class="js-label">Your hand · ${me.hand.length}</b>
          <span>${me.playedLand?'Land played':state.active||over?'':'Land play available'} · ${me.lands.filter(c=>!c.tapped).length} mana ready</span></div>
          <div class="duel-row">${me.hand.map(c=>piece(c,'hand',pick)).join('') || '<div class="duel-empty">No cards in hand</div>'}</div>
        </section>
      </div>
      <aside class="duel-aside js-frame">
        <div class="duel-heading"><select aria-label="Help level" id="coaching">${tipOptions()}</select>
          <button data-do="undo" ${!history.length?'disabled':''}>Undo</button></div>
        <div aria-live="polite" class="duel-lesson">
          ${over?`<h2>${result}</h2><p>${me.life} to ${state.players[1].life} · ${state.turn} rounds</p>`:
            tips==='free' && top ? '' : `<p>${rich(CTDuel.hint(state) || '')}</p>`}
          ${pick?`<button class="duel-suggest" data-do="go" data-value="${choices.indexOf(pick)}">Try this move<br><strong>${esc(pick.label)}</strong></button>`:''}
          ${combatLines()}
        </div>
        <section id="inspection"></section>
        <div class="duel-heading"><h3>Game log</h3><button data-do="log">View all</button></div>
        <div class="duel-events" aria-live="polite">${state.log.slice(-14).reverse().map(e=>`<p>${esc(e)}</p>`).join('')}</div>
      </aside>`;
    $('#coaching').onchange = e => { tips = e.target.value; persist(); render(); };
    const focus = pick?.id != null ? byId(pick.id) : me.hand.find(c=>usable(c.id).length);
    if (focus) inspect(focus);
    else $('#inspection').innerHTML='<p>Hover over any card to read it. Click its <b>i</b> for details.</p>';
  }
  function inspect(c) {
    if (c) $('#inspection').innerHTML = details(c.name, c);
  }
  function act(action) {
    if (!action) return;
    const before = JSON.stringify(state);
    if (!CTDuel.act(state,action)) return;
    history.push(before);
    if (history.length>25) history.shift();
    persist();
    render();
  }
  function cardAction(id, explain = false) {
    const c = byId(id);
    if (!c) return;
    const opts = usable(c.id);
    if (!explain && opts.length===1 && opts[0].target == null && opts[0].kind!=='activate') return act(opts[0]);
    const inHand = state.players[0].hand.includes(c), d = CTDuelCards[c.name];
    let why = '';
    if (!opts.length && inHand) {
      if (d.kind==='land' && state.players[0].playedLand) why='You have played your land this turn.';
      else if (d.cost > state.players[0].lands.filter(c=>!c.tapped).length) why='You need more untapped lands to cast this.';
      else why='Check the timing, legal targets and the colors of your untapped lands.';
    }
    const m = modal(c.name, `${details(c.name,c)}<p>${rich(why)}</p><div class="duel-options">${opts.map((a,i)=>
      `<button data-do="resolve" data-value="${i}">${esc(a.label)}</button>`).join('')}</div>`);
    actions(m.el, (_,i)=>{m.close();act(opts[+i]);});
  }
  actions(root,(key,v)=>{
    if (key==='pack') {
      selected = selected.includes(v) ? selected.filter(id=>id!==v) : selected.concat(v).slice(-2);
      selection();
    }
    if (key==='shuffle') {selected=randomPair();selection();}
    if (key==='list') cardList(themes[v]);
    if (key==='about') modal('Credits','<p>Commander Table by Chris Call. This fan-made teaching mode is free for noncommercial use. Magic and its card names belong to Wizards of the Coast. See the included license for terms.</p>');
    if (key==='start') start();
    if (key==='resume') resume();
    if (key==='card' || key==='info') cardAction(v,key==='info');
    if (key==='go') act(choices[+v]);
    if (key==='undo' && history.length) {state=JSON.parse(history.pop());persist();render();}
    if (key==='log') modal('Game log',state.log.slice().reverse().map(e=>`<p>${esc(e)}</p>`).join(''));
    if (key==='lands' || key==='grave') {
      const p=state.players[+v], pile=key==='lands'?p.lands:p.graveyard;
      modal(key==='lands'?'Lands':'Graveyard',pile.map(c=>details(c.name,c)).join('') || '<p>Empty</p>');
    }
  });
  function hover(e) {
    const b=e.target.closest('[data-do=card],[data-do=info]');
    if (b) inspect(byId(b.dataset.value));
  }
  root.addEventListener('pointerover',hover);
  root.addEventListener('focusin',hover);
  root.addEventListener('contextmenu',e=>{
    const b=e.target.closest('[data-do=card]');
    if (b) {e.preventDefault();cardAction(b.dataset.value,true);}
  });
  $('#setup').onclick=setup;
  $('#rules').onclick=rules;
  $('#terms').onclick=glossary;
  setup();
})();
