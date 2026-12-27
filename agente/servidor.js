;
async function ok(a,b){const e=new TextEncoder();const x=e.encode(a||''),y=e.encode(b||'');if(x.length!==y.length)return false;let d=0;for(let i=0;i<x.length;i++)d|=x[i]^y[i];return d===0}
function rf(env,path,init){ return env.RESTO ? env.RESTO.fetch('https://resto.marianacaci.com'+path,init) : fetch('https://resto.marianacaci.com'+path,init); }
async function actorDe(req, env) {
  const k = req.headers.get('x-acceso') || '';
  if (env.ACCESO && await ok(k, env.ACCESO)) return {id:'admin', nombre:'Administrador', admin:true};
  if (k.length >= 20 && env.RESTO_TOKEN) {
    try {
      const r = await rf(env,'/api/equipo/op/quien',{method:'POST',headers:{authorization:'Bearer '+env.RESTO_TOKEN,'content-type':'application/json'},body:JSON.stringify({clave:k})});
      if (r.status === 200) { const j = await r.json(); return {id:j.id, nombre:j.nombre, admin:false}; }
    } catch (e) {}
  }
  // Clave de administrador del panel de Resto (/equipo): se valida contra Resto; solo rol 'equipo'
  if (k.length >= 16 && k.length <= 200) {
    try {
      const r = await rf(env,'/api/yo',{headers:{authorization:'Bearer '+k}});
      if (r.status === 200) { const j = await r.json(); if (j && j.rol === 'equipo') return {id:'admin', nombre:'Administrador', admin:true}; }
    } catch (e) {}
  }
  return null;
}
const GETOK = ['/api/equipo/cartas','/api/equipo/operadores','/api/equipo/bitacora','/api/equipo/hojas','/api/equipo/descartables'];
const POSTOK = ['/api/equipo/borrador','/api/equipo/publicar','/api/equipo/token','/api/equipo/portal','/api/equipo/portal/resolver','/api/equipo/agente','/api/equipo/gratto','/api/equipo/carta','/api/equipo/imagenes','/api/equipo/operadores','/api/equipo/operadores/revocar','/api/equipo/reasignar','/api/equipo/hojas','/api/equipo/hojas/asociar','/api/equipo/hojas/liberar','/api/equipo/regrafica','/api/equipo/descartar','/api/equipo/vista','/api/equipo/contacto','/api/equipo/promos'];
async function proxyResto(req, env, u, J) {
  const P = u.pathname;
  if (!P.startsWith('/api/resto/')) return null;
  const A = await actorDe(req, env);
  if (!A) return new Response(JSON.stringify({error:'no autorizado'}),{status:401,headers:J});
  const sub = P.slice('/api/resto'.length);
  if (sub === '/estado' && req.method === 'GET') {
    if (!env.RESTO_TOKEN) return new Response(JSON.stringify({proxy:false, rol:A.admin?'admin':'operador', nombre:A.nombre}),{headers:J});
    let st = 0;
    try { const r = await rf(env,'/api/yo',{headers:{authorization:'Bearer '+env.RESTO_TOKEN}}); st = r.status; } catch (e) { st = 0; }
    return new Response(JSON.stringify({proxy: st===200, resto: st, rol:A.admin?'admin':'operador', nombre:A.nombre, id:A.id}),{headers:J});
  }
  if (req.method === 'GET' && GETOK.includes(sub)) {
    if (!env.RESTO_TOKEN) return new Response(JSON.stringify({error:'falta cargar la clave de publicación en el servidor del Agente'}),{status:503,headers:J});
    let g; try { g = await rf(env,sub+u.search,{headers:{authorization:'Bearer '+env.RESTO_TOKEN,'x-actor':A.id}}); } catch (e) { return new Response(JSON.stringify({error:'no se pudo conectar con Resto'}),{status:502,headers:J}); }
    if (g.status===401) return new Response(JSON.stringify({error:'La clave de publicación guardada en el servidor del Agente no es válida. Avisale a Gabo.'}),{status:502,headers:J});
    return new Response(await g.text(),{status:g.status,headers:J});
  }
  if (req.method !== 'POST' || !POSTOK.includes(sub)) return new Response(JSON.stringify({error:'no encontrado'}),{status:404,headers:J});
  if (!env.RESTO_TOKEN) return new Response(JSON.stringify({error:'falta cargar la clave de publicación en el servidor del Agente'}),{status:503,headers:J});
  const len = parseInt(req.headers.get('content-length')||'0',10);
  if (len > 3000000) return new Response(JSON.stringify({error:'pedido demasiado grande'}),{status:413,headers:J});
  const txt = await req.text();
  if (txt.length > 3000000) return new Response(JSON.stringify({error:'pedido demasiado grande'}),{status:413,headers:J});
  let r;
  try { r = await rf(env,sub,{method:'POST',headers:{authorization:'Bearer '+env.RESTO_TOKEN,'content-type':'application/json','x-actor':A.id},body:txt}); }
  catch (e) { return new Response(JSON.stringify({error:'no se pudo conectar con Resto'}),{status:502,headers:J}); }
  if (r.status===401) return new Response(JSON.stringify({error:'La clave de publicación guardada en el servidor del Agente no es válida. Avisale a Gabo.'}),{status:502,headers:J});
  return new Response(await r.text(),{status:r.status,headers:J});
}
export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    const H = {'x-robots-tag':'noindex','cache-control':'no-store','x-content-type-options':'nosniff'};
    const J = {...H,'content-type':'application/json'};
    if (u.pathname === '/api/leer' && req.method === 'POST') {
      const A0 = await actorDe(req, env);
      if (!A0) return new Response(JSON.stringify({error:'no autorizado'}),{status:401,headers:J});
      if (!env.ANTHROPIC_API_KEY) return new Response(JSON.stringify({error:'falta cargar la clave de la API en el servidor'}),{status:503,headers:J});
      const len = parseInt(req.headers.get('content-length')||'0',10);
      if (len > 6000000) return new Response(JSON.stringify({error:'archivo demasiado pesado'}),{status:413,headers:J});
      let b; try { b = await req.json(); } catch { return new Response(JSON.stringify({error:'pedido inválido'}),{status:400,headers:J}); }
      if (!b.prompt || String(b.prompt).length > 12000) return new Response(JSON.stringify({error:'pedido incompleto'}),{status:400,headers:J});
      const r = await fetch('https://api.anthropic.com/v1/messages', {method:'POST',
        headers:{'x-api-key':env.ANTHROPIC_API_KEY,'anthropic-version':'2023-06-01','content-type':'application/json'},
        body: JSON.stringify({model:'claude-sonnet-5-5',max_tokens:b.pdf?16000:8000,messages:[{role:'user',content:(b.pdf?[{type:'document',source:{type:'base64',media_type:'application/pdf',data:b.pdf}}]:b.image?[{type:'image',source:{type:'base64',media_type:'image/jpeg',data:b.image}}]:[]).concat([{type:'text',text:String(b.prompt)}])}]})});
      const j = await r.json().catch(()=>({}));
      if (!r.ok) return new Response(JSON.stringify({error:(j.error&&j.error.message)||('la API respondió '+r.status)}),{status:502,headers:J});
      const text = (j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('');
      if (env.RESTO_TOKEN && ctx) ctx.waitUntil(rf(env,'/api/equipo/bitacora',{method:'POST',headers:{authorization:'Bearer '+env.RESTO_TOKEN,'content-type':'application/json','x-actor':A0.id},body:JSON.stringify({accion:'lectura',det:{n:1}})}).catch(function(){}));
      return new Response(JSON.stringify({text}),{headers:J});
    }
    const px = await proxyResto(req, env, u, J); if (px) return px;
    if (u.pathname === '/' || u.pathname === '/index.html') return new Response(HTML,{headers:{...H,'content-type':'text/html; charset=utf-8'}});
    return new Response('No encontrado',{status:404,headers:H});
  }
};