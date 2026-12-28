// Layout «hojas»: carta digital con una hoja por categoría (cambio horizontal plano, scroll vertical propio),
// índice inferior fijo, rutas compartibles (#/categoria y #/categoria/plato) con History API,
// capa de plato (historia, maridaje, vuelta a la carta) y eventos de analítica.
// Todo el contenido sale de resto.json (junto a la página): nada de precios ni textos en el código.
(async()=>{
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const base=location.pathname.replace(/[^/]*$/,'');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const qs=new URLSearchParams(location.search),origen=qs.get('o')||'directo',dbg=qs.has('debug');
if('scrollRestoration' in history)history.scrollRestoration='manual';

// ── analítica (stub: sin backend; deja los eventos en window.dataLayer y window.__eventos) ──
const eventos=window.__eventos=[];window.dataLayer=window.dataLayer||[];
const track=(ev,p={})=>{const e={ev,origen,...p};eventos.push(e);window.dataLayer.push({event:'carta_'+ev,...e});if(dbg)console.debug('[carta]',e)};

// ── datos ──
const app=$('#app');
let cfg=null,dir=base;
// Una versión puede extender el contenido de otra (`extiende`) y solo cambiar `resto` (listado, nombre, tema…): un solo contenido, varios modelos.
try{const r=await fetch(base+'resto.json');if(!r.ok)throw 0;cfg=await r.json();
 if(cfg.extiende){const b=await (await fetch(cfg.extiende)).json();dir=cfg.extiende.replace(/[^/]*$/,'');b.resto={...b.resto,...cfg.resto,tema:{...b.resto.tema,...(cfg.resto||{}).tema}};cfg=b}}catch(e){cfg=null}
if(!cfg||!cfg.secciones){app.innerHTML='<div class="carga"><p>No pudimos cargar la carta.</p><button class="btn-v" id="reintentar" style="width:auto;padding:0 28px">Reintentar</button></div>';$('#reintentar').onclick=()=>location.reload();return}
const R=cfg.resto,M=cfg.marian,T=R.tema,root=document.documentElement.style;
[['bg',T.fondo],['tx',T.texto],['ac',T.acento],['cab',T.cabecera],['cabtx',T.cabeceraTexto],['pi',T.piedra||T.cabecera]].forEach(([k,v])=>root.setProperty('--'+k,v));
// Favicon propio de cada carta: inicial del nombre sobre el color de cabecera (si el tema lo trae), en SVG.
{try{const hx=v=>/^#[0-9a-f]{6}$/i.test(v||'')?v:null,bgc=hx(T.cabecera)||hx(T.acento)||'#2B2B2B',fg=hx(T.cabeceraTexto)||'#FFFFFF',ini=(String(R.nombre||'').replace(/[^\p{L}\p{N}]/gu,'')[0]||'•').toUpperCase().replace(/[&<>"]/g,''),
 svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bgc}"/><text x="32" y="45" text-anchor="middle" font-family="Georgia,serif" font-size="40" font-weight="700" fill="${fg}">${ini}</text></svg>`;
 let l=document.querySelector('link[rel~="icon"]');if(!l){l=document.createElement('link');l.rel='icon';document.head.appendChild(l)}l.type='image/svg+xml';l.href='data:image/svg+xml,'+encodeURIComponent(svg)}catch(e){}}
// Texto de la marca en la cabecera (leyenda junto al logo, nombre sin logo): usa el color de cabecera si se lee sobre el fondo; si no (cartas oscuras), el acento o el texto.
{const L=h=>{const m=/^#?([0-9a-f]{6})$/i.exec(h||'');if(!m)return null;const c=[0,2,4].map(i=>{const v=parseInt(m[1].substr(i,2),16)/255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]},C=(a,b)=>{const x=L(a),y=L(b);return x==null||y==null?21:(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};root.setProperty('--ley',C(T.cabecera,T.fondo)>=3?T.cabecera:(C(T.acento,T.fondo)>=3?T.acento:T.texto))}
// ── portada: textura + logo ~2 s y se desliza hacia arriba descubriendo la carta (prototipo: R.portada o ?portada=papel|piedra|cemento|lino) ──
{const P=Object.assign({},R.portada&&typeof R.portada==='object'?R.portada:{}),q=qs.get('portada');if(q){P.textura=q;if(qs.get('ms'))P.ms=+qs.get('ms')}
 const TX={papel:{f:'.8',o:4,s:1.1,az:225,el:62},cemento:{f:'.055',o:4,s:2.2,az:225,el:58},piedra:{f:'.018 .03',o:5,s:5.5,az:235,el:50},lino:{f:'.9 .025',o:3,s:1.3,az:225,el:62}};
 const seen=(()=>{try{return sessionStorage.getItem('pt:'+base)}catch(e){return null}})();
 if(TX[P.textura]&&(q||!seen)){
  try{sessionStorage.setItem('pt:'+base,'1')}catch(e){}
  const t=TX[P.textura],base0=/^#[0-9a-f]{6}$/i.test(P.color||'')?P.color:/^#[0-9a-f]{6}$/i.test(T.cabecera||'')?T.cabecera:'#444444',ms=Math.min(4000,Math.max(800,+P.ms||2000));
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><filter id="f" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="${t.f}" numOctaves="${t.o}" seed="7" stitchTiles="stitch" result="n"/><feDiffuseLighting in="n" surfaceScale="${t.s}" diffuseConstant="1" lighting-color="rgb(146,146,146)" result="l"><feDistantLight azimuth="${t.az}" elevation="${t.el}"/></feDiffuseLighting><feFlood flood-color="${base0}" result="c"/><feBlend in="c" in2="l" mode="overlay"/></filter><rect width="512" height="512" filter="url(#f)"/></svg>`;
  const d=document.createElement('div');d.className='pt';d.setAttribute('aria-hidden','true');
  d.style.backgroundColor=base0;d.style.backgroundImage=`url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const PL=typeof P.logo==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(P.logo)?P.logo:R.logo,lg=PL&&/^data:image\/(png|jpeg|webp);base64,/.test(PL);
  d.innerHTML=`<div class="pti">${lg?`<img src="${esc(PL)}" alt="">`:`<b class="ptn">${esc(R.nombre)}</b>`}</div>`;
  document.body.appendChild(d);document.documentElement.classList.add('ptv');
  let hecho=false;const fin=()=>{if(hecho)return;hecho=true;d.classList.add('sale');setTimeout(()=>{d.remove();document.documentElement.classList.remove('ptv')},reduce.matches?400:1000)};
  requestAnimationFrame(()=>d.classList.add('ve'));
  d.addEventListener('click',fin);setTimeout(fin,ms);
 }}
root.setProperty('--mas',(Math.max(0,Math.min(10,Number(T.textoMas)||0)))+'px');root.setProperty('--ft',`'${T.titulos}',serif`);root.setProperty('--fb',`'${T.cuerpo}',sans-serif`);root.setProperty('--wt',T.pesoTitulos||500);document.documentElement.classList.toggle('fina',T.escala==='fina');document.documentElement.classList.toggle('col2',Number(T.paleta)===2);if(T.nombreTam)root.setProperty('--nm',T.nombreTam+'px');if(T.precioTam)root.setProperty('--pr',T.precioTam+'px');
const fam=(n,w)=>`family=${n.replace(/ /g,'+')}:wght@${w}`;
// El bloque de Marian usa siempre la identidad de Marian.
$('#gf').href=`https://fonts.googleapis.com/css2?${[fam('Instrumental Serif','400'),fam('Nunito','400;600'),fam('Nunito Sans','700')].join('&')}&display=swap`;
// Tipografías de la carta en una hoja aparte: si una no carga, no se pierden las de Marian.
{const ws=[...new Set([+T.pesoTitulos||500,400,500,600])].sort((a,b)=>a-b).join(';'),fl=document.createElement('link');fl.rel='stylesheet';fl.href=`https://fonts.googleapis.com/css2?${(T.titulos===T.cuerpo?[fam(T.titulos,ws)]:[fam(T.titulos,String(+T.pesoTitulos||500)),fam(T.cuerpo,'400;500;600')]).join('&')}&display=swap`;document.head.appendChild(fl)}
const ext=u=>/^https?:/.test(u);
const imgSrc=(u,w)=>ext(u)?(/images\.unsplash\.com|plus\.unsplash\.com/.test(u)?u.replace(/([?&])w=\d+/,'$1w='+w).replace(/&h=\d+/,''):u):dir+u;
const imgAttr=u=>ext(u)?' referrerpolicy="no-referrer"':'';
const fmt=p=>p==null||p===''?'':typeof p==='number'?'$'+String(p).replace(/\B(?=(\d{3})+(?!\d))/g,'.'):String(p);
const num=i=>String(i+1).padStart(2,'0');

const CON=R.listado==='conciso';
// Pedido de mesa: solo si la carta lo habilita y la mesa viene identificada (?m=N desde el QR; ?demo para probar).
let PED=null,PEDCTX=null,PEDON=false,PAUSA=false;
{const qE=qs.get('e'),m=qs.get('m')||(qs.has('demo')?'3':null);if(m)try{sessionStorage.setItem('gratto_m',m)}catch(_){}
 const slug=(dir.replace(/[^\w-]/g,'')==='demo'&&/^demo-[a-z0-9]{16}$/.test(qs.get('c')||''))?qs.get('c'):(dir.replace(/[^\w-]/g,'')||'carta'); // demostración en vivo: cada visita tiene su comercio de prueba
 const servidor=qs.has('local')?'':(()=>{const q=qs.get('srv');return q&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(q)?q:(R.servidor||'')})();
 let mesa=m||null;
 // Etiqueta de la hoja (?e=<hoja>.<n>): Gratto sabe a qué mesa corresponde. El cliente no ve ese número.
 if(!mesa&&qE&&R.pedido&&/^[a-z0-9]{3,20}(\.\d{1,2})?$/.test(qE)){try{const r=await fetch(servidor+'/api/'+slug+'/qr/'+qE,{cache:'no-store'});if(r.ok){const j=await r.json();if(j&&j.mesa){mesa=String(j.mesa);try{sessionStorage.setItem('gratto_m',mesa)}catch(_){}}}}catch(_){}}
 if(!mesa&&!qE)try{mesa=sessionStorage.getItem('gratto_m')}catch(_){}
 if(R.pedido&&mesa){PEDCTX={mesa:String(mesa).replace(/[^\w-]/g,'').slice(0,6),comercio:slug,demo:qs.has('demo'),servidor};
  // El carro (cantidades, "Mi pedido", enviar) solo aparece si el comercio lo tiene habilitado y activo. Si no se puede saber, no se ofrece.
  if(PEDCTX.demo||qs.has('local')||!servidor&&!R.servidor)PEDON=true;else try{const c=await fetch(servidor+'/api/'+slug+'/config',{cache:'no-store'});{const j=c.ok?await c.json():null;PEDON=!!j&&j.pedido===true;PAUSA=!!j&&j.pausa===true}}catch(_){PEDON=false}}}

// Capa de estado del comercio (opt-in: resto.estado = slug). Suspensiones, precios, altas y bajas hechas con la herramienta de apoyo.
let PROMOS=[],PROMO_VISTA=null;
if(R.estado)try{const r=await fetch('/api/estado/'+encodeURIComponent(R.estado),{cache:'no-cache'});if(r.ok){const e=await r.json();PROMOS=Array.isArray(e.promos)?e.promos:[];
 {const C=e.cats||{};(C.altas||[]).forEach(a=>cfg.secciones.push({id:a.id,titulo:a.titulo,items:[]}));cfg.secciones.forEach(s=>{const m=(C.mod||{})[s.id];if(m){if(m.titulo)s.titulo=m.titulo;if(m.oculta!==undefined)s.oculta=m.oculta}});if(C.orden&&C.orden.length){const p=new Map(C.orden.map((x,i)=>[x,i]));cfg.secciones=cfg.secciones.map((s,i)=>[s,i]).sort((a,b)=>((p.has(a[0].id)?p.get(a[0].id):1e6)-(p.has(b[0].id)?p.get(b[0].id):1e6))||a[1]-b[1]).map(x=>x[0])}}
 cfg.secciones.forEach(s=>{s.items=(s.items||[]).filter(i=>!(e.bajas||[]).includes(i.id)).map(i=>{const o=(e.items||{})[i.id];if(!o)return i;const n={...i};if(o.nombre)n.nombre=o.nombre;if(o.desc!==undefined)n.desc=o.desc;if(o.precio!=null)n.precio=o.precio;if(o.vp&&n.variantes)n.variantes=n.variantes.map(v=>o.vp[v.n]!=null?{...v,p:o.vp[v.n]}:v);if(o.off)n.agotado=true;return n});
  (e.altas||[]).filter(a=>a.seccion===s.id).forEach(a=>s.items.push({id:a.id,nombre:a.nombre,desc:a.desc,precio:a.precio}))})}}catch(_){}
const SECS=cfg.secciones.filter(s=>!s.oculta);
const H=SECS.map(s=>({id:s.id,titulo:s.titulo,corto:s.corto||s.titulo,s}));
if(M){const j=M.despuesDe&&M.despuesDe!=='final'?H.findIndex(h=>h.id===M.despuesDe):-1,m={id:'marian',titulo:M.titulo,corto:M.corto||M.titulo,marian:true};j>=0?H.splice(j+1,0,m):H.push(m)}
if(R.cierre&&R.cierre.src)H.push({id:'cierre',titulo:R.cierre.titulo||R.nombre||'',corto:'',cierre:true});
const N=H.length,ND=H.filter(h=>!h.cierre).length;
const ITEMS=new Map(),ED=new Map();
SECS.forEach(s=>s.items.forEach(it=>ITEMS.set(it.id,{it,sec:s})));
(cfg.editorial||[]).forEach(e=>{if(ITEMS.has(e.plato))ED.set(e.plato,e)});
const DET=id=>{const x=ITEMS.get(id);return ED.has(id)||!!(x&&(x.it.foto||(CON&&x.it.desc&&x.it.desc.length>60&&x.sec.ficha!==false)))};
if(PEDCTX&&PEDON)try{PED=(await import('/js/pedido-ui.js')).crear({...PEDCTX,esc,fmt,track,ITEMS,mozo:(R.mozo&&R.mozo.nombre)||''})}catch(_){PED=null}

// Promociones (módulo opcional): un producto suspendido, quitado, sin esa versión o de una categoría oculta saca la promo entera.
// Con pedido desde el celular no se ofrecen hasta que Gratto pueda tomarlas con su precio.
const falta=p=>p.productos.filter(q=>{const x=ITEMS.get(q.id);return !x||x.it.agotado||(q.variante?!(x.it.variantes||[]).some(v=>v.n===q.variante):!!(x.it.variantes||[]).length)});
{const t=qs.get('promo');if(t&&R.estado)try{const r=await fetch('/api/promos/vista/'+encodeURIComponent(t),{cache:'no-store'}),j=await r.json();PROMO_VISTA=r.ok&&j.slug===R.estado?{promo:j.promo}:{error:j.error||'No pudimos abrir la vista previa.'}}catch(_){PROMO_VISTA={error:'No pudimos abrir la vista previa.'}}}
PROMOS=PED?[]:PROMOS.filter(p=>!falta(p).length);
const PROMO_DE=new Map();// Si la promo es un solo producto, ese producto ya la muestra en la lista: «Ver promo» ahí sería redundante.
PROMOS.forEach((p,i)=>(p.productos.length>1||p.productos[0].cantidad>1)&&p.productos.forEach(q=>{if(!PROMO_DE.has(q.id))PROMO_DE.set(q.id,i)}));

// ── marcado ──
const LEAF='<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path d="M16 29V16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><path d="M16 18C9 18 5.5 12.5 6 5c6.500.5 10 4.500 10 13Z" fill="currentColor"/><path d="M16 16c0-7 3.500-11 9.500-11.500C26 10.500 23 16 16 16Z" fill="currentColor" opacity=".8"/></svg>';
const ARR='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const chev=d=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const vr=it=>(it.variantes||[]).filter(v=>v.p!=null&&v.p!=='').map(v=>`<li><span>${esc(v.n)}</span><b>${esc(fmt(v.p))}</b>${PED?PED.btn(it,v):''}</li>`).join('');
const itemHTML=(it,s)=>{const e=DET(it.id),v=vr(it),h=`#/${esc(s.id)}/${esc(it.id)}`,th=it.foto&&!CON?`<img class="th"${/^\d{1,2}\/\d{1,2}$/.test(R.miniatura||'')?` style="aspect-ratio:${R.miniatura}"`:''} src="${esc(imgSrc(it.foto.src,320))}"${imgAttr(it.foto.src)} alt="" loading="lazy" decoding="async" onerror="this.remove()">`:'';
const go=PED?(it.variantes?'<span class="add-vacio"></span>':PED.btn(it)):`<span class="go" aria-hidden="true">${(e&&!ED.has(it.id))?chev('M9 5l7 7-7 7'):''}</span>`;const ico=e&&!ED.has(it.id);
return `<article class="it${e?' ed':''}${th?' cf':(CON?'':' nf')}${it.agotado?' agotado':''}" id="it-${esc(it.id)}"><div class="r"><h3>${e?`<a class="pl" href="${h}">${esc(it.nombre)}</a>`:esc(it.nombre)}</h3>${it.agotado?'<span class="ag">Agotado</span>':(it.variantes?'':`<span class="p">${esc(fmt(it.precio))}</span>`)}${go}</div>${(!CON||!e)&&(it.resumen||it.desc)?`<p class="d">${esc(it.resumen||it.desc)}</p>`:''}${v?`<ul class="vr">${v}</ul>`:''}${e&&!ico?`<a class="mas" href="${h}" tabindex="-1" aria-hidden="true">${ED.has(it.id)?'Historia y maridaje':'Ver el plato'} ${ARR}</a>`:''}${PROMO_DE.has(it.id)?`<button class="vpromo" data-promo="${PROMO_DE.get(it.id)}" aria-haspopup="dialog">Ver promo</button>`:''}${th}</article>`};
const RM=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;
const reel=r=>{if(!r||!r.src)return'';const u=x=>ext(x)?x:dir+x;return `<div class="reel"><video src="${esc(u(r.src))}"${r.poster?` poster="${esc(u(r.poster))}"`:''} muted loop playsinline preload="metadata"${RM?' controls':' autoplay'} aria-label="${esc(r.titulo||'Video')}"></video>${r.titulo?`<p class="rt">${esc(r.titulo)}</p>`:''}</div>`};
const pant=r=>{const u=x=>ext(x)?x:dir+x;return `<figure class="pant"><video src="${esc(u(r.src))}"${r.poster?` poster="${esc(u(r.poster))}"`:''} muted loop playsinline preload="none" aria-label="${esc(r.titulo||'Video')}"${r.foco?` style="object-position:${esc(r.foco)}"`:''}${RM?' controls':''}></video>${r.titulo?`<figcaption>${esc(r.titulo)}</figcaption>`:''}</figure>`};
const pantF=r=>{const u=x=>ext(x)?x:dir+x,k=+r.k||.5625;return `<figure class="pantf" style="--k:${k}"><video src="${esc(u(r.src))}"${r.poster?` poster="${esc(u(r.poster))}"`:''} muted loop playsinline preload="none" aria-label="${esc(r.titulo||'Video')}"${RM?' controls':''}></video>${r.titulo?`<figcaption>${esc(r.titulo)}</figcaption>`:''}</figure>`};
const itemsR=s=>{const L=(Array.isArray(s.reels)?s.reels:[]).filter(r=>r&&r.src),n=s.items.length,pos=new Map();L.forEach((r,k)=>{let i=Math.min(n,Math.max(1,Math.round((k+1)*n/(L.length+1))));while(pos.has(i)&&i<n)i++;if(!pos.has(i))pos.set(i,r)});return s.items.map((it,i)=>itemHTML(it,s)+(pos.has(i+1)?pant(pos.get(i+1)):'')).join('')};
const fotoE=f=>{const m=/^(\d{1,5})\/(\d{1,5})$/.exec(f.ratio||'');return m?`<figure class="foto ent" style="--r:${f.ratio};--rn:${(m[1]/m[2]).toFixed(4)}"><img src="${esc(imgSrc(f.src,1000))}"${imgAttr(f.src)} alt="${esc(f.alt||'')}" decoding="async" onerror="this.closest('figure').remove()"></figure>`:foto(f,900,null)};
const foto=(f,w=900,ratio,hero)=>f?`<figure class="foto${ratio?' w':''}${hero?' hero':''}" style="--r:${esc(ratio||f.ratio||'4/3')}"><img src="${esc(imgSrc(f.src,w))}"${imgAttr(f.src)} alt="${esc(f.alt||'')}" loading="lazy" decoding="async" onerror="this.closest('figure').remove()">${f.ref?'<figcaption>Foto de referencia</figcaption>':''}</figure>`:'';
const sig=i=>`<div class="sig">${H[i-1]?`<button class="sg" data-go="-1">← ${esc(H[i-1].corto)}</button>`:'<span></span>'}${H[i+1]&&!H[i+1].cierre?`<button class="sg" data-go="1">${esc(H[i+1].corto)} →</button>`:'<span></span>'}</div>`;
const sheetHTML=(h,i)=>h.cierre
 ?`<section class="hoja cierre" id="h-cierre" role="region" aria-label="${esc(h.titulo)}" tabindex="-1">${pantF(Object.assign({},R.cierre,{k:0,titulo:''})).replace('class="pantf"','class="pantf pantc"')}</section>`
 :h.marian
 ?`<section class="hoja marian-h" id="h-${esc(h.id)}" role="region" aria-label="${esc(h.titulo)}" tabindex="-1">${marianBlock(M,R,{hoja:true})}<div class="pad">${sig(i)}</div></section>`
 :`<section class="hoja" id="h-${esc(h.id)}" role="region" aria-label="${esc(h.titulo)}" tabindex="-1"><div class="pad"><p class="eyebrow">${num(i)} / ${String(ND).padStart(2,'0')}</p><h2 class="tit">${esc(h.titulo)}</h2>${h.s.sub?`<p class="sub">${esc(h.s.sub)}</p>`:''}${foto(h.s.foto,1200,null,true)}${reel(h.s.reel)}<div class="its">${itemsR(h.s)}</div>${(Array.isArray(h.s.finales)?h.s.finales:[]).filter(r=>r&&r.src).map(pantF).join('')}${sig(i)}</div></section>`;
app.innerHTML=`<header class="cab"><a class="marca" href="#/${esc(H[0].id)}" aria-label="${esc(R.nombre)}: ir al comienzo de la carta">${R.logo&&/^data:image\/(png|jpeg|webp);base64,/.test(R.logo)?`<img class="lg" src="${esc(R.logo)}" alt="${esc(R.nombre)}"${R.logoAlto>=24&&R.logoAlto<=48?` style="height:${R.logoAlto|0}px"`:''}>${R.leyenda?`<span class="ley">${esc(R.leyenda)}</span>`:''}`:`${LEAF}<span class="wm"><b>${esc(R.nombre)}</b><i>${esc(R.subtitulo||'')}</i></span>`}</a><span class="cnt" id="cnt" aria-hidden="true"></span>${R.mapa&&R.resena?`<button class="ib mapa" id="bres" aria-label="${esc(R.resena.titulo)}" aria-expanded="false" aria-controls="pres"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.200l2.700 5.600 6.100.8-4.500 4.200 1.100 6.100L12 17l-5.400 2.900 1.100-6.100L3.200 9.600l6.100-.8Z"/></svg></button>`:''}<button class="ib" id="bprev" data-go="-1" aria-label="Categoría anterior">${chev('M15 5l-7 7 7 7')}</button><button class="ib" id="bnext" data-go="1" aria-label="Categoría siguiente">${chev('M9 5l7 7-7 7')}</button><button class="ib" id="bmenu" aria-label="Abrir el índice completo" aria-haspopup="dialog">${chev('M4 7h16M4 12h16M4 17h16')}</button></header>${R.mapa&&R.resena?`<div class="resena pop" id="pres" role="dialog" aria-label="${esc(R.resena.titulo)}" hidden><h3>${esc(R.resena.titulo)}</h3><p>${esc(R.resena.texto)}</p><a class="rbtn" href="${esc(R.mapa)}" target="_blank" rel="noopener" data-ev="resena">${esc(R.resena.boton)} ${ARR}</a></div>`:''}
<main class="stage" id="stage"><div class="pila" id="pila">${H.map(sheetHTML).join('')}</div>
<div class="capa" id="capa" role="dialog" aria-labelledby="capa-t" tabindex="-1"></div>
<div class="full" id="full" role="dialog" aria-label="Índice de la carta" tabindex="-1"><div class="top"><span class="mini">Todas las categorías</span><button class="ib" data-closefull aria-label="Cerrar el índice">${chev('M6 6l12 12M18 6L6 18')}</button></div><ol class="lista">${H.map((h,i)=>h.cierre?'':`<li><a href="#/${esc(h.id)}"><span class="n">${num(i)}</span><span class="t">${esc(h.titulo)}</span></a></li>`).join('')}</ol></div>
${/^[A-Za-z0-9._]{1,30}$/.test(R.instagram||'')?`<${R.instagramSinVinculo?'span class="ig" role="img" aria-label="Instagram (cuenta de ejemplo, sin vincular)"':'a class="ig" href="https://www.instagram.com/'+esc(R.instagram)+'/" target="_blank" rel="noopener" aria-label="Seguinos en Instagram: @'+esc(R.instagram)+'"'}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg><span>Seguinos!</span></${R.instagramSinVinculo?'span':'a'}>`:''}${N>1?'<p class="hint" id="hint" aria-hidden="true">Deslizá para pasar de Hoja</p>':''}${R.mozo&&PEDCTX&&!PAUSA?`<button class="mozo" id="bmozo" aria-haspopup="dialog"><i class="mz-i" aria-hidden="true"></i><span id="mozot">Llamá a ${esc(R.mozo.nombre||'tu mozo')}</span></button><div class="pmozo" id="pmozo" role="dialog" aria-labelledby="pmozo-t" hidden><h3 id="pmozo-t"></h3><p></p><button class="rbtn" id="mozoc">Cancelar llamada</button><button class="lnk" id="mozos">Prefiero hablar con el supervisor</button></div>`:''}<div class="toast" id="toast" role="status"></div></main>
<nav class="indice" aria-label="Categorías de la carta"><div class="tira" id="tira">${H.filter(h=>!h.cierre).map(h=>`<a href="#/${esc(h.id)}">${esc(h.corto)}</a>`).join('')}</div></nav><div class="sr" id="live" aria-live="polite"></div>`;
H.forEach(h=>h.el=$('#h-'+h.id));
if(!RM&&'IntersectionObserver' in window){const bl=new Set(),vista=v=>{const r=v.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth},tocar=v=>{const f=v.parentElement,p=v.play();if(p&&p.catch)p.catch(()=>{bl.add(v);f.classList.add('bloq')});else f.classList.remove('bloq')},io=new IntersectionObserver(es=>es.forEach(e=>{const v=e.target;if(e.isIntersecting&&e.intersectionRatio>=.5)tocar(v);else{v.pause();bl.delete(v);v.parentElement.classList.remove('bloq')}}),{threshold:[0,.5]});$$('video',app).forEach(v=>{if(v.closest('.pant,.pantf')){io.observe(v);v.addEventListener('playing',()=>{bl.delete(v);v.parentElement.classList.remove('bloq')});v.parentElement.addEventListener('click',()=>{if(v.parentElement.classList.contains('bloq'))tocar(v)})}});['touchend','pointerup','click'].forEach(t=>addEventListener(t,()=>{bl.forEach(v=>{if(vista(v))tocar(v)})},{passive:true,capture:true}))}
const stage=$('#stage'),pila=$('#pila'),capa=$('#capa'),full=$('#full'),tira=$('#tira'),cnt=$('#cnt'),bprev=$('#bprev'),bnext=$('#bnext'),bmenu=$('#bmenu'),live=$('#live'),hint=$('#hint'),toastEl=$('#toast');
if(hint){hint.classList.add("off");let ht,sw=false;try{sw=sessionStorage.getItem('hint_ok')==='1'}catch(_){}
 window.__hintSwiped=()=>{sw=true;hint.classList.add('off');try{sessionStorage.setItem('hint_ok','1')}catch(_){}};
 // La leyenda aparece al llegar al final de la hoja (no por scrollear) y solo si todavía no deslizó entre hojas; dura 3 s.
 const mostrar=()=>{hint.classList.remove("off");clearTimeout(ht);ht=setTimeout(()=>hint.classList.add("off"),3000)};
 // hoja corta (no hay nada que scrollear): el final ya está a la vista, se avisa al llegar
 window.__hintCheck=()=>{if(sw)return;const h=document.getElementById('h-'+(H[cur]&&H[cur].id));if(h&&h.scrollHeight<=h.clientHeight+8)mostrar()};
 stage.addEventListener("scroll",e=>{if(sw)return;const h=e.target;if(!h.classList||!h.classList.contains('hoja'))return;if(h.scrollTop+h.clientHeight>=h.scrollHeight-8&&h.scrollTop>0)mostrar()},true)}

// ── estado y disposición de las hojas ──
let cur=-1,endFn=null,tm=null,pendingReveal=null,focusAfter=false,overlayItem=null,fullOpen=false,opener=null,deepItem=null,supp=false;
const W=()=>stage.clientWidth;
function layout(){H.forEach((h,i)=>{const e=h.el;e.classList.remove('mov');e.style.transition='none';e.style.willChange='';
 if(i===cur){e.style.transform='none';e.style.visibility='visible';e.style.zIndex=N+1}
 else{e.style.transform=i<cur?'translateX(-100%)':'none';e.style.visibility='hidden';e.style.zIndex=i<cur?i:N-i}
 e.inert=i!==cur;e.setAttribute('aria-hidden',i===cur?'false':'true')})}
function settleNow(){if(endFn){const f=endFn;endFn=null;clearTimeout(tm);f()}}
const igEl=document.querySelector('.ig');
function posIg(){if(!igEl)return;igEl.style.display=(!H[cur].cierre&&(cur===0||cur===1||cur===N-1||(H[N-1].cierre&&cur===N-2)))?'':'none';const h=H[cur]&&H[cur].el,t=h&&h.querySelector('.eyebrow'),pr=igEl.offsetParent;if(!t||!pr){igEl.style.top='';return}const tr=t.getBoundingClientRect(),br=pr.getBoundingClientRect();igEl.style.top=Math.round(tr.top-br.top+tr.height/2-igEl.offsetHeight/2)+'px'}
addEventListener('resize',posIg);document.fonts&&document.fonts.ready&&document.fonts.ready.then(posIg);
function after(prev){posIg();const h=H[cur];if(typeof prev==='number'&&prev>=0&&prev!==cur&&window.__hintSwiped)window.__hintSwiped();setTimeout(()=>window.__hintCheck&&window.__hintCheck(),700);
 $$('a',tira).forEach((a,i)=>i===cur?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
 $$('a',full).forEach((a,i)=>i===cur?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current'));
 const a=tira.children[cur];if(a)tira.scrollTo({left:a.offsetLeft-(tira.clientWidth-a.offsetWidth)/2,behavior:reduce.matches?'auto':'smooth'});
 cnt.textContent=h.cierre?'':`${num(cur)} / ${String(ND).padStart(2,'0')}`;bprev.disabled=cur===0;bnext.disabled=cur===N-1;
 document.title=R.tituloSinNombre?h.titulo:`${h.titulo} · ${R.nombre}`;live.textContent=`${h.titulo}, ${cur+1} de ${N}`;

 track('categoria',{cat:h.id});
 if(focusAfter){h.el.focus({preventScroll:true});focusAfter=false}}
// Cambio de hoja animado: hacia adelante la hoja actual se corre y descubre la siguiente; hacia atrás la anterior vuelve a cubrirla.
function slide(target,fromDrag){settleNow();const prev=cur,fwd=target>cur,c=H[cur].el,t=H[target].el,dur=reduce.matches?0:280;
 H.forEach((h,i)=>{if(i!==cur&&i!==target)h.el.style.visibility='hidden'});
 const fin=()=>{endFn=null;clearTimeout(tm);cur=target;layout();after(prev);const r=pendingReveal;pendingReveal=null;if(r)r()};
 if(fwd){t.style.transition='none';t.style.transform='none';t.style.visibility='visible';t.style.zIndex=N;c.style.zIndex=N+1;if(!fromDrag)c.style.transform='none'}
 else{t.style.visibility='visible';t.style.zIndex=N+2;c.style.zIndex=N+1;c.style.transform='none';if(!fromDrag){t.style.transition='none';t.style.transform='translateX(-100%)'}}
 if(!dur){fin();return}
 const mv=fwd?c:t;mv.getBoundingClientRect();mv.style.transition=`transform ${dur}ms var(--ease)`;mv.style.transform=fwd?'translateX(-100%)':'none';
 endFn=fin;tm=setTimeout(fin,dur+120)}
function spring(){settleNow();const c=H[cur].el,p=H[cur-1]&&H[cur-1].el,dur=reduce.matches?0:220;
 const done=()=>{endFn=null;clearTimeout(tm);layout()};if(!dur){done();return}
 c.style.transition=`transform ${dur}ms var(--ease)`;c.style.transform='none';
 if(p&&p.style.visibility==='visible'){p.style.transition=`transform ${dur}ms var(--ease)`;p.style.transform='translateX(-100%)'}
 endFn=done;tm=setTimeout(done,dur+100)}
function showCat(i,{animate=true,drag=false,focus=false}={}){if(i===cur)return;{const e=H[i]&&H[i].el;if(e)e.scrollTop=0}focusAfter=focus;const prev=cur;
 if(cur<0||!animate||reduce.matches){settleNow();cur=i;layout();after(prev);return}
 slide(i,drag)}

// ── gesto horizontal (el vertical lo resuelve el navegador: touch-action: pan-y) ──
let dg=null;
function dragTo(dx){const c=H[cur].el,n=H[cur+1]&&H[cur+1].el,p=H[cur-1]&&H[cur-1].el;if(n&&n.scrollTop)n.scrollTop=0;if(p&&p.scrollTop)p.scrollTop=0;
 [n,p].forEach(e=>{if(e){e.style.visibility='hidden';e.classList.remove('mov')}});c.classList.remove('mov');c.style.transition='none';c.style.willChange='transform';
 if(dx<0&&n){n.style.transition='none';n.style.transform='none';n.style.visibility='visible';n.style.zIndex=N;c.style.zIndex=N+1;c.style.transform=`translateX(${dx}px)`;c.classList.add('mov')}
 else if(dx>0&&p){p.style.transition='none';p.style.willChange='transform';p.style.visibility='visible';p.style.zIndex=N+2;p.style.transform=`translateX(${-W()+dx}px)`;c.style.transform='none';p.classList.add('mov')}
 else c.style.transform=`translateX(${dx*.25}px)`}
stage.addEventListener('pointerdown',e=>{
 if(dg&&e.pointerId!==dg.id){const m=dg.mode;dg=null;stage.classList.remove('drag');if(m==='h')spring();return}
 if(window.visualViewport&&visualViewport.scale>1.02)return;
 if(overlayItem!=null||fullOpen||N<2||(e.pointerType==='mouse'&&e.button!==0)||e.target.closest('.rail,video[controls],input,textarea,select,summary,.mozo,.ig,.pmozo,.add,.addf,.pbar,.ped'))return;
 settleNow();dg={id:e.pointerId,x:e.clientX,y:e.clientY,mode:null,dx:0,s:[[e.timeStamp,e.clientX]]}});
stage.addEventListener('pointermove',e=>{if(!dg||e.pointerId!==dg.id)return;
 const dx=e.clientX-dg.x,dy=e.clientY-dg.y;
 if(!dg.mode){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;
  if(Math.abs(dx)>Math.abs(dy)*1.2){dg.mode='h';try{stage.setPointerCapture(e.pointerId)}catch(_){}stage.classList.add('drag')}else{dg=null;return}}
 dg.dx=dx;dg.s.push([e.timeStamp,e.clientX]);if(dg.s.length>6)dg.s.shift();dragTo(dx)});
function endDrag(e,cancel){if(!dg||e.pointerId!==dg.id)return;const d=dg;dg=null;stage.classList.remove('drag');if(d.mode!=='h')return;
 supp=true;setTimeout(()=>supp=false,60);
 const a=d.s[0],b=d.s[d.s.length-1],vx=b[0]>a[0]?(b[1]-a[1])/(b[0]-a[0]):0,fwd=d.dx<0,t=cur+(fwd?1:-1);
 const ok=!cancel&&H[t]&&(Math.abs(d.dx)>W()*.28||(Math.abs(vx)>.45&&Math.sign(vx)===Math.sign(d.dx)));
 if(ok){history.pushState({app:1},'',url(H[t].id));showCat(t,{drag:true})}else spring()}
stage.addEventListener('pointerup',e=>endDrag(e,false));
stage.addEventListener('pointercancel',e=>endDrag(e,true));

(()=>{const b=document.getElementById('bres'),pp=document.getElementById('pres');if(!b||!pp)return;let t;
// data-paso: se abrió solo por pasar el mouse. No frena el popup de promos; si el cliente la toca, sí.
const set=(v,paso)=>{clearTimeout(t);pp.hidden=!v;pp.toggleAttribute('data-paso',!!paso);b.setAttribute('aria-expanded',v?'true':'false');if(v)track&&track('resena_abierta')};
b.addEventListener('click',e=>{e.stopPropagation();set(pp.hidden)});
const fine=matchMedia('(hover:hover)');
[b,pp].forEach(x=>{x.addEventListener('mouseenter',()=>{if(fine.matches){clearTimeout(t);if(pp.hidden)set(true,true)}});x.addEventListener('mouseleave',()=>{if(fine.matches)t=setTimeout(()=>set(false),250)})});
document.addEventListener('click',e=>{if(!pp.hidden&&!pp.contains(e.target))set(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pp.hidden){set(false);b.focus()}},true);
pp.addEventListener('pointerdown',()=>pp.removeAttribute('data-paso'));
window.addEventListener('hashchange',()=>set(false));})();

(()=>{const b=document.getElementById('bmozo'),pp=document.getElementById('pmozo');if(!b)return;
const nom=R.mozo.nombre||'tu mozo',I='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 5a2 2 0 1 1 4 0 7 7 0 0 1 4 6v3a4 4 0 0 0 2 3H4a4 4 0 0 0 2-3v-3a7 7 0 0 1 4-6M9 17v1a3 3 0 0 0 6 0v-1"/></svg>',OK='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-9"/></svg>';
let on=false,t1,t2;const ic=b.firstElementChild,tx=document.getElementById('mozot');
const draw=()=>{ic.innerHTML=on?OK:I;tx.textContent=on?'Avisamos a '+nom:'Llamá a '+nom;b.classList.toggle('on',on)};
const card=()=>{pp.querySelector('h3').textContent=on?'Ya avisamos a '+nom:'¿Llamamos a '+nom+'?';pp.querySelector('p').textContent=on?'Se acerca a tu mesa.':'Se acerca a tu mesa en cuanto pueda.';const c=document.getElementById('mozoc');c.textContent=on?'Cancelar llamada':'Llamá a '+nom;pp.hidden=false;clearTimeout(t1);if(on)t1=setTimeout(()=>{pp.hidden=true},5000)};
b.addEventListener('click',e=>{e.stopPropagation();if(!pp.hidden){pp.hidden=true;return}card()});
const llamar=async para=>{if(!PEDCTX||PEDCTX.demo)return true;try{const r=await fetch(PEDCTX.servidor+'/api/'+PEDCTX.comercio+'/mesa/'+PEDCTX.mesa+'/op',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({op:'llamar',para})});const j=await r.json().catch(()=>({}));return j.ok?true:(j.motivo==='espera'?'espera':false)}catch(_){return false}};
document.getElementById('mozos').addEventListener('click',e=>{e.stopPropagation();track('supervisor_pedido');pp.hidden=true;llamar('supervisor').then(ok=>toast(ok==='espera'?'Ya le avisamos al supervisor. Enseguida está con vos.':ok?'Avisamos al supervisor. Se acerca a tu mesa.':'No pudimos avisar. Probá de nuevo.'))});
document.getElementById('mozoc').addEventListener('click',e=>{e.stopPropagation();clearTimeout(t2);if(on){on=false;track('mozo_cancelado');pp.hidden=true}else{on=true;track('mozo_llamado');t2=setTimeout(()=>{on=false;draw();toast(nom+' ya está en camino')},20000);card();llamar('mozo').then(ok=>{if(!ok&&on){on=false;clearTimeout(t2);pp.hidden=true;draw();toast('No pudimos avisar. Probá de nuevo.')}else if(ok==='espera'&&on){on=false;clearTimeout(t2);pp.hidden=true;draw();toast('Ya le avisamos a '+nom+'. Enseguida está con vos.')}})}draw()});
document.addEventListener('click',e=>{if(!pp.hidden&&!pp.contains(e.target)&&!b.contains(e.target))pp.hidden=true});
window.addEventListener('hashchange',()=>{pp.hidden=true});draw();})();

// iOS ignora touch-action para el pellizco: en cabecera, índice y heros se frena con gesturestart.
document.addEventListener('gesturestart',e=>{if(e.target.closest&&e.target.closest('.cab,.indice,.foto.hero,.capa .top'))e.preventDefault()},{passive:false});

// ── rutas: #/categoria y #/categoria/plato ──
const parse=h=>{const m=String(h).replace(/^#\/?/,'').split('/').filter(Boolean);return{cat:m[0]||null,item:m[1]||null}};
const url=(cat,item)=>'#/'+cat+(item?'/'+item:'');
function apply({animate=true,focus=false}={}){
 const raw=parse(location.hash);let i=H.findIndex(h=>h.id===raw.cat),item=raw.item;
 if(item&&ITEMS.has(item)){const j=H.findIndex(h=>h.id===ITEMS.get(item).sec.id);if(j>=0)i=j}else item=null;
 if(i<0)i=0;
 const want=url(H[i].id,item);if(location.hash!==want)history.replaceState(history.state,'',want);
 closeFull();
 const ov=item&&DET(item);
 const habia=overlayItem!=null;
 if(!ov)closeCapa();
 if(i!==cur)showCat(i,{animate,focus});else if(!item&&!habia&&H[i].el)H[i].el.scrollTo({top:0,behavior:RM?'auto':'smooth'});
 if(ov)openCapa(item);
 else if(item){const f=()=>reveal(item);if(endFn)pendingReveal=f;else f()}}
function nav(cat,item,{focus=false}={}){const want=url(cat,item);if(location.hash===want)return;
 history.pushState({app:1,ov:!!(item&&DET(item))},'',want);apply({animate:true,focus})}
function reveal(id){const s=H[cur].el,it=$('#it-'+CSS.escape(id),s);if(!it)return;s.scrollTop=Math.max(0,it.offsetTop-90);it.classList.remove('hl');void it.offsetWidth;it.classList.add('hl');setTimeout(()=>it.classList.remove('hl'),2500)}
let PROMO=null;
addEventListener('popstate',()=>{if(PROMO&&PROMO.atras())return;apply({animate:true})});
addEventListener('resize',()=>{if(!endFn)layout()});

// ── capa de plato: historia → vino → volver a la carta ──
function capaHTML(id){const{it,sec}=ITEMS.get(id),e=ED.get(id)||{},vv=e.maridaje&&ITEMS.get(e.maridaje.vino);
 return `<div class="top"><button class="back" data-close>← Volver a la carta</button><button class="ib" data-share aria-label="Compartir este plato">${chev('M12 3v12M7 8l5-5 5 5M5 14v6h14v-6')}</button></div><div class="pad"><p class="eyebrow">${esc(sec.titulo)}</p><h2 class="tit" id="capa-t">${esc(e.titulo||it.nombre)}</h2>${it.precio!=null?`<p class="cp">${esc(fmt(it.precio))}</p>`:''}${e.foto?foto(e.foto,900,CON?'4/3':null):(it.fotoFicha&&!CON?fotoE(it.fotoFicha):foto(it.foto,900,CON?'4/3':null))}${PED&&!it.variantes?PED.fichaBtn(it):''}${it.elaboracion?`<div class="exp"><h3 class="mini">Cómo se elabora</h3><p>${esc(it.elaboracion)}</p><h3 class="mini">Cómo se presenta</h3><p>${esc(it.presentacion||'')}</p></div>`:(it.desc?`<p class="d">${esc(it.desc)}</p>`:'')}${e.video&&e.video.src?`<video controls playsinline preload="none"${e.video.poster?` poster="${esc(dir+e.video.poster)}"`:''} src="${esc(dir+e.video.src)}"></video>`:''}${(e.texto||[]).length?`<div class="hist"><h3 class="mini">Historia</h3>${e.texto.map(p=>`<p>${esc(p)}</p>`).join('')}</div>`:''}${vv?`<details class="vino"><summary><span><span class="mini">Vino sugerido</span><b>${esc(vv.it.nombre)}</b></span>${chev('M12 5v14M5 12h14')}</summary><div class="vc"><ul class="vr">${vr(vv.it)}</ul>${e.maridaje.nota?`<p class="nota">${esc(e.maridaje.nota)}</p>`:''}<a class="ver" href="#/${esc(vv.sec.id)}/${esc(vv.it.id)}">Ver en la carta de vinos ${ARR}</a></div></details>`:''}${e.placeholder?'<p class="ejemplo">Texto de ejemplo del prototipo.</p>':''}<button class="btn-v" data-close>Volver a la carta</button></div>`}
function openCapa(id){if(overlayItem===id)return;
 if(overlayItem==null){opener=document.activeElement&&document.activeElement!==document.body?document.activeElement:null}
 overlayItem=id;capa.innerHTML=capaHTML(id);capa.scrollTop=0;pila.inert=true;capa.classList.add('on');
 capa.focus({preventScroll:true});track('plato_abierto',{item:id,cat:ITEMS.get(id).sec.id})}
function closeCapa(){if(overlayItem==null)return;const id=overlayItem;overlayItem=null;capa.classList.remove('on');pila.inert=false;
 if(deepItem===id){deepItem=null;reveal(id)}
 else if(opener&&opener.isConnected&&H[cur].el.contains(opener)){opener.focus({preventScroll:true})}
 else H[cur].el.focus({preventScroll:true});
 opener=null}
function closeCapaUser(){track('volver_a_carta',{item:overlayItem});
 if(history.state&&history.state.ov)history.back();
 else{history.replaceState(history.state,'',url(H[cur].id));apply()}}

// ── índice completo (acceso de tres líneas) ──
function openFull(){if(fullOpen)return;fullOpen=true;pila.inert=true;capa.inert=true;full.classList.add('on');bmenu.setAttribute('aria-expanded','true');full.focus({preventScroll:true});track('indice_completo')}
function closeFull(){if(!fullOpen)return;fullOpen=false;full.classList.remove('on');bmenu.setAttribute('aria-expanded','false');capa.inert=false;if(overlayItem==null)pila.inert=false}

// ── interacciones ──
let toastTm;const toast=t=>{toastEl.textContent=t;toastEl.classList.add('on');clearTimeout(toastTm);toastTm=setTimeout(()=>toastEl.classList.remove('on'),2200)};
if(dbg&&PED)window.__ped=PED;
if(PED){PED.ctx.stage=stage;PED.ctx.toast=toast;PED.montar()}
async function share(){const u=location.origin+location.pathname+location.hash,title=`${document.title}`;track('compartir',{item:overlayItem});
 if(navigator.share){try{await navigator.share({title,url:u})}catch(_){}return}
 try{await navigator.clipboard.writeText(u);toast('Link copiado')}catch(_){toast('Copiá el link desde la barra del navegador')}}
document.addEventListener('click',e=>{
 if(supp){e.preventDefault();e.stopPropagation();return}
 const t=e.target,a=t.closest('a[href^="#/"]');
 if(a&&!(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button>0)){e.preventDefault();const r=parse(a.getAttribute('href'));nav(r.cat,r.item,{focus:!!a.closest('.tira,.full')});return}
 const g=t.closest('[data-go]');if(g){const j=cur+Number(g.dataset.go);if(H[j])nav(H[j].id,null,{focus:true});return}
 if(t.closest('[data-close]')){closeCapaUser();return}
 if(t.closest('[data-share]')){share();return}
 if(t.closest('#bmenu')){fullOpen?closeFull():openFull();return}
 if(t.closest('[data-closefull]')){closeFull();bmenu.focus();return}
 const vp=t.closest('[data-promo]');if(vp){if(PROMO)PROMO.abrir(+vp.dataset.promo);return}
 const m=t.closest('.marian a[href^="http"]');if(m)track('marian_click',{href:m.href})},true);
capa.addEventListener('toggle',e=>{if(e.target.matches('details.vino')&&e.target.open)track('vino_consultado',{item:overlayItem})},true);
capa.addEventListener('play',()=>track('video_play',{item:overlayItem}),true);
document.addEventListener('keydown',e=>{if(document.querySelector('.ped.on,.promo'))return;
 if(e.key==='Escape'){if(fullOpen){closeFull();bmenu.focus();e.preventDefault()}else if(overlayItem!=null){closeCapaUser();e.preventDefault()}return}
 if(e.key==='Tab'&&(fullOpen||overlayItem!=null)){const box=fullOpen?full:capa,f=$$('a[href],button:not([disabled]),summary,video[controls]',box).filter(x=>x.offsetParent!==null&&x.getAttribute('tabindex')!=='-1');
  if(f.length&&!box.contains(document.activeElement)){f[0].focus();e.preventDefault()}
  else if(f.length&&e.shiftKey&&(document.activeElement===f[0]||document.activeElement===box)){f[f.length-1].focus();e.preventDefault()}
  else if(f.length&&!e.shiftKey&&document.activeElement===f[f.length-1]){f[0].focus();e.preventDefault()}return}
 if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&!fullOpen&&overlayItem==null&&!e.target.closest('input,textarea,select,video,[contenteditable]')){
  const j=cur+(e.key==='ArrowRight'?1:-1);if(H[j]){nav(H[j].id,null,{focus:true});e.preventDefault()}}});

// ── arranque ──
layout();
const first=parse(location.hash);if(first.item&&DET(first.item)&&!history.state)deepItem=first.item;
apply({animate:false});
track('abierta',{ruta:location.hash||'#/'});
if(PROMOS.length||PROMO_VISTA)try{
 const css=document.createElement('link');css.rel='stylesheet';css.href='/css/promos.css';document.head.appendChild(css);
 PROMO=(await import('/js/promos.js')).crear({promos:PROMOS,vista:PROMO_VISTA,falta,ITEMS,esc,fmt,imgSrc,imgAttr,track,app,clave:'promo:'+R.estado,
  // Espera si el cliente está leyendo otra cosa: ficha, índice, reseña, aviso al mozo, portada o un deslizamiento en curso.
  libre:()=>overlayItem==null&&!fullOpen&&!(dg&&dg.mode)&&!endFn&&!document.querySelector('.pt,.resena.pop:not([hidden]):not([data-paso]),.pmozo:not([hidden])')});
 // Acceso fijo: ocupa el comienzo de la barra de categorías, así no tapa nada de la carta.
 if(PROMOS.length){const b=document.createElement('button');b.className='bpromo';b.dataset.promo='0';b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label',PROMOS.length>1?`Ver las ${PROMOS.length} promociones`:'Ver la promoción');b.innerHTML='<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.500 12.200V4.500a1 1 0 0 1 1-1h7.700l8.300 8.300a1.400 1.400 0 0 1 0 2l-6.700 6.700a1.400 1.400 0 0 1-2 0Z"/><circle cx="8.200" cy="8.200" r="1.300"/></svg><span>'+(PROMOS.length>1?'Promos':'Promo')+'</span>';tira.parentElement.classList.add('conpromo');tira.before(b)}
}catch(_){}
})();
