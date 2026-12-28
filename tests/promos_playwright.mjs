// Módulo Promociones en el navegador: backoffice, vista previa y popup. Uso:
//   BASE=http://localhost:8790 SLUG=<carta con prm: activo> TOKEN=<acceso del comercio> CAPTURAS=/tmp/caps node tests/promos_playwright.mjs
// Necesita un `wrangler dev --local` con esa carta cargada en el KV local y sin promos. Nunca apuntarlo a producción.
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);let pw;try{pw=require('playwright')}catch(_){pw=require(process.env.PLAYWRIGHT||'/opt/node22/lib/node_modules/playwright')}
const {chromium,devices}=pw,{BASE='http://localhost:8790',SLUG='kaldi-cafe-promos',TOKEN='d'.repeat(40),CAPTURAS}=process.env;
if(!/^http:\/\/(localhost|127\.)/.test(BASE))throw new Error('solo contra un servidor local');
let ok=0,mal=0;const es=(c,t)=>{c?ok++:(mal++,console.log('  FALLA',t))};
const nav=await chromium.launch(),errores=[];
const contexto=async(o={})=>{const c=await nav.newContext({...devices['iPhone 13'],defaultBrowserType:undefined,...o});await c.route(u=>!u.href.startsWith(BASE),r=>r.abort());c.on('weberror',e=>errores.push(e.error().message));return c};
const foto=(p,n)=>CAPTURAS?p.screenshot({path:`${CAPTURAS}/${n}.png`}):null;
const H={authorization:'Bearer '+TOKEN,'content-type':'application/json'};
const op=(ruta,b)=>fetch(BASE+ruta,{method:'POST',headers:H,body:JSON.stringify(b)}).then(r=>r.json());
const CART=await(await fetch(`${BASE}/${SLUG}/resto.json`)).json(),PR=CART.secciones.flatMap(s=>s.items).filter(i=>typeof i.precio==='number'&&!i.variantes);
const conDesc=PR.find(i=>i.desc||i.resumen),otro=PR.find(i=>i!==conDesc&&!i.desc&&!i.resumen);

// ── backoffice ──
const cb=await contexto(),b=await cb.newPage();await b.goto(`${BASE}/herramienta/#t=${TOKEN}`);
await b.click('[data-p="promos"]');es(await b.getByText('Todavía no armaste ninguna promo').isVisible(),'panel vacío');
await b.click('[data-a="pr-nue"]');
const elegir=async i=>{await b.fill('#prB',i.nombre);await b.click(`#prL [data-id="${i.id}"]`)};
await b.fill('#prT','Promo Desayuno');await b.fill('#prX','De 8 a 11 h');await elegir(conDesc);await elegir(otro);await b.click('#prE .el:nth-child(2) [data-c="1"]');await b.fill('#prB','');
const suma=conDesc.precio+2*otro.precio;await b.fill('#prP',String(suma));
es((await b.textContent('#prR')).includes('no sale menos'),'avisa si no es más barata, sin impedirlo');
await b.fill('#prP','9900');es((await b.textContent('#prR')).includes(suma.toLocaleString('de-DE')),'muestra la suma de referencia');
await foto(b,'1-backoffice-editar');
const [vp]=await Promise.all([cb.waitForEvent('page'),b.click('#prVer')]);await vp.waitForSelector('.promo.on');
es((await vp.textContent('.pa')).includes('Vista previa'),'la vista previa abre la carta con el popup');await vp.waitForTimeout(400);await foto(vp,'2-vista-previa');await vp.close();
es((await(await fetch(`${BASE}/api/estado/${SLUG}`)).json()).promos.length===0,'la vista previa no publica');
await b.click('#prPub');await b.waitForSelector('.pr .es.si');es(await b.getByText('Promo Desayuno',{exact:true}).isVisible(),'publicada y activa');
await b.click('[data-a="pr-nue"]');await elegir(PR.find(i=>i!==otro&&i!==conDesc));await b.fill('#prP','5000');await b.click('#prPub');await b.waitForFunction(()=>document.querySelectorAll('.pr .es.si').length===2);
await b.waitForTimeout(3400);await foto(b,'3-backoffice-lista');

// ── carta ──
// auto: deja correr la apertura sola. Sin eso, se la espera y se la cierra, para que no se cruce con lo que se prueba.
const abrir=async(c,h='',auto)=>{const p=await c.newPage();await p.clock.install();await p.goto(`${BASE}/${SLUG}/${h}`);await p.waitForSelector('.hoja');await p.waitForTimeout(300);if(auto)return p;await p.clock.runFor(11000);if(await p.locator('.promo').count()){await p.keyboard.press('Escape');await p.waitForTimeout(150);await p.clock.runFor(500)}return p};
const hay=async p=>{await p.clock.runFor(100);return await p.locator('.promo.on').count()>0}; // el reloj está simulado: hay que avanzarlo
let c=await contexto(),p=await abrir(c,'',true);
await p.clock.runFor(7000);es(!await hay(p),'a los 8 s todavía no aparece');await p.clock.runFor(3000);es(await hay(p),'aparece a los 10 s');
await p.clock.runFor(600);const tx=await p.innerText('.ph.on');es(tx.includes('Promo Desayuno')&&tx.includes('$9.900')&&tx.includes('2 × '+otro.nombre),'título, precio del conjunto y cantidades');
es(!tx.includes(conDesc.precio.toLocaleString('de-DE')),'sin precios individuales');es(await p.locator('.promo s,.promo del').count()===0,'sin precio tachado');
es(await p.locator('.ph.on details').count()===1,'«Ver descripción» solo donde hay descripción');
await p.click('.ph.on summary');es(await p.locator('.ph.on details p').isVisible(),'despliega la descripción');await foto(p,'4-popup-con-titulo');
const cat=p.url();await p.keyboard.press('ArrowRight');es((await p.getAttribute('.ph.on','data-i'))==='1'&&p.url()===cat,'pasa de promo sin cambiar de categoría');
await p.clock.runFor(400);await foto(p,'5-popup-sin-titulo');
{const x=await p.locator('.pg').boundingBox();await p.mouse.move(x.x+60,x.y+40);await p.mouse.down();await p.mouse.move(x.x+220,x.y+44,{steps:5});await p.mouse.up();es((await p.getAttribute('.ph.on','data-i'))==='0'&&p.url()===cat&&await hay(p),'se desliza entre promos')}
await p.clock.runFor(100);await p.click('[data-px]');es(!await hay(p),'cierra con la X');await p.clock.runFor(60000);es(!await hay(p),'no vuelve en la visita');
await p.reload();await p.waitForSelector('.hoja');await p.clock.runFor(40000);es(!await hay(p),'tampoco al recargar');
const secDe=i=>CART.secciones.find(s=>s.items.includes(i)).id;
await p.goto(`${BASE}/${SLUG}/#/${secDe(otro)}`);await p.reload();await p.waitForSelector(`#it-${otro.id} .vpromo`);await p.clock.runFor(1000);
es((await p.innerText(`#it-${otro.id} .p`)).includes(otro.precio.toLocaleString('de-DE')),'el producto conserva su precio');
await p.locator(`#it-${otro.id}`).scrollIntoViewIfNeeded();await foto(p,'6-lista-ver-promo');
const y=await p.evaluate(()=>[...document.querySelectorAll('.hoja')].find(h=>!h.inert).scrollTop);
await p.click(`#it-${otro.id} .vpromo`);es(await hay(p),'«Ver promo» abre el popup');
await p.keyboard.press('Escape');es(!await hay(p),'cierra con Escape');
await p.click(`#it-${otro.id} .vpromo`);await p.clock.runFor(400);await p.mouse.click(8,8);es(!await hay(p),'cierra tocando afuera');
es(await p.evaluate(()=>[...document.querySelectorAll('.hoja')].find(h=>!h.inert).scrollTop)===y,'al cerrar queda en el mismo lugar');await c.close();

// Atrás sin CloseWatcher (iPhone)
c=await contexto();await c.addInitScript(()=>{delete window.CloseWatcher});p=await abrir(c,'#/'+secDe(otro));await p.click(`#it-${otro.id} .vpromo`);const u=p.url();await p.goBack();await p.clock.runFor(400);es(!await hay(p)&&p.url()===u&&await p.locator('.hoja').count()>0,'Atrás cierra el popup sin salir de la carta');
await p.click(`#it-${otro.id} .vpromo`);await p.click('[data-px]');await p.waitForTimeout(150);es(!await hay(p)&&p.url()===u,'la X limpia el historial');await c.close();

// No interrumpe
c=await contexto();const conFicha=CART.secciones.flatMap(s=>s.items.map(i=>({s,i}))).find(x=>x.i.foto);
if(conFicha){p=await abrir(c,`#/${conFicha.s.id}/${conFicha.i.id}`,true);es(await p.locator('.capa.on').count()===1,'ficha abierta');await p.clock.runFor(45000);es(!await hay(p),'no tapa una ficha abierta');await p.locator('.capa [data-close]').first().click();await p.clock.runFor(2000);es(await hay(p),'aparece al cerrar la ficha')}await c.close();

// Un clic que se suelta fuera de la hoja no la deja trabada
c=await contexto({viewport:{width:1280,height:800},isMobile:false,hasTouch:false});p=await abrir(c,'',true);await p.clock.runFor(3200);{const x=await p.locator('.stage').boundingBox();await p.mouse.move(x.x+200,x.y+x.height-4);await p.mouse.down();await p.mouse.move(x.x+200,x.y+x.height+2);await p.mouse.move(x.x+202,x.y+x.height+20);await p.mouse.up()}await p.clock.runFor(10000);es(await hay(p),'aparece en la compu tras un clic soltado afuera');await c.close();
c=await contexto({viewport:{width:1280,height:800},isMobile:false,hasTouch:false});p=await abrir(c,'',true);await p.hover('#bres');es(await p.locator('#pres').isVisible(),'el mouse sobre la estrella abre la reseña');await p.clock.runFor(13000);es(await hay(p),'aparece aunque el mouse quede sobre la estrella');await c.close();
c=await contexto({viewport:{width:1280,height:800},isMobile:false,hasTouch:false});p=await abrir(c,'',true);await p.hover('#bres');await p.locator('#pres h3').click();await p.clock.runFor(13000);es(!await hay(p),'espera si el cliente está usando la reseña');await c.close();

// Disponibilidad: falta un producto → se oculta la promo entera
const visibles=async()=>{const c=await contexto(),p=await abrir(c),n=await p.locator('.vpromo').count();await c.close();return n};
const base=await visibles();es(base===2,'«Ver promo» en los productos de la promo combinada, no en la de un solo producto');
await op('/api/op',{op:'suspender',id:otro.id});es(await visibles()===0,'suspender un producto oculta la promo entera');
await b.reload();await b.click('[data-p="promos"]');es(await b.getByText('No se muestra: '+otro.nombre+' está suspendido.').isVisible(),'el backoffice dice por qué');await foto(b,'7-backoffice-aviso');
await op('/api/op',{op:'reactivar',id:otro.id});es(await visibles()===2,'vuelve al reactivarlo');
await op('/api/op',{op:'catOcultar',id:secDe(otro)});es(await visibles()===0,'ocultar la categoría la oculta');await op('/api/op',{op:'catMostrar',id:secDe(otro)});es(await visibles()===2,'vuelve al mostrarla');
await op('/api/op',{op:'precio',id:otro.id,precio:12345});const pp=(await(await fetch(`${BASE}/api/estado/${SLUG}`)).json()).promos[0].precio;es(pp===9900,'cambiar un precio de la carta no cambia el de la promo');await op('/api/op',{op:'deshacer'});

// Desactivar y deshacer desde la pantalla
await b.reload();await b.click('[data-p="promos"]');await b.click('.pr:first-of-type [data-a="pr-des"]');await b.waitForFunction(()=>document.querySelectorAll('.pr .es.si').length===1);es(await visibles()===0,'desactivar tiene efecto directo');
await b.click('[data-a="pr-und"]');await b.click('.pq .ok');await b.waitForFunction(()=>document.querySelectorAll('.pr .es.si').length===2);es(true,'deshacer');

// Acceso fijo en la barra de categorías
c=await contexto();p=await abrir(c);{const q=await p.locator('.bpromo').boundingBox(),i=await p.locator('.indice').boundingBox(),t=await p.locator('.tira').boundingBox();es(q&&q.y>=i.y&&q.y+q.height<=i.y+i.height+1&&t.x>=q.x+q.width-1&&q.width>=44&&q.height>=44,'el acceso está dentro de la barra, sin tapar categorías')}
await p.click('.bpromo');es(await hay(p),'el acceso abre el popup sin esperar');await p.click('[data-px]');await c.close();

// Foto: la de un producto de la promo
if(conFicha&&!conFicha.i.variantes){await b.click('[data-a="pr-nue"]');await elegir(conFicha.i);es(await b.locator('#prF [aria-pressed=true] img').count()===1,'propone la foto del producto');
await b.fill('#prP','26000');await foto(b,'12-backoffice-foto');await b.click('#prPub');await b.waitForFunction(()=>document.querySelectorAll('.pr .es.si').length===3);
const J=(await(await fetch(`${BASE}/api/estado/${SLUG}`)).json()).promos[2];es(J.foto===conFicha.i.id,'guarda de qué producto es la foto');
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==','base64');
for(const carga of[true,false]){c=await contexto();await c.route(/\.(jpg|webp)/,r=>carga?r.fulfill({body:png,contentType:'image/png'}):r.abort());p=await abrir(c);await p.click('.bpromo');await p.keyboard.press('ArrowLeft');await p.waitForTimeout(300);
es(await p.locator('.ph.on .pi').count()===(carga?1:0)&&await p.locator('.ph.on[data-f]').count()===(carga?1:0),carga?'muestra la foto':'si la foto no carga, no deja hueco');await c.close()}}

// Pantalla chica y movimiento reducido
c=await contexto({viewport:{width:320,height:480},reducedMotion:'reduce'});p=await abrir(c,'',true);await p.clock.runFor(30000);const m=await p.locator('.pc').boundingBox();es(m&&m.y>=0&&m.y+m.height<=480&&m.x>=0&&m.x+m.width<=320,'entra en una pantalla chica');es(await p.evaluate(()=>getComputedStyle(document.querySelector('.pc')).transitionDuration)==='0s','respeta «reducir movimiento»');await foto(p,'8-popup-chico');await c.close();
es(!errores.length,'sin errores de JavaScript: '+errores.join(' | '));
await nav.close();console.log(`${ok} bien, ${mal} mal`);process.exit(mal?1:0);
