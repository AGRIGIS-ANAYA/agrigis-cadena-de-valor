/* =====================================================================
   AGRIGIS · Motor de zonificación (ZEE) — cálculo puro, sin pantalla.
   Trabaja sobre una malla en EPSG:3857. Cada criterio da un valor de 0 a 4
   por celda; los pesos y reglas los decide el usuario.
   Categorías: las cinco del reglamento peruano de ZEE (D.S. 087-2004-PCM);
   la productiva se separa en aptitud alta, media y baja.
===================================================================== */
(function(raiz){
"use strict";
const R = 6378137, RAD = Math.PI/180;
const CATS = [
  {id:0, k:"sin_datos",    t:"Sin datos suficientes", c:"#9e9e9e"},
  {id:1, k:"prod_alta",    t:"Zona productiva – aptitud alta", c:"#1a9641"},
  {id:2, k:"prod_media",   t:"Zona productiva – aptitud media", c:"#8fd14f"},
  {id:3, k:"prod_baja",    t:"Zona productiva – aptitud baja", c:"#ffe67a"},
  {id:4, k:"proteccion",   t:"Protección y conservación ecológica", c:"#1f78b4"},
  {id:5, k:"especial",     t:"Tratamiento especial", c:"#984ea3"},
  {id:6, k:"recuperacion", t:"Recuperación", c:"#e66101"},
  {id:7, k:"urbana",       t:"Urbana o industrial", c:"#a80000"}
];
const merc = (lng, lat)=>[R*lng*RAD, R*Math.log(Math.tan(Math.PI/4 + lat*RAD/2))];
const geo  = (x, y)=>[x/R/RAD, (2*Math.atan(Math.exp(y/R)) - Math.PI/2)/RAD];
const poligonos = g => !g ? [] : g.type==="Polygon" ? [g.coordinates] : g.type==="MultiPolygon" ? g.coordinates : g.type==="GeometryCollection" ? g.geometries.flatMap(poligonos) : [];

function bbox(g){
  let a=Infinity,b=Infinity,c=-Infinity,d=-Infinity;
  (function r(x){ if(typeof x[0]==="number"){ if(x[0]<a)a=x[0]; if(x[0]>c)c=x[0]; if(x[1]<b)b=x[1]; if(x[1]>d)d=x[1]; } else x.forEach(r); })(g.coordinates);
  return [a,b,c,d];
}
function areaHa(g){
  let t = 0;
  poligonos(g).forEach(p=>p.forEach((an,i)=>{
    let s = 0, la = 0; an.forEach(q=>la+=q[1]); la = la/an.length*RAD;
    const e2 = 0.00669437999014, w = 1-e2*Math.sin(la)**2, mx = RAD*R/Math.sqrt(w)*Math.cos(la), my = RAD*R*(1-e2)/Math.pow(w,1.5), x0 = an[0][0], y0 = an[0][1];
    for(let k=0;k<an.length-1;k++) s += (an[k][0]-x0)*mx*(an[k+1][1]-y0)*my - (an[k+1][0]-x0)*mx*(an[k][1]-y0)*my;
    t += (i?-1:1)*Math.abs(s/2);
  }));
  return Math.max(0,t)/1e4;
}
function dentro(g, lng, lat){
  return poligonos(g).some(p=>{
    let n = false;
    p.forEach(an=>{ for(let i=0,j=an.length-1;i<an.length;j=i++){ const a=an[i], b=an[j]; if((a[1]>lat)!==(b[1]>lat) && lng < (b[0]-a[0])*(lat-a[1])/(b[1]-a[1])+a[0]) n = !n; } });
    return n;
  });
}

/* Malla que cubre la zona: celda elegida o la menor que no pase de maxCeldas */
function malla(zona, resM, maxCeldas){
  const b = bbox(zona), p = merc(b[0],b[1]), q = merc(b[2],b[3]), lat = (b[1]+b[3])/2, k = Math.cos(lat*RAD);
  const opciones = [1,2,5,10,15,20,30,45,60,90,120,180,250,350,500,1000,2000];
  let real = resM || opciones.find(o=>((q[0]-p[0])*k/o)*((q[1]-p[1])*k/o) <= (maxCeldas||160000)) || 2000;
  const res = real/k, x0 = Math.floor(p[0]/res-1)*res, y1 = Math.ceil(q[1]/res+1)*res;
  const g = {x0, y1, res, real, W: Math.ceil((q[0]-x0)/res)+1, H: Math.ceil((y1-p[1])/res)+1, haCelda: real*real/1e4};
  g.mask = new Uint8Array(g.W*g.H); rasterizar(zona, g, 1, g.mask);
  return g;
}
/* Relleno por líneas de barrido en el centro de cada celda */
function rasterizar(geom, g, val, out){
  poligonos(geom).forEach(pol=>{
    const an = pol.map(r=>r.map(c=>{ const m = merc(c[0],c[1]); return [(m[0]-g.x0)/g.res, (g.y1-m[1])/g.res]; }));
    let mi=Infinity, ma=-Infinity; an[0].forEach(c=>{ if(c[1]<mi)mi=c[1]; if(c[1]>ma)ma=c[1]; });
    for(let r=Math.max(0,Math.floor(mi)); r<=Math.min(g.H-1,Math.ceil(ma)); r++){
      const y = r+0.5, xs = [];
      an.forEach(a=>{ for(let i=0,j=a.length-1;i<a.length;j=i++){ const p=a[j], q=a[i]; if((p[1]>y)!==(q[1]>y)) xs.push(p[0]+(y-p[1])*(q[0]-p[0])/(q[1]-p[1])); } });
      xs.sort((u,v)=>u-v);
      for(let k=0;k+1<xs.length;k+=2){ const a = Math.max(0,Math.ceil(xs[k]-0.5)), b = Math.min(g.W-1,Math.ceil(xs[k+1]-0.5)-1); for(let c=a;c<=b;c++) out[r*g.W+c] = val; }
    }
  });
  return out;
}
/* Distancia (m) a líneas: por bandas, marcando las celdas que toca cada línea y propagando */
function distanciaLineas(geoms, g, tope){
  const N = g.W*g.H, d = new Float32Array(N).fill(1e9), m = Math.ceil(tope/g.real), W2 = g.W, H2 = g.H;
  geoms.forEach(gm=>{
    const ls = gm.type==="LineString" ? [gm.coordinates] : gm.type==="MultiLineString" ? gm.coordinates : [];
    ls.forEach(l=>{ for(let i=1;i<l.length;i++){ const a = merc(...l[i-1]), b = merc(...l[i]), x0=(a[0]-g.x0)/g.res, y0=(g.y1-a[1])/g.res, x1=(b[0]-g.x0)/g.res, y1=(g.y1-b[1])/g.res;
      if(Math.max(x0,x1)<0||Math.min(x0,x1)>W2||Math.max(y0,y1)<0||Math.min(y0,y1)>H2) continue;
      const n = Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)*2)); for(let k=0;k<=n;k++){ const c=Math.floor(x0+(x1-x0)*k/n), r=Math.floor(y0+(y1-y0)*k/n); if(c>=0&&r>=0&&c<W2&&r<H2) d[r*W2+c]=0; } } });
  });
  const D = Math.SQRT2; /* dos pasadas (chaflán) */
  for(let r=0;r<H2;r++) for(let c=0;c<W2;c++){ const i=r*W2+c; if(c) d[i]=Math.min(d[i],d[i-1]+1); if(r){ d[i]=Math.min(d[i],d[i-W2]+1); if(c) d[i]=Math.min(d[i],d[i-W2-1]+D); if(c<W2-1) d[i]=Math.min(d[i],d[i-W2+1]+D); } }
  for(let r=H2-1;r>=0;r--) for(let c=W2-1;c>=0;c--){ const i=r*W2+c; if(c<W2-1) d[i]=Math.min(d[i],d[i+1]+1); if(r<H2-1){ d[i]=Math.min(d[i],d[i+W2]+1); if(c<W2-1) d[i]=Math.min(d[i],d[i+W2+1]+D); if(c) d[i]=Math.min(d[i],d[i+W2-1]+D); } }
  for(let i=0;i<N;i++) d[i] = Math.min(d[i],1e6)*g.real;
  return d;
}

/* criterios: [{rol:'produce'|'protege'|'riesgo'|'conflicto', peso, valor:Float32Array(0..4|NaN), fijo:Uint8Array|null}]
   reglas: {protege, riesgo, conflicto, alta, media} */
function calcular(g, criterios, reglas){
  const N = g.W*g.H, cat = new Uint8Array(N).fill(255), pun = new Float32Array(N).fill(NaN), ro = {produce:[],protege:[],riesgo:[],conflicto:[]};
  criterios.forEach(c=>{ if(ro[c.rol] && c.peso>0) ro[c.rol].push(c); });
  const media = (L,i)=>{ let s=0,w=0; for(const c of L){ const v=c.valor[i]; if(v===v){ s+=v*c.peso; w+=c.peso; } } return w ? s/w : NaN; };
  const maxi  = (L,i)=>{ let m=NaN; for(const c of L){ const v=c.valor[i]; if(v===v && !(m>=v)) m=v; } return m; };
  for(let i=0;i<N;i++){
    if(!g.mask[i]) continue;
    let f = 0; for(const c of criterios) if(c.fijo && c.fijo[i]){ f = f===7 ? 7 : c.fijo[i]===7 ? 7 : (f===4 ? 4 : c.fijo[i]); }
    const P = media(ro.produce,i), C = media(ro.protege,i), K = maxi(ro.riesgo,i), U = maxi(ro.conflicto,i);
    pun[i] = P;
    if(f) cat[i] = f;
    else if(U >= reglas.conflicto) cat[i] = 6;
    else if(K >= reglas.riesgo) cat[i] = 4;
    else if(C >= reglas.protege && !(P > C)) cat[i] = 4;
    else if(P !== P) cat[i] = C >= reglas.protege ? 4 : 0;
    else cat[i] = P >= reglas.alta ? 1 : P >= reglas.media ? 2 : 3;
  }
  return {cat, pun};
}
function etiquetar(cat, g){
  const N=g.W*g.H, lab=new Int32Array(N).fill(-1), tam=[], cs=[], pila=new Int32Array(N); let n=0;
  for(let s=0;s<N;s++){ if(cat[s]===255||lab[s]>=0) continue; let t=0, p=0; pila[p++]=s; lab[s]=n; const v=cat[s];
    while(p){ const i=pila[--p]; t++; const c=i%g.W; if(c&&lab[i-1]<0&&cat[i-1]===v){lab[i-1]=n;pila[p++]=i-1;} if(c<g.W-1&&lab[i+1]<0&&cat[i+1]===v){lab[i+1]=n;pila[p++]=i+1;} if(i>=g.W&&lab[i-g.W]<0&&cat[i-g.W]===v){lab[i-g.W]=n;pila[p++]=i-g.W;} if(i<N-g.W&&lab[i+g.W]<0&&cat[i+g.W]===v){lab[i+g.W]=n;pila[p++]=i+g.W;} }
    tam.push(t); cs.push(v); n++; }
  return {lab, tam, cs, n};
}
/* Une las manchas menores a la unidad mínima con la zona vecina que más las rodea */
function generalizar(cat, g, minCeldas){
  for(let v=0; v<6; v++){
    const E = etiquetar(cat,g), chico = E.tam.map(t=>t<minCeldas); if(!chico.some(Boolean)) break;
    const vec = new Map();
    const suma = (a,b)=>{ if(E.lab[a]===E.lab[b] || E.lab[b]<0 || E.lab[a]<0 || !chico[E.lab[a]]) return; if(E.tam[E.lab[b]] < E.tam[E.lab[a]]) return; const m = vec.get(E.lab[a])||new Map(); m.set(cat[b],(m.get(cat[b])||0)+1); vec.set(E.lab[a],m); };
    for(let i=0;i<cat.length;i++){ if(i%g.W<g.W-1){ suma(i,i+1); suma(i+1,i); } if(i+g.W<cat.length){ suma(i,i+g.W); suma(i+g.W,i); } }
    if(!vec.size) break;
    const nuevo = new Map(); vec.forEach((m,l)=>{ let b=-1,k=0; m.forEach((x,c)=>{ if(x>b){b=x;k=c;} }); nuevo.set(l,k); });
    let cambio = false; for(let i=0;i<cat.length;i++){ const l=E.lab[i]; if(l>=0&&nuevo.has(l)&&cat[i]!==nuevo.get(l)){ cat[i]=nuevo.get(l); cambio = true; } }
    if(!cambio) break;
  }
  return cat;
}
function dp(p, tol){ /* Douglas-Peucker sobre [x,y] */
  const n=p.length; if(n<3) return p; const k=new Uint8Array(n); k[0]=k[n-1]=1; const s=[[0,n-1]];
  while(s.length){ const [a,b]=s.pop(), A=p[a], B=p[b], dx=B[0]-A[0], dy=B[1]-A[1], L=Math.hypot(dx,dy); let m=0,im=-1;
    for(let i=a+1;i<b;i++){ const d = L ? Math.abs((p[i][0]-A[0])*dy-(p[i][1]-A[1])*dx)/L : Math.hypot(p[i][0]-A[0],p[i][1]-A[1]); if(d>m){m=d;im=i;} }
    if(m>tol){ k[im]=1; s.push([a,im],[im,b]); } }
  return p.filter((_,i)=>k[i]);
}
/* Celdas → polígonos que comparten exactamente el mismo borde (sin huecos ni traslapes) */
function poligonizar(cat, g, tol){
  const E = etiquetar(cat,g), W1 = g.W+1, at = (c,r)=> c<0||r<0||c>=g.W||r>=g.H ? -1 : E.lab[r*g.W+c];
  const sal = Array.from({length:E.n},()=>new Map());
  const poner = (l,a,d)=>{ const m = sal[l], x = m.get(a); if(x) x.push(d); else m.set(a,[d]); };
  for(let r=0;r<g.H;r++) for(let c=0;c<g.W;c++){ const l=at(c,r); if(l<0) continue;
    if(at(c,r-1)!==l) poner(l,r*W1+c,0); if(at(c+1,r)!==l) poner(l,r*W1+c+1,1); if(at(c,r+1)!==l) poner(l,(r+1)*W1+c+1,2); if(at(c-1,r)!==l) poner(l,(r+1)*W1+c,3); }
  const paso=[1,W1,-1,-W1];
  const nudo = v=>{ const c=v%W1, r=(v-c)/W1, a=at(c-1,r-1), b=at(c,r-1), d=at(c-1,r), e=at(c,r); return new Set([a,b,d,e]).size>2 || (a===e && b===d && a!==b) || (a===e && b!==d && a!==b) || (b===d && a!==e && a!==b); };
  const xy = v=>[v%W1, Math.floor(v/W1)];
  const arco = a=>{ /* siempre en el mismo sentido para que ambos lados salgan iguales */
    let inv = false, b = a; const cerrado = a[0]===a[a.length-1];
    if(a[0]>a[a.length-1] || (cerrado && a[1]>a[a.length-2])){ b = a.slice().reverse(); inv = true; }
    let s;
    if(cerrado){ const p = b.map(xy); let m=0,im=1; p.forEach((q,i)=>{ const d=Math.hypot(q[0]-p[0][0],q[1]-p[0][1]); if(d>m){m=d;im=i;} }); s = dp(p.slice(0,im+1),tol).concat(dp(p.slice(im),tol).slice(1)); }
    else s = dp(b.map(xy),tol);
    return inv ? s.reverse() : s;
  };
  const aGeo = p=>{ const q = geo(g.x0+p[0]*g.res, g.y1-p[1]*g.res); return [+q[0].toFixed(6), +q[1].toFixed(6)]; };
  const out = [];
  for(let l=0;l<E.n;l++){
    const m = sal[l], anillos = [];
    for(const [ini] of m){
      while(m.get(ini) && m.get(ini).length){
        let v=ini, d=m.get(ini).shift(); const ring=[v], d0=d;
        for(;;){ v+=paso[d]; if(v===ini){ const q=m.get(v); if(!q||!q.length||!q.includes((d+1)%4)) break; } ring.push(v); const q=m.get(v); if(!q||!q.length) break; let k=q.indexOf((d+1)%4); if(k<0) k=q.indexOf(d); if(k<0) k=q.indexOf((d+3)%4); d=q.splice(k,1)[0]; }
        /* si pasa dos veces por el mismo vértice, se separa en anillos simples */
        const pila=[], pos=new Map(); ring.push(ini);
        for(const q of ring){ if(pos.has(q)){ const k=pos.get(q), sub=pila.splice(k+1); sub.forEach(x=>pos.delete(x)); if(sub.length>2) anillos.push([q,...sub,q]); } else { pos.set(q,pila.length); pila.push(q); } }
      }
    }
    const reg = anillos.map(ring=>{
      let n=ring.length-1, k0=-1; for(let i=0;i<n;i++) if(nudo(ring[i])){ k0=i; break; }
      let pts;
      if(k0<0){ let mi=0; for(let i=1;i<n;i++) if(ring[i]<ring[mi]) mi=i; const rr=[]; for(let i=0;i<=n;i++) rr.push(ring[(mi+i)%n]); pts = arco(rr); }
      else { pts=[]; let a=[ring[k0]]; for(let i=1;i<=n;i++){ const v=ring[(k0+i)%n]; a.push(v); if(nudo(v)){ const s=arco(a); pts = pts.concat(pts.length?s.slice(1):s); a=[v]; } } }
      if(pts.length<4) pts = ring.map(xy);
      let s=0; for(let i=0;i<pts.length-1;i++) s += pts[i][0]*pts[i+1][1]-pts[i+1][0]*pts[i][1];
      return {pts, s};
    }).sort((a,b)=>Math.abs(b.s)-Math.abs(a.s));
    if(!reg.length) continue;
    out.push({cat:E.cs[l], celdas:E.tam[l], geom:{type:"Polygon", coordinates:reg.map(r=>r.pts.map(aGeo))}});
  }
  return out.sort((a,b)=>b.celdas-a.celdas);
}
raiz.ZEEMotor = {CATS, merc, geo, bbox, areaHa, dentro, poligonos, malla, rasterizar, distanciaLineas, calcular, generalizar, poligonizar, etiquetar};
})(typeof window!=="undefined" ? window : module.exports);
