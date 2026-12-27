// Panel «Promociones» de la herramienta del comercio. Lo carga herramienta/index.html solo si el módulo está activado para la carta.
const CSS=`.pr{padding:14px 0;border-bottom:1px solid var(--line)}.pr:last-of-type{border-bottom:0}
.pr .t{display:flex;gap:10px;align-items:baseline}.pr .t b{flex:1;min-width:0;font-weight:600;overflow-wrap:anywhere}
.pr small{display:block;opacity:.7;font-size:13.5px;margin-top:3px}
.pr .es{display:inline-block;margin-top:7px;font:700 12.5px system-ui;border-radius:99px;padding:4px 10px;background:#F1ECE2;color:#5E4028}.pr .es.si{background:#E6F0EC;color:#28573A}
.pr .av,.fm .av{margin:8px 0 0;padding:9px 11px;border-radius:10px;background:#FBF1DA;font-size:14px}
.pr .acc{display:flex;margin-top:10px}.pr .acc .fl{width:44px;padding:0;font-size:18px}.pr .acc .fl:disabled{opacity:.35}
.prn{width:100%;min-height:48px;margin:12px 0 4px;border-radius:12px;border:1.5px dashed var(--ac);background:#fff;color:var(--ac);font:700 15px system-ui;cursor:pointer}
.fm label{display:block;font-size:14px;margin:0 0 4px}.fm .sec{margin:16px 0 8px;font:700 15px system-ui}
.fm .el{display:flex;align-items:center;gap:8px;padding:8px 0;border-bottom:1px solid var(--line)}.fm .el>span{flex:1;min-width:0;overflow-wrap:anywhere}.fm .el small{display:block;opacity:.7}
.fm .el button{width:42px;min-height:42px;padding:0;font-size:20px;line-height:1}.fm .el output{min-width:22px;text-align:center;font-weight:700}
.fm .ls{max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:10px;margin:0 0 6px}.fm .ls h4{position:sticky;top:0;margin:0;padding:8px 12px;background:#F6F2E9;font:700 13px system-ui}
.fm .ls button{display:flex;width:100%;gap:10px;align-items:center;text-align:left;border:0;border-bottom:1px solid var(--line);border-radius:0;min-height:46px;font-weight:500}.fm .ls button span{flex:1}.fm .ls button small{opacity:.7}
.fm .fts{display:flex;flex-wrap:wrap;gap:10px}.fm .fts button{width:76px;height:76px;padding:0;border-radius:10px;overflow:hidden;font-size:13px;opacity:.75}.fm .fts button[aria-pressed=true]{outline:3px solid var(--ac);outline-offset:1px;opacity:1}.fm .fts img{width:100%;height:100%;object-fit:cover;display:block}
.fm .dos{display:flex;gap:10px}.fm .dos>div{flex:1;min-width:0}.fm .ref{margin:-4px 0 6px;font-size:14px;opacity:.8}.fm .bts{flex-wrap:wrap;margin-top:16px}.fm .bts .go{flex:1 0 100%}`;

export async function crear({api,esc,fmt,toast,dlg,pregunta,pn,secs,lista,repintar}){
  const st=document.createElement('style');st.textContent=CSS;document.head.append(st);
  // Pide al menos la última versión que vio este celular: justo después de un cambio, el servidor puede tener todavía una copia vieja.
  let E;const VK='resto_promos_v',toma=e=>{E=e;try{localStorage.setItem(VK,e.v)}catch(_){}};
  const traer=async()=>{let v='';try{v=localStorage.getItem(VK)||''}catch(_){}toma(await api('/api/promos'+(v?'?v='+encodeURIComponent(v):'')))};
  await traer();
  const $=s=>document.querySelector(s);

  // Carta tal como está hoy (con los cambios del comercio): de acá salen nombres, precios y avisos.
  function catalogo(){const m=new Map();secs().forEach(s=>lista(s).forEach(i=>m.set(i.id,{...i,sec:s.titulo,oculta:s.oculta})));return m}
  const precioDe=(q,c)=>{const x=c.get(q.id);if(!x)return null;const p=q.variante?(x.v.find(v=>v.n===q.variante)||{}).p:x.p;return typeof p==='number'?p:null};
  const nomQ=(q,c)=>{const x=c.get(q.id);return x?x.n+(q.variante?' ('+q.variante+')':''):'Producto quitado'};
  const lineaQ=(q,c)=>(q.cantidad>1?q.cantidad+' × ':'')+nomQ(q,c);
  const titulo=(p,c)=>p.titulo||p.productos.map(q=>nomQ(q,c)).join(' + ');
  const problema=(q,c)=>{const x=c.get(q.id);
    if(!x||(q.variante?!x.v.some(v=>v.n===q.variante):x.v.length))return`${x?nomQ(q,c):'Un producto'} ya no está en la carta: elegí otro o sacalo.`;
    if(x.oculta)return`No se muestra: la categoría de ${x.n} está oculta.`;
    if(x.off)return`No se muestra: ${x.n} está suspendido.`;return''};
  const dia=f=>f.split('-').reverse().map(Number).slice(0,2).join('/');
  const fechas=p=>{const v=p.vigencia||{};return v.desde&&v.hasta?`Del ${dia(v.desde)} al ${dia(v.hasta)}`:v.hasta?`Hasta el ${dia(v.hasta)}`:v.desde?`Desde el ${dia(v.desde)}`:''};
  const estado=p=>{const v=p.vigencia||{};return !p.activa?'Inactiva':v.hasta&&v.hasta<E.hoy?'Vencida':v.desde&&v.desde>E.hoy?'Programada':'Activa'};

  async function hacer(b){
    try{const r=await api('/api/promos',{method:'POST',body:JSON.stringify({v:E.v,...b})});if(r.estado){toma(r.estado);repintar()}return r}
    catch(e){toast(e.message);if(/otro celular/.test(e.message))try{await traer();repintar()}catch(_){}return null}
  }
  const conAviso=async b=>{const r=await hacer(b);if(r&&r.msg)toast(r.msg);return r};

  function panel(){
    const c=catalogo(),act=E.promos.filter(p=>estado(p)==='Activa').length;
    const fila=(p,i)=>{const pub=i>=0,b=pub?E.borradores[p.id]:null,es=pub?estado(p):'Borrador',av=[...new Set(p.productos.map(q=>problema(q,c)).filter(Boolean))];
      return `<div class="pr" data-pr="${esc(p.id)}"><div class="t"><b>${esc(titulo(p,c))}</b><span>${fmt(p.precio)}</span></div>${p.titulo?`<small>${p.productos.map(q=>esc(lineaQ(q,c))).join(' + ')}</small>`:''}${fechas(p)?`<small>${fechas(p)}</small>`:''}<span class="es${es==='Activa'?' si':''}">${es}</span>${b?' <span class="es">Con cambios sin publicar</span>':''}${av.map(x=>`<div class="av">${esc(x)}</div>`).join('')}
      <div class="acc">${pub?`<button data-a="pr-${p.activa?'des':'act'}">${p.activa?'Desactivar':'Activar'}</button>`:''}<button data-a="pr-edi">Editar</button>${pub&&E.promos.length>1?`<button class="fl" data-a="pr-sub" aria-label="Subir"${i===0?' disabled':''}>↑</button><button class="fl" data-a="pr-baj" aria-label="Bajar"${i===E.promos.length-1?' disabled':''}>↓</button>`:''}<button class="q" data-a="${pub?'pr-eli':'pr-dsc'}">Eliminar</button></div></div>`};
    const sueltos=Object.entries(E.borradores).filter(([id])=>!E.promos.some(p=>p.id===id)).map(([id,p])=>fila({...p,id},-1)).join('');
    const hay=E.promos.length||sueltos;
    return pn('promos','Promociones',act?act+(act===1?' activa':' activas'):'',false,
      (hay?'':'<div class="vac">Todavía no armaste ninguna promo. Combiná productos de tu carta y poneles un precio por el conjunto.</div>')+E.promos.map(fila).join('')+sueltos+
      '<button class="prn" data-a="pr-nue">Nueva promo</button>'+
      (E.hist.length?`<button class="lim" data-a="pr-und">Deshacer: ${esc(E.hist[0].txt)}</button><details><summary class="lim" style="cursor:pointer">Historial de promos</summary>${E.hist.map(h=>`<div class="hi"><small>${esc(new Date(h.t).toLocaleString('es-AR',{day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit'}))}</small><p>${esc(h.txt)}</p></div>`).join('')}</details>`:''));
  }

  function formulario(id){
    const orig=id?(E.borradores[id]||E.promos.find(p=>p.id===id)):null;if(id&&!orig)return;
    const publicada=!!id&&E.promos.some(p=>p.id===id),c=catalogo(),v=(orig&&orig.vigencia)||{};
    const el=orig?orig.productos.map(q=>({...q})):[];
    let ft=orig?orig.foto||'':null;// null: todavía no eligió, va la primera disponible; '': sin foto
    const cerrar=()=>$('#dlg').classList.remove('on');
    dlg(`<div class="fm"><h3>${id?'Editar promo':'Nueva promo'}</h3>
      <label for="prT">Título (opcional)</label><input id="prT" maxlength="60" placeholder="Ej: Menú del Día" value="${esc(orig&&orig.titulo||'')}">
      <label for="prX">Texto corto (opcional)</label><input id="prX" maxlength="140" placeholder="Ej: De 8 a 11 h" value="${esc(orig&&orig.texto||'')}">
      <div class="sec">Productos</div><div id="prE"></div>
      <input id="prB" type="search" placeholder="Buscar en tu carta" aria-label="Buscar en tu carta" autocomplete="off" style="margin-top:10px"><div class="ls" id="prL"></div>
      <div id="prFS" hidden><div class="sec">Foto (opcional)</div><div class="fts" id="prF"></div></div>
      <div class="sec">Precio de la promo</div><input id="prP" inputmode="numeric" aria-label="Precio de la promo" placeholder="Un precio por el conjunto" value="${orig?orig.precio:''}"><p class="ref" id="prR"></p>
      <div class="sec">Fechas (opcional)</div><div class="dos"><div><label for="prD">Desde</label><input id="prD" type="date" value="${esc(v.desde||'')}"></div><div><label for="prH">Hasta</label><input id="prH" type="date" value="${esc(v.hasta||'')}"></div></div>
      <div class="row bts"><button class="go" id="prPub">Publicar</button><button id="prVer">Ver cómo queda</button><button id="prGua">Guardar borrador</button><button data-x>Cerrar</button></div>
      ${id&&publicada&&E.borradores[id]?'<button class="lim" id="prDes">Descartar los cambios sin publicar</button>':''}</div>`,()=>{
      const precio=()=>Number($('#prP').value.replace(/\D/g,''))||0;
      const referencia=()=>{const ps=el.map(q=>precioDe(q,c)),r=$('#prR');
        if(!el.length||ps.includes(null)){r.textContent='';return}
        const s=ps.reduce((a,p,i)=>a+p*el[i].cantidad,0),n=precio();
        r.textContent=`Por separado suman ${fmt(s)}. Solo lo ves vos.`+(n&&n>=s?' La promo no sale menos que eso, pero podés publicarla igual.':'')};
      const conFoto=()=>[...new Set(el.map(q=>q.id))].map(x=>c.get(x)).filter(x=>x&&x.foto);
      const fotoAct=()=>{const L=conFoto();return ft===null?(L[0]?L[0].id:''):L.some(x=>x.id===ft)?ft:''};
      const fotos=()=>{const L=conFoto(),a=fotoAct();$('#prFS').hidden=!L.length;$('#prF').innerHTML=`<button data-f="" aria-pressed="${!a}">Sin foto</button>`+L.map(x=>`<button data-f="${esc(x.id)}" aria-pressed="${x.id===a}" aria-label="Foto de ${esc(x.n)}"><img src="${esc(x.foto)}" alt="" referrerpolicy="no-referrer"></button>`).join('')};
      const elegidos=()=>{fotos();$('#prE').innerHTML=el.length?el.map((q,i)=>{const pb=problema(q,c),p=precioDe(q,c);return `<div class="el" data-i="${i}"><span>${esc(nomQ(q,c))}${p!=null?`<small>${fmt(p)} en la carta</small>`:''}${pb?`<small style="color:var(--no);opacity:1">${esc(pb)}</small>`:''}</span><button data-c="-1" aria-label="${q.cantidad>1?'Uno menos':'Sacar'}">${q.cantidad>1?'−':'×'}</button><output>${q.cantidad}</output><button data-c="1" aria-label="Uno más"${q.cantidad>=20?' disabled':''}>+</button></div>`}).join(''):'<p style="opacity:.7;margin:0">Elegilos de tu carta, acá abajo.</p>';referencia()};
      const plano=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
      const buscar=()=>{const t=plano($('#prB').value.trim());let h='';
        secs().forEach(s=>{if(s.oculta)return;const f=lista(s).filter(i=>!t||plano(i.n).includes(t)).flatMap(i=>(i.v.length?i.v:[null]).map(vr=>({i,vr}))).filter(({i,vr})=>!el.some(q=>q.id===i.id&&(q.variante||'')===(vr?vr.n:'')));
          if(f.length)h+=`<h4>${esc(s.titulo)}</h4>`+f.map(({i,vr})=>{const p=vr?vr.p:i.p;return `<button data-id="${esc(i.id)}"${vr?` data-v="${esc(vr.n)}"`:''}><span>${esc(i.n)}${vr?' ('+esc(vr.n)+')':''}${i.off?'<br><small>Suspendido: la promo no se verá hasta reactivarlo</small>':''}</span><small>${p!=null&&p!==''?esc(typeof p==='number'?fmt(p):p):''}</small></button>`}).join('')});
        $('#prL').innerHTML=h||'<p style="padding:12px;margin:0;opacity:.7">No hay productos con ese nombre.</p>'};
      elegidos();buscar();
      $('#prF').onclick=e=>{const b=e.target.closest('[data-f]');if(b){ft=b.dataset.f;fotos()}};
      $('#prB').oninput=buscar;$('#prP').oninput=referencia;
      $('#prE').onclick=e=>{const b=e.target.closest('[data-c]');if(!b)return;const i=+b.closest('.el').dataset.i;el[i].cantidad+=+b.dataset.c;if(el[i].cantidad<1)el.splice(i,1);elegidos();buscar()};
      $('#prL').onclick=e=>{const b=e.target.closest('[data-id]');if(!b)return;if(el.length>=E.topes.productos)return toast(`Una promo lleva hasta ${E.topes.productos} productos`);el.push({id:b.dataset.id,cantidad:1,...(b.dataset.v?{variante:b.dataset.v}:{})});const y=$('#prL').scrollTop;elegidos();buscar();$('#prL').scrollTop=y};
      const datos=()=>({titulo:$('#prT').value,texto:$('#prX').value,productos:el,foto:fotoAct(),precio:precio(),vigencia:{desde:$('#prD').value,hasta:$('#prH').value}});
      const guardar=async()=>{const r=await hacer({accion:'guardar',...(id?{id}:{}),promo:datos()});if(r)id=r.id;return r};
      const ocupado=async f=>{const L=[...document.querySelectorAll('.fm .bts button')];L.forEach(x=>x.disabled=true);try{await f()}finally{L.forEach(x=>x.disabled=false)}};
      $('#prGua').onclick=()=>ocupado(async()=>{const r=await guardar();if(r){cerrar();toast('Borrador guardado: tus clientes todavía no lo ven')}});
      // La pestaña se abre en el mismo toque: después de esperar al servidor, el celular la bloquearía.
      $('#prVer').onclick=()=>{const w=window.open('','_blank');ocupado(async()=>{const r=await guardar()&&await hacer({accion:'vista',id});if(!r){if(w)w.close();return}if(w)w.location.href=r.url;else location.href=r.url})};
      $('#prPub').onclick=()=>ocupado(async()=>{if(!await guardar())return;const r=await hacer({accion:'publicar',id});if(!r)return;cerrar();const p=E.promos.find(x=>x.id===id);toast(p.activa?'Publicada. Puede tardar un minuto en verse en la carta.':'Publicada, pero sigue inactiva: activala para que se vea.')});
      if($('#prDes'))$('#prDes').onclick=async()=>{if(await conAviso({accion:'descartar',id}))cerrar()};
    });
  }

  async function click(a,b){
    const f=b.closest('.pr'),id=f&&f.dataset.pr;
    if(a==='pr-nue')return Object.keys({...E.borradores,...Object.fromEntries(E.promos.map(p=>[p.id,1]))}).length>=E.topes.promos?toast(`Ya tenés ${E.topes.promos} promos guardadas: eliminá una para crear otra`):formulario();
    if(a==='pr-edi')return formulario(id);
    if(a==='pr-act')return conAviso({accion:'activar',id});
    if(a==='pr-des')return conAviso({accion:'desactivar',id});
    if(a==='pr-sub'||a==='pr-baj')return conAviso({accion:'ordenar',id,dir:a==='pr-sub'?-1:1});
    if(a==='pr-dsc')return await pregunta('¿Eliminar este borrador? No se puede deshacer.','Eliminar')&&conAviso({accion:'descartar',id});
    if(a==='pr-eli')return await pregunta('¿Eliminar esta promo? Se puede deshacer.','Eliminar')&&conAviso({accion:'eliminar',id});
    if(a==='pr-und')return await pregunta('¿Deshacer el último cambio de promos? Tu carta no se modifica.','Deshacer')&&conAviso({accion:'deshacer'});
  }
  return{panel,click};
}
