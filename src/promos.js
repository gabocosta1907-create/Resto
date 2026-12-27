// Módulo Promociones (backoffice del comercio). Ver docs/PROMOCIONES.md.
// prm:<slug> = {on} lo decide el equipo desde el Agente de cartas · pr:<slug> = promos, borradores e historial del comercio · prv:<token> = vista previa (24 h).
// Una promo guarda solo referencias a productos de la carta (id, versión, cantidad) y UN precio por el conjunto: nunca toca los precios de la carta.
export const MAX_PROMOS=10,MAX_ACTIVAS=5,MAX_PRODUCTOS=8;
const HIST=30,VISTA_TTL=86400,ID_PROMO=/^p[a-z0-9]{6,20}$/,TOKEN=/^[a-f0-9]{32}$/;
const vacio=()=>({v:0,promos:[],borradores:{},hist:[]});
// Día en Buenos Aires (UTC-3): la vigencia la decide el servidor, no el reloj del celular.
const hoyAR=()=>new Date(Date.now()-3*3600e3).toISOString().slice(0,10);
const fechaOk=f=>/^\d{4}-\d{2}-\d{2}$/.test(f)&&!Number.isNaN(Date.parse(f+'T00:00:00Z'))&&new Date(f+'T00:00:00Z').toISOString().slice(0,10)===f;
const vencida=(p,hoy)=>!!(p.vigencia&&p.vigencia.hasta&&p.vigencia.hasta<hoy);
const enFecha=(p,hoy)=>!vencida(p,hoy)&&!(p.vigencia&&p.vigencia.desde&&p.vigencia.desde>hoy);

export function crearPromos({J,txt,bit,carta,aleatorio}){
  const leer=async(env,slug)=>({...vacio(),...((await env.ESTADO.get('pr:'+slug,'json'))||{})});
  // KV puede devolver por hasta un minuto una copia vieja de pr:. Cada cambio deja además una copia corta con su número (prs:<slug>:<v>):
  // si el celular ya vio una versión más nueva que la leída, se sigue desde esa y no se pisa el último cambio.
  const leerDesde=async(env,slug,v)=>{const e=await leer(env,slug);return Number.isInteger(v)&&v>e.v?{...e,...((await env.ESTADO.get(`prs:${slug}:${v}`,'json'))||{})}:e};
  const activo=async(env,slug)=>!!((await env.ESTADO.get('prm:'+slug,'json'))||{}).on;

  // Lo que recibe el celular del cliente: activas y en fecha, sin borradores ni datos de gestión.
  const paraCliente=p=>{const o={id:p.id,productos:p.productos,precio:p.precio};if(p.titulo)o.titulo=p.titulo;if(p.texto)o.texto=p.texto;if(p.foto)o.foto=p.foto;if(p.vigencia&&p.vigencia.hasta)o.hasta=p.vigencia.hasta;return o};
  async function publicas(env,slug){
    const [on,e]=await Promise.all([activo(env,slug),leer(env,slug)]);if(!on)return[];
    const hoy=hoyAR();return e.promos.filter(p=>p.activa&&enFecha(p,hoy)).map(paraCliente);
  }
  async function vista(env,tok){
    const x=TOKEN.test(tok)?await env.ESTADO.get('prv:'+tok,'json'):null;
    if(!x||!(await activo(env,x.slug)))return J({error:'Esta vista previa ya venció.'},404);
    return J({slug:x.slug,promo:paraCliente(x.promo)});
  }

  // Productos que hoy se pueden elegir: los de la carta más los que agregó el comercio, menos los que quitó.
  async function catalogo(env,req,slug){
    const [base,est]=await Promise.all([carta(env,req,slug),env.ESTADO.get('est:'+slug,'json')]);if(!base)return null;
    const e=est||{},bajas=new Set(e.bajas||[]),m=new Map();
    for(const s of base.secciones||[])for(const i of s.items||[])if(!bajas.has(i.id))m.set(i.id,{nombre:((e.items||{})[i.id]||{}).nombre||i.nombre,vars:(i.variantes||[]).map(v=>v.n),foto:!!i.foto});
    for(const a of e.altas||[])m.set(a.id,{nombre:a.nombre,vars:[]});
    return m;
  }
  function validar(x,cat){
    if(!x||typeof x!=='object')return{error:'faltan los datos de la promo'};
    const o={},ti=txt(x.titulo,60),te=txt(x.texto,140);if(ti)o.titulo=ti;if(te)o.texto=te;
    const L=Array.isArray(x.productos)?x.productos:[];
    if(!L.length)return{error:'elegí al menos un producto de la carta'};
    if(L.length>MAX_PRODUCTOS)return{error:`una promo lleva hasta ${MAX_PRODUCTOS} productos`};
    const vistos=new Set();o.productos=[];
    for(const q of L){
      const id=String(q&&q.id||''),c=cat.get(id);if(!c)return{error:'uno de los productos ya no está en la carta: sacalo o elegí otro'};
      const k={id,cantidad:q.cantidad==null?1:Number(q.cantidad)};
      if(!Number.isInteger(k.cantidad)||k.cantidad<1||k.cantidad>20)return{error:`la cantidad de ${c.nombre} tiene que ir de 1 a 20`};
      if(c.vars.length){if(!c.vars.includes(q.variante))return{error:`${c.nombre} tiene varias versiones: indicá cuál`};k.variante=q.variante}
      const cl=JSON.stringify([id,k.variante||'']);if(vistos.has(cl))return{error:`${c.nombre} está repetido: cambiá la cantidad`};
      vistos.add(cl);o.productos.push(k);
    }
    // La foto es la de uno de los productos de la promo: se guarda cuál, nunca una dirección.
    if(x.foto){const f=String(x.foto);if(!o.productos.some(q=>q.id===f)||!cat.get(f).foto)return{error:'esa foto ya no está disponible: elegí otra o publicá sin foto'};o.foto=f}
    const n=Number(x.precio);if(!Number.isInteger(n)||n<=0||n>10000000)return{error:'falta el precio de la promo'};o.precio=n;
    const v=x.vigencia||{},g={};
    for(const k of['desde','hasta'])if(v[k]){if(!fechaOk(String(v[k])))return{error:'la fecha no es válida'};g[k]=String(v[k])}
    if(g.desde&&g.hasta&&g.hasta<g.desde)return{error:'la fecha de fin es anterior a la de inicio'};
    if(g.desde||g.hasta)o.vigencia=g;
    return{o};
  }
  const nombreDe=(p,cat)=>p.titulo||p.productos.map(q=>(cat.get(q.id)||{}).nombre||'producto quitado').join(' + ');

  // GET y POST /api/promos. Solo el dueño o el apoyo (el supervisor ya queda afuera por la lista de rutas de su acceso).
  async function ruta(env,req,q){
    const slug=q.slug;
    if(q.rol!=='comercio')return J({error:'este acceso no incluye promociones'},403);
    if(!(await activo(env,slug)))return J({error:'Promociones no está activado para esta carta'},403);
    let b=null;
    if(req.method==='POST'){try{b=await req.json()}catch(x){return J({error:'pedido inválido'},400)}if(!b||typeof b!=='object')return J({error:'pedido inválido'},400)}
    const e=await leerDesde(env,slug,b?b.v:Number(new URL(req.url).searchParams.get('v'))),estado=()=>({v:e.v,promos:e.promos.map((p,i)=>({...p,orden:i+1})),borradores:e.borradores,hist:e.hist.map(h=>({t:h.t,txt:h.txt})).reverse(),hoy:hoyAR(),topes:{promos:MAX_PROMOS,activas:MAX_ACTIVAS,productos:MAX_PRODUCTOS}});
    if(req.method==='GET')return J(estado());
    if(req.method!=='POST')return J({error:'no existe'},404);
    if(b.v!==e.v)return J({error:'Las promos cambiaron desde otro celular. Las volví a cargar: revisá y probá de nuevo.',conflicto:true,estado:estado()},409);
    const cat=await catalogo(env,req,slug);if(!cat)return J({error:'carta no encontrada'},404);
    const hoy=hoyAR(),A=q.apoyo?{id:q.apoyo.op,nombre:q.apoyo.nombre||q.apoyo.op}:{id:'comercio',nombre:'El comercio'};
    const antes=JSON.stringify(e.promos),i=e.promos.findIndex(p=>p.id===b.id),pub=i>=0?e.promos[i]:null;
    const bor=ID_PROMO.test(String(b.id||''))&&Object.prototype.hasOwnProperty.call(e.borradores,b.id)?e.borradores[b.id]:null;
    const hayLugar=()=>e.promos.filter(p=>p.activa&&!vencida(p,hoy)).length<MAX_ACTIVAS;
    const LLENO=J({error:`ya hay ${MAX_ACTIVAS} promos activas: desactivá una primero`},409),NOESTA=J({error:'esa promo ya no existe'},404);
    const guardar=async()=>{e.v++;const t=JSON.stringify(e);await Promise.all([env.ESTADO.put('pr:'+slug,t),env.ESTADO.put(`prs:${slug}:${e.v}`,t,{expirationTtl:600})])};
    // Cambio visible: queda en el historial (con lo necesario para deshacerlo) y en la bitácora del equipo.
    const registrar=async(accion,t,id,borrador)=>{
      e.hist.push({t:new Date().toISOString(),txt:t,snap:antes,...(borrador?{id,bor:borrador}:{})});if(e.hist.length>HIST)e.hist.shift();
      await guardar();await bit(env,A,'promo.'+accion,slug,{id,...(q.apoyo?{por:'apoyo'}:{})});
      return J({ok:true,msg:t,id,estado:estado()});
    };
    switch(b.accion){
      case'guardar':{
        const r=validar(b.promo,cat);if(r.error)return J({error:r.error},400);
        let id=b.id;
        if(id){if(!pub&&!bor)return NOESTA}
        else{
          if(new Set([...e.promos.map(p=>p.id),...Object.keys(e.borradores)]).size>=MAX_PROMOS)return J({error:`ya hay ${MAX_PROMOS} promos guardadas: eliminá una para crear otra`},409);
          id='p'+Date.now().toString(36)+aleatorio(1);
        }
        e.borradores[id]=r.o;await guardar();return J({ok:true,msg:'Borrador guardado',id,estado:estado()});
      }
      case'publicar':{
        if(!bor)return J({error:'no hay cambios para publicar'},409);
        const r=validar(bor,cat);if(r.error)return J({error:r.error},400);
        if(vencida(r.o,hoy))return J({error:'la fecha de fin ya pasó: cambiala para publicar'},400);
        if((!pub||pub.activa&&vencida(pub,hoy))&&!hayLugar())return LLENO;
        const p={id:b.id,...r.o,activa:pub?pub.activa:true};
        if(pub)e.promos[i]=p;else e.promos.push(p);
        delete e.borradores[b.id];return registrar('publicar',`Publiqué ${nombreDe(p,cat)}`,b.id,bor);
      }
      case'descartar':{if(!bor)return NOESTA;delete e.borradores[b.id];await guardar();return J({ok:true,msg:'Descarté el borrador',id:b.id,estado:estado()})}
      case'activar':{
        if(!pub)return NOESTA;if(pub.activa)return J({error:'esa promo ya está activa'},409);
        const {id,activa,...c}=pub,r=validar(c,cat);if(r.error)return J({error:r.error},400);
        if(vencida(pub,hoy))return J({error:'la fecha de fin ya pasó: editala para volver a activarla'},400);
        if(!hayLugar())return LLENO;
        e.promos[i]={...pub,activa:true};return registrar('activar',`Activé ${nombreDe(pub,cat)}`,b.id);
      }
      case'desactivar':{if(!pub)return NOESTA;if(!pub.activa)return J({error:'esa promo ya está inactiva'},409);e.promos[i]={...pub,activa:false};return registrar('desactivar',`Desactivé ${nombreDe(pub,cat)}`,b.id)}
      case'ordenar':{
        if(!pub)return NOESTA;const d=Number(b.dir)<0?-1:1,j=i+d;if(j<0||j>=e.promos.length)return J({error:'ya está '+(d<0?'primera':'última')},409);
        [e.promos[i],e.promos[j]]=[e.promos[j],e.promos[i]];return registrar('ordenar',`Moví ${nombreDe(pub,cat)} ${d<0?'arriba':'abajo'}`,b.id);
      }
      case'eliminar':{if(!pub)return NOESTA;e.promos.splice(i,1);delete e.borradores[b.id];return registrar('eliminar',`Eliminé ${nombreDe(pub,cat)}`,b.id,bor)}
      case'vista':{
        const p=bor||pub;if(!p)return NOESTA;
        const tok=aleatorio(16);await env.ESTADO.put('prv:'+tok,JSON.stringify({slug,promo:{...p,id:b.id}}),{expirationTtl:VISTA_TTL});
        return J({ok:true,url:`/${slug}/?promo=${tok}`});
      }
      case'deshacer':{
        const h=e.hist.pop();if(!h)return J({error:'no hay nada para deshacer'},409);
        e.promos=JSON.parse(h.snap);if(h.bor&&!e.borradores[h.id])e.borradores[h.id]=h.bor;
        await guardar();await bit(env,A,'promo.deshacer',slug,q.apoyo?{por:'apoyo'}:null);
        return J({ok:true,msg:'Deshice: '+h.txt,estado:estado()});
      }
    }
    return J({error:'operación desconocida'},400);
  }
  return{activo,publicas,vista,ruta};
}
