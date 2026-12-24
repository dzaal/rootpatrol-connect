/* Built by wordpress/tools/build-orbit.cjs from the RootPatrol panel. Do not edit. */
(function(){'use strict';
// The settings are printed with the main script, after this one: read when needed
const cfg=()=>window.RootPatrolConnect||{};
const FLOOR={"nl":"Uw website","de":"Ihre Website","fr":"Votre site web","es":"Su sitio web","it":"Il tuo sito web","tr":"Web siteniz"};
const vtI18n={get language(){return cfg().locale||'en';},
  text(s){const t=cfg().strings?.[s]||s;return s==='Your website'&&t===s?FLOOR[this.language.slice(0,2).toLowerCase()]||s:t;},
  format(s,v){return this.text(s).replace(/\{(\w+)\}/g,(m,k)=>Object.hasOwn(v,k)?String(v[k]):m);}};
const vtEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const rpbNum=n=>Number(n||0).toLocaleString(vtI18n.language);
const RPB={};let rpbShotUrl='',facts=new Map();
// Kind: [name, colour, allowed in, direction it comes from in degrees: 0 east, 90 south, 180 west, 270 north]
const RPB_ORB={visitors:['Visitors','#007fff',1,270],ai_search:['AI search engines','#14532d',1,196],search:['Search engines','#15803d',1,178],seo:['SEO & marketing','#4d7c0f',1,142],
  social:['Social previews','#0f766e',1,124],ai_user:['AI assistants','#10b981',1,160],service:['Services & monitors','#65a30d',1,106],ai_training:['AI training','#4ade80',1,88],
  password_guessers:['Password guessers','#172554',0,4],tool:['Attack & scan tools','#1e40af',0,22],headless:['Headless browsers','#2563eb',0,44],imitation:['Browser imitation','#0369a1',0,58],
  library:['HTTP libraries','#0ea5e9',0,-12],empty:['Empty user agent','#60a5fa',0,34],other:['Other bots','#6366f1',0,14]};
// Distances in CSS pixels of the unzoomed picture, times in seconds, speeds in pixels per second
const RPB_ORB_CFG={
  height:360,heightSmall:290,small:440,           // height of the picture; the lower one below this width
  outer:{maxRx:360,side:60,sideShare:.13,top:44}, // room outside the outer perimeter
  inner:.8,                                       // inner perimeter as a share of the outer one
  camera:{disk:30,distance:45},                   // a disk of 30 metres seen from 45 metres off its centre: figures at the front are twice as large as at the back
  ring:'#d3dbe4',shadow:'#0b2d4f',
  floor:{fill:'#eceff3',color:'#000',line:.8,at:.93,arc:200,gap:.2,most:.36,sharp:3}, // the words on the floor: baseline and largest size as a share of the inner perimeter, arc in degrees
  monitor:{w:84,low:17,high:72,thick:5,angle:70},  // the website: size, from low to high above its foot, degrees between the monitor and the ground
  figure:{radius:10,scale:.92,minScale:.5,gap:1.12,fill:.62,lift:.8}, // size of a figure; it shrinks to minScale in a crowd
  spread:.26,anywhere:.14,far:2.2,site:56,        // spread around the direction (radians), share of bad bots from anywhere, start at 2.2 × the outer radius, room of the website
  // The rebound starts at the incoming speed and stops after rebound seconds (easeOutQuad): distance = speed × rebound / 2 = 30–40 px
  bad:{speed:[200,266],rebound:.3,perSecond:4.5,minGap:.09,wait:[0,.35],max:200},
  arc:{length:46,width:7,seconds:.75,color:'#1e3a8a'},
  good:{speed:[90,150],dwell:[10,60],fill:8,gap:[.07,1.2],retire:[.12,.5],wait:[0,.5]},
  // Steering: how far a walker looks ahead, how much it winds by itself, how those who stay give way; touch 1 = the rims meet
  crowd:{space:1.9,look:80,sway:.32,wave:5,foresee:.25,turn:7,calm:4,separation:110,aside:34,cohesion:3,spring:.8,edge:60,maxSpeed:24,hurry:75,touch:1.06,shove:260},
  drift:{size:[3,8],period:[9,19]},
  turn:{stop:1.2,max:7,key:.35,low:.12,high:1.45,tilt:.006},// low, high: how far it tilts, radians; tilt: per pixel; a release lets the scene turn on and slow down to nothing (easeOutQuad) in stop seconds
  zoom:{max:6,wheel:.0016,ease:13,click:5}};
// The perimeters are circles on the ground, seen in perspective. Ground: 0,0 is the website, y points to the viewer of the first
// picture, 1 unit = 1 pixel at the centre. Such a circle is an ellipse on the screen whose centre lies below that of the disk
function rpbOrbGeometry(W){
  const C=RPB_ORB_CFG,o=C.outer,H=W<C.small?C.heightSmall:C.height,rx=Math.max(70,Math.min(o.maxRx,W/2-Math.max(o.side,W*o.sideShare))),ry=Math.min(H/2-o.top,rx*1.2);
  const q=C.camera.disk/2/C.camera.distance,k=ry*(1-q*q)/q,sky=H/2-ry/q,R=rx*Math.sqrt(1-q*q),D=R/q,ri=R*C.inner;
  const ring=share=>{const p=q*share,n=1-p*p;return {y:sky+k/n,rx:R*share/Math.sqrt(n),ry:k*p/n};},i=ring(C.inner);
  const far=1/(1-(q*C.inner)**2);
  return {W,H,cx:W/2,cy:sky+k,rx,ry,oy:H/2,ix:i.rx,iy:i.ry,icy:i.y,ring,R,D,ri,site:Math.min(C.site,ri*.42),far:R*C.far,sky,k,front:(H-sky)/k,crowd:far*far*(1+(q*C.inner)**2/4)};
}
// How the scene is seen: turned by angle a around the website and tilted by t around the horizontal axis through it (0 = the first
// picture, a quarter turn = straight from above). The disk stays in the middle and, seen from above, becomes small enough for the picture
function rpbOrbEye(G,a=0,t=0){
  const e={c:Math.cos(a),s:Math.sin(a),ct:Math.cos(t),st:Math.sin(t),fit:1,x:0,y:0},k=e.k=G.k*(1-Math.max(0,Math.sin(t))),at=y=>{const z=G.D/(G.D-y*e.ct);return G.sky+(k+y*e.st)*z;},top=at(-G.R),end=at(G.R);
  e.fit=Math.min(1,(G.H-28)/(end-top));e.y=G.oy-e.fit*(top+end)/2;e.x=G.cx*(1-e.fit);
  e.flat=e.st+k/G.D*e.ct;e.up=Math.max(0,e.ct-k/G.D*e.st);return e;
}
// A point of the ground on the screen, h above it: [x, y, size]
function rpbOrbProject(G,x,y,e,h=0){
  const Y=x*e.s+y*e.c,z=G.D/Math.max(G.D*.1,G.D-Y*e.ct-h*e.st);return [e.x+e.fit*(G.cx+(x*e.c-y*e.s)*z),e.y+e.fit*(G.sky+(e.k-h*e.ct+Y*e.st)*z),z*e.fit];
}
// How many figures fit inside the inner perimeter, and how large they are when n of them are there
function rpbOrbRoom(G,n){
  const f=RPB_ORB_CFG.figure,area=(Math.PI*G.ix*G.iy-90*76)*f.fill/G.crowd,cell=2*f.radius*f.gap;
  return {max:Math.max(1,Math.floor(area/(cell*f.minScale)**2)),scale:Math.max(f.minScale,Math.min(f.scale,Math.sqrt(area/Math.max(1,n))/cell))};
}
// The simulation, on the ground: it knows nothing of the screen, of the angle it is seen from or of where the numbers come from.
// setTargets() says how many figures every kind may have, step(dt) moves time on. A figure counts for its kind from SPAWNING until REMOVED
function rpbOrbEngine(rnd=Math.random){
  const C=RPB_ORB_CFG,live=[],pool=[],arcs=[],groups=new Map(),between=r=>r[0]+(r[1]-r[0])*rnd(),bell=()=>rnd()+rnd()+rnd()-1.5;
  let G=null,scale=C.figure.scale,space=1,wanted=0,lastBad=-1,clock=0,cols=0,heads=new Int32Array(0);
  const radius=()=>C.figure.radius*scale;
  // The size follows the figures that are there, also those still leaving after a drop in the numbers; space: the distance they keep
  function crowded(){let n=0;for(const e of live)if(!e.bad)n++;n=Math.max(1,n,wanted);const want=rpbOrbRoom(G,n).scale,free=Math.PI*((G.ri-radius())**2-(G.site+path()+radius())**2);
    space=Math.max(1.08,Math.min(C.crowd.space,Math.sqrt(free*.66/n)/(2*C.figure.radius*want)));return want;}
  // Room kept free around the website, wide enough to walk through
  const path=()=>Math.min(radius()*2.5,G.ri*.1);
  const inside=(x,y,r)=>{const d=Math.hypot(x,y);return d<=G.ri-r-2&&d>=G.site+path()+r;};
  // A free place inside the inner perimeter, near the figures of the same kind on the side they come from
  function place(g){
    const r=radius(),need=2*r*space+2,hx=G.ri*.66*Math.cos(g.dir),hy=G.ri*.66*Math.sin(g.dir);let best=null,top=-Infinity;
    for(let i=0;i<60;i++){
      if(i>=28&&best&&top>-1e3)break;
      const a=i<20?g.dir+bell()*(.35+i*.07):rnd()*2*Math.PI,f=G.ri*Math.sqrt(.1+.9*rnd()),x=f*Math.cos(a),y=f*Math.sin(a);if(!inside(x,y,r))continue;
      let near=need;for(const o of live)if(!o.bad&&o.state!=='DEPARTING'){const d=Math.hypot(o.dx-x,o.dy-y);if(d<near)near=d;}
      const score=-(need-near)*8-Math.hypot(x-hx,y-hy)*.25;if(score>top){top=score;best=[x,y];}
    }
    return best||[G.ri*.75*Math.cos(g.dir),G.ri*.75*Math.sin(g.dir)];
  }
  // A bad bot comes straight at the website: it flies until its rim touches the outer perimeter
  function aim(e,a,d){e.from=a;e.ux=-Math.cos(a);e.uy=-Math.sin(a);e.ax=e.x=-e.ux*d;e.ay=e.y=-e.uy*d;e.len=Math.max(0,d-G.R-radius());}
  // The address a new figure stands for: the least used one of its kind
  function record(g){let best=null;for(const q of g.recs)if(!best||q.used<best.used)best=q;if(best)best.used++;return best;}
  const angle=g=>g.bad&&rnd()<C.anywhere?rnd()*2*Math.PI:g.dir+bell()*2*C.spread;
  // Everyone starts and ends at the same distance, where nothing is visible yet: so it fits every angle the scene is seen from
  function spawn(g){
    const e=pool.pop()||{},a=angle(g);
    e.g=g;e.bad=g.bad;e.rec=record(g);e.state='SPAWNING';e.t=0;e.alpha=1;e.vx=e.vy=0;e.tries=0;e.side=rnd()<.5?1:-1;aim(e,a,G.far);
    if(g.bad){e.v=between(C.bad.speed);e.wait=between(C.bad.wait);}
    else{
      e.v=between(C.good.speed);e.wait=between(C.good.wait);e.dwell=between(C.good.dwell);[e.dx,e.dy]=place(g);e.long=Math.hypot(e.dx-e.x,e.dy-e.y)/e.v*1.6+3;
      e.wx=between(C.drift.size);e.wy=between(C.drift.size);e.fx=2*Math.PI/between(C.drift.period);e.fy=2*Math.PI/between(C.drift.period);e.px=rnd()*6.3;e.py=rnd()*6.3;
    }
    live.push(e);g.n++;return e;
  }
  // Leave on the other side
  function depart(e){e.out=e.from+Math.PI+bell()*.5;e.side=rnd()<.5?1:-1;e.state='DEPARTING';e.t=0;}
  // Is the way of a new figure free? A bad bot flies straight, so it waits for a gap; the others only need room to start
  function free(e){
    const m=radius()*2.5+4;
    for(const o of live){if(o===e||o.state==='SPAWNING'||o.state==='DWELLING'||o.state==='REMOVED')continue;
      if(!e.bad){if(Math.hypot(o.x-e.x,o.y-e.y)<m)return false;continue;}
      if(o.bad&&o.state!=='APPROACHING'){if(Math.hypot(o.hx-e.x-e.ux*e.len,o.hy-e.y-e.uy*e.len)<m+30)return false;continue;}
      for(const t of o.bad?[0]:[0,.5,1,1.5]){const x=o.x+o.vx*t-e.x,y=o.y+o.vy*t-e.y,f=x*e.ux+y*e.uy;if(f>-m&&f<e.len+m&&Math.abs(x*e.uy-y*e.ux)<m+(o.bad?14:4))return false;}}
    return true;
  }
  function move(e,dt){
    e.t+=dt;
    if(e.state==='SPAWNING'){
      if(e.t<e.wait)return;
      if(!free(e)){e.wait=e.t+.1;if(e.bad&&++e.tries%3===0)aim(e,angle(e.g),G.far);return;}
      e.t=0;e.state='APPROACHING';
    }
    if(e.bad){
      if(e.state==='APPROACHING'){
        const s=Math.min(e.len,e.v*e.t);e.x=e.ax+e.ux*s;e.y=e.ay+e.uy*s;e.vx=e.ux*e.v;e.vy=e.uy*e.v;
        // The frame of the impact shows the figure exactly at the perimeter; the rebound starts from there
        if(s>=e.len){e.state='IMPACT';e.t=0;e.hx=e.x;e.hy=e.y;e.vx=e.vy=0;arcs.push({a:e.from,t:0});}
        return;
      }
      const T=C.bad.rebound,u=Math.min(1,e.t/T),back=e.v*T/2*(1-(1-u)*(1-u));
      e.state=u>=1?'REMOVED':u>=.5?'FADING':'REBOUNDING';e.x=e.hx-e.ux*back;e.y=e.hy-e.uy*back;e.alpha=1-u;return;
    }
    if(e.state==='DWELLING'){if(e.t>=e.dwell)depart(e);return;}
    if(e.state==='DEPARTING'){if(Math.hypot(e.x,e.y)>=G.far)e.state='REMOVED';return;}
    // At its place; when that stays out of reach in a crowd, the place where it is will do
    if(Math.hypot(e.dx-e.x,e.dy-e.y)<5||e.t>e.long&&inside(e.x,e.y,radius())){e.dx=e.x;e.dy=e.y;e.state='DWELLING';e.t=0;}
  }
  // Visitors and good bots steer themselves. Who walks looks ahead and winds around the others and around the website; who stays
  // floats around its place, keeps its distance and steps aside for a passer-by. Last, whoever would still touch is moved apart
  function crowd(dt){
    const F=C.crowd,r=radius(),m=2*r,sep=m*space+2,most=Math.max(sep,m*2.1),half=G.far+most*3,n=Math.ceil(2*half/most)+1;
    if(n!==cols){cols=n;heads=new Int32Array(n*n);}heads.fill(-1);const at=v=>Math.max(2,Math.min(n-3,Math.floor((v+half)/most)));
    for(const g of groups.values())g.sx=g.sy=g.sn=0;
    for(let i=0;i<live.length;i++){const e=live[i];if(e.state==='SPAWNING'||e.state==='REMOVED'){e.cell=-1;continue;}
      if(e.state==='DWELLING'){e.g.sx+=e.x;e.g.sy+=e.y;e.g.sn++;}
      e.cell=at(e.y)*n+at(e.x);e.next=heads[e.cell];heads[e.cell]=i;}
    for(let i=0;i<live.length;i++){const e=live[i];if(e.cell<0||e.bad)continue;
      const walk=e.state!=='DWELLING',out=e.state==='DEPARTING',w0=walk?2:1,look=F.look,rush=walk?Math.max(.35,1-Math.max(0,e.t-4)*.12):1,reach=walk?(look+m)**2:most*most;let fx=0,fy=0,ux=0,uy=0,v=0,pushed=false;
      if(walk){
        ux=(out?G.far*1.2*Math.cos(e.out):e.dx)-e.x;uy=(out?G.far*1.2*Math.sin(e.out):e.dy)-e.y;const d=Math.hypot(ux,uy)||1;ux/=d;uy/=d;
        v=e.v*(out?Math.min(1,.25+e.t*.8):Math.min(1,(d*1.7+7)/e.v));
        if(d>50){const w=F.sway*Math.sin(e.fx*F.wave*e.t+e.px),k=Math.cos(w),z=Math.sin(w);[ux,uy]=[ux*k-uy*z,ux*z+uy*k];}
        // The website is one more figure to walk around
        const f=-e.x*ux-e.y*uy,l=uy*e.x-ux*e.y,b=G.site+r+4;
        if(f>-10&&f<look+b&&Math.abs(l)<b&&d>f){const w=2.4*(1-Math.abs(l)/b*.5)*(1-Math.max(0,f-b)/look),z=(Math.abs(l)<3?e.side:l>0?-1:1)*w;fx-=uy*z;fy+=ux*z;}
      }else{const k=Math.min(1,e.t/3),w=k*k*(3-2*k);fx=(e.dx+w*e.wx*Math.sin(e.fx*e.t+e.px)-e.x)*F.spring;fy=(e.dy+w*e.wy*Math.sin(e.fy*e.t+e.py)-e.y)*F.spring;}
      for(let row=-w0;row<=w0;row++)for(let col=-w0;col<=w0;col++)for(let j=heads[e.cell+row*n+col]??-1;j>=0;j=live[j].next){
        if(j===i)continue;const o=live[j];let dx=o.x-e.x,dy=o.y-e.y,d=dx*dx+dy*dy;if(d>reach)continue;d=Math.sqrt(d);if(d<.01){dx=i<j?1:-1;dy=0;d=1;}
        if(walk){
          // Where the other one is in a moment, seen from here
          const px=dx+(o.vx-e.vx)*F.foresee,py=dy+(o.vy-e.vy)*F.foresee,f=dx*ux+dy*uy,l=(ux*dy-uy*dx)*.6+(ux*py-uy*px)*.4,room=m*1.3+4;
          if(f>-m*.4&&f<look&&Math.abs(l)<room){const w=2.2*(1-Math.abs(l)/room*.6)*(1-Math.max(0,f-m)/look)*rush,z=(Math.abs(l)<1.5?e.side:l>0?-1:1)*w;fx-=uy*z;fy+=ux*z;}
          if(d<m*1.35){const w=(1.35-d/m)*5*rush;fx-=dx/d*w;fy-=dy/d*w;}
        }else if(!o.bad){
          if(d<sep){const w=F.separation*(1-d/sep);fx-=dx/d*w;fy-=dy/d*w;}
          if(o.state!=='DWELLING'&&d<m*2.1){const a=Math.hypot(o.vx,o.vy)||1,near=-(dx*o.vx+dy*o.vy)/a,l=(o.vy*dx-o.vx*dy)/a;
            if(near>-m*.3){const z=(Math.abs(l)<1?(i<j?1:-1):l>0?-1:1)*F.aside*(2.1-d/m)*Math.min(2.5,1+Math.max(0,o.t-3)*.25);fx+=z*o.vy/a;fy-=z*o.vx/a;pushed=true;}}
        }
      }
      let tx,ty;
      if(walk){tx=ux+fx;ty=uy+fy;const w=v/Math.max(1e-6,Math.hypot(tx,ty));tx*=w;ty*=w;}
      else{
        const g=e.g;if(g.sn>1){const dx=g.sx/g.sn-e.x,dy=g.sy/g.sn-e.y,d=Math.hypot(dx,dy);if(d>most){fx+=dx/d*F.cohesion;fy+=dy/d*F.cohesion;}}
        const d=Math.hypot(e.x,e.y)||1,w=d>G.ri-r-2?-1:d<G.site+path()+r?1:0;fx+=e.x/d*F.edge*w;fy+=e.y/d*F.edge*w;
        const a=Math.hypot(fx,fy),top=pushed?F.hurry:F.maxSpeed,z=a>top?top/a:1;tx=fx*z;ty=fy*z;
      }
      const k=1-Math.exp(-dt*(walk?F.turn:F.calm));e.nx=e.vx+(tx-e.vx)*k;e.ny=e.vy+(ty-e.vy)*k;
    }
    for(const e of live)if(e.cell>=0&&!e.bad){e.vx=e.nx;e.vy=e.ny;e.x+=e.vx*dt;e.y+=e.vy*dt;}
    const t=m*F.touch,b=G.site+r;
    for(let turn=0;turn<3;turn++)for(let i=0;i<live.length;i++){const e=live[i];if(e.cell<0||e.bad)continue;
      for(let row=-1;row<=1;row++)for(let col=-1;col<=1;col++)for(let j=heads[e.cell+row*n+col]??-1;j>=0;j=live[j].next){
        const o=live[j];if(j===i||!o.bad&&j<i)continue;let dx=o.x-e.x,dy=o.y-e.y,d=dx*dx+dy*dy;if(d>=t*t)continue;d=Math.sqrt(d);if(d<.01){dx=1;dy=0;d=1;}
        const p=Math.min(t-d,F.shove*dt)/d*(o.bad?1:.5);e.x-=dx*p;e.y-=dy*p;if(!o.bad){o.x+=dx*p;o.y+=dy*p;}
      }
      const d=Math.hypot(e.x,e.y)||1;if(d<b){const p=Math.min(b-d,F.shove*dt)/d;e.x+=e.x*p;e.y+=e.y*p;}
    }
  }
  // New figures come one by one at random intervals; a kind with too many lets the ones that stayed longest go first
  function populate(dt){
    let weight=0,total=0;for(const g of groups.values())if(g.bad&&g.target){weight+=Math.sqrt(g.target);total+=g.target;}
    const rate=Math.min(C.bad.perSecond,.6+total*.3);
    for(const [key,g] of groups){
      if(g.n<g.target){
        g.next-=dt;if(g.next>0)continue;
        if(g.bad&&clock-lastBad<C.bad.minGap){g.next=C.bad.minGap*(1+rnd());continue;}
        spawn(g);if(g.bad)lastBad=clock;
        const mean=g.bad?weight/(rate*Math.sqrt(g.target)):Math.max(C.good.gap[0],Math.min(C.good.gap[1],C.good.fill/Math.max(1,g.target-g.n)));g.next=mean*(.3+1.4*rnd());
      }else if(!g.bad&&g.n>g.target){
        g.retire-=dt;if(g.retire>0)continue;g.retire=between(C.good.retire)/Math.max(1,(g.n-g.target)/12);let leaving=0,old=null;
        for(const e of live)if(e.g===g){if(e.state==='DEPARTING')leaving++;else if(e.state==='DWELLING'&&(!old||e.t>old.t))old=e;}
        if(old&&g.n-leaving>g.target)depart(old);
      }else if(!g.n&&!g.target)groups.delete(key);
    }
  }
  const drop=i=>{const e=live[i];e.g.n--;if(e.rec)e.rec.used--;e.rec=null;pool.push(e);live[i]=live[live.length-1];live.pop();};
  return {live,arcs,groups,get scale(){return scale;},get G(){return G;},
    // Another size: everything keeps its place in proportion to the perimeters
    setGeometry(g){
      const k=G?g.R/G.R:1,same=G&&G.W===g.W&&G.H===g.H;G=g;if(same)return;
      for(const e of live){e.x*=k;e.y*=k;if(!e.bad){e.dx*=k;e.dy*=k;}else if(e.state==='SPAWNING'||e.state==='APPROACHING'){aim(e,e.from,Math.hypot(e.x,e.y));if(e.state==='APPROACHING')e.t=0;}else{e.hx*=k;e.hy*=k;}}
    },
    // list: [{key, bad, dir (degrees), target, ips: [[ip, requests, blocked]]}]. Figures on their way are never cleared
    setTargets(list){
      const seen=new Set();let good=0;
      for(const q of list){
        seen.add(q.key);let g=groups.get(q.key);if(!g)groups.set(q.key,g={key:q.key,n:0,next:rnd()*.8,retire:0,sx:0,sy:0,sn:0,recs:[]});
        const old=new Map(g.recs.map(r=>[r.ip,r]));g.k=q.k;g.bad=q.bad;g.dir=q.dir*Math.PI/180;g.target=q.target;if(!q.bad)good+=q.target;
        g.recs=q.ips.map(([ip,req,off])=>{const r=old.get(ip)||{ip,used:0};r.req=req;r.off=off;old.delete(ip);return r;});
        if(old.size)for(const e of live)if(e.g===g&&e.rec&&old.get(e.rec.ip)===e.rec)e.rec=record(g)||e.rec;
      }
      for(const g of groups.values())if(!seen.has(g.key))g.target=0;
      wanted=good;
    },
    step(dt){
      if(!G||!(dt>0))return;clock+=dt;scale+=(crowded()-scale)*Math.min(1,dt*1.5);
      populate(dt);for(const e of live)move(e,dt);crowd(dt);
      for(let i=live.length-1;i>=0;i--)if(live[i].state==='REMOVED')drop(i);
      for(let i=arcs.length-1;i>=0;i--)if((arcs[i].t+=dt)>=C.arc.seconds)arcs.splice(i,1);
    },
    // Reduced motion: everyone at their place, bad bots against the outer perimeter, nothing moves
    settle(){
      if(!G)return;for(let i=live.length-1;i>=0;i--)drop(i);arcs.length=0;scale=crowded();
      for(const g of groups.values())while(g.n<g.target){const e=spawn(g);if(e.bad){e.x=e.ax+e.ux*e.len;e.y=e.ay+e.uy*e.len;e.state='IMPACT';e.hx=e.x;e.hy=e.y;}else{e.x=e.dx;e.y=e.dy;e.state='DWELLING';}}
    },
    // How much of a figure is visible: it appears and disappears in the distance
    shown:e=>e.state==='SPAWNING'?0:e.alpha*Math.max(0,Math.min(1,(G.far-Math.hypot(e.x,e.y))/(G.R*.3))),
    // The figure at a point of the picture as it is seen now: the one in front
    at(x,y,eye){let best=null,top=0;for(const e of live){if(e.state==='SPAWNING')continue;const [px,py,z]=rpbOrbProject(G,e.x,e.y,eye),r=radius()*z;if(z>top&&Math.hypot(px-x,py-r*C.figure.lift*eye.up-y)<r+3){top=z;best=e;}}return best;}
  };
}
// The picture: one element that lives as long as the page and moves into the card after every redraw of the overview
function rpbOrbStage(){
  const C=RPB_ORB_CFG,Z=C.zoom,E=rpbOrbEngine(),el=document.createElement('div'),still=window.matchMedia('(prefers-reduced-motion:reduce)');
  el.className='rpb-orb-stage';el.tabIndex=0;el.setAttribute('role','group');
  el.innerHTML='<svg class="rpb-orb-floor" aria-hidden="true"></svg><canvas></canvas><svg class="rpb-orb-svg" role="img"><g></g></svg><svg class="rpb-orb-face" aria-hidden="true"></svg><div class="rpb-orb-hint"></div>';
  const [ground,cv,svg,face,hint]=el.children,world=svg.firstElementChild,ctx=cv.getContext('2d'),view={k:1,x:0,y:0},goal={k:1,x:0,y:0},ptr=new Map(),sprites=new Map();
  let raf=0,last=0,seen=true,measure=false,dpr=1,site=['',0],hover='',drag=null,moved=0,mouse=null,ticks=0,settled='',shownSite='';const order=[];
  let angle=0,tilt=0,spin=null,trail=[],sides=['',''],stood='',side=-1;
  // Painted on the floor: two words in huge outlined letters along the inside of the inner perimeter, as large as fits
  function letters(){
    const G=E.G,F=C.floor,R=G.ri,r=R*F.at,a=F.arc*Math.PI/360,x=r*Math.sin(a),y=r*Math.cos(a),t=vtI18n.text('Your website').toLocaleUpperCase(vtI18n.language||'en');
    ground.setAttribute('viewBox',[-R,-R,2*R,2*R].join(' '));ground.style.width=ground.style.height=2*R*F.sharp+'px';
    ground.innerHTML='<path id="rpb-orb-arc" fill="none" d="M'+-x+' '+y+'A'+r+' '+r+' 0 '+(F.arc>180?1:0)+' 0 '+x+' '+y+'"/><text text-anchor="middle" style="fill:'+F.fill+';stroke:'+F.color+';stroke-width:'+F.line+'px;font-size:100px;letter-spacing:'+F.gap+'em"><textPath href="#rpb-orb-arc" startOffset="50%">'+vtEsc(t)+'</textPath></text>';
    const w=ground.lastChild,m=document.createElementNS('http://www.w3.org/2000/svg','text');m.setAttribute('style',w.getAttribute('style'));m.textContent=t;ground.append(m);
    const long=m.getComputedTextLength();m.remove();w.style.fontSize=Math.min(R*F.most,100*2*a*r*.97/(long||1))+'px';
  }
  // The monitor: its body (the outline of a slab) in the picture, its front or back as an element in true perspective, sharp when zoomed
  function stand(eye){
    const G=E.G,M=C.monitor,key=[angle.toFixed(4),tilt.toFixed(4),view.k.toFixed(4),view.x.toFixed(1),view.y.toFixed(1)].join();if(key===stood)return;const fresh=!stood;stood=key;
    const {c,s}=eye,t=M.angle*Math.PI/180,ct=Math.cos(t),st=Math.sin(t),f=v=>v.toFixed(2);
    // A point of the plane (u to the right, w up along it, d behind it) on the screen
    const at=(u,w,d)=>rpbOrbProject(G,u,-w*ct-d*st,eye,w*st-d*ct),foot=rpbOrbProject(G,0,0,eye),q=[at(-1,M.low,0),at(1,M.low,0),at(0,M.high,0)],turned=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0])>0?1:0;
    // The outline around the eight corners
    const e=1.2,p=[];for(const d of [0,M.thick])for(const u of [e-M.w/2,M.w/2-e])for(const w of [M.low+e,M.high-e])p.push(at(u,w,d));p.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const half=l=>{const o=[];for(const a of l){while(o.length>1){const [m,n]=o.slice(-2);if((n[0]-m[0])*(a[1]-m[1])-(n[1]-m[1])*(a[0]-m[0])<=0)o.pop();else break;}o.push(a);}o.pop();return o;},hull=[...half(p),...half([...p].reverse())];
    world.innerHTML='<ellipse cx="'+f(foot[0])+'" cy="'+f(foot[1])+'" rx="'+f((6+M.w*.45*Math.abs(c))*eye.fit)+'" ry="'+f((6+M.w*.45*Math.abs(s))*eye.flat*eye.fit)+'" fill="'+C.shadow+'" opacity=".1"/><path d="M'+hull.map(a=>f(a[0])+' '+f(a[1])).join('L')+'Z" fill="#06203a" stroke="#06203a" stroke-width="2" stroke-linejoin="round"/>';
    // The side that is seen: the plane at its depth, as a 3D matrix of this element. Drawn four times as large, so it stays sharp
    const N=4,FW=240,FH=M.high+5,m=turned?-1:1,d=turned?M.thick:0;
    if(fresh||side!==turned){side=turned;face.setAttribute('viewBox',-FW/2+' '+-FH+' '+FW+' '+FH);face.style.width=FW*N+'px';face.style.height=FH*N+'px';face.innerHTML=sides[turned];}
    // A flat element in perspective. X, Y (to the viewer) and h (up) are linear in [p, q, 1], the pixels of the element
    const plane=(o,x,y,h)=>{
      const near=[0,1,2].map(i=>x[i]*s+y[i]*c),den=[0,1,2].map(i=>(i===2?1:0)-(near[i]*eye.ct+h[i]*eye.st)/G.D);
      const X=[0,1,2].map(i=>view.k*(eye.x*den[i]+eye.fit*(G.cx*den[i]+x[i]*c-y[i]*s))+view.x*den[i]),V=[0,1,2].map(i=>view.k*(eye.y*den[i]+eye.fit*(G.sky*den[i]+(i===2?eye.k:0)-h[i]*eye.ct+near[i]*eye.st))+view.y*den[i]);
      o.style.transform='matrix3d('+[X[0],V[0],0,den[0],X[1],V[1],0,den[1],0,0,1,0,X[2],V[2],0,den[2]].map(v=>+v.toFixed(9)).join()+')';
    };
    if(fresh)letters();plane(ground,[1/C.floor.sharp,0,-G.ri],[0,1/C.floor.sharp,-G.ri],[0,0,0]);
    // The monitor: u = m(p/N − FW/2), w = FH − q/N
    const u=[m/N,0,-m*FW/2],w=[0,-1/N,FH],Y=w.map((v,i)=>-v*ct-(i===2?d*st:0)),h=w.map((v,i)=>v*st-(i===2?d*ct:0));
    plane(face,u,Y,h);
  }
  const S={el,engine:E,view,get angle(){return angle;},get tilt(){return tilt;},active:false,get busy(){return ptr.size>0;}};
  // A figure as a bitmap, drawn once by gsBotFigure per colour and size; until a sharper one is ready the previous one is used
  function sprite(e){
    const k=e.g.k,info=RPB_ORB[k],off=!!e.rec?.off,key=k+(off?'!':''),need=E.scale*E.G.front*dpr*view.k,q=[1,1.5,2,3,4,6,8,12].find(v=>v>=need)||12;let s=sprites.get(key);
    if(!s)sprites.set(key,s={img:null,q:0});
    if(s.q!==q){s.q=q;const im=new Image(),px=Math.round(24*q);
      im.onload=()=>{if(s.q!==q)return;const c=document.createElement('canvas');c.width=c.height=px;c.getContext('2d').drawImage(im,0,0,px,px);s.img=c;kick();};
      im.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="'+px+'" height="'+px+'" viewBox="0 0 24 24">'+gsBotFigure(12,14,info[1],k==='visitors'?'visitor':info[2]?'good':'bad',1)
        +(off?'<path d="M5 5l14 14M19 5l-14 14" stroke="#c23946" stroke-width="2.4" stroke-linecap="round"/>':'')+'</svg>');}
    return s.img;
  }
  function draw(){
    const G=E.G;if(!G)return;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
    ctx.setTransform(dpr*view.k,0,0,dpr*view.k,dpr*view.x,dpr*view.y);
    // The two perimeters, only their outlines, painted on the ground: thinner at the back
    const eye=rpbOrbEye(G,angle,tilt),oval=share=>{for(let i=0;i<=96;i++){const a=i*Math.PI/48,q=rpbOrbProject(G,G.R*share*Math.cos(a),G.R*share*Math.sin(a),eye);if(i)ctx.lineTo(q[0],q[1]);else ctx.moveTo(q[0],q[1]);}ctx.closePath();};
    const line=(share,w,col)=>{const h=w/2/G.rx/eye.fit;ctx.beginPath();oval(share+h);oval(share-h);ctx.fillStyle=col;ctx.fill('evenodd');};
    line(C.inner,1.3,C.ring);line(1,1.6,C.ring);
    // Impact: the part of the perimeter around the point of contact, equally long everywhere on the ellipse
    ctx.lineCap='round';ctx.strokeStyle=C.arc.color;
    for(const a of E.arcs){const p=1-a.t/C.arc.seconds,h=C.arc.length/2/G.R,z=rpbOrbProject(G,G.R*Math.cos(a.a),G.R*Math.sin(a.a),eye)[2];
      for(const [l,w,o] of [[1,.45,.35],[.72,.75,.5],[.42,1,1]]){ctx.globalAlpha=p*p*o;ctx.lineWidth=C.arc.width*w*z;ctx.beginPath();
        for(let i=-6;i<=6;i++){const b=a.a+h*l*i/6,q=rpbOrbProject(G,G.R*Math.cos(b),G.R*Math.sin(b),eye);ctx.lineTo(q[0],q[1]);}ctx.stroke();}}
    // From back to front, each with a shadow on the floor
    order.length=0;for(const e of E.live){const o=E.shown(e);if(o<=0)continue;const q=rpbOrbProject(G,e.x,e.y,eye),z=24*E.scale*q[2];if(q[0]<-z||q[0]>G.W+z||q[1]<-z||q[1]>G.H+z*2)continue;e.sx=q[0];e.sy=q[1];e.z=z;e.o=o;order.push(e);}
    order.sort((a,b)=>a.sy-b.sy);ctx.fillStyle=C.shadow;
    for(const e of order){const im=sprite(e);if(!im)continue;const z=e.z,o=e.o*(hover&&hover!==e.g.k?.18:1);
      ctx.globalAlpha=o*.13;ctx.beginPath();ctx.ellipse(e.sx,e.sy,z*.34,z*.34*eye.flat,0,0,2*Math.PI);ctx.fill();
      ctx.globalAlpha=o;ctx.drawImage(im,e.sx-z/2,e.sy-z*(.5+.43*eye.up),z,z);}
    ctx.globalAlpha=1;stand(eye);
  }
  function kick(){if(!raf&&el.isConnected&&seen&&!document.hidden){last=0;raf=requestAnimationFrame(frame);}}
  function frame(now){
    raf=0;if(!el.isConnected||!seen||document.hidden)return;
    if(measure){raf=1;fit();raf=0;}if(!E.G)return;
    // A long pause (a hidden tab) does not count: the simulation goes on where it was
    const dt=last?Math.min(.05,(now-last)/1000):1/60,f=1-Math.exp(-dt*Z.ease);last=now;let turning=false;
    if(Math.abs(goal.k-view.k)+Math.abs(goal.x-view.x)/99+Math.abs(goal.y-view.y)/99>.001){for(const q of ['k','x','y'])view[q]+=(goal[q]-view[q])*f;turning=true;}else Object.assign(view,goal);
    if(spin){spin.t+=dt;const u=Math.min(1,spin.t/spin.T);angle=spin.a+spin.d*(1-(1-u)*(1-u));if(spin.dp)tilt=spin.p+spin.dp*(1-(1-u)*(1-u));turning=true;if(u>=1){spin=null;angle%=2*Math.PI;}}
    const t='translate('+view.x.toFixed(2)+' '+view.y.toFixed(2)+') scale('+view.k.toFixed(4)+')';if(world.getAttribute('transform')!==t)world.setAttribute('transform',t);
    if(!still.matches){settled='';E.step(dt);}else{const sig=JSON.stringify([E.G.W,[...E.groups.values()].map(g=>[g.key,g.target])]);if(sig!==settled){settled=sig;E.settle();}}
    if(mouse&&++ticks%12===0)under();
    draw();if(!still.matches||turning)raf=requestAnimationFrame(frame);
  }
  function fit(){
    measure=false;const W=Math.round(el.clientWidth);if(!W)return;const d=Math.min(2,window.devicePixelRatio||1);
    if(E.G?.W!==W){E.setGeometry(rpbOrbGeometry(W));tilt=tilted(tilt);Object.assign(goal,{k:1,x:0,y:0});Object.assign(view,goal);el.style.height=E.G.H+'px';svg.setAttribute('viewBox','0 0 '+W+' '+E.G.H);shownSite='';if(S.apply)S.apply();}
    const w=Math.round(W*d),h=Math.round(E.G.H*d);if(cv.width!==w||cv.height!==h){dpr=d;cv.width=w;cv.height=h;draw();}
    const shot=shots.get(site[0])||'',key=E.G.W+'|'+site.join('|')+'|'+shot;if(key!==shownSite){shownSite=key;sides=rpbOrbitSite(E.G,site[0],site[1],shot);stood='';}
    kick();
  }
  // Zoom and pan. The picture never shows anything outside the unzoomed view, so figures always start out of sight
  const clamp=()=>{const G=E.G;goal.x=Math.min(0,Math.max(G.W*(1-goal.k),goal.x));goal.y=Math.min(0,Math.max(G.H*(1-goal.k),goal.y));};
  const zoomAt=(x,y,f)=>{const k=Math.max(1,Math.min(Z.max,goal.k*f)),r=k/goal.k;goal.x=x-(x-goal.x)*r;goal.y=y-(y-goal.y)*r;goal.k=k;clamp();kick();};
  const pan=(x,y)=>{goal.x+=x;goal.y+=y;clamp();Object.assign(view,{x:goal.x,y:goal.y});kick();};
  const reset=()=>{goal.k=1;goal.x=goal.y=0;kick();};
  // Turn the scene around the website; after a release it goes on at the speed of the pointer and slows down to nothing
  const rate=()=>1/(E.G.rx*view.k),turnBy=(d,T,dp=0)=>{spin={a:angle,d,T,t:0,p:tilt,dp};kick();};
  // Up and down: around the horizontal axis, without going on after a release
  const tilted=t=>Math.max(C.turn.low-Math.atan2(E.G.k,E.G.D),Math.min(C.turn.high,t));
  function twist(dx,dy){const now=performance.now();spin=null;angle-=dx*rate();tilt=tilted(tilt+dy*C.turn.tilt/view.k);trail.push([now,dx]);while(trail.length&&now-trail[0][0]>100)trail.shift();kick();}
  function letGo(){
    const now=performance.now(),q=trail.filter(p=>now-p[0]<100);trail=[];if(still.matches||q.length<2)return;
    const v=Math.max(-C.turn.max,Math.min(C.turn.max,-q.slice(1).reduce((a,p)=>a+p[1],0)*rate()*1000/Math.max(16,q[q.length-1][0]-q[0][0])));if(Math.abs(v)>.05)turnBy(v*C.turn.stop/2,C.turn.stop);
  }
  // The newest picture there is of the website, on the monitor; asked once per website, the number alone when there is none
  const shots=new Map();
  function picture(dom){
    if(!dom||shots.has(dom)||!rpbShotUrl)return;shots.set(dom,'');const im=new Image(),url=rpbShotUrl;
    im.onload=()=>{if(im.naturalWidth<50)return;shots.set(dom,url);if(site[0]===dom){measure=true;kick();}};im.src=url;
  }
  function label(){hint.textContent=vtI18n.text(S.active?'Scroll to zoom, drag to turn, double-click to reset, Esc to stop':'Drag to turn, click to zoom');}
  function activate(on){if(S.active===on)return;S.active=on;el.classList.toggle('on',on);label();if(!on)reset();}
  const point=e=>{const b=cv.getBoundingClientRect(),s=E.G.W/(b.width||1);return [(e.clientX-b.left)*s,(e.clientY-b.top)*s];};
  // Only the address the pointer rests on is looked up, never all of them; asked again after a minute when that failed
  const asked=new Map();let restIp='',restTimer=0;
  function whose(ip){
    if(!ip||ip===restIp)return;restIp=ip;clearTimeout(restTimer);if(typeof vtGeoIp!=='function'||performance.now()-(asked.get(ip)??-1e9)<6e4)return;
    restTimer=setTimeout(async()=>{asked.set(ip,performance.now());try{await vtGeoIp(ip);}catch(e){return;}if(restIp!==ip||!el.dataset.tip)return;
      under();const t=document.getElementById('rpb-tip');if(t&&!t.hidden&&restIp===ip&&el.dataset.tip)rpbTipSet(t,el.dataset.tip);},150);
  }
  // The figure below the pointer: its address as a tip, its card in the legend; also when it walks away from a still pointer
  function under(){
    const h=mouse&&!ptr.size?E.at((mouse[0]-view.x)/view.k,(mouse[1]-view.y)/view.k,rpbOrbEye(E.G,angle,tilt)):null;
    if(h){el.dataset.tip=rpbOrbitTip(h);whose(h.rec?.ip);}else if(el.dataset.tip){restIp='';clearTimeout(restTimer);delete el.dataset.tip;const t=document.getElementById('rpb-tip');if(t)t.hidden=true;}
    rpbOrbitLight(h?h.g.k:'',true);
  }
  const gap=()=>{const [a,b]=[...ptr.values()];return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])||1];};
  el.addEventListener('pointerdown',e=>{if(e.button!==0)return;if(!ptr.size){moved=0;spin=null;trail=[];}ptr.set(e.pointerId,point(e));try{el.setPointerCapture(e.pointerId);}catch(err){}
    if(ptr.size===2){activate(true);moved=99;drag=gap();}});
  el.addEventListener('pointermove',e=>{
    const p=point(e),q=ptr.get(e.pointerId);
    if(!q){if(e.pointerType!=='touch'){mouse=p;under();}return;}
    ptr.set(e.pointerId,p);moved+=Math.hypot(p[0]-q[0],p[1]-q[1]);
    if(ptr.size===2){const n=gap();pan(n[0]-drag[0],n[1]-drag[1]);zoomAt(n[0],n[1],n[2]/drag[2]);Object.assign(view,goal);drag=n;}
    else if(ptr.size===1&&moved>Z.click){if(!el.classList.contains('drag')){el.classList.add('drag');under();}twist(p[0]-q[0],p[1]-q[1]);}
  });
  const up=e=>{if(!ptr.delete(e.pointerId))return;if(!ptr.size){el.classList.remove('drag');if(e.type==='pointerup'&&moved<=Z.click)activate(true);else letGo();}};
  for(const t of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(t,up);
  el.addEventListener('pointerleave',()=>{under(mouse=null);});
  el.addEventListener('wheel',e=>{if(!S.active)return;e.preventDefault();const [x,y]=point(e);zoomAt(x,y,Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?300:1)*Z.wheel));},{passive:false});
  const front=()=>{const a=angle%(2*Math.PI);angle=a;turnBy(-(Math.abs(a)>Math.PI?a-Math.sign(a)*2*Math.PI:a),still.matches?.01:.6,-tilt);};
  el.addEventListener('dblclick',e=>{e.preventDefault();reset();front();});
  el.addEventListener('keydown',e=>{
    if(!S.active){if(e.key==='Enter'||e.key===' '){e.preventDefault();activate(true);}return;}
    const G=E.G,m={ArrowUp:-1,ArrowDown:1}[e.key],t={ArrowLeft:1,ArrowRight:-1}[e.key];
    if(t)turnBy(t*C.turn.key,still.matches?.01:.5);else if(m)turnBy(0,still.matches?.01:.3,tilted(tilt+m*.15)-tilt);else if(e.key==='+'||e.key==='=')zoomAt(G.W/2,G.H/2,1.3);else if(e.key==='-')zoomAt(G.W/2,G.H/2,1/1.3);else if(e.key==='0'){reset();front();}else return;e.preventDefault();
  });
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.active){e.stopPropagation();activate(false);}},true);
  document.addEventListener('pointerdown',e=>{if(S.active&&!el.contains(e.target))activate(false);},true);
  document.addEventListener('visibilitychange',kick);still.addEventListener?.('change',kick);
  new ResizeObserver(fit).observe(el);
  new IntersectionObserver(es=>{seen=es[es.length-1].isIntersecting;kick();}).observe(el);
  S.light=k=>{hover=k;if(still.matches)kick();};
  // Into the slot of a freshly drawn card. The page layout gives the card its final width only after this, and no resize is
  // reported when that is the width of before: so measure at the next frame, never here
  S.mount=slot=>{const focus=S.focus;S.focus=false;slot.replaceWith(el);label();measure=true;kick();if(focus)el.focus({preventScroll:true});};
  // New numbers: only the targets of the simulation change
  S.set=(dom,total,groups,aria)=>{site=[dom,total];picture(dom);el.setAttribute('aria-label',aria);svg.setAttribute('aria-label',aria);S.apply=()=>E.setTargets(rpbOrbitTargets(E.G,groups).list);if(E.G)S.apply();measure=true;kick();};
  return S;
}
// How many figures every kind gets: one per address. More than fit: the largest group (mostly visitors) gives way first.
// A blocked address of an allowed kind does not get in either: it bounces off like a bad bot
function rpbOrbitTargets(G,groups){
  const list=[];
  for(const g of groups){const [,,ok,dir]=RPB_ORB[g.k],on=ok?g.ips.filter(q=>!q[2]):[],off=ok?g.ips.filter(q=>q[2]):g.ips;
    if(on.length)list.push({key:g.k,k:g.k,bad:false,dir,ips:on,target:on.length});if(off.length)list.push({key:g.k+'!',k:g.k,bad:true,dir,ips:off,target:off.length});}
  const limit=(qs,max)=>{let n=qs.reduce((a,q)=>a+q.target,0);while(n>max){const big=qs.reduce((a,b)=>b.target>a.target?b:a);if(big.target<2)break;big.target--;n--;}};
  limit(list.filter(q=>!q.bad),rpbOrbRoom(G,1).max);limit(list.filter(q=>q.bad),RPB_ORB_CFG.bad.max);
  return {list,drawn:list.reduce((a,q)=>a+q.target,0)};
}
const rpbOrbShort=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s;
// The website: a monitor on the centre of the disk that leans back a little, with the name below it. Both sides are drawn flat, in
// the plane of the monitor (0,0 = the foot, y down); the stage puts them in perspective
function rpbOrbitSite(G,dom,total,shot=''){
  const name='<text class="rpb-orb-d" x="0" y="-3" text-anchor="middle">'+vtEsc(rpbOrbShort(dom,Math.max(12,Math.floor(G.ix*1.3/6.4))))+'</text>',{w,low,high}=RPB_ORB_CFG.monitor,h=high-low;
  return ['<rect x="'+-w/2+'" y="'+-high+'" width="'+w+'" height="'+h+'" rx="4" fill="#0B2D4F"/><rect x="'+(4-w/2)+'" y="'+(8-high)+'" width="'+(w-8)+'" height="'+(h-12)+'" rx="2" fill="#dbe7f2"/><circle cx="'+(5-w/2)+'" cy="'+(4-high)+'" r="1.3" fill="#fff"/><circle cx="'+(9.5-w/2)+'" cy="'+(4-high)+'" r="1.3" fill="#fff"/>'
    // With a picture of the website: the number in a bar at the bottom of the screen
    +(shot?'<image href="'+vtEsc(shot)+'" x="'+(4-w/2)+'" y="'+(8-high)+'" width="'+(w-8)+'" height="'+(h-12)+'" preserveAspectRatio="xMidYMin slice"/><rect x="'+(4-w/2)+'" y="'+(-low-17)+'" width="'+(w-8)+'" height="13" fill="#0B2D4F" opacity=".5"/>':'')
    +'<text class="rpb-orb-c" x="0" y="'+(shot?-low-6.6:8-high+(h-12)/2+5.5)+'" text-anchor="middle"'+(shot?' style="fill:#fff;font-size:11px;paint-order:stroke;stroke:#0B2D4F;stroke-width:1.6px;stroke-linejoin:round"':'')+'>'+rpbNum(total)+'</text>'+name,
    '<rect x="'+-w/2+'" y="'+-high+'" width="'+w+'" height="'+h+'" rx="4" fill="#0B2D4F"/><rect x="-13" y="'+(9-high)+'" width="26" height="'+(h-18)+'" rx="3" fill="#1b4468"/>'+[0,1,2].map(i=>'<path d="M-7 '+(14.5-high+i*5)+'H7" stroke="#0B2D4F" stroke-width="1.6" stroke-linecap="round"/>').join('')+name];
}
// A card per kind below the picture, so the way in stays free on every side
function rpbOrbitLegend(groups,W){
  const n=Math.max(1,Math.min(groups.length,Math.floor((W+8)/(W<440?150:178)))),cw=(W-2-(n-1)*8)/n,h=39,wide=cw>165,f=v=>v.toFixed(1),H=Math.ceil(groups.length/n)*(h+6)-4;let g='';
  groups.forEach((q,i)=>{const x=1+(i%n)*(cw+8),y=1+Math.floor(i/n)*(h+6),[name,c,ok]=RPB_ORB[q.k],sub=q.off?vtI18n.format('{n} blocked',{n:rpbNum(q.off)}):vtI18n.format('{n} requests',{n:rpbNum(q.req)});
    g+='<g class="rpb-orb-card" data-g="'+q.k+'"><rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(cw)+'" height="'+h+'" rx="6" fill="#fff" stroke="'+c+'" stroke-opacity=".6"/>'+gsBotFigure(x+15,y+h/2+2,c,q.k==='visitors'?'visitor':ok?'good':'bad',1)
      +'<text class="rpb-orb-n'+(wide?'':' sm')+'" x="'+f(x+29)+'" y="'+f(y+h/2-2)+'">'+vtEsc(rpbOrbShort(vtI18n.text(name),wide?21:18))+'<title>'+vtEsc(vtI18n.text(name))+'</title></text><text class="rpb-orb-s'+(q.off?' off':'')+'" x="'+f(x+29)+'" y="'+f(y+h/2+10)+'">'+vtEsc(rpbOrbShort(sub,wide?20:14))+'</text>'
      +'<text class="rpb-orb-v" x="'+f(x+cw-8)+'" y="'+f(y+h/2+11)+'" text-anchor="end" style="fill:'+c+'">'+rpbNum(q.ips.length)+'</text></g>';});
  return '<svg class="rpb-orb-legend" viewBox="0 0 '+W+' '+H+'" height="'+H+'">'+g+'</svg>';
}
// What the three kinds of figures stand for: right of the picture when the card is wide, else a closed block below the legend
const RPB_ORB_GUIDE=[['good','Good bots','search',['Search engine crawling (Google, Bing)','AI search engines and assistants fetching content','Website and uptime monitoring','Link previews on social media','SEO and marketing tools']],
  ['human','Humans','visitors',['Visitors in a normal browser','Customers, readers and you yourself']],
  ['bad','Bad bots','tool',['Password guessing on login pages','Vulnerability scanning and attack tools','Scraping while pretending to be a browser','Comment, form and SEO spam','Overloading the website (DDoS)']]];
const RPB_ORB_SIDE=250; // width of the tiles on the right, with the gap
function rpbOrbitGuide(wide){
  const tiles='<div class="rpb-orb-guide">'+RPB_ORB_GUIDE.map(([c,name,k,does])=>'<div class="rpb-orb-tile '+c+'"><div class="hd"><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true">'+gsBotFigure(12,14,RPB_ORB[k][1],c==='human'?'visitor':c,1)+'</svg><strong>'+vtEsc(vtI18n.text(name))+'</strong></div><ul>'
    +does.map(t=>'<li>'+vtEsc(vtI18n.text(t))+'</li>').join('')+'</ul></div>').join('')+'</div>';
  return wide?tiles:'<details class="rpb-orb-more"'+(RPB.orbGuide?' open':'')+' ontoggle="rpbOrbitGuideOpen(this)"><summary>'+vtEsc(vtI18n.text('What the figures mean'))+'</summary>'+tiles+'</details>';
}
function rpbOrbitLight(k,figure){
  if((RPB.orbLight||'')===k)return;RPB.orbLight=k;RPB.orb?.light(figure?'':k);
  for(const s of document.querySelectorAll('.rpb-orb-legend')){s.classList.toggle('hov',!!k);s.querySelectorAll('[data-g]').forEach(x=>x.classList.toggle('on',!!k&&x.dataset.g===k));}
}
function rpbTipSet(t,html){if(t.rpbHtml!==html){t.rpbHtml=html;t.innerHTML=html;}}
function rpbTipRow(c,l,v){return '<div><i style="background:'+c+'"></i>'+vtEsc(l)+' <b>'+vtEsc(v)+'</b></div>';}
function gsBotFigure(x,y,col,kind,s){
  const f=v=>v.toFixed(1),k=s||1,P=(dx,dy)=>f(x+dx*k)+','+f(y+dy*k),ink='#1e293b';
  if(kind==='visitor')return '<circle cx="'+f(x)+'" cy="'+f(y-4*k)+'" r="'+f(3.3*k)+'" fill="#fff" fill-opacity=".5" stroke="'+col+'" stroke-width="1.8"/><path d="M'+P(-6,7)+' Q'+P(-6,0)+' '+P(0,0)+' Q'+P(6,0)+' '+P(6,7)+' Z" fill="#fff" fill-opacity=".5" stroke="'+col+'" stroke-width="1.8" stroke-linejoin="round"/>';
  const bad=kind==='bad';
  return '<path d="M'+P(0,-7.4)+' V'+f(y-9.6*k)+'" stroke="'+col+'" stroke-width="1.3" stroke-linecap="round"/><circle cx="'+f(x)+'" cy="'+f(y-10.5*k)+'" r="'+f(1.3*k)+'" fill="'+col+'"/>'
    +'<rect x="'+f(x-9.2*k)+'" y="'+f(y-3.6*k)+'" width="'+f(2.4*k)+'" height="'+f(5*k)+'" rx="1" fill="'+col+'"/><rect x="'+f(x+6.8*k)+'" y="'+f(y-3.6*k)+'" width="'+f(2.4*k)+'" height="'+f(5*k)+'" rx="1" fill="'+col+'"/>'
    +'<rect x="'+f(x-7.2*k)+'" y="'+f(y-7.6*k)+'" width="'+f(14.4*k)+'" height="'+f(13*k)+'" rx="'+f(3.2*k)+'" fill="'+col+'"/><rect x="'+f(x-5.1*k)+'" y="'+f(y-5.6*k)+'" width="'+f(10.2*k)+'" height="'+f(8.8*k)+'" rx="'+f(2.2*k)+'" fill="#fff" fill-opacity=".95"/>'
    +'<circle cx="'+f(x-2.2*k)+'" cy="'+f(y-2.1*k)+'" r="'+f(1.2*k)+'" fill="'+ink+'"/><circle cx="'+f(x+2.2*k)+'" cy="'+f(y-2.1*k)+'" r="'+f(1.2*k)+'" fill="'+ink+'"/>'
    +(bad?'<path d="M'+P(-3.7,-4.6)+' l'+f(2.4*k)+','+f(1.2*k)+' M'+P(3.7,-4.6)+' l'+f(-2.4*k)+','+f(1.2*k)+'" stroke="'+ink+'" stroke-width=".9" stroke-linecap="round" fill="none"/><path d="M'+P(-2,1.9)+' Q'+P(0,.6)+' '+P(2,1.9)+'" stroke="'+ink+'" stroke-width=".9" fill="none" stroke-linecap="round"/>'
      :'<path d="M'+P(-2.1,.5)+' Q'+P(0,2.4)+' '+P(2.1,.5)+'" stroke="'+ink+'" stroke-width=".9" fill="none" stroke-linecap="round"/>');
}

// Addresses the customer API gives without a kind
RPB_ORB.unknown=['Kind unknown','#94a3b8',1,230];
function rpbOrbitTip(e){
  const r=e.rec,[name,col]=RPB_ORB[e.g.k];if(!r)return '';const f=facts.get(r.ip)||{},row=(a,b)=>'<div>'+vtEsc(vtI18n.text(a))+': <b>'+vtEsc(b)+'</b></div>';
  if(f.about)return '<div><b>'+vtEsc(vtI18n.text(name))+'</b></div><div>'+vtEsc(f.about)+'</div>';
  return '<div><b>'+vtEsc(r.ip)+'</b></div>'+(f.country?'<div class="rpb-orb-geo">'+(f.flag?'<img class="rpc-flag" src="'+vtEsc(f.flag)+'" alt="">':'')+vtEsc(f.country)+'</div>':'')
    +rpbTipRow(col,vtI18n.text(name),vtI18n.format('{n} requests',{n:rpbNum(r.req)}))+(f.org?row('Network',f.org):'')+(r.off?'<div>'+vtEsc(vtI18n.text(r.off==='banned'?'Banned':'Challenged'))+'</div>':'');
}
// The tip follows the pointer; it also changes when a figure walks below a pointer that stands still
function tips(el){
  let at=null;const show=()=>{const t=document.getElementById('rpb-tip'),box=t&&t.parentElement;if(!t)return;const html=at&&el.dataset.tip;if(!html){t.hidden=true;return;}
    rpbTipSet(t,html);t.hidden=false;const b=box.getBoundingClientRect(),w=t.offsetWidth,h=t.offsetHeight;let x=at[0]-b.left+14,y=at[1]-b.top-h-10;
    if(x+w>b.width)x=Math.max(0,at[0]-b.left-w-14);if(y<0)y=at[1]-b.top+18;t.style.left=x+'px';t.style.top=y+'px';};
  el.addEventListener('pointermove',e=>{at=e.pointerType==='touch'?null:[e.clientX,e.clientY];show();});el.addEventListener('pointerleave',()=>{at=null;show();});
  new MutationObserver(show).observe(el,{attributes:true,attributeFilter:['data-tip']});
}
document.addEventListener('mouseover',e=>{const t=e.target;if(!t.closest||t.closest('.rpb-orb-stage'))return;rpbOrbitLight(t.closest('.rpb-orb-legend [data-g]')?.dataset.g||'');},{passive:true});
// One picture for the life of the page; every refresh of the data moves it into the new card and only changes its numbers.
// o: {site, total, shot, period, facts: Map(ip → {country, flag, org, about}), groups: Map(kind → [[ip, requests, '' | 'banned' | 'challenged']])}
window.RootPatrolOrbit={kinds:Object.keys(RPB_ORB),get stage(){return RPB.orb;},draw(card,o){
  const box=document.createElement('div');box.className='rpb-orbit-box';card.append(box);const width=box.clientWidth||900,wide=width>=860,W=wide?width-RPB_ORB_SIDE:width;
  const groups=Object.keys(RPB_ORB).filter(k=>o.groups.get(k)?.length).map(k=>{const ips=o.groups.get(k);return {k,ips,req:ips.reduce((a,q)=>a+q[1],0),off:ips.filter(q=>q[2]).length};});
  const drawn=rpbOrbitTargets(rpbOrbGeometry(W),groups).drawn;facts=o.facts;rpbShotUrl=o.shot||'';
  box.innerHTML=(wide?'<div class="rpb-orb-wide"><div>':'')+'<p class="rpb-orb-sub">'+vtEsc(o.period)+(drawn<o.total?' · '+vtEsc(vtI18n.format('{shown} of {n} drawn',{shown:rpbNum(drawn),n:rpbNum(o.total)})):'')+'</p><div class="rpb-orb-slot"></div>'
    +(groups.length?rpbOrbitLegend(groups,W):'')+(wide?'</div>':'')+rpbOrbitGuide(wide).replace(' ontoggle="rpbOrbitGuideOpen(this)"','')+(wide?'</div>':'')+'<div class="rpb-tip" id="rpb-tip" hidden></div>';
  const more=box.querySelector('.rpb-orb-more');if(more)more.addEventListener('toggle',()=>{RPB.orbGuide=more.open;});
  if(!RPB.orb){RPB.orb=rpbOrbStage();tips(RPB.orb.el);}
  RPB.orb.set(o.site,o.total,groups,vtI18n.text('Bots around this website')+': '+o.site+', '+groups.map(q=>vtI18n.text(RPB_ORB[q.k][0])+' '+q.ips.length).join(', '));RPB.orb.mount(box.querySelector('.rpb-orb-slot'));
}};
})();
