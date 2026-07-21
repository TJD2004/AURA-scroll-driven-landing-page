gsap.registerPlugin(ScrollTrigger);

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* =========================================================
   FRAME-SEQUENCE SCRUBBER
   150 JPEGs (15fps over the 10s source) preloaded, then
   blitted to <canvas> — the exact frame is derived from
   scroll progress, and every piece of hero UI (annotations,
   word states) is driven off that SAME frame number, so the
   copy on screen always matches what the video is doing.
   ========================================================= */
const FRAME_COUNT = 150;
const FRAME_PATH = i => `frames/frame_${String(i).padStart(4,'0')}.jpg`;

const preloader = document.getElementById('preloader');
const preFill = document.getElementById('pre-fill');
const prePct = document.getElementById('pre-pct');

const bgCanvas = document.getElementById('canvas-bg');
const bgCtx = bgCanvas.getContext('2d', {alpha:false});

const frames = new Array(FRAME_COUNT);
let loadedCount = 0;
let lastDrawnFrame = -1;
let currentFrame = 0;
const dpr = Math.min(window.devicePixelRatio || 1, 2);

function resizeCanvas(){
  const stage = document.getElementById('hero-stage');
  const w = stage.clientWidth, h = stage.clientHeight;
  bgCanvas.width = w * dpr;
  bgCanvas.height = h * dpr;
  lastDrawnFrame = -1;
  drawFrame(currentFrame, true);
}

function drawCover(ctx, img, w, h){
  if(!img) return;
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const scale = Math.max(w/iw, h/ih);
  const dw = iw*scale, dh = ih*scale;
  const dx = (w-dw)/2, dy = (h-dh)/2;
  ctx.clearRect(0,0,w,h);
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawFrame(frameIdx, force){
  const idx = Math.max(0, Math.min(FRAME_COUNT-1, Math.round(frameIdx)));
  if(idx === lastDrawnFrame && !force) return;
  lastDrawnFrame = idx;
  const img = frames[idx] || frames[frames.findIndex(Boolean)];
  if(!img) return;
  drawCover(bgCtx, img, bgCanvas.width, bgCanvas.height);
}

function preload(){
  return new Promise((resolve)=>{
    for(let i=0;i<FRAME_COUNT;i++){
      const img = new Image();
      img.decoding = 'async';
      img.onload = img.onerror = ()=>{
        loadedCount++;
        const pct = Math.round((loadedCount/FRAME_COUNT)*100);
        preFill.style.width = pct + '%';
        prePct.textContent = pct + '%';
        if(i===0){ frames[0] = img; drawFrame(0, true); }
        if(loadedCount === FRAME_COUNT) resolve();
      };
      img.src = FRAME_PATH(i+1);
      frames[i] = img;
    }
  });
}

resizeCanvas();
preload().then(()=>{
  setTimeout(()=>{
    preloader.classList.add('hide');
    initHero();
  }, 300);
});

window.addEventListener('resize', ()=>{
  clearTimeout(window.__rzt);
  window.__rzt = setTimeout(resizeCanvas, 150);
});

/* ---------------- Blast / shard burst ---------------- */
function spawnBurst(container, xPct, yPct, count){
  if(reduceMotion) return;
  const w = container.clientWidth, h = container.clientHeight;
  const cx = w * xPct, cy = h * yPct;
  for(let i=0;i<count;i++){
    const shard = document.createElement('div');
    shard.className = 'shard';
    shard.style.left = cx + 'px';
    shard.style.top = cy + 'px';
    container.appendChild(shard);
    const angle = Math.random() * Math.PI * 2;
    const dist = 80 + Math.random()*220;
    gsap.set(shard, {opacity:1, x:0, y:0, scale: 0.5+Math.random()*1.2, rotate: Math.random()*360});
    gsap.to(shard, {
      x:Math.cos(angle)*dist, y:Math.sin(angle)*dist, opacity:0,
      rotate: `+=${Math.random()*360-180}`,
      duration: 0.9 + Math.random()*0.6,
      ease:'power2.out',
      onComplete:()=> shard.remove()
    });
  }
}

/* ---------------- Pointer-driven 3D tilt ---------------- */
function initTilt(){
  if(reduceMotion) return;
  const heroType = document.getElementById('hero-type');
  const front = document.getElementById('hero-word-front');
  const rotX = gsap.quickTo([heroType, front], 'rotationX', {duration:0.6, ease:'power3.out'});
  const rotY = gsap.quickTo([heroType, front], 'rotationY', {duration:0.6, ease:'power3.out'});
  window.addEventListener('pointermove', (e)=>{
    const nx = (e.clientX / window.innerWidth) - 0.5;
    const ny = (e.clientY / window.innerHeight) - 0.5;
    rotY(nx * 8);
    rotX(-ny * 8);
  });
}

/* ---------------- Frame-driven hero state machine ----------------
   Every threshold below is expressed as a FRAME NUMBER (0-149)
   chosen to match what's actually happening in the footage:
     frames   0- 14  cap macro, camera settling      -> logo assembles
     frames  15- 39  camera pulls back, full bottle  -> (transition)
     frames  40- 58  full bottle wide shot            -> 01 Vacuum Core
     frames  60- 78  full bottle wide shot            -> 02 Weighted Base
     frames  84-120  extreme close-up, cap unscrews   -> 03 Cap System
     frames 128-149  final wide beauty shot           -> logo reforms
------------------------------------------------------------------ */
const clamp01 = x => Math.max(0, Math.min(1, x));
const smooth = x => x*x*x*(x*(x*6-15)+10);
const bandOpacity = (frame, inStart, inEnd, outStart, outEnd) =>
  clamp01((frame-inStart)/(inEnd-inStart)) * (1-clamp01((frame-outStart)/(outEnd-outStart)));

/* Sequential, non-overlapping chapters — only one is ever active,
   and they play back in this exact order: 01, then 02, then 03. */
const CHAPTERS = [
  {
    range:[40,46,52,58],
    lbl:'01 — Vacuum Core',
    main:'Double-wall vacuum gap stops heat transfer at the source.',
    stat:'Cold <b>24h</b> · Hot <b>12h</b>'
  },
  {
    range:[60,66,72,78],
    lbl:'02 — Weighted Base',
    main:'Low center of gravity keeps it upright on any surface.',
    stat:'Contact Ø <b>68mm</b> · Weight <b>312g</b>'
  },
  {
    range:[84,90,112,120],
    lbl:'03 — Cap System',
    main:'Quarter-turn precision seal opens in a single motion.',
    stat:'Torque <b>2.4 N·m</b> · Threads <b>18</b>'
  }
];

let heroReady = false;
let burstsFired = {intro:false, cap:false, finale:false};
let activeChapter = -1;

function updateHero(frame){
  if(!heroReady) return;

  // logo letters assemble frames 0-14
  const letters = document.querySelectorAll('#hero-word-back span');
  const p = smooth(clamp01(frame/14));
  gsap.set(letters, {opacity:p, y:(1-p)*70, rotateX:(1-p)*-80, scale:0.6+0.4*p});

  // tagline in 4-14, out 22-30
  const tagIn = smooth(clamp01((frame-4)/10));
  const tagOut = clamp01((frame-22)/8);
  gsap.set('#hero-tagline', {opacity: tagIn*(1-tagOut)*0.9, y:(1-tagIn)*10 - tagOut*16});

  // back word fades frames 18-30
  const backOut = clamp01((frame-18)/12);
  gsap.set('#hero-word-back', {opacity:1-backOut, y:-backOut*40});

  // single info panel — swap its copy for whichever chapter is
  // currently fading in/out, always in chronological 01→02→03 order
  let bestOp = 0, bestIdx = -1;
  CHAPTERS.forEach((c,i)=>{
    const op = bandOpacity(frame, ...c.range);
    if(op > bestOp){ bestOp = op; bestIdx = i; }
  });
  if(bestIdx !== -1 && bestIdx !== activeChapter && bestOp > 0.02){
    activeChapter = bestIdx;
    const c = CHAPTERS[bestIdx];
    document.getElementById('bi-lbl').textContent = c.lbl;
    document.getElementById('bi-main').textContent = c.main;
    document.getElementById('bi-stat').innerHTML = c.stat;
  }
  gsap.set('#bottle-info', {opacity: bestOp});

  // final wordmark reforms frames 128-149
  const fw = smooth(clamp01((frame-128)/18));
  gsap.set('#hero-word-front span', {
    opacity: fw*0.98, scale: 1.5-0.5*fw, letterSpacing:(0.18-0.16*fw)+'em'
  });

  // one-shot blast bursts
  if(frame > 8 && !burstsFired.intro){ burstsFired.intro=true; spawnBurst(document.getElementById('hero-stage'), 0.5,0.46,26); }
  if(frame < 4 && burstsFired.intro){ burstsFired.intro=false; }

  if(frame > 86 && frame < 92 && !burstsFired.cap){ burstsFired.cap=true; spawnBurst(document.getElementById('hero-stage'), 0.5,0.4,20); }
  if((frame < 84 || frame > 118) && burstsFired.cap){ burstsFired.cap=false; }

  if(frame > 132 && !burstsFired.finale){ burstsFired.finale=true; spawnBurst(document.getElementById('hero-stage'), 0.5,0.5,32); }
  if(frame < 126 && burstsFired.finale){ burstsFired.finale=false; }
}

function initHero(){
  const letters = document.querySelectorAll('#hero-word-back span');
  gsap.set(letters, {opacity:0, y:70, rotateX:-80, scale:0.6, transformOrigin:'50% 100%'});
  gsap.set('#hero-word-front span', {opacity:0, scale:1.5, letterSpacing:'0.18em'});

  heroReady = true;
  updateHero(0);

  ScrollTrigger.create({
    trigger:'#hero-pin-wrap',
    start:'top top',
    end:'bottom bottom',
    scrub:0.5,
    onUpdate:(self)=>{
      currentFrame = self.progress * (FRAME_COUNT-1);
      drawFrame(currentFrame);
      updateHero(currentFrame);
    }
  });

  gsap.to('.scroll-cue', {
    opacity:0,
    scrollTrigger:{trigger:'#hero-pin-wrap', start:'top top', end:'+=15%', scrub:true}
  });

  initTilt();
  ScrollTrigger.refresh();
}

/* ---------------- Section reveals ---------------- */
function reveal(selector, vars, triggerOpts={}){
  gsap.to(selector, {
    opacity:1, y:0, x:0, scale:1,
    duration:1,
    ease:'power3.out',
    stagger:0.12,
    scrollTrigger:{
      trigger: selector,
      start:'top 85%',
      toggleActions:'play none none reverse',
      ...triggerOpts
    },
    ...vars
  });
}

window.addEventListener('load', ()=>{
  reveal('.mat-card', {});
  reveal('.fade-line', {duration:0.9});
  reveal('.quote-attrib', {duration:0.9});
  reveal('.specs-visual', {duration:1});
  reveal('.spec-row', {});
  reveal('.cta-word', {duration:1.2, ease:'back.out(1.4)'});
  reveal('.cta-sub', {duration:1});
  reveal('.cta-btn', {duration:1});

  ScrollTrigger.create({
    trigger:'.cta-word', start:'top 85%',
    onEnter:()=>{
      const rect = document.querySelector('.cta-word').getBoundingClientRect();
      const stage = document.getElementById('cta');
      const sRect = stage.getBoundingClientRect();
      spawnBurst(stage, (rect.left+rect.width/2-sRect.left)/sRect.width, (rect.top+rect.height/2-sRect.top)/sRect.height, 30);
    }
  });
});

/* ---------------- CTA particle canvas ---------------- */
(function(){
  const canvas = document.getElementById('particles');
  const ctx = canvas.getContext('2d');
  let w,h,particles=[];
  function resize(){
    w = canvas.width = canvas.offsetWidth;
    h = canvas.height = canvas.offsetHeight;
  }
  function init(){
    resize();
    particles = Array.from({length: reduceMotion ? 0 : 70}, ()=>({
      x: Math.random()*w, y: Math.random()*h,
      r: Math.random()*1.8+0.5,
      vy: Math.random()*0.3+0.06,
      o: Math.random()*0.6+0.15
    }));
  }
  function tick(){
    ctx.clearRect(0,0,w,h);
    ctx.fillStyle = '#43e8cc';
    particles.forEach(p=>{
      ctx.globalAlpha = p.o;
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
      ctx.fill();
      p.y -= p.vy;
      if(p.y < -10){ p.y = h+10; p.x = Math.random()*w; }
    });
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }
  window.addEventListener('resize', resize);
  init();
  tick();
})();
