// Popup de promociones sobre la carta. Lo carga hojas.js solo si hay promos para mostrar (o una vista previa).
// Se abre solo a los 30 s de entrar (cuenta desde que se abre la página y se pausa si el cliente cambia de app), una vez por visita, y vuelve si el comercio publica o cambia una promo.
const ESPERA=30;
const huella=p=>{let h=5381;for(const c of JSON.stringify(p))h=(h*33^c.charCodeAt(0))>>>0;return h.toString(36)};
const flecha=d=>`<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

export function crear({promos,vista,falta,ITEMS,esc,fmt,imgSrc,imgAttr,track,app,clave,libre}){
  let caja=null,cual=0,lista=promos,foco=null,cerrojo=null,historial=false;
  const vistas=()=>{try{return JSON.parse(sessionStorage.getItem(clave)||'[]')}catch(_){return[]}};
  const marcar=()=>{try{sessionStorage.setItem(clave,JSON.stringify([...new Set([...vistas(),...promos.map(huella)])]))}catch(_){}};

  const nombres=p=>p.productos.map(q=>(ITEMS.get(q.id)||{it:{}}).it.nombre).filter(Boolean).join(' + ');
  const fecha=f=>{const[,m,d]=f.split('-');return +d+'/'+ +m};
  const producto=q=>{const x=ITEMS.get(q.id);if(!x)return'';const it=x.it,desc=it.desc||it.resumen;
    return `<li><p class="pn">${q.cantidad>1?`${q.cantidad} × `:''}${esc(it.nombre)}${q.variante?` <span>(${esc(q.variante)})</span>`:''}</p>${desc?`<details><summary><span class="dv">Ver descripción</span><span class="do">Ocultar descripción</span></summary><p>${esc(desc)}</p></details>`:''}</li>`};
  // La foto es la de un producto de la promo. Si no carga, la promo queda como si no tuviera.
  const foto=p=>{const it=p.foto&&(ITEMS.get(p.foto)||{it:{}}).it,f=it&&(it.fotoFicha||it.foto);return f&&f.src?`<img class="pi" src="${esc(imgSrc(f.src,900))}"${imgAttr(f.src)} alt="${esc(f.alt||'')}" decoding="async" draggable="false" onerror="this.closest('.ph').removeAttribute('data-f');this.remove()">`:''};
  const hoja=(p,i)=>`<div class="ph" data-i="${i}"${p.titulo?'':' data-st'}${foto(p)?' data-f':''}>${foto(p)}${p.titulo?`<h2>${esc(p.titulo)}</h2>`:''}${p.texto?`<p class="pt-x">${esc(p.texto)}</p>`:''}<ul>${p.productos.map(producto).join('')}</ul><p class="pp">${esc(fmt(p.precio))}</p>${p.hasta?`<p class="pv">Válida hasta el ${fecha(p.hasta)}</p>`:''}</div>`;

  function mostrar(i){
    cual=(i+lista.length)%lista.length;const p=lista[cual];
    caja.querySelectorAll('.ph').forEach((h,j)=>{const on=j===cual;h.classList.toggle('on',on);h.inert=!on;h.setAttribute('aria-hidden',on?'false':'true')});
    caja.querySelectorAll('.pd i').forEach((d,j)=>d.classList.toggle('on',j===cual));
    const c=caja.querySelector('.pc');c.setAttribute('aria-label',(p.titulo||'Promoción: '+nombres(p))+(lista.length>1?`, ${cual+1} de ${lista.length}`:''));c.querySelector('.pg').scrollTop=0;
    track('promo_vista',{promo:p.id});
  }
  function montar(L,i,aviso){
    if(caja)return;lista=L;foco=document.activeElement;
    caja=document.createElement('div');caja.className='promo';
    caja.innerHTML=`<div class="pc" role="dialog" aria-modal="true" tabindex="-1"><button class="px" data-px aria-label="Cerrar la promoción">${flecha('M6 6l12 12M18 6L6 18')}</button>${aviso?`<p class="pa">${esc(aviso)}</p>`:''}${L.length?`<div class="pg">${L.map(hoja).join('')}</div>`:''}${L.length>1?`<div class="pf"><button data-pm="-1" aria-label="Promoción anterior">${flecha('M15 5l-7 7 7 7')}</button><span class="pd" aria-hidden="true">${L.map(()=>'<i></i>').join('')}</span><button data-pm="1" aria-label="Promoción siguiente">${flecha('M9 5l7 7-7 7')}</button></div>`:''}</div>`;
    document.body.appendChild(caja);app.inert=true;
    if(L.length)mostrar(i);else caja.querySelector('.pc').setAttribute('aria-label',aviso);
    const el=caja;el.addEventListener('click',e=>{
      if(gesto.fin){gesto.fin=false;return}
      if(e.target===el||e.target.closest('[data-px]'))return cerrar();
      const m=e.target.closest('[data-pm]');if(m)mostrar(cual+Number(m.dataset.pm))});
    el.addEventListener('pointerdown',e=>{gesto.fin=false;gesto.x=lista.length>1&&e.target.closest('.pg')?e.clientX:null;gesto.y=e.clientY});
    el.addEventListener('pointerup',e=>{if(gesto.x==null)return;const dx=e.clientX-gesto.x,dy=e.clientY-gesto.y;gesto.x=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.4){gesto.fin=true;setTimeout(()=>gesto.fin=false,60);mostrar(cual+(dx<0?1:-1))}});
    el.addEventListener('pointercancel',()=>gesto.x=null);
    document.addEventListener('keydown',teclas,true);
    // Botón Atrás del celular: CloseWatcher donde existe (Android); si no, una entrada propia en el historial.
    historial=false;
    if(window.CloseWatcher)try{cerrojo=new CloseWatcher();cerrojo.onclose=()=>{cerrojo=null;quitar()}}catch(_){cerrojo=null}
    if(!cerrojo){history.pushState({...(history.state||{app:1}),promo:1},'',location.href);historial=true}
    requestAnimationFrame(()=>{el.classList.add('on');el.querySelector('.pc').focus({preventScroll:true})});
  }
  const gesto={x:null,y:0,fin:false};
  function quitar(){
    if(!caja)return;const el=caja;caja=null;document.removeEventListener('keydown',teclas,true);app.inert=false;
    if(cerrojo){const c=cerrojo;cerrojo=null;c.onclose=null;c.destroy()}
    el.classList.remove('on');el.inert=true;setTimeout(()=>el.remove(),260);
    if(foco&&foco.isConnected&&foco!==document.body)foco.focus({preventScroll:true});foco=null;
  }
  function cerrar(){if(!caja)return;track('promo_cerrada',{promo:(lista[cual]||{}).id});if(historial&&history.state&&history.state.promo)history.back();else quitar()}
  function teclas(e){
    if(!caja)return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cerrar()}
    else if((e.key==='ArrowLeft'||e.key==='ArrowRight')&&lista.length>1){e.preventDefault();e.stopPropagation();mostrar(cual+(e.key==='ArrowRight'?1:-1))}
    else if(e.key==='Tab'){
      const f=[...caja.querySelectorAll('button,summary')].filter(x=>!x.closest('[inert]')),a=document.activeElement,pc=caja.querySelector('.pc');
      if(e.shiftKey&&(a===f[0]||a===pc)){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&a===f[f.length-1]){e.preventDefault();f[0].focus()}
    }
  }
  function abrir(i){marcar();montar(promos,i)}

  if(vista){
    const p=vista.promo,no=p?falta(p):[];
    const nom=no.map(q=>(ITEMS.get(q.id)||{it:{}}).it.nombre||'un producto que ya no está en la carta').join(', ');
    const aviso=vista.error||(no.length?`Vista previa. Hoy no se mostraría, porque no está disponible: ${nom}.`:'Vista previa: así la van a ver tus clientes.');
    const t=setInterval(()=>{if(!libre())return;clearInterval(t);montar(p?[p]:[],0,aviso)},200);
  }else{
    const ya=new Set(vistas()),nueva=promos.findIndex(p=>!ya.has(huella(p)));
    if(nueva>=0){let ult=performance.now(),s=document.visibilityState==='visible'?ult:0;const t=setInterval(()=>{
      const ah=performance.now(),paso=Math.min(ah-ult,1500);ult=ah;if(document.visibilityState!=='visible')return;s+=paso;
      if(caja){clearInterval(t);return}// ya la abrió desde «Ver promo»
      if(s>=ESPERA*1000&&libre()){clearInterval(t);abrir(nueva)}},250)}
  }
  return{abrir,atras:()=>{if(!caja)return false;const h=historial;quitar();return h}};
}
