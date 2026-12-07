{
'use strict';
const $=s=>document.querySelector(s);
const aviso=t=>{const m=$('#msg');
  if(!m)return;
  const p=document.createElement('p');
  p.textContent=t;
  m.replaceChildren(p);
  m.hidden=false};
// Monitor de erros local: nada sai do navegador, sem dados pessoais.
const ERROS=[];
function registra(tipo,det){ERROS.push({tipo,det:String(det).slice(0,200),t:Date.now()});
  if(ERROS.length>20)ERROS.shift();
  console.warn('[redes]',tipo,det)}
addEventListener('error',e=>{const el=e.target;
  if(el&&el!==window&&el.tagName)registra('recurso',el.src||el.href||'<'+el.tagName.toLowerCase()+'>');
  else registra('script',(e.message||'erro')+' '+(e.filename||'')+':'+(e.lineno||0))},true);
addEventListener('unhandledrejection',e=>registra('promessa',e.reason&&e.reason.message||e.reason));
// Valida cabos.json: tipos, faixas de lat/lon, nulos, listas vazias e duplicados.
const okLon=v=>typeof v==='number'&&isFinite(v)&&v>=-180&&v<=180,okLat=v=>typeof v==='number'&&isFinite(v)&&v>=-90&&v<=90;
function validarCabos(d){
  if(!d||typeof d!=='object'||!Array.isArray(d.c)||!Array.isArray(d.p))throw new Error('formato inválido');
  const porNome=new Map();let rej=0;
  for(const c of d.c){
    if(!Array.isArray(c)||typeof c[0]!=='string'||!Array.isArray(c[1])){rej++;continue}
    const nome=c[0].trim().slice(0,120);if(!nome){rej++;continue}
    const linhas=[];
    for(const fl of c[1]){
      if(!Array.isArray(fl)||fl.length<4||fl.length%2){rej++;continue}
      let ok=true;for(let i=0;i<fl.length;i+=2)if(!okLon(fl[i])||!okLat(fl[i+1])){ok=false;break}
      if(ok)linhas.push(fl);else rej++}
    if(!linhas.length)continue;
    if(porNome.has(nome))porNome.get(nome).push(...linhas);else porNome.set(nome,linhas)}
  const vistos=new Set(),p=[];
  for(let i=0;i+1<d.p.length;i+=2){const lo=d.p[i],la=d.p[i+1];
    if(!okLon(lo)||!okLat(la)){rej++;
    continue}const k=lo+','+la;
    if(vistos.has(k))continue;
    vistos.add(k);
    p.push(lo,la)}
  if(!porNome.size)throw new Error('nenhum cabo válido');
  if(rej)registra('dados',rej+' itens rejeitados em cabos.json');
  return{c:[...porNome],p}}
async function carregaCabos(){
  const ac=new AbortController(),to=setTimeout(()=>ac.abort(),15000);
  try{
    const r=await fetch('cabos.json',{credentials:'same-origin',redirect:'error',signal:ac.signal});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const ct=r.headers.get('content-type')||'';if(ct&&!/json/i.test(ct))throw new Error('tipo '+ct);
    const txt=await r.text();if(txt.length>5e6)throw new Error('arquivo grande demais');
    return validarCabos(JSON.parse(txt))}
  finally{clearTimeout(to)}}
const D2R=Math.PI/180,T=window.THREE,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const uv=(lat,lon)=>[Math.cos(lat*D2R)*Math.cos(lon*D2R),Math.sin(lat*D2R),-Math.cos(lat*D2R)*Math.sin(lon*D2R)];
const pad=n=>String(n).padStart(2,'0');
function sunNow(d){const start=Date.UTC(d.getUTCFullYear(),0,0),doy=(d-start)/864e5,h=d.getUTCHours()+d.getUTCMinutes()/60;
  return{lat:-23.44*Math.cos(2*Math.PI/365*(doy+10)),lon:-15*(h-12)}}
function act(lon,d){let h=(d.getUTCHours()+d.getUTCMinutes()/60+lon/15+48)%24;
  return h<6?.12+.1*(6-h)/6*(h<2?1:.5):.2+.8*Math.sin(Math.PI*(h-6)/18)}
function clock(){const d=new Date();
  $('#clk').textContent=pad(d.getHours())+':'+pad(d.getMinutes());
  $('#utc').textContent=pad(d.getUTCHours())+':'+pad(d.getUTCMinutes())}
clock();setInterval(clock,10000);
if(!T){aviso('O globo 3D não carregou neste navegador.')}else{try{
  const box=$('#gbox'),ren=new T.WebGLRenderer({canvas:$('#gc'),antialias:true,alpha:true});
  ren.setPixelRatio(Math.min(devicePixelRatio||1,2));ren.setClearColor(0,0);
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(35,1,.1,100);
  scene.add(new T.AmbientLight(0xffffff,.22));
  const G=new T.Group();scene.add(G);
  const sun=new T.DirectionalLight(0xfff3dd,1.15);G.add(sun);
  const V=(u,r=1)=>new T.Vector3(u[0]*r,u[1]*r,u[2]*r);
  const dotTex=(()=>{const c=document.createElement('canvas');
    c.width=c.height=32;
    const g=c.getContext('2d'),gr=g.createRadialGradient(16,16,0,16,16,16);
    gr.addColorStop(0,'#fff');
    gr.addColorStop(.55,'#fff');
    gr.addColorStop(.7,'rgba(255,255,255,0)');
    g.fillStyle=gr;
    g.fillRect(0,0,32,32);
    return new T.CanvasTexture(c)})();
  G.add(new T.Mesh(new T.SphereGeometry(.992,72,54),new T.MeshPhongMaterial({color:0x1a2850,emissive:0x04060f,shininess:18,specular:0x334477})));
  const bin=atob(MASK),bit=k=>(bin.charCodeAt(k>>3)>>(7-(k&7)))&1,lp=[];
  for(let lat=-89.5;lat<90;lat+=.9){const n=Math.max(1,Math.round(400*Math.cos(lat*D2R)));
    for(let k=0;k<n;k++){const lon=-180+(k+.5)*360/n,r=Math.min(179,Math.floor(90-lat)),c=Math.min(359,Math.floor(lon+180));
    if(bit(r*360+c))lp.push(...uv(lat,lon))}}
  const lg=new T.BufferGeometry();
    lg.setAttribute('position',new T.Float32BufferAttribute(lp,3));
    lg.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(lp.length),3));
  const landM=new T.PointsMaterial({size:.02,map:dotTex,transparent:true,alphaTest:.3,depthWrite:false,vertexColors:true});
    G.add(new T.Points(lg,landM));
  const sp=[];
    for(let i=0;i<700;i++){const u=uv(Math.asin(rnd()*2-1)/D2R,rnd()*360);
    sp.push(u[0]*30,u[1]*30,u[2]*30)}
  const sg=new T.BufferGeometry();
    sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));
    scene.add(new T.Points(sg,new T.PointsMaterial({color:0xffffff,size:.3,map:dotTex,transparent:true,opacity:.6,depthWrite:false})));
  const glowC=document.createElement('canvas');
    glowC.width=glowC.height=128;
    {const g=glowC.getContext('2d'),gr=g.createRadialGradient(64,64,40,64,64,64);
    gr.addColorStop(0,'rgba(110,140,255,.38)');
    gr.addColorStop(1,'rgba(110,140,255,0)');
    g.fillStyle=gr;
    g.fillRect(0,0,128,128)}
  const glow=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(glowC),transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    glow.scale.set(3.2,3.2,1);
    scene.add(glow);
  let sunV=new T.Vector3();
  function daylight(){const s=sunNow(new Date());
    sunV=V(uv(s.lat,s.lon));
    sun.position.copy(sunV).multiplyScalar(5);
    const col=lg.attributes.color,p=lg.attributes.position;
      for(let i=0;i<p.count;i++){const d=p.getX(i)*sunV.x+p.getY(i)*sunV.y+p.getZ(i)*sunV.z,t=Math.max(0,Math.min(1,d*4+.5));
      col.setXYZ(i,.24+.56*t,.28+.57*t,.48+.5*t)}col.needsUpdate=true}
  daylight();setInterval(daylight,60000);
  G.rotation.set(-.15,-Math.PI/2+40*D2R,0);
  let drag=null,auto=!still,idle=0;
  box.addEventListener('pointerdown',e=>{drag=[e.clientX,e.clientY];
    box.setPointerCapture(e.pointerId);
    auto=false;
    idle=0});
  box.addEventListener('pointermove',e=>{if(!drag)return;
    G.rotation.y+=(e.clientX-drag[0])*.006;
    G.rotation.x=Math.max(-1.2,Math.min(1.2,G.rotation.x+(e.clientY-drag[1])*.006));
    drag=[e.clientX,e.clientY]});
  const up=()=>{drag=null};
    box.addEventListener('pointerup',up);
    box.addEventListener('pointercancel',up);
  let W=1,H=1;
    const fit=()=>{W=box.clientWidth;
    H=box.clientHeight;
    if(!W)return;
    ren.setSize(W,H,false);
    cam.aspect=W/H;
    const t=Math.tan(17.5*D2R),need=W<700?1.2:1.28,dist=Math.max(need/t,need/(t*cam.aspect)),oy=W<700?.1:0;
    cam.position.set(0,oy,dist);
    cam.lookAt(0,oy,0);
    cam.updateProjectionMatrix();
    landM.size=Math.max(2.2,H/(2*t*dist)/120)*2*dist/H*1.6};
  const gro=new ResizeObserver(fit);gro.observe(box);fit();
  const polys=[],msgs=[],rings=[];let pk=null,wsum=[];
  const ringGeo=new T.RingGeometry(.012,.02,28);
  function flash(p){if(rings.length>40)return;
    const m=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xff6b57,transparent:true,side:T.DoubleSide,depthWrite:false}));
    m.position.copy(p);
    m.lookAt(p.clone().multiplyScalar(2));
    G.add(m);
    rings.push({m,t:0})}
  function weights(){const d=new Date();
    let s=0;
    wsum=polys.map(p=>s+=Math.pow(p.len,.6)*act(p.lon,d))}
  function pick(){const x=rnd()*wsum[wsum.length-1];
    let lo=0,hi=wsum.length-1;
    while(lo<hi){const m=(lo+hi)>>1;
    if(wsum[m]<x)lo=m+1;
    else hi=m}return lo}
  const tk=[];
  function start(){const i=pick(),p=polys[i],dir=rnd()<.5;
    msgs.push({p,dir,s:0,sp:.28+rnd()*.2});
    const nm=p.name;
    if(tk[0]!==nm){const k=tk.indexOf(nm);
    if(k>=0)tk.splice(k,1);
    tk.unshift(nm);
    tk.length=Math.min(tk.length,7);
    $('#tk').replaceChildren(...tk.map(n=>{const li=document.createElement('li');
    li.textContent=n;
    return li}))}}
  function at(p,s,out){let lo=0,hi=p.cum.length-1;
    while(lo<hi-1){const m=(lo+hi)>>1;
    if(p.cum[m]<=s)lo=m;
    else hi=m}const f=(s-p.cum[lo])/((p.cum[hi]-p.cum[lo])||1),a=lo*3,b=hi*3;
    return out.set(p.xyz[a]+(p.xyz[b]-p.xyz[a])*f,p.xyz[a+1]+(p.xyz[b+1]-p.xyz[a+1])*f,p.xyz[a+2]+(p.xyz[b+2]-p.xyz[a+2])*f)}
  carregaCabos().then(d=>{
    const seg=[],R=1.003;
    d.c.forEach(([name,lines])=>lines.forEach(fl=>{const pts=[];
      for(let i=0;i<fl.length;i+=2){const v=V(uv(fl[i+1],fl[i]));
      if(pts.length){const a=pts[pts.length-1],g=a.angleTo(v),n=Math.ceil(g/(1.5*D2R));
      for(let k=1;k<n;k++){const t=k/n,s=Math.sin(g);
      pts.push(a.clone().multiplyScalar(Math.sin((1-t)*g)/s).add(v.clone().multiplyScalar(Math.sin(t*g)/s)))}}pts.push(v)}
      if(pts.length<2)return;
        const xyz=new Float32Array(pts.length*3),cum=new Float32Array(pts.length);
        let L=0;
      pts.forEach((v,k)=>{xyz.set([v.x*R,v.y*R,v.z*R],k*3);
        if(k){L+=v.distanceTo(pts[k-1]);
        seg.push(pts[k-1].x*R,pts[k-1].y*R,pts[k-1].z*R,v.x*R,v.y*R,v.z*R)}cum[k]=L});
      const mid=pts[pts.length>>1];
        if(L>.002)polys.push({name,xyz,cum,len:L,lon:Math.atan2(-mid.z,mid.x)/D2R})}));
    const cg=new T.BufferGeometry();cg.setAttribute('position',new T.Float32BufferAttribute(seg,3));
    G.add(new T.LineSegments(cg,new T.LineBasicMaterial({color:0x5fe3c0,transparent:true,opacity:.32,depthWrite:false})));
    const lpp=[];for(let i=0;i<d.p.length;i+=2)lpp.push(...uv(d.p[i+1],d.p[i]).map(v=>v*1.004));
    const pg=new T.BufferGeometry();pg.setAttribute('position',new T.Float32BufferAttribute(lpp,3));
    const lpM=new T.PointsMaterial({color:0x5fe3c0,size:landM.size*1.15,map:dotTex,transparent:true,alphaTest:.3,depthWrite:false});
      G.add(new T.Points(pg,lpM));
    gro.disconnect();
      const gro2=new ResizeObserver(()=>{fit();
      lpM.size=landM.size*1.15});
      gro2.observe(box);
    pk=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshBasicMaterial({color:0xff6b57}),260*3);
      G.add(pk);
    $('#nc').textContent=d.c.length.toLocaleString('pt-BR');$('#msg').hidden=true;
    weights();setInterval(weights,60000);
    const n0=still?120:30;
      for(let i=0;i<n0;i++){start();
      const m=msgs[msgs.length-1];
      m.s=rnd()*m.p.len}
  }).catch(e=>{registra('cabos',e&&e.message);
    aviso('Não foi possível carregar os cabos. Recarregue a página para tentar de novo.')});
  const M=new T.Matrix4(),tmp=new T.Vector3();
  const PV=PAISES.map(c=>V(uv(c[1],c[2]),1.006)),pw=new T.Vector3(),pn=new T.Vector3();
  const PD=PAISES.map(c=>{const e=document.createElement('div');
    e.className='pa'+(c[3]>1e6?' g':'');
    e.textContent=c[0];
    e.style.display='none';
    $('#paises').appendChild(e);
    return{e,w:c[0].length*(c[3]>1e6?7.6:6.4)+6,on:false}});
  function paises(){const camN=cam.position.clone().normalize(),placed=[];
    PAISES.forEach((c,i)=>{const o=PD[i];
      pw.copy(PV[i]).applyMatrix4(G.matrixWorld);
      pn.copy(pw).normalize();
      let show=pn.dot(camN)>.3;
      let x=0,y=0;
      if(show){pw.project(cam);
        x=(pw.x+1)/2*W;
        y=(1-pw.y)/2*H;
        const r=[x-o.w/2,y-8,x+o.w/2,y+8];
        if(placed.some(q=>r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1]))show=false;
        else placed.push(r)}
      if(show!==o.on){o.e.style.display=show?'':'none';o.on=show}
      if(show)o.e.style.transform=`translate(${(x-o.w/2).toFixed(1)}px,${(y-7).toFixed(1)}px)`})}
  let last=performance.now(),acc=0;
  function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;
    if(auto)G.rotation.y+=dt*.05;else if(!drag&&!still&&(idle+=dt)>6)auto=true;
    if(pk){
      const target=W<700?150:220;
      if(!still){acc+=dt;while(acc>.02){acc-=.02;if(msgs.length<target)start()}}
      let c=0;
      for(let j=msgs.length-1;j>=0;j--){const m=msgs[j];if(!still)m.s+=dt*m.sp;
        if(m.s>=m.p.len){flash(at(m.p,m.dir?m.p.len:0,new T.Vector3()));msgs.splice(j,1);continue}
        for(let k=0;k<3;k++){const s=m.s-k*.012;
          if(s<0||c>=pk.count)continue;
          at(m.p,m.dir?m.p.len-s:s,tmp);
          const sc=.011-k*.003;
          M.makeScale(sc,sc,sc).setPosition(tmp.x,tmp.y,tmp.z);
          pk.setMatrixAt(c++,M)}}
      for(let k=c;k<pk.count;k++){M.makeScale(0,0,0);
        pk.setMatrixAt(k,M)}pk.instanceMatrix.needsUpdate=true;
      $('#n').textContent=msgs.length;
    }
    for(let j=rings.length-1;j>=0;j--){const r=rings[j];
      r.t+=dt;
      const s=1+r.t*4;
      r.m.scale.set(s,s,s);
      r.m.material.opacity=Math.max(0,1-r.t/.7);
      if(r.t>.7){G.remove(r.m);
      r.m.material.dispose();
      rings.splice(j,1)}}
    G.updateMatrixWorld();paises();ren.render(scene,cam);requestAnimationFrame(frame)}
  requestAnimationFrame(frame);
  $('#gc').addEventListener('webglcontextlost',e=>{e.preventDefault();
    registra('webgl','contexto perdido');
    aviso('O globo foi pausado pelo navegador. Ele volta sozinho em instantes.')});
  $('#gc').addEventListener('webglcontextrestored',()=>{$('#msg').hidden=true});
}catch(err){registra('init',err&&err.message);aviso('O globo 3D não carregou neste navegador.')}}
}