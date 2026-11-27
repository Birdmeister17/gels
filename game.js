'use strict';
// GELS - colored gels on a lightbox. By Birdmeister17.
const C=document.getElementById('c'),X=C.getContext('2d');
const W_LAND=1280,H_LAND=720,W_PORT=720,H_PORT=1280;
let W=W_LAND,H=H_LAND;
// ---------- mats (desk backgrounds) unlocked by rank
const MATS=[['walnut','WALNUT',1],['slate','SLATE',2],['forest','FOREST',4],['oxblood','OXBLOOD',6],['winter','WINTER',8],
  ['brass','BRASS',10],['vapor','VAPOR',13],['night','NIGHT',16],['space','SPACE',20]];
// code fallbacks if a mat image is missing: two-stop gradients, kept distinct
const MAT_TINT={walnut:['#3b281b','#2a1c13'],slate:['#2f343c','#1d2026'],forest:['#173a26','#0c2216'],oxblood:['#4a1a1c','#2a0e10'],
  winter:['#9aa6b0','#6e7a86'],brass:['#6a5326','#3a2c12'],vapor:['#5a2a6a','#1f5a5a'],night:['#1c2340','#0d1020'],space:['#1a1226','#07050c']};

// ---------- assets (loaded only)
const A={};
const NAMES=['bench','title','proof_card','tape','ink_grain','film_scratches','paper_tile','stamp_solved','stamp_perfect','stamp_skip',
  'icon_rotate','icon_flip','icon_reset','icon_undo','icon_music','icon_music_off','tab_c','tab_m','tab_y','tab_k','job_label','lightbox_glow',
  'paper_stack','reprint_crumple','cell_tile','xp_bar_frame','xp_bar_fill','xp_bar_tip','level_badge','toast_unlock','thumb_select','thumb_locked'];
MATS.forEach(([id])=>NAMES.push('bench_'+id,'thumb_bench_'+id));
NAMES.forEach(n=>{const im=new Image();im.onload=()=>A[n]=im;im.onerror=()=>{};im.src='assets/'+n+'.png';});
const COL={c:'#0078BF',m:'#FF48B0',y:'#FFE800',k:'#221E20'};const PAPER='#F4EEE0';
const COLNAME={c:'CYAN',m:'MAGENTA',y:'YELLOW',k:'BLACK'};
const MONO='14px PM, Consolas, monospace';
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

// ---------- gel model: a shape in a k*k box, orientation (rot, flip), trimmed to its cells, offset on a G*G bed
function orient(shape,k,rot,flip){let s=shape.slice();
  if(flip){const o=[];for(let y=0;y<k;y++)for(let x=0;x<k;x++)o[y*k+x]=s[y*k+(k-1-x)];s=o;}
  for(let r=0;r<rot;r++){const o=[];for(let y=0;y<k;y++)for(let x=0;x<k;x++)o[y*k+x]=s[(k-1-x)*k+y];s=o;}return s;}
const OC=new Map();
function ocells(p){const key=p.k+':'+p.shape.join('')+':'+p.rot+(p.flip?'f':'');let o=OC.get(key);if(o)return o;
  const k=p.k,s=orient(p.shape,k,p.rot,p.flip);let x0=k,y0=k,x1=-1,y1=-1;
  for(let y=0;y<k;y++)for(let x=0;x<k;x++)if(s[y*k+x]){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}
  const list=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(s[y*k+x])list.push([x-x0,y-y0]);
  o={w:x1-x0+1,h:y1-y0+1,list,sig:list.join(';')};OC.set(key,o);return o;}
function clampP(p,G){const o=ocells(p);p.ox=Math.max(0,Math.min(G-o.w,p.ox));p.oy=Math.max(0,Math.min(G-o.h,p.oy));}
function mask(p,G){const o=ocells(p),m=new Uint8Array(G*G);for(const[x,y]of o.list){const X0=p.ox+x,Y0=p.oy+y;if(X0>=0&&Y0>=0&&X0<G&&Y0<G)m[Y0*G+X0]=1;}return m;}
// FLIP mirrors what you see: F*R^r*F^f = R^-r * F^(f+1)
function doFlip(p,G){p.flip=!p.flip;p.rot=(4-p.rot)%4;if(G)clampP(p,G);}
function doRot(p,G){p.rot=(p.rot+1)%4;if(G)clampP(p,G);}
function code(layers,G){const ms=layers.map(p=>mask(p,G)),o=new Uint8Array(G*G);
  for(let i=0;i<G*G;i++){let v=0;layers.forEach((p,j)=>{if(ms[j][i])v|=p.col==='k'?8:(1<<'cmy'.indexOf(p.col));});o[i]=v&8?8:v;}return o;}
function counts(layers,G){const o=new Uint8Array(G*G);layers.forEach(p=>{const m=mask(p,G);for(let i=0;i<G*G;i++)o[i]+=m[i];});return o;}
function eq(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;}
function randShape(r,k,fill){for(;;){const s=[];for(let i=0;i<k*k;i++)s.push(r()<fill?1:0);
  const n=s.reduce((a,b)=>a+b,0);if(n<Math.max(3,k*k*.3))continue;
  const rowOk=y=>s.slice(y*k,y*k+k).some(v=>v),colOk=x=>[...Array(k)].some((_,y)=>s[y*k+x]);
  if(!rowOk(0)||!rowOk(k-1)||!colOk(0)||!colOk(k-1))continue;
  const base=orient(s,k,0,false);let sym=0;for(let f=0;f<2;f++)for(let ro=0;ro<4;ro++)if(f||ro)if(eq(orient(s,k,ro,!!f),base))sym++;
  if(sym>1)continue;return s;}}
// polyominoes (rows, # = cell)
const TET={I:['####'],L:['#.','#.','##'],T:['###','.#.'],S:['.##','##.']};
const PENT={F:['.##','##.','.#.'],L5:['#.','#.','#.','##'],N:['.#','.#','##','#.'],P:['##','##','#.'],T5:['###','.#.','.#.'],
  U:['#.#','###'],V:['#..','#..','###'],W:['#..','##.','.##'],Y:['.#','##','.#','.#'],Z:['##.','.#.','.##']};
const SMALL={J3:['##','#.'],I3:['###'],L4:['#.','#.','##'],T4:['###','.#.']};
function poly(rows){const h=rows.length,w=Math.max(...rows.map(r=>r.length)),k=Math.max(w,h),s=new Array(k*k).fill(0);
  rows.forEach((r,y)=>[...r].forEach((ch,x)=>{if(ch==='#')s[y*k+x]=1;}));return{k,shape:s};}
function pick(r,a){return a[Math.floor(r()*a.length)];}

// ---------- hand-tuned level rules
function rules(L){
  if(L<=4)return{G:3,cols:'cm',kind:'rand',k:2,fill:.7,turned:L<=2?0:L===3?1:9,minOv:1};
  if(L<=9)return{G:4,cols:'cmy',kind:'rand',k:3,fill:.55,turned:L===5?0:L===6?1:L===7?2:9,minOv:2};
  if(L<=11)return{G:6,cols:'cmy',kind:'poly',pool:Object.keys(TET).map(n=>TET[n]),turned:9,minOv:2};
  if(L<=14)return{G:6,cols:'cmy',kind:'poly',pool:[...Object.values(TET),...Object.values(PENT)],turned:9,minOv:3};
  if(L<=19)return{G:7,cols:'cmyk',kind:'poly',pool:[...Object.values(TET),...Object.values(PENT)],kpool:[SMALL.J3,SMALL.I3,SMALL.T4],turned:9,minOv:3,khide:true};
  return{G:8,cols:'cmyk',kind:'poly',pool:Object.values(PENT),kpool:[SMALL.L4,SMALL.T4,TET.S],turned:9,minOv:4,khide:true};}
function generate(seed,level){const R=rules(level),r=rng(seed*7+level*131),G=R.G;
  const used=new Set();
  const layers=[...R.cols].map(col=>{let k,shape;
    if(R.kind==='rand'){k=R.k;shape=randShape(r,k,R.fill);}
    else{const pool=col==='k'?R.kpool:R.pool;let rows;let t=0;do{rows=pick(r,pool);t++;}while(used.has(rows)&&t<20);used.add(rows);({k,shape}=poly(rows));}
    return{col,k,shape,rot:0,flip:false,ox:0,oy:0};});
  // solution: random orientations and offsets, retried until the gels genuinely overlap
  let sol=null,bestOv=-1;
  for(let t=0;t<400;t++){const s=layers.map(p=>{const q={...p,rot:Math.floor(r()*4),flip:r()<.5};const o=ocells(q);q.ox=Math.floor(r()*(G-o.w+1));q.oy=Math.floor(r()*(G-o.h+1));return q;});
    const cn=counts(s,G);let ov=0;for(const v of cn)if(v>=2)ov++;
    let ok=ov>=R.minOv;
    if(ok&&R.khide){const km=mask(s[s.length-1],G),others=counts(s.slice(0,-1),G);let hid=0;for(let i=0;i<G*G;i++)if(km[i]&&others[i])hid++;ok=hid>=1;}
    if(ok){sol=s;break;}if(ov>bestOv){bestOv=ov;sol=s;}}
  const target=code(sol,G);
  // scramble: every gel starts wrong; unturned gels keep the solution orientation
  const cur=sol.map(p=>({...p}));
  cur.forEach((p,i)=>{const s0=sol[i],turn=i<R.turned;let t=0;do{if(turn){p.rot=Math.floor(r()*4);p.flip=r()<.5;}const o=ocells(p);
      p.ox=Math.floor(r()*(G-o.w+1));p.oy=Math.floor(r()*(G-o.h+1));t++;}
    while(t<80&&(eq(mask(p,G),mask(s0,G))||(turn&&ocells(p).sig===ocells(s0).sig)));});
  if(eq(code(cur,G),target))return generate(seed+1,level);
  return{G,layers:cur,sol,target,seed,level,par:parOf(cur,sol,G)};}
// par: BFS over the 8 orientations (rotate / flip = 1 move each), +1 if the gel then needs a slide
function parOf(cur,sol,G){let total=0;cur.forEach((p,i)=>{const want=mask(sol[i],G);
  const key=q=>q.rot+(q.flip?4:0),seen={},Q=[{rot:p.rot,flip:p.flip,ox:p.ox,oy:p.oy,d:0}];seen[key(p)]=1;let best=99;
  while(Q.length){const q=Q.shift(),t={...p,rot:q.rot,flip:q.flip},o=ocells(t);
    for(let oy=0;oy<=G-o.h;oy++)for(let ox=0;ox<=G-o.w;ox++)if(eq(mask({...t,ox,oy},G),want))best=Math.min(best,q.d+((ox!==q.ox||oy!==q.oy)?1:0));
    [doRot,doFlip].forEach(fn=>{const a={...p,rot:q.rot,flip:q.flip,ox:q.ox,oy:q.oy};fn(a,G);if(!seen[key(a)]){seen[key(a)]=1;Q.push({rot:a.rot,flip:a.flip,ox:a.ox,oy:a.oy,d:q.d+1});}});}
  total+=best;});return total;}

// ---------- scoring (single place, ready for a future leaderboard)
// score = solved ? round(1000 * min(1, par / moves)) + max(0, 300 - floor(timeMs / 1000)) : 0
//   1000 for matching par or better, scaled down by par/moves above par; time bonus 1 point per second under 5:00.
const SCORE_VERSION=1;
function scorePuzzle(e){if(!e.solved)return 0;return Math.round(1000*Math.min(1,e.par/Math.max(1,e.moves)))+Math.max(0,300-Math.floor(e.timeMs/1000));}
function fnv(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}return h.toString(16).padStart(8,'0');}
function checksumOf(r){return fnv([r.set,r.version,...r.puzzles.map(p=>[p.i,p.seed,p.solved?1:0,p.moves,p.par,p.timeMs,p.score].join(':')),r.total].join('|'));}
function buildDailyResult(set,entries){const puzzles=entries.map(e=>({i:e.i,seed:e.seed,solved:!!e.solved,moves:e.moves,par:e.par,timeMs:Math.round(e.timeMs),score:0}));
  puzzles.forEach(p=>p.score=scorePuzzle(p));const r={set,version:SCORE_VERSION,puzzles,total:puzzles.reduce((a,p)=>a+p.score,0),checksum:''};r.checksum=checksumOf(r);return r;}

// ---------- ranks and XP
function rankInfo(xp){let r=1,base=0;for(;;){const need=200+60*(r-1);if(xp<base+need||r>=50)return{rank:r,into:xp-base,need};base+=need;r++;}}
function xpFor(level,onPar){return 80+10*Math.min(level,20)+(onPar?40:0);}

// ---------- save (v2; v1 migrated once, anything malformed ignored)
// legacy save keys from the working title; kept so existing progress carries over to GELS
const SK='misregister.save.v2',SK1='misregister.save.v1';
const DEF={v:2,level:1,streak:0,best:0,solved:0,xp:0,mat:'walnut',music:40,sfx:60,musicMute:false,sfxMute:false,daily:{},dprog:null,cur:null};
let save=JSON.parse(JSON.stringify(DEF));
(function load(){try{const raw=localStorage.getItem(SK);
  if(raw){const o=JSON.parse(raw);if(o&&typeof o==='object'&&o.v===2)for(const k in DEF){const v=o[k];if(v===undefined)continue;
      if(DEF[k]===null?(v===null||typeof v==='object'):typeof v===typeof DEF[k])save[k]=v;}}
  else{const o1=JSON.parse(localStorage.getItem(SK1)||'null');if(o1&&typeof o1==='object'){save.solved=Math.max(0,+o1.jobs||0);save.best=Math.max(0,+o1.best||0);
      save.xp=save.solved*120;save.level=Math.max(1,Math.min(10,1+(+o1.tier||0)));}}}catch(e){}
  ['level','streak','best','solved','xp','music','sfx'].forEach(k=>{save[k]=Number.isFinite(+save[k])?+save[k]:DEF[k];});
  save.level=Math.max(1,Math.floor(save.level));save.music=Math.max(0,Math.min(100,save.music));save.sfx=Math.max(0,Math.min(100,save.sfx));
  if(!MATS.some(m=>m[0]===save.mat)||rankInfo(save.xp).rank<MATS.find(m=>m[0]===save.mat)[2])save.mat='walnut';
  if(!save.daily||typeof save.daily!=='object'||Array.isArray(save.daily))save.daily={};})();
const persist=()=>{try{localStorage.setItem(SK,JSON.stringify(save));}catch(e){}};
persist();
function todayStr(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}

// ---------- audio: everything synthesised, no files
const AU={ctx:null,peak:0,postPeak:0};
function impulse(ac,sec,decay){const n=Math.floor(ac.sampleRate*sec),b=ac.createBuffer(2,n,ac.sampleRate);
  for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,decay);}return b;}
function audioInit(){if(AU.ctx){if(AU.ctx.state==='suspended')AU.ctx.resume();return;}
  try{const ac=new (window.AudioContext||window.webkitAudioContext)();AU.ctx=ac;
    const master=ac.createGain();master.gain.value=.85;
    const lim=ac.createDynamicsCompressor();lim.threshold.value=-6;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.002;lim.release.value=.25;
    AU.an=ac.createAnalyser();AU.an.fftSize=2048;AU.post=ac.createAnalyser();AU.post.fftSize=2048;AU.buf=new Float32Array(2048);
    master.connect(AU.an);master.connect(lim);lim.connect(ac.destination);lim.connect(AU.post);
    AU.music=ac.createGain();AU.duck=ac.createGain();AU.sfx=ac.createGain();AU.music.connect(AU.duck);AU.duck.connect(master);AU.sfx.connect(master);
    const ir=impulse(ac,3.4,2.8);
    AU.rev=ac.createConvolver();AU.rev.buffer=ir;const rg=ac.createGain();rg.gain.value=.55;AU.rev.connect(rg);rg.connect(AU.music);
    AU.srev=ac.createConvolver();AU.srev.buffer=ir;const sg=ac.createGain();sg.gain.value=.18;AU.srev.connect(sg);sg.connect(AU.sfx);
    AU.dly=ac.createDelay(2);AU.dly.delayTime.value=BEAT*.75;const fb=ac.createGain();fb.gain.value=.3;const dlp=ac.createBiquadFilter();dlp.type='lowpass';dlp.frequency.value=2000;
    AU.dly.connect(dlp);dlp.connect(fb);fb.connect(AU.dly);const dg=ac.createGain();dg.gain.value=.3;dlp.connect(dg);dg.connect(AU.music);dg.connect(AU.rev);
    applyVol(true);roomBed();music.next=ac.currentTime+.3;setInterval(musicTick,120);musicTick();
  }catch(e){AU.ctx=null;}}
function volGain(v,mute,max){return mute?0:Math.pow(v/100,1.5)*max;}
function applyVol(now){if(!AU.ctx)return;const t=AU.ctx.currentTime;
  AU.music.gain.setTargetAtTime(volGain(save.music,save.musicMute,.6),t,now?.01:.08);AU.sfx.gain.setTargetAtTime(volGain(save.sfx,save.sfxMute,.9),t,now?.01:.05);}
function meter(){if(!AU.ctx)return;AU.an.getFloatTimeDomainData(AU.buf);let m=0;for(const v of AU.buf)m=Math.max(m,Math.abs(v));AU.peak=Math.max(AU.peak,m);
  AU.post.getFloatTimeDomainData(AU.buf);m=0;for(const v of AU.buf)m=Math.max(m,Math.abs(v));AU.postPeak=Math.max(AU.postPeak,m);}
const mtof=m=>440*Math.pow(2,(m-69)/12);
// quiet room bed: soft brown noise under a low lowpass
function roomBed(){const ac=AU.ctx,n=ac.sampleRate*6,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let l=0;
  for(let i=0;i<n;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.2;}
  const fade=ac.sampleRate*.5;for(let i=0;i<fade;i++){const k=i/fade;d[i]=d[i]*k+d[n-fade+i]*(1-k);}
  const s=ac.createBufferSource();s.buffer=b;s.loop=true;s.loopStart=.5;s.loopEnd=6;const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=320;
  const g=ac.createGain();g.gain.setValueAtTime(0,ac.currentTime);g.gain.linearRampToValueAtTime(.05,ac.currentTime+4);s.connect(f).connect(g).connect(AU.music);s.start();}
// ---------- generative music: warm pad chords in D, sparse electric-piano notes from the pentatonic, ~64 BPM
const BEAT=60/64;
const CH={I:[2,6,9,1],vi:[11,2,6,9,1],IV:[7,11,2,6],iii:[6,9,1,4],ii:[4,7,11,2,6]};          // pitch classes
const ROOT={I:2,vi:11,IV:7,iii:6,ii:4};
const NEXT={I:['vi','IV','vi','iii','ii'],vi:['IV','ii','iii','IV'],IV:['I','iii','vi','ii','I'],iii:['vi','IV','vi'],ii:['I','IV','vi','iii']};
const PENTA=[2,4,6,9,11];
const music={chord:'I',next:0,prev:null,phrase:0};
function voice(pcs,prev){// place chord tones in 52..70, closest to the previous voicing
  const opts=[];pcs.forEach(pc=>{for(let m=48;m<72;m++)if(m%12===pc&&m>=52&&m<71)opts.push(m);});
  let v=[...new Set(opts)].sort((a,b)=>a-b);if(v.length>5)v=v.slice(Math.floor(Math.random()*(v.length-4)),undefined).slice(0,5);
  if(prev){const avg=prev.reduce((a,b)=>a+b,0)/prev.length,av=v.reduce((a,b)=>a+b,0)/v.length;if(av-avg>4)v=v.map(m=>m-12).filter(m=>m>=48);}
  return v.slice(0,5);}
function pad(notes,t,dur){const ac=AU.ctx,f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=.6;
  const c0=650+Math.random()*250;f.frequency.setValueAtTime(c0,t);f.frequency.linearRampToValueAtTime(c0+300+Math.random()*300,t+dur*.6);f.frequency.linearRampToValueAtTime(c0,t+dur+3);
  const g=ac.createGain(),amp=.05/Math.sqrt(notes.length);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+2.6);g.gain.setValueAtTime(amp,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+3.6);
  f.connect(g);g.connect(AU.music);const rs=ac.createGain();rs.gain.value=.6;g.connect(rs);rs.connect(AU.rev);
  notes.forEach(m=>{[-7,7].forEach(dt=>{const o=ac.createOscillator();o.type='sawtooth';o.frequency.value=mtof(m);o.detune.value=dt+Math.random()*3;o.connect(f);o.start(t);o.stop(t+dur+3.8);});
    const tr=ac.createOscillator();tr.type='triangle';tr.frequency.value=mtof(m-12);const tg=ac.createGain();tg.gain.value=.5;tr.connect(tg);tg.connect(f);tr.start(t);tr.stop(t+dur+3.8);});}
function bass(m,t,dur){const ac=AU.ctx,o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=mtof(m);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.07,t+1.2);g.gain.setValueAtTime(.07,t+dur);g.gain.linearRampToValueAtTime(0,t+dur+2.5);o.connect(g);g.connect(AU.music);o.start(t);o.stop(t+dur+2.6);}
function ep(m,t,vel,bus){// soft FM electric piano / bell
  const ac=AU.ctx,f=mtof(m),c=ac.createOscillator(),mo=ac.createOscillator(),mg=ac.createGain(),g=ac.createGain();
  c.type='sine';mo.type='sine';c.frequency.value=f;mo.frequency.value=f*(Math.random()<.25?3.5:1);
  mg.gain.setValueAtTime(f*1.2,t);mg.gain.exponentialRampToValueAtTime(f*.02,t+1.2);mo.connect(mg);mg.connect(c.frequency);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vel,t+.008);g.gain.exponentialRampToValueAtTime(vel*.25,t+.6);g.gain.exponentialRampToValueAtTime(.0001,t+3);
  c.connect(g);const out=bus||AU.music;g.connect(out);if(!bus){g.connect(AU.dly);g.connect(AU.rev);}else g.connect(AU.srev);
  c.start(t);mo.start(t);c.stop(t+3.1);mo.stop(t+3.1);}
function musicTick(){const ac=AU.ctx;if(!ac)return;
  while(music.next<ac.currentTime+1.2){const t=music.next,name=music.chord,beats=Math.random()<.2?4:8,dur=beats*BEAT;
    const v=voice(CH[name],music.prev);music.prev=v;pad(v,t,dur);bass(36+((ROOT[name]-36)%12+12)%12+(ROOT[name]>7?0:12),t,dur);
    // sparse melody: 8th-note grid, mostly silent, chord tones favoured
    const steps=beats*2;let last=null;
    for(let s=0;s<steps;s++){const p=(s===0?.35:s%4===0?.22:.1)*(music.phrase%4===3?.5:1);if(Math.random()>p)continue;
      const cand=[];PENTA.forEach(pc=>{for(let m=72;m<=88;m++)if(m%12===pc){const w=CH[name].includes(pc)?3:1;for(let i=0;i<w;i++)cand.push(m);}});
      let m=cand[Math.floor(Math.random()*cand.length)];if(last!==null&&Math.abs(m-last)>7)m=cand.reduce((a,b)=>Math.abs(b-last)<Math.abs(a-last)?b:a);
      last=m;ep(m,t+s*BEAT/2+Math.random()*.03,.035+Math.random()*.02);}
    music.next=t+dur;music.phrase++;const opts=NEXT[name];music.chord=opts[Math.floor(Math.random()*opts.length)];}}
function duck(){if(!AU.ctx)return;const t=AU.ctx.currentTime,g=AU.duck.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(.45,t+.12);g.setValueAtTime(.45,t+1);g.linearRampToValueAtTime(1,t+3.5);}
// ---------- sfx
function tone(freq,dur,type,vol,{glide=0,when=0,attack=.005}={}){if(!AU.ctx)return;const ac=AU.ctx,t=ac.currentTime+when,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(freq,t);if(glide)o.frequency.exponentialRampToValueAtTime(glide,t+dur*.8);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(AU.sfx);o.start(t);o.stop(t+dur+.05);}
function hiss(dur,f,q,vol,{sweep=0,when=0}={}){if(!AU.ctx)return;const ac=AU.ctx,t=ac.currentTime+when,n=Math.floor(ac.sampleRate*dur),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);const s=ac.createBufferSource();s.buffer=b;
  const fl=ac.createBiquadFilter();fl.type='bandpass';fl.frequency.setValueAtTime(f,t);if(sweep)fl.frequency.exponentialRampToValueAtTime(sweep,t+dur);fl.Q.value=q;
  const g=ac.createGain();g.gain.value=vol;s.connect(fl).connect(g).connect(AU.sfx);s.start(t);}
const GELTONE={c:mtof(74),m:mtof(78),y:mtof(81),k:mtof(62)};
const sfx={
  pick:col=>{tone(GELTONE[col]||600,.35,'sine',.05,{attack:.01});tone((GELTONE[col]||600)*2,.18,'triangle',.012);hiss(.03,4200,3,.05);},
  slide:()=>hiss(.045,1700,2.2,.07),
  rot:()=>{tone(520,.1,'triangle',.035,{glide:660});hiss(.04,3200,2,.05);},
  flip:()=>{hiss(.16,700,1.4,.09,{sweep:3200});tone(440,.12,'triangle',.02,{glide:330});},
  snap:right=>{hiss(.03,2600,1.5,.08);tone(220,.08,'sine',.05);if(right)tone(mtof(86),.6,'sine',.03,{when:.05});},
  click:()=>{tone(1250,.045,'sine',.035);hiss(.02,5000,3,.03);},
  solve:()=>{duck();if(!AU.ctx)return;const t=AU.ctx.currentTime;[62,66,69,73,76,81].forEach((m,i)=>ep(m,t+.04+i*.075,.045,AU.sfx));},
  skip:()=>{tone(130,.4,'sine',.22,{glide:45});hiss(.16,380,.8,.12);},
  stamp:()=>{tone(150,.3,'sine',.16,{glide:60});hiss(.1,900,.8,.1);}};

// ---------- state
let scene='title',mode='endless',puz=null,sel=-1,moves=0,hist=[],solved=false,solvedAt=0,stamp=null,drag=null,mouse={x:0,y:0},peek=false,t0=0,elMs=0,showHelp=false;
let pzT=0,crumpleT=-1e9,pending=false,dIdx=0,lastXP=null,toasts=[],resultsSet=null,sliderDrag=null,busy=false;
const BED={x:122,y:122,s:476};
// puzzle board: whole-pixel cells, centered on the lightbox glass
function layoutBed(G){const gw=FR.glass.w,gh=FR.glass.h,cx=FR.glass.x+gw/2,cy=FR.glass.y+gh/2;
  const maxS=Math.floor(Math.min(gw,gh)*(476/600));const S=Math.max(1,Math.floor(maxS/G));BED.s=S*G;
  BED.x=Math.round(cx-BED.s/2);BED.y=Math.round(cy-BED.s/2);}
const DAILY_LV=[4,9,16],DAILY_TIER=['EASY','MEDIUM','HARD'];
function cellS(){return BED.s/puz.G;}
function dailySeed(set,i){return parseInt(set.replace(/-/g,''),10)*1009+i*7919+13;}
function begin(seed,level,m){mode=m;puz=generate(seed,level);layoutBed(puz.G);pzT=performance.now();sel=-1;moves=0;hist=[];solved=false;stamp=null;t0=performance.now();elMs=0;lastXP=null;scene='play';
  const c=save.cur;if(c&&c.mode===m&&c.seed===seed&&c.level===level&&Array.isArray(c.layers)&&c.layers.length===puz.layers.length){
    c.layers.forEach((q,i)=>{Object.assign(puz.layers[i],{rot:q.rot&3,flip:!!q.flip,ox:q.ox|0,oy:q.oy|0});clampP(puz.layers[i],puz.G);});moves=c.moves|0;t0-=c.elMs|0;}
  else{save.cur={mode:m,seed,level,layers:snap(),moves:0,elMs:0};persist();}}
function startEndless(){const c=save.cur;if(c&&c.mode==='endless'&&c.level===save.level)begin(c.seed,c.level,'endless');else{save.cur=null;begin(Math.floor(Math.random()*1e9),save.level,'endless');}}
function startDaily(){const set=todayStr();if(save.daily[set]){resultsSet=set;scene='results';return;}
  if(!save.dprog||save.dprog.set!==set)save.dprog={set,idx:0,puzzles:[]};dIdx=save.dprog.idx;begin(dailySeed(set,dIdx),DAILY_LV[dIdx],'daily');}
function snap(){return puz.layers.map(p=>({rot:p.rot,flip:p.flip,ox:p.ox,oy:p.oy}));}
function storeCur(){if(save.cur&&!solved){save.cur.layers=snap();save.cur.moves=moves;save.cur.elMs=Math.round(performance.now()-t0);persist();}}
function commit(prev){hist.push(prev);moves++;check();storeCur();}
function addXP(n){const r0=rankInfo(save.xp).rank;save.xp+=n;const r1=rankInfo(save.xp).rank;lastXP={gain:n,r0,r1};
  MATS.filter(m=>m[2]>r0&&m[2]<=r1).forEach(m=>toasts.push({text:'MAT  '+m[1]+'  -  RANK '+m[2],t:0}));}
function check(){if(solved||!eq(code(puz.layers,puz.G),puz.target))return;
  solved=true;solvedAt=performance.now();elMs=solvedAt-t0;sel=-1;drag=null;
  const onPar=moves<=puz.par;stamp={img:onPar?'stamp_perfect':'stamp_solved',t:solvedAt};sfx.solve();setTimeout(sfx.stamp,140);
  save.solved++;save.cur=null;addXP(xpFor(puz.level,onPar));
  if(mode==='endless'){save.level++;save.streak++;save.best=Math.max(save.best,save.streak);}
  else recordDaily(true);
  persist();}
function recordDaily(ok){const dp=save.dprog;if(!dp)return;dp.puzzles=dp.puzzles.filter(e=>e.i!==dIdx);
  dp.puzzles.push({i:dIdx,seed:puz.seed,solved:ok,moves,par:puz.par,timeMs:Math.round(ok?elMs:performance.now()-t0)});dp.idx=dIdx+1;
  if(dp.idx>=3){save.daily[dp.set]=buildDailyResult(dp.set,dp.puzzles.sort((a,b)=>a.i-b.i));save.dprog=null;}persist();}
function nextAfter(){if(mode==='endless'){startEndless();return;}
  const set=todayStr();if(save.daily[set]||!save.dprog){resultsSet=save.daily[set]?set:Object.keys(save.daily).sort().pop();scene='results';return;}
  dIdx=save.dprog.idx;begin(dailySeed(save.dprog.set,dIdx),DAILY_LV[dIdx],'daily');}
function doSkip(){if(busy||solved)return;busy=true;stamp={img:'stamp_skip',t:performance.now()};sfx.skip();
  if(mode==='endless'){save.streak=0;save.cur=null;}else{save.cur=null;recordDaily(false);}persist();
  setTimeout(()=>{busy=false;crumpleT=performance.now();hiss(.25,1200,.7,.12);if(mode==='endless')begin(Math.floor(Math.random()*1e9),save.level,'endless');else nextAfter();},650);}

// ---------- render helpers
const LAY=document.createElement('canvas');const LX=LAY.getContext('2d');
let grainPat=null,scratchPat=null,paperPat=null;
function pats(){if(A.ink_grain&&!grainPat)grainPat=X.createPattern(A.ink_grain,'repeat');if(A.film_scratches&&!scratchPat)scratchPat=X.createPattern(A.film_scratches,'repeat');if(A.paper_tile&&!paperPat)paperPat=X.createPattern(A.paper_tile,'repeat');}
function gelLayer(m,G,col,S,ox,oy,alpha=1){if(alpha<=0)return;
  const w=Math.ceil(G*S);LAY.width=w;LAY.height=w;LX.clearRect(0,0,w,w);LX.fillStyle=COL[col];
  for(let i=0;i<G*G;i++)if(m[i])LX.fillRect((i%G)*S,Math.floor(i/G)*S,S,S);
  LX.globalCompositeOperation='multiply';
  if(grainPat){LX.globalAlpha=.4;LX.fillStyle=grainPat;LX.fillRect(0,0,w,w);LX.globalAlpha=1;}
  if(A.cell_tile)for(let i=0;i<G*G;i++)if(m[i])LX.drawImage(A.cell_tile,(i%G)*S,Math.floor(i/G)*S,S,S);
  LX.globalCompositeOperation='destination-in';LX.fillStyle='#000';LX.beginPath();for(let i=0;i<G*G;i++)if(m[i])LX.rect((i%G)*S,Math.floor(i/G)*S,S,S);LX.fill();LX.globalCompositeOperation='source-over';
  X.save();X.globalAlpha=col==='k'?alpha:.94*alpha;X.globalCompositeOperation=col==='k'?'source-over':'multiply';X.drawImage(LAY,ox,oy);X.restore();}
function drawStack(layers,G,x,y,size,paper=true,alphaFor=null){const S=size/G;
  if(paper){X.save();X.translate(x,y);X.fillStyle=paperPat||PAPER;X.fillRect(0,0,size,size);X.restore();}
  layers.forEach((p,i)=>gelLayer(mask(p,G),G,p.col,S,x,y,alphaFor?alphaFor(i):1));}
function txt(s,x,y,font,col,align='left'){X.font=font;X.fillStyle=col;X.textAlign=align;X.textBaseline='alphabetic';X.fillText(s,x,y);X.textAlign='left';}
// ---------- layout: every button and panel sits inside a frame with at least PAD px clear on all sides
// frames are the inner rules of the desk mat (play, mats, results), the lightbox glass, and the title corner brackets
const PAD=14;
const FR={glass:{x:60,y:60,w:600,h:600},right:{x:722,y:38,w:517,h:643},mat:{x:34,y:38,w:1205,h:643},title:{x:30,y:29,w:1221,h:662}};
// right column of the play screen (inside FR.right, after the brass rule)
const RC={x0:736,x1:1225,y0:52,y1:667};
let CS=0.8;                                   // proof card + paper stack scale
const CARD={x:804,y:127,w:440*0.8,h:500*0.8};     // card 352x400; paper stack sits at card -30*CS
const TGT={x:804+32,y:127+50,s:288};              // target window (art 40,62 360x360 scaled)
const SHEET={x:200,y:52,w:880,h:616};
const INSET={x:1150,y:569,w:75,h:98};
const DOCK={x:0,y:0,w:0,h:0,on:false};
let buttons=[],frames=[],curF=null;
let portrait=false,touchUI=false,usingTouch=false,cssS=1,liftY=0,ptrId=null,titleBG=null;

function minTap(){return Math.max(44,Math.ceil(44/Math.max(cssS,.2)));}
function toolTap(){return Math.max(Math.ceil(56/Math.max(cssS,.2)),Math.round(minTap()*1.5));}
function toolLabelH(){return Math.max(18,Math.ceil(13/Math.max(cssS,.2))+4);}
function toolFont(){return Math.max(10,Math.round(11/Math.max(cssS,.2)))+'px PM, monospace';}
function arrowTip(x,y,ang,len){X.beginPath();X.moveTo(x,y);X.lineTo(x-len*Math.cos(ang-.7),y-len*Math.sin(ang-.7));X.lineTo(x-len*Math.cos(ang+.7),y-len*Math.sin(ang+.7));X.closePath();X.fill();}
function drawToolGlyph(kind,cx,cy,s,col){
  const w=Math.max(2.2,s*.1),r=s*.34,ah=s*.16;
  X.save();X.translate(cx,cy);X.strokeStyle=col;X.fillStyle=col;X.lineWidth=w;X.lineCap='round';X.lineJoin='round';
  if(kind==='rot'){
    X.beginPath();X.arc(0,0,r,-Math.PI*.2,Math.PI*1.45);X.stroke();
    const a=Math.PI*1.45;arrowTip(r*Math.cos(a),r*Math.sin(a),a+Math.PI/2,ah);
  }else if(kind==='flip'){
    X.beginPath();X.moveTo(0,-s*.36);X.lineTo(0,s*.36);X.stroke();
    X.beginPath();X.moveTo(-s*.38,0);X.lineTo(-s*.08,-s*.22);X.lineTo(-s*.08,s*.22);X.closePath();X.fill();
    X.beginPath();X.moveTo(s*.38,0);X.lineTo(s*.08,-s*.22);X.lineTo(s*.08,s*.22);X.closePath();X.fill();
  }else if(kind==='undo'){
    X.beginPath();X.arc(s*.05,s*.04,r,Math.PI*1.15,-Math.PI*.05,true);X.stroke();
    const a=Math.PI*1.15,x=s*.05+r*Math.cos(a),y=s*.04+r*Math.sin(a);arrowTip(x,y,a-Math.PI/2,ah);
  }else if(kind==='reset'){
    const start=-Math.PI/2+.55,end=-Math.PI/2-.55+Math.PI*2;
    X.beginPath();X.arc(0,0,r,start,end);X.stroke();
    arrowTip(r*Math.cos(end),r*Math.sin(end),end+Math.PI/2,ah);
  }else if(kind==='peek'){
    X.beginPath();X.ellipse(0,0,s*.42,s*.26,0,0,Math.PI*2);X.stroke();
    X.beginPath();X.arc(0,0,s*.12,0,Math.PI*2);X.fill();
  }else if(kind==='fs'){
    const b=s*.34,arm=s*.22,c=s*.12;
    const corner=(x,y,dx,dy)=>{X.beginPath();X.moveTo(x+dx*arm,y);X.lineTo(x,y);X.lineTo(x,y+dy*arm);X.stroke();};
    if(fsOn()){corner(-c,-c,-1,-1);corner(c,-c,1,-1);corner(-c,c,-1,1);corner(c,c,1,1);}
    else{corner(-b,-b,1,1);corner(b,-b,-1,1);corner(-b,b,1,-1);corner(b,b,-1,-1);}
  }
  X.restore();
}
function drawSymbolTools(x0,y0,w,h,items,held,peeking){
  const n=items.length,labH=toolLabelH(),by=y0+labH,btnH=Math.max(4,h-labH-2);
  const gap=n>1?Math.max(4,Math.min(8,Math.floor(w*.012))):0,bw=Math.floor((w-(n-1)*gap)/n);
  items.forEach(([id,l],i)=>{
    const x=x0+i*(bw+gap),b=addB({id,x,y:y0,w:bw,h:h}),hv=inB(b);
    const dim=(id==='rot'||id==='flip'||id==='peek')&&!held,lit=(id==='peek'&&((hv&&held)||peeking))||(id==='fs'&&fsOn());
    const col=lit?(id==='peek'?'#FF48B0':'#FFE800'):(hv&&!dim?'#FFE800':'#e8e2d2');
    const labCol=lit?(id==='peek'?'#FF48B0':'#FFE800'):(hv&&!dim?'#FFE800':'#cfc8b6');
    X.save();X.globalAlpha=dim?.4:1;
    txt(l,x+bw/2,by-Math.max(4,Math.round(labH*.22)),toolFont(),labCol,'center');
    X.fillStyle=lit?(id==='peek'?'rgba(255,72,176,.18)':'rgba(255,232,0,.16)'):(hv&&!dim?'rgba(255,232,0,.16)':'rgba(16,16,17,.82)');
    X.fillRect(x,by,bw,btnH);X.strokeStyle=col;X.strokeRect(x+.5,by+.5,bw-1,btnH-1);
    drawToolGlyph(id,x+bw/2,by+btnH/2,Math.min(bw,btnH)*.72,col);
    X.restore();
  });
}
function canFS(){const el=document.documentElement;return !!(el.requestFullscreen||el.webkitRequestFullscreen);}
function fsOn(){return !!(document.fullscreenElement||document.webkitFullscreenElement);}
function toggleFS(){const el=document.documentElement;try{if(fsOn()){(document.exitFullscreen||document.webkitExitFullscreen).call(document);}else{(el.requestFullscreen||el.webkitRequestFullscreen).call(el);}}catch(e){}}
function detectTouchUI(){if(usingTouch)return true;try{if(window.matchMedia&&(matchMedia('(pointer: coarse)').matches||matchMedia('(hover: none)').matches))return true;}catch(e){}return (navigator.maxTouchPoints||0)>0&&Math.min(innerWidth,innerHeight)<1100;}
function sa(side){return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sa-'+side))||0;}
function viewBox(){const vv=window.visualViewport,vw=vv?vv.width:innerWidth,vh=vv?vv.height:innerHeight,st=sa('t'),sb=sa('b'),sl=sa('l'),sr=sa('r');return {vw,vh,st,sb,sl,sr,w:Math.max(1,vw-sl-sr),h:Math.max(1,vh-st-sb)};}
function placeCard(x,y,cs){CS=cs;CARD.x=x;CARD.y=y;CARD.w=440*cs;CARD.h=500*cs;TGT.x=x+40*cs;TGT.y=y+(62.5)*cs;TGT.s=360*cs;}
function relayout(){touchUI=detectTouchUI();
  if(portrait){
    const mh=Math.max(34,minTap()),btnH=toolTap(),labH=toolLabelH(),th=labH+btnH+8,dockY=H-th-12,topH=16+mh+24;
    const glassH=Math.min(640,dockY-topH-280); // leave room for the proof card
    FR.glass={x:40,y:topH,w:640,h:Math.max(420,glassH)};FR.right={x:36,y:topH+FR.glass.h+8,w:648,h:320};FR.mat={x:20,y:20,w:680,h:1240};FR.title={x:16,y:16,w:688,h:1248};
    RC.x0=36;RC.x1=684;RC.y0=16;RC.y1=topH;
    const cardY=FR.glass.y+FR.glass.h+16;const room=dockY-cardY-8;const cs=Math.max(0.48,Math.min(0.64,(room-28)/500));
    placeCard(36,cardY,cs);
    DOCK.x=20;DOCK.y=dockY;DOCK.w=W-40;DOCK.h=th;DOCK.on=true;
    INSET.x=36;INSET.y=DOCK.y-80;INSET.w=0;INSET.h=0;
    SHEET.x=20;SHEET.y=48;SHEET.w=680;SHEET.h=H-96;
  }else if(touchUI){
    const tap=minTap(),btnH=toolTap(),labH=toolLabelH(),toolH=labH+btnH,tabH=Math.max(40,Math.min(64,tap));
    FR.glass={x:60,y:60,w:600,h:600};FR.right={x:722,y:38,w:517,h:643};FR.mat={x:34,y:38,w:1205,h:643};FR.title={x:30,y:29,w:1221,h:662};
    RC.x0=736;RC.x1=1225;RC.y0=48;RC.y1=667;
    DOCK.on=false;DOCK.x=0;DOCK.y=0;DOCK.w=0;DOCK.h=0;
    const cardY=RC.y0+tap+10,toolsY=RC.y1-toolH,tabsY=toolsY-tabH-8,cs=Math.max(0.52,Math.min(0.8,(tabsY-16-cardY-30)/500));
    placeCard(804,cardY,cs);
    INSET.x=RC.x1;INSET.y=toolsY;INSET.w=0;INSET.h=0;
    SHEET.x=200;SHEET.y=36;SHEET.w=880;SHEET.h=Math.min(616,H-72);
  }else{
    FR.glass={x:60,y:60,w:600,h:600};FR.right={x:722,y:38,w:517,h:643};FR.mat={x:34,y:38,w:1205,h:643};FR.title={x:30,y:29,w:1221,h:662};
    RC.x0=736;RC.x1=1225;RC.y0=52;RC.y1=667;
    placeCard(804,127,0.8);
    INSET.x=1150;INSET.y=569;INSET.w=75;INSET.h=98;
    DOCK.on=false;DOCK.x=0;DOCK.y=0;DOCK.w=0;DOCK.h=0;
    SHEET.x=200;SHEET.y=52;SHEET.w=880;SHEET.h=616;
  }
  if(puz)layoutBed(puz.G);}
function fit(){const v=viewBox();const wantPort=v.h>v.w;
  if(wantPort!==portrait||W!==(wantPort?W_PORT:W_LAND)){portrait=wantPort;W=portrait?W_PORT:W_LAND;H=portrait?H_PORT:H_LAND;}
  cssS=Math.min(v.w/W,v.h/H);const cssW=W*cssS,cssH=H*cssS;
  C.style.width=cssW+'px';C.style.height=cssH+'px';
  C.style.left=(v.sl+(v.w-cssW)/2)+'px';C.style.top=(v.st+(v.h-cssH)/2)+'px';C.style.transform='none';
  const dpr=Math.min(window.devicePixelRatio||1,3),bw=Math.round(W*dpr),bh=Math.round(H*dpr);
  if(C.width!==bw||C.height!==bh){C.width=bw;C.height=bh;grainPat=scratchPat=paperPat=null;titleBG=null;}
  X.setTransform(dpr,0,0,dpr,0,0);X.imageSmoothingEnabled=true;X.imageSmoothingQuality='high';relayout();}
addEventListener('resize',fit);
addEventListener('orientationchange',()=>setTimeout(fit,80));
if(window.visualViewport){visualViewport.addEventListener('resize',fit);visualViewport.addEventListener('scroll',fit);}
document.addEventListener('fullscreenchange',fit);document.addEventListener('webkitfullscreenchange',fit);

function addB(b){b.f=curF;buttons.push(b);return b;}
function panel(id,x,y,w,h){frames.push({id,x,y,w,h,f:curF});}
function inB(b){return mouse.x>=b.x&&mouse.x<b.x+b.w&&mouse.y>=b.y&&mouse.y<b.y+b.h;}
function btn(id,x,y,w,h,label,dark=true,font=MONO){
  addB({id,x,y,w,h});const hv=inB({x,y,w,h});
  X.fillStyle=dark?(hv?'#2c2a28':'#1a1918'):(hv?'rgba(34,30,32,.12)':'rgba(0,0,0,0)');X.fillRect(x,y,w,h);
  X.strokeStyle=dark?(hv?'#FFE800':'#55524c'):'#221E20';X.lineWidth=dark?1:2;X.strokeRect(x+(dark?.5:1),y+(dark?.5:1),w-(dark?1:2),h-(dark?1:2));X.lineWidth=1;
  txt(label,x+w/2,y+h/2+5,font,dark?(hv?'#FFE800':'#e8e2d2'):'#221E20','center');}
function matImg(id){return A['bench_'+id]||(id==='walnut'?A.bench:null);}
function drawMat(id){const im=matImg(id);
  if(im&&!portrait){X.drawImage(im,0,0,W,H);return;}
  if(im&&portrait){X.drawImage(im,820,0,420,720,0,0,W,H);
    const destPad=Math.round(FR.glass.w*24/600);
    X.drawImage(im,48,48,624,624,FR.glass.x-destPad,FR.glass.y-destPad,FR.glass.w+2*destPad,FR.glass.h+2*destPad);return;}
  const [a,b]=MAT_TINT[id]||MAT_TINT.walnut,g=X.createLinearGradient(0,0,W,H);g.addColorStop(0,a);g.addColorStop(1,b);X.fillStyle=g;X.fillRect(0,0,W,H);
  X.fillStyle='#2b2d30';X.fillRect(FR.glass.x-16,FR.glass.y-16,FR.glass.w+32,FR.glass.h+32);X.fillStyle='#ecece6';X.fillRect(FR.glass.x,FR.glass.y,FR.glass.w,FR.glass.h);}
function drawXP(x,y,frac){frac=Math.max(0,Math.min(1,frac));const w=Math.round(384*frac);
  if(A.xp_bar_frame)X.drawImage(A.xp_bar_frame,x,y);else{X.fillStyle='#2a2c2e';X.fillRect(x,y,400,28);X.fillStyle='#121416';X.fillRect(x+8,y+8,384,12);}
  if(w>0){if(A.xp_bar_fill)X.drawImage(A.xp_bar_fill,0,0,w,12,x+8,y+8,w,12);else{X.fillStyle='#FF48B0';X.fillRect(x+8,y+8,w,12);}
    if(A.xp_bar_tip){X.save();X.globalCompositeOperation='screen';X.drawImage(A.xp_bar_tip,x+8+w-16,y+14-16);X.restore();}}}
function drawBadge(x,y,rank){if(A.level_badge)X.drawImage(A.level_badge,x,y);else{X.fillStyle='#2a2c2e';X.beginPath();X.arc(x+40,y+40,36,0,7);X.fill();}
  X.font='26px AB';X.fillStyle='#F4EEE0';X.textAlign='center';X.textBaseline='middle';X.fillText(String(rank),x+40,y+43);X.textAlign='left';X.textBaseline='alphabetic';}
function drawToast(t){if(!toasts.length)return;const q=toasts[0];if(!q.t)q.t=t;const k=(t-q.t)/3400;if(k>=1){toasts.shift();return;}
  const a=Math.min(1,k*8,(1-k)*6),x=portrait?40:170,y=(portrait?700:500)+(1-Math.min(1,k*8))*14;X.save();X.globalAlpha=a;
  if(A.toast_unlock)X.drawImage(A.toast_unlock,x,y);else{X.fillStyle='#232527';X.fillRect(x,y,380,88);txt('UNLOCKED',x+22,y+36,'18px AB','#F4EEE0');}
  txt(q.text,x+22,y+54+14,'14px PM, monospace','#F4EEE0');X.restore();}
function wrapText(s,font,maxW){X.font=font;const words=s.split(' ');const lines=[];let cur='';
  for(const w of words){const t=cur?cur+' '+w:w;if(X.measureText(t).width>maxW&&cur){lines.push(cur);cur=w;}else cur=t;}if(cur)lines.push(cur);return lines;}

// ---------- title / menus
// The tagline and the three circles are always drawn live (the circles drift).
// TITLE_PATCH: the current title.png still has the old tagline and circles baked in, so a clean copy is built once
// with paper patches over both. Set to false once title.png is re-cut as the wordmark on plain paper.
const TITLE_PATCH=false;
const CIRC=[{x:1060,y:410,r:190,c:'#0a83cb',p:0},{x:1170,y:320,r:170,c:'#ff59b7',p:2.1},{x:1140,y:520,r:150,c:'#ffeb20',p:4.2}];
function cleanTitle(){if(titleBG||!A.title)return titleBG;if(!TITLE_PATCH)return titleBG=A.title;const c=document.createElement('canvas');c.width=W_LAND;c.height=H_LAND;const g=c.getContext('2d');g.drawImage(A.title,0,0);
  const P={x:200,y:410,w:600,h:220};        // clean paper on the title art (nothing is baked there)
  const patch=(x0,y0,x1,y1)=>{for(let y=y0;y<y1;y+=P.h)for(let x=x0;x<x1;x+=P.w){const w=Math.min(P.w,x1-x),h=Math.min(P.h,y1-y);g.drawImage(A.title,P.x,P.y,w,h,x,y,w,h);}};
  g.save();g.beginPath();CIRC.forEach(q=>{g.moveTo(q.x+q.r+12,q.y);g.arc(q.x,q.y,q.r+12,0,Math.PI*2);});g.clip();patch(850,130,W_LAND,690);g.restore();
  patch(60,348,700,400);titleBG=c;return c;}
function drawCircles(t){const s=t/1000;X.save();X.globalCompositeOperation='multiply';
  const pos=CIRC.map(q=>({q,x:q.x+4*Math.sin(s*2*Math.PI/11+q.p),y:q.y+3*Math.sin(s*2*Math.PI/13+q.p*1.7),r:q.r*(1+.012*Math.sin(s*2*Math.PI/9+q.p))}));
  pos.forEach(o=>{X.fillStyle=o.q.c;X.beginPath();X.arc(o.x,o.y,o.r,0,Math.PI*2);X.fill();});
  if(grainPat){X.globalAlpha=.3;X.beginPath();pos.forEach(o=>{X.moveTo(o.x+o.r,o.y);X.arc(o.x,o.y,o.r,0,Math.PI*2);});X.clip();X.fillStyle=grainPat;X.fillRect(850,120,W_LAND-850,580);}
  X.restore();}
function drawTagline(){txt('A PUZZLE OF PRIMARIES',72,370,'bold 20px PM, monospace','#221E20');
  X.save();X.globalCompositeOperation='multiply';[['#0078BF',72],['#FF48B0',262],['#FFE800',452]].forEach(([c,x])=>{X.fillStyle=c;X.fillRect(x,391,188,3);});X.restore();}
function slider(id,label,x,y,val,muted){const tw=portrait?220:150,hit=touchUI?Math.max(36,minTap()):20,tx=x+(portrait?70:58);
  const mid=y+hit/2;
  txt(label,x,mid+4,'12px PM, monospace','#221E20');
  addB({id:'vol_'+id,x:tx-8,y:y,w:tw+16,h:hit,tw,pad:8});
  X.fillStyle='rgba(34,30,32,.22)';X.fillRect(tx,mid-2,tw,4);X.fillStyle=muted?'rgba(34,30,32,.4)':'#221E20';X.fillRect(tx,mid-2,tw*val/100,4);
  const kx=tx+tw*val/100-5;X.fillRect(kx,mid-9,10,18);txt(String(Math.round(val)).padStart(3,' '),tx+tw+14,mid+4,'12px PM, monospace','#221E20');
  const mw=touchUI?Math.max(64,minTap()+4):58,mh=touchUI?Math.max(32,Math.min(hit,52)):24;
  const mb=addB({id:'mute_'+id,x:tx+tw+52,y:y+Math.round((hit-mh)/2),w:mw,h:mh});smallBtn(mb,muted?'MUTED':'MUTE',muted);}
function smallBtn(b,label,on){if(touchUI){b.w=Math.max(b.w,minTap()+8);b.h=Math.max(b.h,minTap());}
  const hv=inB(b);
  X.fillStyle=on?'#221E20':(hv?'rgba(34,30,32,.12)':'rgba(0,0,0,0)');X.fillRect(b.x,b.y,b.w,b.h);X.strokeStyle='#221E20';X.lineWidth=1.5;X.strokeRect(b.x+.75,b.y+.75,b.w-1.5,b.h-1.5);X.lineWidth=1;
  txt(label,b.x+b.w/2,b.y+b.h/2+5,'11px PM, monospace',on?'#F4EEE0':'#221E20','center');}
let confirmReset=false;
function drawTitle(t){buttons=[];frames=[];curF='title';pats();
  const bg=cleanTitle();
  if(portrait){
    X.fillStyle=PAPER;X.fillRect(0,0,W,H);
    const th=Math.round(H_LAND*W/W_LAND);
    if(bg){X.drawImage(bg,0,0,W_LAND,H_LAND,0,0,W,th);X.save();X.scale(W/W_LAND,W/W_LAND);drawCircles(t);drawTagline();X.restore();}
    else{txt('GELS',36,200,'72px AB','#221E20');txt('A PUZZLE OF PRIMARIES',36,240,'bold 16px PM, monospace','#221E20');}
    const bh=Math.max(80,minTap()+8),bw=300,y0=th+28;
    btn('endless',40,y0,bw,bh,save.cur&&save.cur.mode==='endless'?'CONTINUE':'ENDLESS',false);
    btn('daily',40+bw+20,y0,bw,bh,!!save.daily[todayStr()]?'DAILY RESULTS':(save.dprog&&save.dprog.set===todayStr()?'DAILY  '+(save.dprog.idx+1)+' / 3':'DAILY SET'),false);
    btn('mats',40,y0+bh+16,bw,bh,'MATS',false);btn('help',40+bw+20,y0+bh+16,bw,bh,'HOW TO PLAY',false);
    const ri=rankInfo(save.xp),yy=y0+(bh+16)*2+16;
    drawBadge(40,yy,ri.rank);drawXP(136,yy+8,ri.into/ri.need);
    txt(`RANK ${ri.rank}   ${ri.into} / ${ri.need} XP`,144,yy+62,'13px PM, monospace','#221E20');
    txt(`LEVEL ${save.level}   SOLVED ${save.solved}   STREAK ${save.streak}   BEST ${save.best}`,144,yy+82,'12px PM, monospace','#5a554c');
    slider('music','MUSIC',40,yy+110,save.music,save.musicMute);slider('sfx','SFX',40,yy+110+minTap()+16,save.sfx,save.sfxMute);
    const ry=yy+110+(minTap()+16)*2+8;smallBtn(addB({id:'reset_progress',x:40,y:ry,w:Math.max(150,minTap()*3),h:Math.max(24,minTap())}),'RESET PROGRESS',false);
    if(touchUI&&canFS()){const fb=addB({id:'fs',x:W-40-Math.max(120,minTap()*2),y:ry,w:Math.max(120,minTap()*2),h:Math.max(24,minTap())});smallBtn(fb,fsOn()?'EXIT FULL':'FULL SCREEN',fsOn());}
    X.font='12px PM, monospace';panel('credit',40,H-32,Math.ceil(X.measureText('by Birdmeister17').width),16);
    txt('by Birdmeister17',40,H-20,'12px PM, monospace','#6a655b');
  }else{
    if(bg){X.drawImage(bg,0,0,W_LAND,H_LAND,0,0,W,H);drawCircles(t);drawTagline();}else{X.fillStyle=PAPER;X.fillRect(0,0,W,H);txt('GELS',72,250,'96px AB','#221E20');drawTagline();}
    const done=!!save.daily[todayStr()],dp=save.dprog&&save.dprog.set===todayStr()?save.dprog:null;
    const bh=touchUI?Math.max(46,minTap()):46,bw=170,by=touchUI?Math.min(400,452-(bh-46)):452,gap=16;
    btn('endless',72,by,bw,bh,save.cur&&save.cur.mode==='endless'?'CONTINUE':'ENDLESS',false);
    btn('daily',72+bw+gap,by,bw,bh,done?'DAILY RESULTS':dp?'DAILY  '+(dp.idx+1)+' / 3':'DAILY SET',false);
    btn('mats',72+(bw+gap)*2,by,bw,bh,'MATS',false);btn('help',72+(bw+gap)*3,by,bw,bh,'HOW TO PLAY',false);
    const ri=rankInfo(save.xp),yy=by+bh+16;
    drawBadge(72,yy,ri.rank);drawXP(168,yy+8,ri.into/ri.need);
    txt(`RANK ${ri.rank}   ${ri.into} / ${ri.need} XP`,176,yy+54,'13px PM, monospace','#221E20');
    txt(`LEVEL ${save.level}   SOLVED ${save.solved}   STREAK ${save.streak}   BEST ${save.best}`,176,yy+74,'12px PM, monospace','#5a554c');
    const sy=Math.min(H-80,yy+96);slider('music','MUSIC',72,sy,save.music,save.musicMute);slider('sfx','SFX',420,sy,save.sfx,save.sfxMute);
    smallBtn(addB({id:'reset_progress',x:768,y:sy+Math.round(((touchUI?minTap():20)- (touchUI?minTap():24))/2),w:150,h:24}),'RESET PROGRESS',false);
    if(touchUI&&canFS()){const fb=addB({id:'fs',x:930,y:sy,w:Math.max(110,minTap()*2),h:Math.max(24,minTap())});smallBtn(fb,fsOn()?'EXIT FULL':'FULL SCREEN',fsOn());}
    X.font='12px PM, monospace';panel('credit',72,H-22,Math.ceil(X.measureText('by Birdmeister17').width),16);
    txt('by Birdmeister17',72,H-10,'12px PM, monospace','#6a655b');
  }
  if(showHelp)drawHelp();else if(confirmReset)drawConfirm();}
// two-step reset: the Settings-row button opens this panel, RESET here does it
function drawConfirm(){buttons=[];X.fillStyle='rgba(20,19,18,.82)';X.fillRect(0,0,W,H);
  const bw=Math.min(480,W-40),bh=Math.max(220,touchUI?260:220),p={x:Math.round((W-bw)/2),y:Math.round((H-bh)/2),w:bw,h:bh};curF=null;panel('confirm',p.x,p.y,p.w,p.h);
  X.fillStyle='#1a1918';X.fillRect(p.x,p.y,p.w,p.h);X.strokeStyle='#55524c';X.strokeRect(p.x+.5,p.y+.5,p.w-1,p.h-1);
  txt('RESET PROGRESS?',W/2,p.y+56,'26px AB','#F4EEE0','center');
  txt('Clears your XP and rank, and locks the mats again.',W/2,p.y+96,'13px PM, monospace','#d8d1bf','center');
  txt('Settings, level, streak and best scores are kept.',W/2,p.y+118,'13px PM, monospace','#8a8474','center');
  const tw=touchUI?Math.max(150,minTap()*2.5):150,th=touchUI?Math.max(44,minTap()):44,gap=20,tx=p.x+Math.round((p.w-(tw*2+gap))/2);
  curF='confirm';btn('reset_cancel',tx,p.y+p.h-th-28,tw,th,'CANCEL');btn('reset_yes',tx+tw+gap,p.y+p.h-th-28,tw,th,'RESET');curF='title';}
function resetProgress(){save.xp=0;save.mat='walnut';toasts=[];lastXP=null;persist();}
function drawHelp(){buttons=[];X.fillStyle='rgba(16,15,14,.985)';X.fillRect(0,0,W,H);
  txt('HOW TO PLAY',W/2,portrait?70:110,portrait?'32px AB':'40px AB','#F4EEE0','center');
  const lines=['Every puzzle shows a target and a few loose colored gels, one layer per color.',
   'Slide, rotate and flip each gel on the lightbox until the stack matches the target exactly.',
   'Colors mix where gels overlap: cyan and magenta make blue, magenta and yellow make red,',
   'cyan and yellow make green, and all three make near black.',
   'From level 15 a black gel joins the stack. Black blocks the light, so anything under it shows black.',
   '',
   'Tap or click a gel or its tab to hold it; the others dim. Drag to slide. ROTATE (R or right-click), FLIP (F),',
   'UNDO (Z), put down (Esc or tap an empty cell). Hold PEEK (Space) to lift the held gel. On a phone or tablet, use the buttons under the board. Par is the fewest moves needed.'];
  const font=portrait?'15px PM, monospace':'16px PM, monospace',maxW=W-(portrait?64:80);let y=portrait?110:180;
  lines.forEach(l=>{if(!l){y+=portrait?18:34;return;}wrapText(l,font,maxW).forEach(row=>{txt(row,W/2,y,font,'#d8d1bf','center');y+=portrait?22:34;});});
  const mixes=[['c','m','CYAN + MAGENTA'],['m','y','MAGENTA + YELLOW'],['c','y','CYAN + YELLOW']];
  const mw=90,gap=portrait?110:100,total=mixes.length*mw+(mixes.length-1)*gap,x0=W/2-total/2;y+=portrait?16:8;
  if(y>H-200)y=H-200;
  mixes.forEach(([a,b,l],i)=>{const x=x0+i*(mw+gap);
    X.fillStyle=PAPER;X.fillRect(x,y,90,60);X.save();X.globalCompositeOperation='multiply';X.fillStyle=COL[a];X.fillRect(x,y,60,60);X.fillStyle=COL[b];X.fillRect(x+30,y,60,60);X.restore();
    txt(l,x+45,y+82,'12px PM, monospace','#bdb6a4','center');});
  txt(touchUI?'TAP TO CLOSE':'CLICK TO CLOSE',W/2,H-(portrait?40:70),MONO,'#8a8474','center');}
function drawSheet(){X.fillStyle='rgba(14,14,15,.86)';X.fillRect(0,0,W,H);curF='mat';panel('sheet',SHEET.x,SHEET.y,SHEET.w,SHEET.h);
  X.fillStyle='#141415';X.fillRect(SHEET.x,SHEET.y,SHEET.w,SHEET.h);X.strokeStyle='rgba(244,238,224,.16)';X.strokeRect(SHEET.x+.5,SHEET.y+.5,SHEET.w-1,SHEET.h-1);curF='sheet';}
function drawMats(){buttons=[];frames=[];drawMat(save.mat);drawSheet();
  const ri=rankInfo(save.xp);txt('MATS',W/2,SHEET.y+46,'40px AB','#F4EEE0','center');
  const sub=`New desk mats unlock as your rank climbs. You are rank ${ri.rank}.`;
  wrapText(sub,'14px PM, monospace',SHEET.w-40).forEach((l,i)=>txt(l,W/2,SHEET.y+78+i*18,'14px PM, monospace','#bdb6a4','center'));
  const cols=3,tw=portrait?190:192,th=portrait?107:108,gapX=portrait?16:44,gapY=portrait?36:42;
  const gridW=cols*tw+(cols-1)*gapX,gx=Math.round(SHEET.x+(SHEET.w-gridW)/2),gy=SHEET.y+110;
  MATS.forEach(([id,name,need],i)=>{const x=gx+(i%cols)*(tw+gapX),y=gy+Math.floor(i/cols)*(th+gapY),b=addB({id:'mat_'+id,x,y,w:tw,h:th});
    const lock=ri.rank<need,imth=A['thumb_bench_'+id];
    if(imth)X.drawImage(imth,x,y,tw,th);else{const im=matImg(id);if(im)X.drawImage(im,x,y,tw,th);else{const [c1,c2]=MAT_TINT[id];const g=X.createLinearGradient(x,y,x+tw,y+th);g.addColorStop(0,c1);g.addColorStop(1,c2);X.fillStyle=g;X.fillRect(x,y,tw,th);X.fillStyle='#ecece6';X.fillRect(x+10,y+10,88,88);}}
    if(lock){if(A.thumb_locked)X.drawImage(A.thumb_locked,x,y,tw,th);else{X.fillStyle='rgba(10,10,12,.66)';X.fillRect(x,y,tw,th);}}
    if(save.mat===id){if(A.thumb_select)X.drawImage(A.thumb_select,x-4,y-4,tw+8,th+8);else{X.strokeStyle='#b08c4c';X.lineWidth=3;X.strokeRect(x-3,y-3,tw+6,th+6);X.lineWidth=1;}}
    else if(!lock&&inB(b)){X.strokeStyle='rgba(244,238,224,.6)';X.strokeRect(x-2.5,y-2.5,tw+5,th+5);}
    txt(name,x,y+th+18,'13px PM, monospace',lock?'#6d675c':'#F4EEE0');txt(lock?'RANK '+need:save.mat===id?'IN USE':'',x+tw,y+th+18,'12px PM, monospace',lock?'#8a8474':'#b08c4c','right');});
  const bh=touchUI?Math.max(40,minTap()):40,bw=touchUI?Math.max(150,minTap()*2.5):150;
  btn('back',Math.round(W/2-bw/2),SHEET.y+SHEET.h-bh-16,bw,bh,'BACK');}
function drawResults(){buttons=[];frames=[];drawMat(save.mat);drawSheet();
  const r=save.daily[resultsSet];txt('DAILY SET',W/2,SHEET.y+58,'40px AB','#F4EEE0','center');
  const bh=touchUI?Math.max(40,minTap()):40,bw=touchUI?Math.max(150,minTap()*2.5):150,by=SHEET.y+SHEET.h-bh-16,bx=Math.round(W/2-bw/2);
  if(!r){txt('No results yet.',W/2,SHEET.y+148,MONO,'#bdb6a4','center');btn('menu',bx,by,bw,bh,'MENU');return;}
  wrapText(r.set+'   /   same three puzzles for everyone today','14px PM, monospace',SHEET.w-40).forEach((l,i)=>txt(l,W/2,SHEET.y+90+i*18,'14px PM, monospace','#bdb6a4','center'));
  if(portrait){
    r.puzzles.forEach((p,k)=>{const y=SHEET.y+140+k*150,s=Math.floor(p.timeMs/1000);
      X.fillStyle='rgba(244,238,224,.08)';X.fillRect(SHEET.x+24,y-28,SHEET.w-48,136);
      txt((p.i+1)+'  '+DAILY_TIER[p.i],SHEET.x+40,y,'20px PM, monospace','#F4EEE0');
      txt(p.solved?(p.moves<=p.par?'PERFECT':'SOLVED'):'SKIPPED',SHEET.x+40,y+32,'18px PM, monospace',p.solved?(p.moves<=p.par?'#7fc4ea':'#F4EEE0'):'#a0998a');
      txt(p.solved?p.moves+' / '+p.par:'-  / '+p.par,SHEET.x+40,y+60,'16px PM, monospace','#F4EEE0');
      txt(Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),SHEET.x+200,y+60,'16px PM, monospace','#F4EEE0');
      txt(String(p.score),SHEET.x+SHEET.w-40,y+32,'22px PM, monospace','#FFE800','right');});
    txt('TOTAL  '+r.total,W/2,SHEET.y+140+3*150+8,'26px AB','#FFE800','center');
    let fy=SHEET.y+140+3*150+40;['Score per puzzle: 1000 x min(1, par / moves) + time bonus of 1 per second under 5:00. Skipped puzzles score 0.','CHECK '+r.checksum+'   V'+r.version,'A new set arrives at local midnight.'].forEach((l,i)=>{wrapText(l,'12px PM, monospace',SHEET.w-40).forEach(row=>{txt(row,W/2,fy,'12px PM, monospace',i===2?'#bdb6a4':'#8a8474','center');fy+=16;});});
  }else{
    const cx=[300,380,520,680,800,980];['#','TIER','RESULT','MOVES / PAR','TIME','SCORE'].forEach((h,i)=>txt(h,cx[i],210,'12px PM, monospace','#8a8474',i===5?'right':'left'));
    X.fillStyle='rgba(244,238,224,.18)';X.fillRect(300,222,680,1);
    r.puzzles.forEach((p,k)=>{const y=268+k*56,s=Math.floor(p.timeMs/1000);
      txt(String(p.i+1),cx[0],y,'18px PM, monospace','#F4EEE0');txt(DAILY_TIER[p.i],cx[1],y,'18px PM, monospace','#F4EEE0');
      txt(p.solved?(p.moves<=p.par?'PERFECT':'SOLVED'):'SKIPPED',cx[2],y,'18px PM, monospace',p.solved?(p.moves<=p.par?'#7fc4ea':'#F4EEE0'):'#a0998a');
      txt(p.solved?p.moves+' / '+p.par:'-  / '+p.par,cx[3],y,'18px PM, monospace','#F4EEE0');txt(Math.floor(s/60)+':'+String(s%60).padStart(2,'0'),cx[4],y,'18px PM, monospace','#F4EEE0');
      txt(String(p.score),cx[5],y,'18px PM, monospace','#FFE800','right');X.fillStyle='rgba(244,238,224,.08)';X.fillRect(300,y+20,680,1);});
    txt('TOTAL',cx[0],470,'22px AB','#F4EEE0');txt(String(r.total),cx[5],470,'30px AB','#FFE800','right');
    txt('Score per puzzle: 1000 x min(1, par / moves) + time bonus of 1 per second under 5:00. Skipped puzzles score 0.',W/2,520,'12px PM, monospace','#8a8474','center');
    txt('CHECK '+r.checksum+'   V'+r.version,W/2,544,'12px PM, monospace','#6d675c','center');
    txt('A new set arrives at local midnight.',W/2,574,'13px PM, monospace','#bdb6a4','center');
  }
  btn('menu',bx,by,bw,bh,'MENU');}

// ---------- play
function outline(m,G,S,x0,y0){X.beginPath();for(let i=0;i<G*G;i++)if(m[i]){const cx=i%G,cy=Math.floor(i/G),x=x0+cx*S,y=y0+cy*S;
    if(cy===0||!m[i-G]){X.moveTo(x,y);X.lineTo(x+S,y);}if(cy===G-1||!m[i+G]){X.moveTo(x,y+S);X.lineTo(x+S,y+S);}
    if(cx===0||!m[i-1]){X.moveTo(x,y);X.lineTo(x,y+S);}if(cx===G-1||!m[i+1]){X.moveTo(x,y+S);X.lineTo(x+S,y+S);}}X.stroke();}
function drawInset(){const{x,y,w,h}=INSET;if(w<8||h<8)return;panel('inset',x,y,w,h);
  X.fillStyle='rgba(16,16,17,.82)';X.fillRect(x,y,w,h);X.strokeStyle='rgba(244,238,224,.3)';X.strokeRect(x+.5,y+.5,w-1,h-1);
  txt('IN HAND',x+w/2,y+18,'10px PM, monospace','#cfc8b6','center');
  const bx=x+8,by=y+28,bs=Math.min(w-16,h-36);
  if(sel<0||solved){txt('NONE',bx+bs/2,by+bs/2+4,'10px PM, monospace','#6d675c','center');return;}
  const p=puz.layers[sel],o=ocells(p),cs=Math.floor(Math.min(14,(bs-12)/Math.max(o.w,o.h))),ox=Math.round(bx+(bs-o.w*cs)/2),oy=Math.round(by+(bs-o.h*cs)/2);
  X.fillStyle='#ecebe4';X.fillRect(bx,by,bs,bs);
  o.list.forEach(([cx,cy])=>{X.fillStyle=COL[p.col];X.fillRect(ox+cx*cs,oy+cy*cs,cs,cs);if(A.cell_tile){X.save();X.globalCompositeOperation='multiply';X.drawImage(A.cell_tile,ox+cx*cs,oy+cy*cs,cs,cs);X.restore();}});
  X.strokeStyle='rgba(20,19,18,.55)';X.lineWidth=1;o.list.forEach(([cx,cy])=>X.strokeRect(ox+cx*cs+.5,oy+cy*cs+.5,cs-1,cs-1));}
function drawDock(held,peeking){if(!DOCK.on)return;
  const items=[['rot','ROTATE'],['flip','FLIP'],['undo','UNDO'],['reset','RESET'],['peek','PEEK']];
  if(canFS())items.push(['fs',fsOn()?'EXIT':'FULL']);
  curF='dock';panel('dock',DOCK.x,DOCK.y,DOCK.w,DOCK.h);
  drawSymbolTools(DOCK.x,DOCK.y,DOCK.w,DOCK.h,items,held,peeking);}
function drawTab(i,x,y,tabW,tabH,lift){const p=puz.layers[i],b=addB({id:'tab'+i,x,y,w:tabW,h:tabH}),im=A['tab_'+p.col];
  X.save();X.globalAlpha=i===sel?1:.55;if(im)X.drawImage(im,x,y+(lift?-6:0),tabW,tabH);else{X.fillStyle=COL[p.col];X.fillRect(x,y,tabW,tabH);}X.restore();
  if(i===sel){X.strokeStyle='#F4EEE0';X.lineWidth=2;X.strokeRect(x+1,y+1,tabW-2,tabH-2);X.lineWidth=1;}}
function drawTabs(ty,tabW,tabH,dx){puz.layers.forEach((p,i)=>drawTab(i,RC.x0+i*dx,ty,tabW,tabH,i===sel));}
function drawTabsAt(x0,y0,tabW,tabH){puz.layers.forEach((p,i)=>drawTab(i,x0+Math.floor(i%2)*(tabW+12),y0+Math.floor(i/2)*(tabH+10),tabW,tabH,false));}
function drawPlay(t){buttons=[];frames=[];pats();drawMat(save.mat);
  const G=puz.G,S=cellS();curF='glass';panel('board',BED.x,BED.y,BED.s,BED.s);
  X.strokeStyle='rgba(34,30,32,.10)';for(let i=0;i<=G;i++){X.beginPath();X.moveTo(BED.x+i*S,BED.y);X.lineTo(BED.x+i*S,BED.y+BED.s);X.stroke();X.beginPath();X.moveTo(BED.x,BED.y+i*S);X.lineTo(BED.x+BED.s,BED.y+i*S);X.stroke();}
  X.strokeStyle='rgba(34,30,32,.45)';[[BED.x,BED.y],[BED.x+BED.s,BED.y],[BED.x,BED.y+BED.s],[BED.x+BED.s,BED.y+BED.s]].forEach(([x,y])=>{X.beginPath();X.moveTo(x-10,y);X.lineTo(x+10,y);X.moveTo(x,y-10);X.lineTo(x,y+10);X.stroke();});
  const held=sel>=0&&!solved,peeking=peek&&held,visLift=(drag&&liftY&&held&&!peeking)?liftY:0;
  drawStack(puz.layers,G,BED.x,BED.y,BED.s,false,i=>!held?1:peeking?(i===sel?0:1):(i===sel?(visLift?0:1):.25));
  if(held&&!peeking){const m=mask(puz.layers[sel],G),oy=BED.y-visLift;
    if(visLift)gelLayer(m,G,puz.layers[sel].col,S,BED.x,oy,1);
    X.lineJoin='miter';X.strokeStyle='rgba(16,16,17,.85)';X.lineWidth=5;outline(m,G,S,BED.x,oy);X.strokeStyle='#F4EEE0';X.lineWidth=2;outline(m,G,S,BED.x,oy);X.lineWidth=1;}
  if(peeking){const p=puz.layers[sel],o=ocells(p);X.strokeStyle=COL[p.col];X.lineWidth=2;X.setLineDash([6,6]);X.strokeRect(BED.x+p.ox*S+1,BED.y+p.oy*S+1,o.w*S-2,o.h*S-2);X.setLineDash([]);X.lineWidth=1;}
  if(!solved){const hc=bedCell();if(hc&&!drag){const hi=layerAt(hc);if(hi>=0&&hi!==sel){const q=puz.layers[hi];X.strokeStyle=COL[q.col]==='#221E20'?'#666':COL[q.col];X.globalAlpha=.7;X.lineWidth=2;outline(mask(q,G),G,S,BED.x,BED.y);X.globalAlpha=1;X.lineWidth=1;}}
    const hintRoom=BED.y+BED.s+36< (DOCK.on?DOCK.y-4:FR.glass.y+FR.glass.h+8);
    if(save.solved===0&&moves<3&&hintRoom){const hx=FR.glass.x+PAD,hw=FR.glass.w-2*PAD,hy=BED.y+BED.s+14;panel('hint',hx,hy,hw,36);X.fillStyle='rgba(20,19,18,.84)';X.fillRect(hx,hy,hw,36);
      txt(touchUI?'MATCH THE TARGET. TAP A GEL TO HOLD IT, DRAG TO SLIDE IT.':'MATCH THE TARGET. CLICK A GEL TO HOLD IT, DRAG TO SLIDE IT.',FR.glass.x+FR.glass.w/2,hy+15,'12px PM, monospace','#F4EEE0','center');
      txt('ROTATE AND FLIP TURN THE GEL IN HAND. THE OTHERS DIM WHILE YOU HOLD IT.',FR.glass.x+FR.glass.w/2,hy+30,'12px PM, monospace','#F4EEE0','center');}}
  const ri=rankInfo(save.xp),elapsed=solved?elMs/1000:(performance.now()-t0)/1000,mm=Math.floor(elapsed/60),ss=Math.floor(elapsed%60);
  const status=mode==='daily'?`DAILY SET  ${todayStr()}  ${DAILY_TIER[dIdx]}`:`ENDLESS  LEVEL ${puz.level}  STREAK ${save.streak}  RANK ${ri.rank}`;
  if(portrait){txt(status,FR.glass.x+PAD+8,FR.glass.y-10,'12px PM, monospace','#cfc8b6');txt(`${mm}:${String(ss).padStart(2,'0')}`,FR.glass.x+FR.glass.w-PAD-8,FR.glass.y-10,'12px PM, monospace','#cfc8b6','right');}
  else{txt(status,FR.glass.x+PAD+8,FR.glass.y+PAD+20,'13px PM, monospace','#4a4640');txt(`${mm}:${String(ss).padStart(2,'0')}`,FR.glass.x+FR.glass.w-PAD-8,FR.glass.y+PAD+20,'13px PM, monospace','#4a4640','right');}
  curF='right';
  const LW=Math.round(220*.65),LH=Math.round(60*.65);
  const labX=portrait?RC.x0:RC.x0,labY=portrait?16:RC.y0;
  if(A.job_label){panel('job_label',labX,labY,LW,LH);X.drawImage(A.job_label,labX,labY,LW,LH);txt(mode==='daily'?'DAILY  '+(dIdx+1)+' / 3':'LEVEL '+puz.level,labX+LW/2,labY+28,'13px PM, monospace','#221E20','center');}
  const mw=touchUI?Math.max(96,minTap()+20):96,mh=touchUI?Math.max(34,minTap()):34;
  if(portrait){btn('menu',RC.x1-mw,16,mw,mh,'MENU');btn('skip',RC.x1-mw-12-mw,16,mw,mh,'SKIP');}
  else{btn('menu',RC.x1-mw,RC.y0+2,mw,mh,'MENU');btn('skip',RC.x1-mw-12-mw,RC.y0+2,mw,mh,'SKIP');}
  {const k=(t-pzT)/320,dx=k<1?Math.sin(Math.PI*k)*6:0,sx=CARD.x-30*CS,sy=CARD.y-30*CS;panel('paper_stack',sx,sy,500*CS,560*CS);if(A.paper_stack)X.drawImage(A.paper_stack,sx+dx,sy,500*CS,560*CS);}
  if(A.proof_card)X.drawImage(A.proof_card,CARD.x,CARD.y,CARD.w,CARD.h);else{X.fillStyle=PAPER;X.fillRect(CARD.x,CARD.y,CARD.w,CARD.h);}
  drawStack(puz.sol,G,TGT.x,TGT.y,TGT.s);
  if(A.tape)X.drawImage(A.tape,CARD.x+112*CS/0.8,CARD.y-16*CS/0.8,A.tape.width*CS,A.tape.height*CS);
  const pid=mode==='daily'?'D'+(dIdx+1)+' '+DAILY_TIER[dIdx]:'L'+puz.level+'-'+String(puz.seed%10000).padStart(4,'0'),vy=CARD.y+CARD.h-16;
  const fCard=portrait?'11px PM, monospace':'13px PM, monospace';
  txt(pid,CARD.x+32*CS/0.8,vy,fCard,'#221E20');txt(String(puz.par),CARD.x+132*CS/0.8,vy,fCard,'#221E20');txt(String(moves),CARD.x+232*CS/0.8,vy,fCard,moves>puz.par?'#c0392b':'#221E20');
  if(stamp){const k=Math.min(1,(t-stamp.t)/180),sc=(1.3-.3*k)*CS;X.save();X.translate(CARD.x+CARD.w/2,CARD.y+CARD.h*.48);X.rotate(-.18);X.scale(sc,sc);X.globalAlpha=Math.min(1,k*1.4)*.92;
    const im=A[stamp.img];if(im)X.drawImage(im,-im.width/2,-im.height/2);else{X.strokeStyle='#c0392b';X.lineWidth=6;X.strokeRect(-170,-60,340,120);txt(stamp.img.replace('stamp_','').toUpperCase(),0,18,'56px AB','#c0392b','center');}X.restore();}
  const tabH=touchUI?Math.max(40,Math.min(64,minTap())):40;
  if(portrait){const tx=Math.round(CARD.x+CARD.w+14),tw=Math.min(160,Math.floor((W-32-tx-12)/2));drawTabsAt(tx,CARD.y+8,tw,tabH);}
  else if(DOCK.on){const ty=CARD.y+CARD.h+10;drawTabs(ty,96,tabH,102);}
  else{const toolH=touchUI?toolLabelH()+toolTap():48,ty=RC.y1-toolH-tabH-8;drawTabs(ty,96,tabH,102);}
  if(!DOCK.on){
    if(touchUI){const toolH=toolLabelH()+toolTap(),oy=RC.y1-toolH;
      drawSymbolTools(RC.x0,oy,RC.x1-RC.x0,toolH,[['rot','ROTATE'],['flip','FLIP'],['undo','UNDO'],['reset','RESET'],['peek','PEEK']],held,peeking);}
    else{const toolH=48,gap=8,items=[['rot','icon_rotate','ROTATE'],['flip','icon_flip','FLIP'],['undo','icon_undo','UNDO'],['reset','icon_reset','RESET']],n=items.length,bw=64,oy=RC.y1-toolH,peekW=104;
      items.forEach(([id,ic,l],i)=>{const x=RC.x0+i*(bw+gap),y=oy,b=addB({id,x,y,w:bw,h:toolH});const hv=inB(b),dim=(id==='rot'||id==='flip')&&!held;
        X.save();X.globalAlpha=dim?.4:1;X.fillStyle=(hv&&!dim)?'rgba(255,232,0,.16)':'rgba(244,238,224,.06)';X.fillRect(x,y,bw,toolH);
        X.strokeStyle=(hv&&!dim)?'#FFE800':'rgba(244,238,224,.25)';X.strokeRect(x+.5,y+.5,bw-1,toolH-1);
        const iw=Math.min(32,bw-16,toolH-22);if(ic&&A[ic]){X.filter='invert(0.92)';X.drawImage(A[ic],x+(bw-iw)/2,y+6,iw,iw);X.filter='none';}
        txt(l,x+bw/2,y+toolH-8,'10px PM, monospace','#cfc8b6','center');X.restore();});
      const pb=addB({id:'peek',x:RC.x0+n*(bw+gap),y:oy,w:peekW,h:toolH});const ph=(inB(pb)&&held)||peeking;
      X.save();X.globalAlpha=held?1:.4;X.fillStyle=ph?'rgba(255,72,176,.18)':'rgba(244,238,224,.06)';X.fillRect(pb.x,pb.y,pb.w,pb.h);X.strokeStyle=ph?'#FF48B0':'rgba(244,238,224,.25)';X.strokeRect(pb.x+.5,pb.y+.5,pb.w-1,pb.h-1);
      txt('HOLD',pb.x+pb.w/2,pb.y+toolH/2-4,'11px PM, monospace','#e8e2d2','center');txt('TO PEEK',pb.x+pb.w/2,pb.y+toolH/2+12,'11px PM, monospace','#e8e2d2','center');X.restore();}
    drawInset();}
  else{if(!portrait)drawInset();drawDock(held,peeking);}
  if(solved&&A.lightbox_glow){const k=(t-solvedAt)/600;if(k<1){X.save();X.globalCompositeOperation='screen';X.globalAlpha=Math.sin(Math.PI*k);X.drawImage(A.lightbox_glow,FR.glass.x,FR.glass.y,FR.glass.w,FR.glass.h);X.restore();}}
  {const k=(t-crumpleT)/500;if(k>=0&&k<1&&A.reprint_crumple){const e=k*k;X.save();X.translate((portrait?500:980)+(1300-(portrait?500:980))*e,(portrait?900:330)+( (portrait?1400:760)-(portrait?900:330))*e-Math.sin(Math.PI*k)*90);X.rotate(e*200*Math.PI/180);X.drawImage(A.reprint_crumple,-80,-75);X.restore();}}
  if(solved&&t-solvedAt>700){const spw=Math.min(540,FR.glass.w-40),sph=256,sp={x:FR.glass.x+Math.round((FR.glass.w-spw)/2),y:FR.glass.y+Math.round((FR.glass.h-sph)/2),w:spw,h:sph};curF='glass';frames=frames.filter(f=>f.id!=='board');panel('solved',sp.x,sp.y,sp.w,sp.h);
    X.fillStyle='rgba(16,18,17,.9)';X.fillRect(sp.x,sp.y,sp.w,sp.h);X.strokeStyle='rgba(244,238,224,.18)';X.strokeRect(sp.x+.5,sp.y+.5,sp.w-1,sp.h-1);
    txt(moves<=puz.par?'PERFECT':'SOLVED',sp.x+sp.w/2,sp.y+58,'34px AB','#F4EEE0','center');
    txt(`MOVES ${moves}   PAR ${puz.par}   TIME ${mm}:${String(ss).padStart(2,'0')}`,sp.x+sp.w/2,sp.y+90,MONO,'#cfc8b6','center');
    if(lastXP){const r=rankInfo(save.xp);txt(`+${lastXP.gain} XP`+(lastXP.r1>lastXP.r0?`   RANK ${lastXP.r1}`:`   RANK ${r.rank}`),sp.x+sp.w/2,sp.y+120,'13px PM, monospace','#FFE800','center');drawXP(sp.x+Math.round((sp.w-400)/2),sp.y+130,r.into/r.need);}
    const last=mode==='daily'&&!save.dprog,nbw=touchUI?Math.max(160,minTap()*2.8):160,nbh=touchUI?Math.max(46,minTap()):46,gap=20,pair=nbw*2+gap,nx=sp.x+Math.round((sp.w-pair)/2);
    curF='solved';btn('next',nx,sp.y+182,nbw,nbh,mode==='daily'?(last?'RESULTS':'NEXT'):'NEXT LEVEL');btn('menu',nx+nbw+gap,sp.y+182,nbw,nbh,'MENU');}
  drawToast(t);}

// ---------- input
function isTouchPtr(e){return e.pointerType==='touch'||e.pointerType==='pen';}
function fingerLift(){return Math.round(16/Math.max(0.25,cssS));}
function mp(e){const r=C.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height};}
function bedCell(){if(!puz)return null;const S=cellS();const x=Math.floor((mouse.x-BED.x)/S),y=Math.floor((mouse.y-BED.y)/S);return(x>=0&&y>=0&&x<puz.G&&y<puz.G)?{x,y}:null;}
function layerAt(c){const G=puz.G,order=sel>=0?[sel,...puz.layers.map((_,i)=>i).filter(i=>i!==sel)]:puz.layers.map((_,i)=>i).reverse();
  for(const i of order)if(mask(puz.layers[i],G)[c.y*G+c.x])return i;return-1;}
function setVol(id){const b=buttons.find(q=>q.id==='vol_'+id);if(!b)return;const tw=b.tw||150,pad=b.pad||6;const v=Math.round(Math.max(0,Math.min(100,(mouse.x-(b.x+pad))/tw*100)));save[id]=v;applyVol();}
function rightPlace(i){return eq(mask(puz.layers[i],puz.G),mask(puz.sol[i],puz.G));}
function act(fn){const p=puz.layers[sel];if(!p)return;const s=snap();fn(p,puz.G);fn===doRot?sfx.rot():sfx.flip();commit(s);}
function undo(){const s=hist.pop();if(s){s.forEach((q,i)=>Object.assign(puz.layers[i],q));moves=Math.max(0,moves-1);sfx.click();storeCur();}}
function applyLiftMove(){if(!drag||!puz||solved)return;const c=bedCell();if(!c)return;const p=puz.layers[sel],o=ocells(p);
  const nx=Math.max(0,Math.min(puz.G-o.w,drag.px+c.x-drag.cx)),ny=Math.max(0,Math.min(puz.G-o.h,drag.py+c.y-drag.cy));
  if(nx!==p.ox||ny!==p.oy){p.ox=nx;p.oy=ny;sfx.slide();}}
function audioUnlock(){audioInit();}
function handleDown(e){if(ptrId!==null&&e.pointerId!==ptrId)return;ptrId=e.pointerId;
  if(isTouchPtr(e)){usingTouch=true;touchUI=true;}
  audioUnlock();mouse=mp(e);liftY=0;
  if(scene==='title'){if(showHelp){showHelp=false;sfx.click();return;}const b=buttons.find(inB);if(!b)return;
    if(confirmReset){if(b.id==='reset_yes'){resetProgress();confirmReset=false;sfx.stamp();}else if(b.id==='reset_cancel'){confirmReset=false;sfx.click();}return;}
    if(b.id==='reset_progress'){confirmReset=true;sfx.click();return;}
    if(b.id.startsWith('vol_')){sliderDrag=b.id.slice(4);setVol(sliderDrag);return;}
    if(b.id.startsWith('mute_')){const k=b.id.slice(5)+'Mute';save[k]=!save[k];applyVol();persist();sfx.click();return;}
    if(b.id==='fs'){toggleFS();sfx.click();return;}
    sfx.click();if(b.id==='help')showHelp=true;else if(b.id==='mats')scene='mats';else if(b.id==='endless')startEndless();else if(b.id==='daily')startDaily();return;}
  if(scene==='mats'){const b=buttons.find(inB);if(!b)return;if(b.id==='back'){sfx.click();scene='title';return;}
    const m=MATS.find(q=>'mat_'+q[0]===b.id);if(m&&rankInfo(save.xp).rank>=m[2]){save.mat=m[0];persist();sfx.click();}return;}
  if(scene==='results'){const b=buttons.find(inB);if(b&&b.id==='menu'){sfx.click();scene='title';}return;}
  const b=buttons.find(inB);
  if(b){if(b.id==='menu'){sfx.click();storeCur();scene='title';return;}
    if(b.id==='skip'){doSkip();return;}
    if(b.id==='next'){sfx.click();nextAfter();return;}
    if(b.id==='fs'){toggleFS();sfx.click();return;}
    if(b.id==='music'){save.musicMute=!save.musicMute;applyVol();persist();sfx.click();return;}
    if(solved)return;
    if(b.id.startsWith('tab')){sel=+b.id.slice(3);sfx.pick(puz.layers[sel].col);return;}
    if(b.id==='rot'){if(sel>=0)act(doRot);return;}
    if(b.id==='flip'){if(sel>=0)act(doFlip);return;}
    if(b.id==='undo'){undo();return;}
    if(b.id==='reset'){const s=snap();const fresh=generate(puz.seed,puz.level);fresh.layers.forEach((q,i)=>Object.assign(puz.layers[i],{rot:q.rot,flip:q.flip,ox:q.ox,oy:q.oy}));sfx.click();commit(s);return;}
    if(b.id==='peek'){if(sel>=0)peek=true;return;}}
  if(solved)return;
  const c=bedCell();if(!c)return;const i=layerAt(c);if(i<0){if(sel>=0){sel=-1;sfx.click();}return;}
  if(e.button===2){sel=i;act(doRot);return;}
  if(i!==sel)sfx.pick(puz.layers[i].col);sel=i;const p=puz.layers[i];drag={cx:c.x,cy:c.y,px:p.ox,py:p.oy,snap:snap()};
  if(isTouchPtr(e))liftY=fingerLift();}
function handleMove(e){if(ptrId!==null&&e.pointerId!==ptrId)return;mouse=mp(e);if(sliderDrag){setVol(sliderDrag);return;}
  if(scene==='play'&&drag&&!solved)applyLiftMove();}
function handleUp(e){if(ptrId!==null&&e.pointerId!==ptrId)return;ptrId=null;peek=false;
  if(sliderDrag){sliderDrag=null;persist();sfx.click();}
  if(drag&&puz){const p=puz.layers[sel];if(p&&(p.ox!==drag.px||p.oy!==drag.py)){sfx.snap(rightPlace(sel));commit(drag.snap);}drag=null;}
  liftY=0;if(e&&isTouchPtr(e))mouse={x:-1,y:-1};}
C.addEventListener('contextmenu',e=>e.preventDefault());
C.addEventListener('pointerdown',e=>{e.preventDefault();try{C.setPointerCapture(e.pointerId);}catch(err){}handleDown(e);},{passive:false});
C.addEventListener('pointermove',e=>{if(drag||sliderDrag||ptrId!==null)e.preventDefault();handleMove(e);},{passive:false});
C.addEventListener('pointerup',e=>{e.preventDefault();handleUp(e);},{passive:false});
C.addEventListener('pointercancel',e=>{handleUp(e);},{passive:false});
C.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
C.addEventListener('touchmove',e=>e.preventDefault(),{passive:false});
addEventListener('pointerdown',audioUnlock,{passive:true});
addEventListener('touchend',audioUnlock,{passive:true});
document.addEventListener('gesturestart',e=>e.preventDefault());
document.addEventListener('touchmove',e=>{if(e.touches&&e.touches.length>1)e.preventDefault();},{passive:false});
addEventListener('keydown',e=>{if(scene==='title'&&confirmReset&&e.key==='Escape'){confirmReset=false;return;}if(scene!=='play'||solved)return;const k=e.key.toLowerCase();
  if(k==='r'&&sel>=0)act(doRot);else if(k==='f'&&sel>=0)act(doFlip);else if(k==='z')undo();
  else if(k==='escape'){sel=-1;}
  else if('1234'.includes(k)&&k!==''&&+k<=puz.layers.length){sel=+k-1;sfx.pick(puz.layers[sel].col);}else if(k===' '&&sel>=0){peek=true;e.preventDefault();}});
addEventListener('keyup',e=>{if(e.key===' ')peek=false;});
addEventListener('beforeunload',()=>{if(scene==='play')storeCur();});
function frame(t){X.clearRect(0,0,W,H);if(scene==='title')drawTitle(t);else if(scene==='mats')drawMats();else if(scene==='results')drawResults();else drawPlay(t);meter();requestAnimationFrame(frame);}
document.fonts&&document.fonts.load('20px AB');document.fonts&&document.fonts.load('14px PM');
fit();
requestAnimationFrame(frame);
window.__mr={get puz(){return puz},get sel(){return sel},get scene(){return scene},get save(){return save},get W(){return W},get H(){return H},get portrait(){return portrait},get touchUI(){return touchUI},get cssS(){return cssS},get liftY(){return liftY},get mouse(){return {...mouse}},get drag(){return drag?{...drag}:null},minTap,generate,code,mask,eq,parOf,ocells,rules,scorePuzzle,buildDailyResult,checksumOf,rankInfo,audio:AU,music,startEndless,startDaily,layout:()=>({buttons:buttons.map(b=>({...b})),frames:frames.map(f=>({...f})),FR:{glass:{...FR.glass},right:{...FR.right},mat:{...FR.mat},title:{...FR.title}},PAD,BED:{...BED},CARD:{...CARD},TGT:{...TGT},DOCK:{...DOCK},INSET:{...INSET},SHEET:{...SHEET}}),get confirmReset(){return confirmReset}};
