/* Visual navigation only. Route changes still use the dashboard's native buttons. */
(() => {
  const root = document.getElementById('root');
  const optics = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  optics.setAttribute('class', 'platform-glass-optics');
  optics.setAttribute('aria-hidden', 'true');
  optics.innerHTML = '<defs><filter id="platform-glass-refraction" x="-12%" y="-22%" width="124%" height="144%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".016 .064" numOctaves="1" seed="4" result="noise"/><feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter></defs>';
  document.body.append(optics);
  const enabled = () => document.documentElement.dataset.dashboardTheme === 'liquid';
  const installed = new WeakMap();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width:720px)');

  function enhance(nav, sidebar) {
    if (installed.has(nav)) { installed.get(nav)(); return; }
    nav.classList.add('platform-glass-track');
    const lens = document.createElement('span');
    lens.className = 'platform-glass-lens';
    lens.setAttribute('aria-hidden', 'true');
    const fluid = document.createElement('span');
    fluid.className = 'platform-glass-fluid';
    lens.append(fluid);
    nav.prepend(lens);

    const buttons = () => [...nav.querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);
    const current = () => buttons().find(b=>b.getAttribute('aria-current')==='page') ||
      buttons().find(b=>b.getAttribute('aria-selected')==='true') ||
      buttons().find(b=>b.classList.contains('selected'));
    const bounds = (b) => {
      const r=b.getBoundingClientRect(), n=nav.getBoundingClientRect();
      return {x:r.left-n.left-nav.clientLeft, y:r.top-n.top-nav.clientTop, w:r.width,h:r.height, cx:r.left+r.width/2,cy:r.top+r.height/2};
    };
    const place = (r) => {
      for (const k of ['x','y','w','h']) lens.style.setProperty('--lens-'+k,r[k]+'px');
      nav.dataset.lensReady = 'true';
    };
    let drag=null, suppressedUntil=0, settle;
    const sync = () => {
      if (!nav.isConnected) { resize?.disconnect(); watch.disconnect(); return; }
      if (!enabled() || drag?.started) return;
      const selection=current();
      if (!selection) { delete nav.dataset.lensReady; return; }
      place(bounds(selection));
    };
    const watch=new MutationObserver(sync);
    watch.observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['class','aria-current','aria-selected','disabled']});
    const resize=window.ResizeObserver ? new ResizeObserver(sync) : null;
    resize?.observe(nav);
    installed.set(nav, () => {
      if (enabled()) {
        nav.classList.add('platform-glass-track');
        sync();
      } else {
        if (drag) finish({pointerId:drag.id},false);
        settle?.cancel();
        suppressedUntil=0;
        delete nav.dataset.lensReady;
        nav.classList.remove('platform-glass-track');
      }
    });
    sync();

    const buttonFor=e=>e.target.closest?.('button');
    nav.addEventListener('pointerdown',e=>{
      if (!enabled()) return;
      const b=buttonFor(e), a=current();
      if (!b || !a || drag || !e.isPrimary || e.button!==0) return;
      const axis=sidebar && !narrow.matches?'y':'x';
      if (e.pointerType==='touch' && axis==='y') return; // preserve scroll in the vertical desktop menu
      drag={id:e.pointerId,axis,b,origin:bounds(a),nearest:a,x:e.clientX,y:e.clientY,
        px:e.clientX,py:e.clientY,time:e.timeStamp,v:0,pull:0,started:false};
    });
    nav.addEventListener('pointermove',e=>{
      if (!drag || drag.id!==e.pointerId) return;
      const d=drag, dx=e.clientX-d.x, dy=e.clientY-d.y;
      const axisDelta=d.axis==='x'?dx:dy, other=d.axis==='x'?dy:dx;
      if (!d.started) {
        if (Math.abs(axisDelta)<7 || Math.abs(axisDelta)<=Math.abs(other)) return;
        d.started=true; settle?.cancel(); nav.dataset.lensDragging='true';
        try { nav.setPointerCapture(e.pointerId); } catch {}
      }
      const dt=Math.max(10,e.timeStamp-d.time);
      d.v=.6*d.v+.4*(d.axis==='x'?e.clientX-d.px:e.clientY-d.py)/dt;
      Object.assign(d,{px:e.clientX,py:e.clientY,time:e.timeStamp});
      const live=buttons().map(b=>({b,...bounds(b)}));
      if (!live.length) return;
      let tx=d.origin.cx+dx,ty=d.origin.cy+dy;
      if (d.axis==='y') tx=d.origin.cx;
      tx=Math.max(Math.min(...live.map(r=>r.cx)),Math.min(Math.max(...live.map(r=>r.cx)),tx));
      ty=Math.max(Math.min(...live.map(r=>r.cy)),Math.min(Math.max(...live.map(r=>r.cy)),ty));
      const rank=r=>Math.hypot(r.cx-tx,r.cy-ty);
      const nearest=live.reduce((a,b)=>rank(a)<rank(b)?a:b);
      d.nearest=nearest.b;
      d.pull=reduce.matches?0:Math.min(.27,.095+Math.abs(d.v)*.16);
      const sx=d.axis==='x'?1+d.pull:1-d.pull*.58, sy=d.axis==='y'?1+d.pull:1-d.pull*.58;
      fluid.style.setProperty('--lens-sx',sx);
      fluid.style.setProperty('--lens-sy',sy);
      fluid.style.setProperty('--lens-flare',Math.max(18, Math.min(82,50+d.v*19))+'%');
      place({...nearest,x:nearest.x+tx-nearest.cx,y:nearest.y+ty-nearest.cy});
    });
    function finish(e,commit) {
      if (!drag || (e.pointerId!=null && e.pointerId!==drag.id)) return;
      const d=drag;drag=null;
      if(nav.hasPointerCapture(d.id))nav.releasePointerCapture(d.id);
      delete nav.dataset.lensDragging;
      const sx=fluid.style.getPropertyValue('--lens-sx'),sy=fluid.style.getPropertyValue('--lens-sy');
      for(const k of ['--lens-sx','--lens-sy','--lens-flare'])fluid.style.removeProperty(k);
      if(d.started){
        suppressedUntil=performance.now()+460;
        if(commit && d.nearest!==current()){
          d.nearest.click();
          if(e.pointerType==='mouse')d.nearest.focus({preventScroll:true});
        }
        if (d.pull && !reduce.matches) {
          const p=d.pull, along=d.axis==='x';
          settle=fluid.animate([
            {transform:'scale('+sx+','+sy+')'},
            {transform:'scale('+(along?1-p*.24:1+p*.18)+','+(along?1+p*.18:1-p*.24)+')',offset:.53},
            {transform:'scale(1)'}
          ],{duration:310,easing:'cubic-bezier(.18,.65,.28,1)'});
        }
      }
      sync();
    }
    nav.addEventListener('pointerup',e=>finish(e,true));
    nav.addEventListener('pointercancel',e=>finish(e,false));
    nav.addEventListener('lostpointercapture',e=>{if(e.target===nav)finish(e,false);});
    nav.addEventListener('pointerleave',e=>{if(drag&&!drag.started)finish(e,false);});
    nav.addEventListener('keydown',e=>{if(e.key==='Escape'&&drag)finish(e,false);});
    nav.addEventListener('click',e=>{
      if(e.isTrusted&&e.detail>0&&performance.now()<suppressedUntil){
        suppressedUntil=0;e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    // A new deliberate press should never be swallowed by a previous release.
    nav.addEventListener('pointerdown',()=>{suppressedUntil=0;},true);
  }

  const scan=()=>{
    const side=root.querySelector('.reportNav nav');
    if(side && (enabled() || installed.has(side))) enhance(side,true);
    root.querySelectorAll('.activeDistributionTabs, .gf-subnav').forEach(n=>{
      if (enabled() || installed.has(n)) enhance(n,false);
    });
  };
  let queued=false;
  new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;scan();});}}).observe(root,{childList:true,subtree:true});
  document.addEventListener('dashboard-theme-changed',scan);
  scan();
})();
