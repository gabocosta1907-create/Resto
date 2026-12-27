// Módulo Promociones: reglas del servidor, con un KV en memoria. Uso: node tests/promos_api.mjs
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const {default:W}=await import(pathToFileURL(new URL('../src/worker.js',import.meta.url).pathname));
const sha=t=>createHash('sha256').update(t).digest('hex');
let ok=0,mal=0;const es=(c,t)=>{c?ok++:(mal++,console.log('  FALLA',t))};
const kv=new Map(),ttl=new Map();
const ESTADO={get:async(k,t)=>{const v=kv.get(k);return v==null?null:t==='json'?JSON.parse(v):v},put:async(k,v,o)=>{kv.set(k,v);ttl.set(k,o&&o.expirationTtl)},delete:async k=>{kv.delete(k)},list:async({prefix})=>({keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}))})};
const env={ESTADO,ASSETS:{fetch:async()=>new Response('',{status:404})}};
const S='bar',D='d'.repeat(40),SU='s'.repeat(40),EQ='e'.repeat(40);
const TEMA={fondo:'#FFFFFF',texto:'#111111',acento:'#884422',cabecera:'#111111',cabeceraTexto:'#FFFFFF'};
const carta={resto:{nombre:'Bar',estado:S,tema:TEMA},secciones:[{id:'a',titulo:'A',items:[{id:'cafe',nombre:'Café',precio:4000,foto:{src:'https://media.marianacaci.com/x.jpg',alt:'',ratio:'1/1'}},{id:'luna',nombre:'Medialuna',precio:3000},{id:'vino',nombre:'Vino',variantes:[{n:'Copa',p:5000},{n:'Botella',p:20000}]}]}]};
kv.set('pub:'+S,JSON.stringify({n:1}));kv.set(`cv:${S}:1`,JSON.stringify(carta));kv.set('cn:'+S,'1');
kv.set('ct:'+S,sha(D));kv.set('tok:'+sha(D),JSON.stringify({slug:S,rol:'comercio'}));kv.set('tok:'+sha(SU),JSON.stringify({slug:S,rol:'supervisor'}));kv.set('tok:'+sha(EQ),JSON.stringify({slug:'equipo',rol:'equipo'}));
for(const o of['ana','beto'])kv.set('op:'+o,JSON.stringify({id:o,nombre:o,activo:true}));kv.set('own:'+S,JSON.stringify({op:'ana',nombre:'ana'}));
const pide=async(p,{t,b,actor}={})=>{const r=await W.fetch(new Request('https://resto.marianacaci.com'+p,{method:b?'POST':'GET',headers:{...(t?{authorization:'Bearer '+t}:{}),...(actor?{'x-actor':actor}:{})},body:b?JSON.stringify(b):undefined}),env);return{s:r.status,j:await r.json().catch(()=>null)}};
let v=0;const acc=async(b,t=D)=>{const r=await pide('/api/promos',{t,b:{v,...b}});if(r.j&&r.j.estado)v=r.j.estado.v;return r};
const cliente=async()=>(await pide('/api/estado/'+S)).j.promos;
const dia=n=>new Date(Date.now()-3*3600e3+n*864e5).toISOString().slice(0,10);
const P=(x={})=>({titulo:'Desayuno',productos:[{id:'cafe'},{id:'luna',cantidad:2}],precio:8000,...x});
const crear=async x=>{const g=await acc({accion:'guardar',promo:P(x)});if(g.s!==200)return g;const r=await acc({accion:'publicar',id:g.j.id});r.id=g.j.id;return r};

// Check del Agente
es((await pide('/api/promos',{t:D})).s===403,'apagado por defecto');
es((await pide('/api/yo',{t:D})).j.promos===false,'/api/yo avisa apagado');
es((await pide('/api/equipo/promos',{t:EQ,actor:'beto',b:{slug:S,on:true}})).s===403,'otro operador no puede activarlo');
es((await pide('/api/equipo/promos',{t:D,b:{slug:S,on:true}})).s===403,'el comercio no puede activarlo');
es((await pide('/api/equipo/promos',{t:EQ,actor:'ana',b:{slug:S}})).s===400,'exige on true/false');
es((await pide('/api/equipo/promos',{t:EQ,actor:'ana',b:{slug:S,on:true}})).s===200,'el operador de la carta lo activa');
es((await pide('/api/equipo/cartas',{t:EQ,actor:'ana'})).j[0].promos===true,'el Agente ve el check marcado');
es((await pide('/api/yo',{t:D})).j.promos===true,'/api/yo avisa activo');
// Permisos
es((await pide('/api/promos')).s===401,'sin acceso: 401');
es((await pide('/api/promos',{t:SU})).s===403&&(await acc({accion:'guardar',promo:P()},SU)).s===403,'supervisor: 403');
es((await pide('/api/promos',{t:EQ})).s===403,'token de equipo: 403');
// Borrador
let r=await acc({accion:'guardar',promo:P()});const id=r.j.id;
es(r.s===200&&/^p[a-z0-9]+$/.test(id),'guarda borrador');es((await cliente()).length===0,'el borrador no llega al cliente');
es(![...kv.keys()].some(k=>k.startsWith('bit:')&&JSON.parse(kv.get(k)).accion.startsWith('promo.')),'guardar borrador no va a la bitácora');
// Vista previa
r=await acc({accion:'vista',id});const tok=new URL(r.j.url,'https://x').searchParams.get('promo');
es(ttl.get('prv:'+tok)===86400,'la vista previa vence a las 24 h');
r=await pide('/api/promos/vista/'+tok);es(r.s===200&&r.j.promo.precio===8000&&r.j.slug===S,'la vista previa muestra el borrador');
es((await pide('/api/promos/vista/'+'0'.repeat(32))).s===404,'vista inexistente: 404');
// Publicar
r=await acc({accion:'publicar',id});es(r.s===200&&r.j.estado.promos[0].activa,'publicar deja activa la promo nueva');
let c=await cliente();es(c.length===1&&c[0].precio===8000&&c[0].productos[1].cantidad===2&&!('activa' in c[0]),'el cliente la recibe, sin datos de gestión');
es(!kv.has('est:'+S),'no toca los precios de la carta');
r=await acc({accion:'guardar',id,promo:P({precio:7000})});es((await cliente())[0].precio===8000,'editar no cambia lo publicado');
r=await pide('/api/promos',{t:D,b:{v:v-1,accion:'publicar',id}});es(r.s===409&&r.j.conflicto,'versión vieja: 409');
await acc({accion:'publicar',id});es((await cliente())[0].precio===7000,'publicar reemplaza');
// Contrato
for(const[n,x]of Object.entries({'sin productos':{productos:[]},'producto inexistente':{productos:[{id:'nada'}]},'sin precio':{precio:0},'precio con decimales':{precio:10.5},'repetido':{productos:[{id:'cafe'},{id:'cafe'}]},'cantidad 0':{productos:[{id:'cafe',cantidad:0}]},'cantidad 21':{productos:[{id:'cafe',cantidad:21}]},'sin versión':{productos:[{id:'vino'}]},'fecha rota':{vigencia:{hasta:'2026-02-30'}},'fin antes del inicio':{vigencia:{desde:dia(3),hasta:dia(1)}},'9 productos':{productos:Array(9).fill({id:'cafe'})}}))es((await acc({accion:'guardar',promo:P(x)})).s===400,'rechaza '+n);
es((await acc({accion:'guardar',promo:null})).s===400,'rechaza promo nula');
// Foto: solo la de un producto de la promo que tenga foto
es((await acc({accion:'guardar',promo:P({foto:'luna'})})).s===400&&(await acc({accion:'guardar',promo:P({foto:'vino'})})).s===400&&(await acc({accion:'guardar',promo:P({foto:'https://otro.com/a.jpg'})})).s===400,'rechaza fotos ajenas a la promo');
r=await crear({foto:'cafe'});es((await cliente()).find(p=>p.id===r.id).foto==='cafe','guarda la foto del producto');await acc({accion:'eliminar',id:r.id});
// Sin título
r=await crear({titulo:'',texto:'<b>x</b>',productos:[{id:'vino',variante:'Copa'},{id:'cafe'}]});const id2=r.id;
es(r.j.msg==='Publiqué Vino + Café','sin título se nombra por sus productos');c=await cliente();es(!('titulo' in c[1])&&!/[<>]/.test(c[1].texto),'sin título ni etiquetas HTML');
// Vigencia, con la hora de Buenos Aires
await crear({vigencia:{desde:dia(1)}});es((await cliente()).length===2,'programada: no se ve');
const hoy=await crear({vigencia:{desde:dia(0),hasta:dia(0)}});es((await cliente()).some(p=>p.id===hoy.id),'vale el mismo día');
{const D0=Date.now;const fin=Date.parse(dia(0)+'T23:59:00-03:00');Date.now=()=>fin;es((await cliente()).some(p=>p.id===hoy.id),'vale hasta 23:59');Date.now=()=>fin+120000;es(!(await cliente()).some(p=>p.id===hoy.id),'a las 00:01 ya no');Date.now=D0}
r=await acc({accion:'guardar',promo:P({vigencia:{hasta:dia(-1)}})});es((await acc({accion:'publicar',id:r.j.id})).s===400,'no publica algo vencido');await acc({accion:'descartar',id:r.j.id});
// Topes
await crear();r=await crear();es(r.s===409,'máximo 5 activas');await acc({accion:'descartar',id:r.id});
await acc({accion:'desactivar',id});es(!(await cliente()).some(p=>p.id===id),'desactivar la saca');
r=await crear();es(r.s===200,'libera un lugar');es((await acc({accion:'activar',id})).s===409,'activar respeta el tope');await acc({accion:'eliminar',id:r.id});es((await acc({accion:'activar',id})).s===200,'activar');
// Orden, eliminar, deshacer
await acc({accion:'ordenar',id:id2,dir:-1});es((await cliente())[0].id===id2,'ordenar');es((await acc({accion:'ordenar',id:id2,dir:-1})).s===409,'ya está primera');
const antes=JSON.stringify(await cliente());await acc({accion:'eliminar',id:id2});es(!(await cliente()).some(p=>p.id===id2),'eliminar');
await acc({accion:'deshacer'});es(JSON.stringify(await cliente())===antes,'deshacer recupera la eliminada, en su lugar');
let n=0;while(n<12&&(await acc({accion:'guardar',promo:P()})).s===200)n++;es((await pide('/api/promos',{t:D})).j.promos.length+n===10,'máximo 10 guardadas');
// Producto que se quita: no se puede reactivar
await acc({accion:'desactivar',id:id2});await pide('/api/op',{t:D,b:{op:'quitar',id:'vino'}});es((await acc({accion:'activar',id:id2})).s===400,'no activa con un producto quitado');
// Independencia de la carta y de su Deshacer
const pr=kv.get('pr:'+S);await pide('/api/op',{t:D,b:{op:'deshacer'}});es(kv.get('pr:'+S)===pr,'deshacer la carta no toca promos');
r=await pide('/api/equipo/borrador',{t:EQ,actor:'ana',b:{slug:S,paquete:carta}});await pide('/api/equipo/publicar',{t:EQ,actor:'ana',b:{slug:S,n:r.j.n}});
es(JSON.parse(kv.get('pub:'+S)).n===2&&kv.get('pr:'+S)===pr&&(await cliente()).length>0,'republicar la carta conserva las promos');
// KV devuelve una copia vieja justo después de guardar
{const viejo=kv.get('pr:'+S),n0=v;r=await acc({accion:'ordenar',id:id2,dir:1});if(r.s!==200)r=await acc({accion:'ordenar',id:id2,dir:-1});const nuevo=kv.get('pr:'+S);kv.set('pr:'+S,viejo);
es(v===n0+1&&(await pide('/api/promos?v='+v,{t:D})).j.v===v,'copia vieja: al recargar trae el último cambio');
const x=await acc({accion:'desactivar',id:JSON.parse(nuevo).promos.find(p=>p.activa).id});es(x.s===200&&x.j.estado.v===n0+2&&x.j.estado.promos.map(p=>p.id).join()===JSON.parse(nuevo).promos.map(p=>p.id).join(),'copia vieja: el cambio siguiente no pisa el anterior');
await acc({accion:'deshacer'})}
// Bitácora
const bits=[...kv].filter(([k])=>k.startsWith('bit:')).map(([,x])=>JSON.parse(x));for(const a of['promos.habilitar','promo.publicar','promo.activar','promo.desactivar','promo.eliminar','promo.ordenar','promo.deshacer'])es(bits.some(x=>x.accion===a&&x.slug===S),'bitácora: '+a);
const AP='a'.repeat(40);kv.set('tok:'+sha(AP),JSON.stringify({slug:S,rol:'comercio',apoyo:{op:'ana',nombre:'Ana'},gen:sha(D)}));await acc({accion:'desactivar',id},AP);
es([...kv].some(([k,x])=>k.startsWith('bit:')&&JSON.parse(x).nombre==='Ana'&&JSON.parse(x).accion==='promo.desactivar'),'el apoyo queda con su nombre');
// Apagar y eliminar carta
await pide('/api/equipo/promos',{t:EQ,b:{slug:S,on:false}});es((await cliente()).length===0&&kv.has('pr:'+S),'apagar oculta sin borrar');es((await pide('/api/promos/vista/'+tok)).s===404,'apagado: tampoco hay vista previa');
await pide('/api/equipo/promos',{t:EQ,b:{slug:S,on:true}});es((await cliente()).length>0,'volver a activar las recupera');
await pide('/api/equipo/eliminar',{t:EQ,b:{slug:S,confirmar:S,todo:true}});es(!kv.has('pr:'+S)&&!kv.has('prm:'+S),'eliminar la carta borra sus promos');
console.log(`${ok} bien, ${mal} mal`);process.exit(mal?1:0);
