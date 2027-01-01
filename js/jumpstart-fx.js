/* Jumpstart's motion layer. It reads screen coordinates, never drives turns.
 * Each scene has one clock and one disposable drawing surface. No game RNG. */
(function () {
  'use strict';
  const $ = (s, el=document) => el.querySelector(s);
  const duel = $('#duel');
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = Math.PI*2, sin = Math.sin, cos = Math.cos;
  const mix = (a,b,t) => a + (b-a)*t;
  const clamp = x => Math.max(0, Math.min(1,x));
  const ease = x => 1 - (1-x)**3;
  const colors = { W:'#ffda78', U:'#4ddfff', B:'#be80ff', R:'#ff6836', G:'#69ee9c', gold:'#ffbc51', heal:'#72ffc1' };
  const tint = key => colors[key] || colors.W;
  let current, speed = 'full';
  function enabled() {
    return !document.hidden && !media.matches && !!Element.prototype.animate &&
      (duel ? speed !== 'off' : $('#game.jump-table:not(.hidden)') && !window.CTPrefs?.motionReduced());
  }
  function cancel() {
    current?.stop();
    current = null;
  }
  function setSpeed(value) {
    speed = ['quick','off'].includes(value) ? value : 'full';
    if (duel) document.body.dataset.duelSpeed = speed;
    cancel();
  }
  function point(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect(), x=r.left+r.width/2, y=r.top+r.height/2;
    if (!r.width || !r.height || x<0 || y<0 || x>innerWidth || y>innerHeight) return null;
    const row = el.closest('.duel-row');
    if (row) {
      const clip = row.getBoundingClientRect();
      if (x<clip.left || x>clip.right) return null;
    }
    return { x, y, w:r.width, h:r.height, el };
  }
  // Soft light behind hard-edged strokes keeps the silhouettes readable on light mats.
  function glow(ctx,x,y,r,hue,alpha=1) {
    const light = ctx.createRadialGradient(x,y,0,x,y,r);
    light.addColorStop(0,'#fffdda');
    light.addColorStop(.19,hue);
    light.addColorStop(1,hue+'00');
    ctx.save(); ctx.globalAlpha *= alpha; ctx.fillStyle=light;
    ctx.fillRect(x-r,y-r,r*2,r*2); ctx.restore();
  }
  function gem(ctx,x,y,w,h) {
    ctx.beginPath(); ctx.moveTo(x,y-h); ctx.lineTo(x+w,y); ctx.lineTo(x,y+h);
    ctx.lineTo(x-w,y); ctx.closePath(); ctx.fill();
  }
  // Five distinct outlines, also distinguishable without hue.
  function seal(ctx,key,r,t) {
    ctx.save();
    const n = ({ W:12, U:3, B:6, R:7, G:8 })[key] || 8;
    ctx.rotate(t * (key==='U' ? 1 : .32));
    for (let i=0; i<n; i++) {
      ctx.rotate(tau/n);
      ctx.beginPath();
      if (key === 'G') {
        ctx.moveTo(0,-r*.84);
        ctx.bezierCurveTo(-r*.22,-r*.99,-r*.05,-r*1.13, r*.12,-r*1.24);
        ctx.quadraticCurveTo(r*.17,-r*.94,0,-r*.84);
        ctx.lineTo(r*.07,-r*1.13);
      } else if (key === 'U') {
        ctx.arc(0,0,r*1.1,.15,1.85);
        ctx.quadraticCurveTo(-r*.44,r*.53,0,r*.74);
        ctx.arc(0,r*.85,r*.11,-Math.PI/2,Math.PI);
      } else if (key === 'R') {
        ctx.moveTo(-r*.25,-r*.9); ctx.lineTo(r*.07,-r*1.33);
        ctx.lineTo(0,-r*1.05); ctx.lineTo(r*.16,-r*1.11); ctx.lineTo(0,-r*.85);
      } else if (key === 'B') {
        ctx.moveTo(-r*.29,-r*.91); ctx.quadraticCurveTo(0,-r*.73,0,-r*1.32);
        ctx.quadraticCurveTo(0,-r*.73,r*.29,-r*.91);
      } else {
        gem(ctx,0,-r,r*.042,(i%2?.14:.32)*r);
        continue;
      }
      ctx.stroke();
    }
    ctx.restore();
  }
  // Intersect the card rectangle with the perpendicular bisectors of a
  // cluster of impact points. Adjacent polygons share the same fracture.
  function fractures(w,h,count,seed) {
    const sites=Array.from({length:count},(_,i)=>{
      const a=2.39996*i+seed;
      const r=.57*Math.pow(i/count,.75);
      return {x:w*(.48+r*cos(a)), y:h*(.45+r*sin(a))};
    });
    return sites.map(site=>{
      let poly=[[0,0],[w,0],[w,h],[0,h]];
      for (const other of sites) {
        if (other===site) continue;
        const nx=other.x-site.x, ny=other.y-site.y;
        const d=(other.x**2+other.y**2-site.x**2-site.y**2)/2;
        const dist=([x,y])=>x*nx+y*ny-d;
        const next=[];
        for (let i=0;i<poly.length;i++) {
          const a=poly[i], b=poly[(i+1)%poly.length], u=dist(a), v=dist(b);
          if (u<=0) next.push(a);
          if ((u<=0)!==(v<=0)) next.push([mix(a[0],b[0],u/(u-v)),mix(a[1],b[1],u/(u-v))]);
        }
        poly=next;
      }
      return {...site,poly};
    }).filter(site=>site.poly.length>=3);
  }
  function shatter(scene,p,face,delay,turned=false) {
    const w=turned?p.h:p.w, h=turned?p.w:p.h;
    const shell=scene.mount(document.createElement('div'));
    shell.className='js-shatter';
    shell.style.cssText+=`;width:${w}px;height:${h}px;left:${p.x-w/2}px;top:${p.y-h/2}px;rotate:${turned?90:0}deg`;
    const seed=(p.x+p.y)*.033;
    const cells=fractures(w,h,scene.quick||innerWidth<740?10:19,seed);
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);
    svg.classList.add('js-fissures');
    let path='';
    cells.forEach(({x,y,poly},i)=>{
      const piece=document.createElement('div');
      piece.className='js-shard';
      piece.style.clipPath='polygon('+poly.map(([a,b])=>a+'px '+b+'px').join(',')+')';
      piece.style.transformOrigin=x+'px '+y+'px';
      piece.append(face.cloneNode(true));
      // A bright bevel follows each irregular edge as the piece tumbles.
      const rim=svg.cloneNode(false);
      rim.removeAttribute('class');
      const outline=document.createElementNS(svg.namespaceURI,'polygon');
      outline.setAttribute('points',poly.map(pair=>pair.join(',')).join(' '));
      rim.append(outline);
      piece.append(rim);
      scene.animate(rim,[{opacity:0},{opacity:1,offset:.21},{opacity:.3}],delay+100,455,'linear','both');
      shell.append(piece);
      path+='M'+poly.map(pair=>pair.join(',')).join('L')+'Z';
      // Ballistic motion in screen space, including sideways attackers.
      const jitter=sin(i*77.6+seed), a=Math.atan2(y-h*.45,x-w*.48)+jitter*.28;
      const v=(.58+.22*jitter)*w, spin=(i%2?-1:1)*(75+85*jitter);
      const duration=610+105*jitter;
      const frames=Array.from({length:9},(_,j)=>{
        const t=j/8, gravity=(1.74*t*t-.54*t)*w;
        const dx=v*cos(a)*t+(turned?gravity:0);
        const dy=v*sin(a)*t+(turned?0:gravity);
        const dz=(i%3===0?1:-1)*w*.66*t;
        return { transform:`translate3d(${dx}px,${dy}px,${dz}px) rotateZ(${spin*t}deg) rotateX(${(i%2?146:-105)*t}deg) rotateY(${jitter*172*t}deg)`,
          opacity:clamp((1-t)*2.2), offset:t };
      });
      scene.animate(piece,frames,delay+105+i%4*9,duration,'linear','both');
    });
    const cracks=document.createElementNS(svg.namespaceURI,'path');
    cracks.setAttribute('d',path);
    svg.append(cracks); shell.append(svg);
    scene.animate(svg,[{opacity:0},{opacity:1,offset:.34},{opacity:.9,offset:.57},{opacity:0}],delay,200,'ease-in','both');
    scene.animate(shell,[{opacity:0},{opacity:1,offset:.04},{opacity:1}],delay,64,'linear','backwards');
    scene.bloom(p,'gold',delay+124,Math.min(84,w*.68),'dust');
  }

  function begin() {
    cancel();
    if (!enabled()) return null;
    const quick = speed==='quick', rate = quick ? .56 : 1;
    const animations = [], paints = [], elements = [];
    let canvas, ctx, frame, start, end=0;
    function stop() {
      cancelAnimationFrame(frame);
      for (const a of animations) a.cancel();
      for (const el of elements) el.remove();
      if (current === scene) current = null;
    }
    function animate(el, frames, delay, duration, easing='linear', fill='none') {
      if (!el) return;
      animations.push(el.animate(frames,{ delay:delay*rate, duration:duration*rate, easing, fill }));
      end = Math.max(end,delay+duration);
    }
    function paint(delay,duration,fn,layer=0) {
      if (paints.length >= 64) return;
      paints.push({delay,duration,fn,layer});
      end = Math.max(end,delay+duration);
    }
    function mount(el) {
      el.inert=true;
      el.setAttribute('aria-hidden','true');
      el.style.pointerEvents='none';
      elements.push(el);
      document.body.append(el);
      return el;
    }
    function tick(now) {
      if (!enabled()) return stop();
      const elapsed = (now-start)/rate;
      if (elapsed>=end) return stop();
      if (ctx) {
        ctx.clearRect(0,0,innerWidth,innerHeight);
        for (const p of paints) {
          const t = (elapsed-p.delay)/p.duration;
          if (t<0 || t>1) continue;
          ctx.save();
          p.fn(ctx,t);
          ctx.restore();
        }
      }
      frame=requestAnimationFrame(tick);
    }
    function play() {
      if (!end) return stop();
      if (paints.length) {
        paints.sort((a,b)=>a.layer-b.layer);
        canvas=document.createElement('canvas');
        canvas.className='js-fx-surface';
        const dpi=Math.min(devicePixelRatio || 1,1.5,2000/innerWidth);
        canvas.width=Math.ceil(innerWidth*dpi); canvas.height=Math.ceil(innerHeight*dpi);
        ctx=canvas.getContext('2d');
        if (ctx) { ctx.scale(dpi,dpi); mount(canvas); }
      }
      start=performance.now();
      frame=requestAnimationFrame(tick);
    }
    // A quadratic arc with a tapered two-tone ribbon and drifting embers.
    function arc(a,b,key,delay=0,ms=320,bend=1) {
      if (!a || !b) return;
      const dx=b.x-a.x, dy=b.y-a.y, length=Math.hypot(dx,dy);
      if (length<12) return;
      const curve=Math.min(108,length*.25)*bend;
      const midX=(a.x+b.x)/2+dy/length*curve, midY=(a.y+b.y)/2-Math.abs(dx/length)*curve;
      const at=u=>[mix(mix(a.x,midX,u),mix(midX,b.x,u),u),mix(mix(a.y,midY,u),mix(midY,b.y,u),u)];
      const hue=tint(key);
      paint(delay,ms,(c,t)=>{
        const head = Math.pow(t,.85), tail = Math.pow(t,3.1);
        c.globalCompositeOperation='lighter';
        c.lineCap='round';
        for (let i=0;i<3;i++) {
          c.beginPath();
          for (let j=0;j<=16;j++) {
            const u=j/16, [x,y]=at(mix(tail,head,u));
            const off=i===1 ? 6*sin(u*tau+8*t)*sin(u*Math.PI) : 0;
            c.lineTo(x+off*dy/length,y-off*dx/length);
          }
          c.globalAlpha=i===0?.24:.90;
          c.strokeStyle=i===2?'#fffbed':hue;
          c.lineWidth=[9,1.4,2.1][i]; c.stroke();
        }
        const [x,y]=at(head);
        glow(c,x,y,23,hue);
        c.fillStyle=hue;
        for (let i=1;i<=12;i++) {
          const [px,py]=at(mix(head,tail,i/12));
          gem(c,px+7*sin(i*15+t*4),py+8*cos(i*21+t*4),1.4,2.3);
        }
      });
    }
    function bloom(p,key,delay=0,size=68,style='cast') {
      if (!p) return;
      const hue=tint(key), impact=style==='strike', dust=style==='dust';
      paint(delay,dust?670:impact?435:580,(c,t)=>{
        const k=ease(t), fade=1-t*t;
        c.translate(p.x,p.y);
        c.globalCompositeOperation='lighter';
        glow(c,0,0,size*(.5+k),hue,.66*(1-t)**3);
        c.strokeStyle=hue; c.fillStyle=hue;
        c.shadowColor=hue; c.shadowBlur=9;
        c.lineWidth=1.6;
        c.globalAlpha=fade;
        if (!dust) {
          c.save(); c.scale(1,impact?1:.68);
          const r=size*(.44+.62*k);
          c.lineWidth=1+3*(1-t)**4;
          c.beginPath(); c.arc(0,0,r,0,tau); c.stroke();
          c.lineWidth=1.3;
          if (style==='cast' && !quick) seal(c,key,r,t);
          c.rotate(-t); c.strokeStyle='#fff3bf'; c.lineWidth=1;
          for (let i=0;i<4;i++) {
            c.rotate(tau/4); c.beginPath(); c.arc(0,0,r*.87,0,1.23); c.stroke();
          }
          c.restore();
        }
        if (impact) {
          c.save(); c.rotate(-.69);
          c.fillStyle='#fff8d1';
          gem(c,0,0,size*1.51,5*(1-t)); gem(c,0,0,3*(1-t),size*.77); c.restore();
        }
        c.shadowBlur=0;
        const count=quick?9:dust?32:25;
        for (let i=0;i<count;i++) {
          const angle=i*2.39996+sin(i*11)*.2;
          const f=(i*37%101)/100;
          const d=size*(.24+(.54+f)*k);
          const x=cos(angle)*d, y=sin(angle)*d*.73+size*(dust?-1.05:.64)*t*t;
          c.save(); c.translate(x,y);
          c.globalAlpha=clamp((1-t)*(1.2+f));
          c.rotate(angle+Math.PI/2+t*(dust?5:.3));
          c.fillStyle=i%3?hue:'#fffada';
          if (dust) {
            glow(c,0,0,7+f*6,hue,.6);
            gem(c,0,0,1+f,2+f*3);
          }
          else if (i%6) gem(c,0,0,1+f,2+(1-k)*(impact?25:12));
          else { glow(c,0,0,8,hue,.72); gem(c,0,0,1.6,6); gem(c,0,0,5,1); }
          c.restore();
        }
      });
    }
    function number(p,amount,delay=0,life=false) {
      if (!p || !amount) return;
      const gain=amount>0;
      const hue=gain?tint('heal'):tint('R');
      const text=(gain?'+':'−')+Math.abs(amount);
      const radius=life?25:20;
      paint(delay,820,(c,t)=>{
        const pop=1 - Math.exp(-16*t)*cos(t*23);
        c.translate(Math.min(innerWidth-36,Math.max(36,p.x)),Math.max(36,p.y-12-50*ease(t)));
        c.scale(pop,pop); c.globalAlpha=clamp((1-t)*4);
        c.fillStyle=gain?'#083b30':'#531b18'; c.strokeStyle=hue; c.lineWidth=2;
        c.shadowColor='#000'; c.shadowBlur=7;
        c.beginPath();
        for(let i=0;i<20;i++) {
          const a=i*tau/20,r=radius*(i%2?.85:1.19);
          c.lineTo(cos(a)*r*1.24,sin(a)*r);
        }
        c.closePath(); c.fill(); c.stroke(); c.shadowBlur=0;
        c.fillStyle='#fff8df'; c.textAlign='center'; c.textBaseline='middle';
        c.font='bold '+Math.round(radius*1.08)+'px Georgia,serif';
        c.fillText(text,0,1,radius*1.85);
      },1);
    }
    function pulse(p,key,delay=0) {
      if (!p) return;
      const glow='drop-shadow(0 0 9px '+tint(key)+') brightness(1.35)';
      animate(p.el,[{filter:'none'},{filter:glow,offset:.32},{filter:'none'}],delay,350);
    }
    const scene = { play,stop,animate,mount,arc,bloom,number,pulse,quick,rate };
    current=scene;
    return scene;
  }
  // One cue per event. Release the badge so a later hover can replay it.
  function signal(badge,delay=0) {
    if (delay) badge.style.animationDelay=delay+'ms';
    badge.classList.add('awaken');
    const done=e=>{
      if (e.target!==badge) return;
      badge.classList.remove('awaken');
      badge.style.removeProperty('animation-delay');
      badge.removeEventListener('animationend',done);
      badge.removeEventListener('animationcancel',done);
    };
    badge.addEventListener('animationend',done);
    badge.addEventListener('animationcancel',done);
  }
  // The full table already animates draws. Add only public battlefield and
  // life cues. Check public graveyard IDs to distinguish deaths from other moves.
  function watchTable(game) {
    let previous, scheduled, watching=false;
    const active=()=>game.matches('.jump-table:not(.hidden)');
    function sample() {
      scheduled=0;
      if (!active()) return;
      const layout=$('#table',game)?.className;
      const life=new Map(), cards=new Map();
      for (const el of game.querySelectorAll('.lifebox .lifeN[data-pid]')) {
        if (el.offsetWidth) life.set(el.dataset.pid, {value:Number(el.textContent),el});
      }
      for (const el of game.querySelectorAll('.board .card[data-zone="battlefield"][data-iid]')) {
        const id=el.dataset.pid+':'+el.dataset.iid;
        const pos=point(el);
        if (pos && (!cards.has(id) || pos.w*pos.h > cards.get(id).pos.w*cards.get(id).pos.h)) {
          cards.set(id,{el,pos,iid:el.dataset.iid,pid:el.dataset.pid,tapped:el.classList.contains('tapped')});
        }
      }
      const old=previous;
      previous={layout,life,cards};
      if (!old || old.layout!==layout || !enabled()) return;
      let scene;
      const get=()=>scene || (scene=begin());
      for (const [pid,{value,el}] of life) {
        const diff=value-old.life.get(pid)?.value;
        const p=diff && point(el);
        if (!p) continue;
        get().number(p,diff,0,true);
        get().bloom(p,diff>0?'heal':'R',0,34,diff>0?'ready':'strike');
      }
      // No new cue on simple disappearance (layout change, bounce or exile).
      const table=window.CT?.S;
      let broken=0;
      for (const [id,{pos,el,pid,iid,tapped}] of old.cards) {
        if (cards.has(id) || !pos || !table || $('.w-cardback',el) || !life.has(pid)) continue;
        const player=pid===table.pid ? table.me : table.players[pid];
        if (!player?.zones.graveyard?.some(c=>String(c.iid)===iid)) continue;
        const art=$('img,.ph',el);
        if (!art) continue;
        if (broken++<4) shatter(get(),pos,art,0,tapped);
        else get().bloom(pos,'gold',0,41,'dust');
      }
      const arrivals=[...cards].filter(([id])=>!old.cards.has(id));
      // A newly visible board, restored session or layout change is not a cast.
      if (arrivals.length<=3) {
        for (const [, {el}] of arrivals) {
          if (!old.life.has(el.dataset.pid) || $('.w-cardback',el)) continue;
          const p=point(el);
          if (p) get().bloom(p,el.classList.contains('land')?'G':'W',0,Math.min(82,p.w*.8));
          for (const icon of el.querySelectorAll('.cstat .ability:not(.word)')) signal(icon,150);
        }
      }
      for (const [id,{el,tapped}] of cards) {
        const was=old.cards.get(id);
        if (tapped && was && !was.tapped && !$('.w-cardback',el)) {
          const p=point(el);
          if (p) get().pulse(p,el.classList.contains('land')?'G':'gold');
        }
      }
      scene?.play();
    }
    function queue() { if (!scheduled) scheduled=requestAnimationFrame(sample); }
    const board=new MutationObserver(queue);
    function sync() {
      if (watching===active()) return;
      watching=active();
      if (watching) {
        board.observe(game,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
        queue();
      } else {
        board.disconnect(); cancelAnimationFrame(scheduled); scheduled=0;
        previous=null; cancel();
      }
    }
    new MutationObserver(sync).observe(game,{attributes:true,attributeFilter:['class']});
    window.CTPrefs?.onChange(()=>{ if (!enabled()) cancel(); });
    sync();
  }
  if (!duel && $('#game')) watchTable($('#game'));
  media.addEventListener?.('change',cancel);
  window.addEventListener('resize',cancel);
  document.addEventListener('visibilitychange',cancel);
  document.addEventListener('keydown',e=>{ if (e.key==='Escape') cancel(); });
  window.CTJumpFX = { begin, cancel, enabled, point, setSpeed, tint, shatter, signal };
})();
