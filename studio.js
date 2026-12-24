import {linkPicker,withAlbum,copyFields,defaults,esc,api,formatDate} from './maree-data.js';
const $=q=>document.querySelector(q);
const page=document.body.dataset.page;
document.addEventListener('error',event=>{
  const img=event.target;
  if(img instanceof HTMLImageElement&&img.src.startsWith('https://i.imgur.com/')){
    img.hidden=true;
    const link=document.createElement('span');
    link.className='missing-photo';
    link.textContent='Foto de Imgur no disponible';
    img.after(link);
  }
},true);
const title=document.title.split(' | ')[0];
const legacy={inicio:'index',astrid:'estudio',servicios:'servicios',contacto:'contacto',diario:'diario',proyectos:'proyectos'};
const anchor=location.hash.slice(1);
if(page==='index'&&Object.hasOwn(legacy,anchor)&&anchor!=='inicio'){
  location.replace(legacy[anchor]+'.html');
}
const menu=$('#menu');
const toggle=$('#toggle');
toggle.onclick=()=>{
  menu.showModal();
  toggle.setAttribute('aria-expanded','true');
};
menu.onclose=()=>toggle.setAttribute('aria-expanded','false');
menu.onclick=e=>{
  if(e.target.closest('a,button')||e.target===menu)menu.close();
};

const hero=$('.hero');
const mast=$('.mast');
const backdrop=$('.backdrop');
const motion=matchMedia('(prefers-reduced-motion: reduce)');

// Only draw the short wake. The white circle itself is a native CSS cursor.
function cursorTrail(){
  const enabled=matchMedia('(hover:hover) and (pointer:fine) and (forced-colors:none) and (prefers-reduced-motion:no-preference)');
  const canvas=document.createElement('canvas');
  canvas.className='cursor-trail';
  canvas.setAttribute('aria-hidden','true');
  canvas.width=canvas.height=448;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.scale(2,2);
  ctx.strokeStyle='white';
  ctx.lineCap='round';
  const points=[];
  let frame=0;
  function clear(){
    cancelAnimationFrame(frame);
    frame=0;
    points.length=0;
    canvas.remove();
  }
  function draw(){
    const now=performance.now();
    const head=points[0];
    if(now-head.time>=200)return clear();
    canvas.style.transform='translate3d('+(head.x-112)+'px,'+(head.y-112)+'px,0)';
    ctx.clearRect(0,0,224,224);
    let length=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      const distance=Math.hypot(a.x-b.x,a.y-b.y);
      const strength=1-Math.max((now-a.time)/200,length/104);
      if(strength<=0){points.length=i;break}
      const portion=Math.min(1,(104-length)/distance);
      const x=112+a.x-head.x,y=112+a.y-head.y;
      ctx.globalAlpha=.68*strength;
      ctx.lineWidth=3.6*strength;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+(b.x-a.x)*portion,y+(b.y-a.y)*portion);
      ctx.stroke();
      length+=distance;
    }
    frame=requestAnimationFrame(draw);
  }
  function move(e){
    if(e.pointerType!=='mouse'||e.target.closest('input,textarea,[contenteditable]'))return clear();
    const x=e.clientX,y=e.clientY,time=performance.now();
    const last=points[0];
    if(last){
      const dx=last.x-x,dy=last.y-y;
      const distance=Math.hypot(dx,dy);
      if(distance<1)return;
      // Keep the taper smooth even when the mouse crosses the screen rapidly.
      for(let d=Math.min(104,distance)-5;d>0;d-=5){
        const t=d/distance;
        points.unshift({x:x+dx*t,y:y+dy*t,time:time+(last.time-time)*t});
      }
    }
    points.unshift({x,y,time});
    if(frame)return;
    document.body.append(canvas);
    if(canvas.showPopover){
      canvas.popover='manual';
      canvas.showPopover();
    }
    frame=requestAnimationFrame(draw);
  }
  function configure(){
    clear();
    if(enabled.matches)document.addEventListener('pointermove',move,{passive:true});
    else document.removeEventListener('pointermove',move);
  }
  enabled.addEventListener('change',configure);
  document.documentElement.addEventListener('pointerleave',clear);
  window.addEventListener('blur',clear);
  window.addEventListener('pagehide',clear);
  configure();
}
cursorTrail();

let ticking=false;
function syncScroll(){
  ticking=false;
  const height=hero.offsetHeight;
  const y=Math.max(0,Math.min(window.scrollY,height));
  mast.classList.toggle('solid',y>=height-mast.offsetHeight);
  backdrop.style.transform=motion.matches?'none':'translate3d(0,'+(y*.22)+'px,0)';
}
function scheduleScroll(){
  if(!ticking){ticking=true;requestAnimationFrame(syncScroll)}
}
if(hero){
  window.addEventListener('scroll',scheduleScroll,{passive:true});
  window.addEventListener('resize',scheduleScroll);
  motion.addEventListener('change',scheduleScroll);
  syncScroll();
}

// The cover stays still until the visitor chooses a different photo.
function coverGallery(cover,projects){
  const slides=$('#slides');
  const images=[{src:cover||defaults.cover,alt:'Interior de Mareé Studio'}];
  for(const project of projects){
    const src=project.images[0];
    if(src&&!images.some(item=>item.src===src))images.push({src,alt:project.title});
    if(images.length===4)break;
  }
  let index=0,revision=0;
  const buttons=images.map(({alt},i)=>{
    const b=document.createElement('button');
    b.type='button';
    b.setAttribute('aria-label','Ver imagen '+(i+1)+' de '+images.length+': '+alt);
    b.onclick=()=>select(i);
    return b;
  });
  slides.hidden=buttons.length===1;
  slides.replaceChildren(...buttons);
  function select(next){
    index=(next+images.length)%images.length;
    const token=++revision;
    const {src,alt}=images[index];
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    const current=backdrop.lastElementChild;
    if(current.getAttribute('src')===src)return;
    const image=new Image();
    image.alt=alt;
    image.onload=()=>{
      if(token!==revision||!slides.contains(buttons[index]))return;
      if(motion.matches){
        backdrop.replaceChildren(image);
        return;
      }
      backdrop.append(image);
      const transition=image.animate([{opacity:0,scale:1.025},{opacity:1,scale:1}],{
        duration:640,easing:'ease-out'
      });
      transition.onfinish=()=>current.remove();
    };
    image.src=src;
  }
  slides.onkeydown=e=>{
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
    e.preventDefault();select(index+(e.key==='ArrowRight'?1:-1));buttons[index].focus();
  };
  let point;
  hero.ontouchstart=e=>{point=e.touches[0]};
  hero.ontouchend=e=>{
    if(!point)return;
    const dx=e.changedTouches[0].clientX-point.clientX;
    const dy=e.changedTouches[0].clientY-point.clientY;
    if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.5)select(index+(dx<0?1:-1));
  };
  select(0);
}
function renderRooms(projects){
  const rooms=$('#rooms');
  const seen=new Set();
  for(const child of rooms.children)observer?.unobserve(child);
  rooms.replaceChildren();
  for(const {category,images} of projects){
    if(!category||!images[0]||seen.has(category))continue;
    seen.add(category);
    const link=document.createElement('a');
    link.className='reveal';
    link.href='proyectos.html?ambiente='+encodeURIComponent(category);
    link.innerHTML='<div><img loading="lazy" alt="" src="'+esc(images[0])+'"></div><span>'+esc(category)+'</span>';
    link.style.setProperty('--i',seen.size-1);
    rooms.append(link);
    observe(link);
    if(seen.size===4)break;
  }
  $('.room-heading h3').hidden=!seen.size;
}

const formMarkup=`<form id="inquiry" method="post"><label class="wide">Servicio que te interesa<select name="service"><option value="">Necesito orientación</option></select></label>
<label>Propiedad<select name="type"><option>Casa</option><option>Departamento</option><option>Local comercial</option><option>Oficina</option><option>Otra</option></select></label>
<label>Ubicación<input name="location" placeholder="Barrio o ciudad" maxlength="100"></label>
<details class="wide extras"><summary>Más detalles y fotos (opcional)</summary><div class="extra-fields"><label>Estilo que te gusta<input name="style" maxlength="100" placeholder="Costero, minimalista…"></label>
<label>Presupuesto en $ IC<input name="budget" type="number" min="0" max="999999999" placeholder="Opcional"></label>

<label class="wide">Fotos de referencia (hasta 3, 4 MB cada una)<input name="photos" type="file" accept="image/png,image/jpeg,image/webp" multiple></label>
</div></details><label class="wide">Contame sobre tu proyecto<textarea name="message" rows="3" maxlength="3000" required></textarea></label><button class="btn wide" type="submit">Enviar consulta</button><output role="status" class="wide"></output>
</form>`;
const consult=document.createElement('dialog');
consult.id='consult';
consult.setAttribute('aria-labelledby','consultTitle');
consult.innerHTML=`<button type="button" class="close" aria-label="Cerrar asesoría">×</button>
  <div class="request-grid"><div class="request-cover"><img loading="lazy" src="assets/estudio.webp" alt=""></div>
  <div class="request-body"><div class="label">Mareé Studio</div>
  <h2 id="consultTitle">Hablemos de tu espacio</h2>
  <p>Usá los datos de tu personaje en San Andreas.</p></div></div>`;
document.body.append(consult);
const slot=consult.querySelector('.request-body');
const direct=$('#directForm');
(direct||slot).insertAdjacentHTML('beforeend',formMarkup);
const form=$('#inquiry');
const uploadField=form.elements.photos;
const addLink=document.createElement('button');
addLink.type='button';addLink.className='link-add wide';addLink.textContent='Añadir foto por enlace';
uploadField.closest('label').after(addLink);
const fileList=document.createElement('div');fileList.className='wide';addLink.after(fileList);
function setPhotos(files){
  const dt=new DataTransfer();fileList.replaceChildren();
  files.forEach((file,index)=>{
    dt.items.add(file);
    const remove=document.createElement('button');remove.type='button';
    remove.textContent=file.name+' ×';remove.className='link-add';
    remove.onclick=()=>setPhotos(files.filter((_,i)=>i!==index));fileList.append(remove);
  });
  uploadField.files=dt.files;
}
uploadField.onchange=()=>setPhotos([...uploadField.files]);
form.addEventListener('reset',()=>fileList.replaceChildren());
linkPicker(addLink,file=>{
  if(uploadField.files.length>=3)throw Error('Podés adjuntar hasta tres fotos.');
  setPhotos([...uploadField.files,file]);
});
const serviceField=form.elements.service;
for(const s of defaults.services)serviceField.add(new Option(s.name,s.name));
let previousPrompt='',firstLoad=true;
function preset(params){
  const choice=params.get('servicio')||'';
  if([...serviceField.options].some(o=>o.value===choice))serviceField.value=choice;
  const message=form.elements.message;
  const prompt=params.get('referencia')||'';
  if(!message.value||message.value===previousPrompt)message.value=prompt;
  previousPrompt=prompt;
}
consult.querySelector('.close').onclick=()=>consult.close();
consult.onclose=()=>{if(direct)direct.append(form)};
consult.onclick=e=>{if(e.target===consult)consult.close()};
document.addEventListener('click',e=>{
  const link=e.target.closest('a[href^="contacto.html"]');
  if(!link||link.closest('footer')||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button!==0)return;
  e.preventDefault();
  const params=new URL(link.href).searchParams;
  if(link.closest('.story'))params.set('referencia','Me interesa una propuesta inspirada en «'+$('#title').textContent+'». ');
  if(!form.querySelector('[type=submit]').disabled){
    form.querySelector('output').textContent='';
    preset(params);
  }
  beginRequest();
});
function showRequest(){
  slot.append(form);
  consult.showModal();
  consult.scrollTop=0;
}
function sections(data){
  const {palettes,tips,services,paletteImage}={...defaults,...data};
  const selected=serviceField.value;
  serviceField.length=1;
  for(const item of services)serviceField.add(new Option(item.name,item.name));
  serviceField.value=services.some(s=>s.name===selected)?selected:'';
  if(firstLoad){
    const params=new URLSearchParams(location.search);
    const pal=palettes.find(p=>p.name===params.get('paleta'));
    if(pal)params.set('referencia',palettePrompt(pal));
    if(page==='contacto')preset(params);
    firstLoad=false;
  }
  if(page==='servicios'){
    $('#services').innerHTML=services.map(({name,tip},i)=>
      '<details name="services" '+(i?'':'open')+'><summary>'+esc(name)+'</summary><p>'+esc(tip)+'</p><a class="text" href="contacto.html?servicio='+encodeURIComponent(name)+'">Solicitar este servicio</a></details>'
    ).join('')||'<a class="text" href="contacto.html">Solicitar asesoría</a>';
  }
  if(page!=='index')return;
  $('.advice').hidden=!tips.length;
  $('#tips').innerHTML=tips.map(({name,tip},i)=>
    '<details name="tips" '+(i?'':'open')+'><summary>'+esc(name)+'</summary><p>'+esc(tip)+'</p></details>'
  ).join('');
  $('.palette').hidden=!palettes.length;
  if(!palettes.length)return;
  $('.palette img').src=paletteImage;
  const tones=$('.tones');
  const active=tones.querySelector('[aria-pressed=true]')?.textContent;
  function choose(p){
    for(const b of tones.children)b.setAttribute('aria-pressed',String(b.textContent===p.name));
    $('#swatches').replaceChildren(...p.colors.map((color,i)=>{
      const swatch=document.createElement('span');
      swatch.style.setProperty('--tone',color);
      swatch.textContent=p.names[i];
      return swatch;
    }));
    $('#paletteTip').textContent=p.tip;
    const servicio=services.find(s=>s.name==='Asesoría de estilo')?.name||'';
    $('#paletteLink').href='contacto.html?'+new URLSearchParams({servicio,paleta:p.name,referencia:palettePrompt(p)});
  }
  tones.replaceChildren(...palettes.map(p=>{
    const b=document.createElement('button');
    b.textContent=p.name;b.onclick=()=>choose(p);return b;
  }));
  choose(palettes.find(p=>p.name===active)||palettes[0]);
}
function palettePrompt(p){return 'Me interesa la paleta '+p.name+' ('+p.names.join(', ')+'). '}

function carousel(node,items,show){
  let n=0;
  node.hidden=items.length<2;
  node.innerHTML='<button aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 5L8 12L15 19"/></svg></button><span aria-live="polite"></span><button aria-label="Siguiente"><svg viewBox="0 0 24 24"><path d="M9 5L16 12L9 19"/></svg></button>';
  function move(step){
    n=(n+step+items.length)%items.length;
    node.querySelector('span').textContent=(n+1)+' / '+items.length;
    show(items[n],n);
  }
  node.firstElementChild.onclick=()=>move(-1);
  node.lastElementChild.onclick=()=>move(1);
  let start;
  const area=node.parentElement;
  area.ontouchstart=e=>{start=e.touches[0].clientX};
  area.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>65)move(dx>0?-1:1)};
  move(0);
  return move;
}
const modal=$('#detail');
if(modal){
  modal.querySelector('.close').onclick=()=>modal.close();

  modal.onclick=e=>{
    const rect=modal.getBoundingClientRect();
    if(e.target===modal&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))modal.close();
  };
}
function projectKeys(projects){
  const used=new Set();
  return new Map(projects.map(p=>{
    const base=p.title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'diseno';
    let key=base,n=1;
    while(used.has(key))key=base+'-'+(++n);
    used.add(key);
    return [p,key];
  }));
}
function showProject(projects,keys,brand){
  const params=new URLSearchParams(location.search);
  const project=projects.find(p=>keys.get(p)===params.get('id'));
  const back=new URL('proyectos.html',location.href);
  if(params.has('ambiente'))back.searchParams.set('ambiente',params.get('ambiente'));
  $('#back').href=back.href;
  $('#more').hidden=$('#ficha').hidden=!project;
  document.onkeydown=null;
  if(!project){
    $('#title').textContent='Proyecto no disponible';
    $('#place').textContent='';
    $('#scene').hidden=$('#frames').hidden=true;
    return;
  }
  document.title=project.title+' | '+brand;
  $('#title').textContent=project.title;
  $('#place').textContent=[project.category,project.description].filter(Boolean).join(' · ');
  $('#ficha p').textContent=project.detail;
  const img=$('#scene');
  img.hidden=false;
  const move=carousel($('#frames'),project.images.length?project.images:['assets/estudio.webp'],(src,i)=>{
    img.parentElement.querySelector('.missing-photo')?.remove();img.hidden=false;img.src=src;img.alt=project.title+' · '+(i+1);
    if(!motion.matches)img.animate([{opacity:.55},{opacity:1}],{duration:350});
  });
  document.onkeydown=e=>{
    if(document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight')move(1);
    if(e.key==='ArrowLeft')move(-1);
  };
}
function openItem(p){
  $('#title').textContent=p.title;
  $('.story p').textContent=p.body||p.detail;
  $('.story .label').textContent=[p.category,p.date?formatDate(p.date):p.description].filter(Boolean).join(' · ');
  const move=carousel($('#viewer'),p.images.length?p.images:['assets/estudio.webp'],(src,i)=>{
    if(!motion.matches)$('#large').animate([{opacity:.4},{opacity:1}],{duration:380});
    $('#large').src=src;$('#large').alt=p.title+' · '+(i+1);
  });
  modal.onkeydown=e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)};
  modal.showModal();modal.scrollTop=0;
}
function cards(target,list,journal=false,keys){
  const box=$(target);
  for(const item of box.children)observer?.unobserve(item);
  box.replaceChildren();
  for(const p of list){
    const b=document.createElement(journal?'button':'a');
    const title='<strong>'+esc(p.title)+'</strong>';
    const info='<span>'+esc([p.category,journal?formatDate(p.date):p.description].filter(Boolean).join(' · '))+'</span>';
    b.className='tile reveal';
    b.style.setProperty('--i',box.childElementCount%3);
    b.innerHTML='<div><img loading="lazy" src="'+esc(p.images[0]||'assets/estudio.webp')+'" alt=""></div>'+(journal?info+title:title+info);
    if(journal)b.onclick=()=>openItem(p);
    else{
      const params=new URLSearchParams({id:keys.get(p)});
      if($('#category').value)params.set('ambiente',$('#category').value);
      b.href='proyecto.html?'+params;
    }
    box.append(b);
    observe(b);
  }
}
let signature='';
function render(data){
  data=withAlbum(data);
  if(signature===JSON.stringify(data))return;
  signature=JSON.stringify(data);
  sections(data);
  personalize(data);
  const {brand,tagline,intro,aboutTitle,aboutText,heroImage,email,facebook,projects,posts}=data;
  document.title=title+' | '+brand;
  $('.wordmark span').textContent=brand.replace(/\s+studio$/i,'');
  $('.wordmark').setAttribute('aria-label',brand+', inicio');
  if(page==='index'){
    $('#tagline').textContent=tagline;
    $('#intro').textContent=intro;
    renderRooms(projects);
    coverGallery(data.cover,projects);
    scheduleScroll();
  }
  if(page==='estudio'){
    $('#aboutTitle').textContent=aboutTitle;
    $('#about').textContent=aboutText;
    $('#portrait').src=heroImage;
  }
  if(page==='contacto'){
    $('#mail').hidden=!email;$('#mail').href='mailto:'+email;
    $('#face').hidden=!facebook;$('#face').href=facebook;
  }
  if(page==='diario'){
    cards('#posts',posts,true);
    $('#emptyJournal').hidden=Boolean(posts.length);
  }
  if(page==='proyecto')return showProject(projects,projectKeys(projects),brand);
  if(page!=='proyectos')return;
  const keys=projectKeys(projects);
  const sel=$('#category');
  const old=sel.options.length>1?sel.value:new URLSearchParams(location.search).get('ambiente');
  sel.innerHTML='<option value="">Todos los ambientes</option>';
  for(const c of new Set(projects.map(p=>p.category).filter(Boolean)))sel.add(new Option(c,c));
  if(projects.some(p=>p.category===old))sel.value=old;
  sel.onchange=()=>{
    const url=new URL(location.href);
    if(sel.value)url.searchParams.set('ambiente',sel.value);
    else url.searchParams.delete('ambiente');
    history.replaceState(history.state,'',url);
    cards('#cards',projects.filter(p=>!sel.value||p.category===sel.value),false,keys);
  };
  sel.onchange();
  if(!projects.length)$('#proyectos .note').textContent='Próximamente, nuevos proyectos.';
}

// Reveal a photo only once, including new ones after an environment filter.
const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    entry.target.classList.remove('waiting');
    observer.unobserve(entry.target);
  }
},{rootMargin:'0px 0px -4% 0px'}):null;
function observe(item){
  if(motion.matches||!observer)return;
  item.classList.add('waiting');
  observer.observe(item);
}
document.querySelectorAll('.reveal').forEach(observe);
motion.addEventListener('change',()=>{
  if(!motion.matches)return;
  observer?.disconnect();
  document.querySelectorAll('.waiting').forEach(el=>el.classList.remove('waiting'));
});

async function refresh(){
  const data=await api('site').catch(()=>null);
  if(data||!signature)render(data?.content||defaults);
}
refresh();
window.addEventListener('focus',refresh);
if('BroadcastChannel' in window)new BroadcastChannel('maree-v2').onmessage=refresh;
form.onsubmit=async e=>{
  e.preventDefault();
  const output=form.querySelector('output'),button=form.querySelector('[type=submit]');
  const body=new FormData(form);
  const photos=body.getAll('photos').filter(f=>f.size);
  body.delete('photos');
  if(photos.length>3||photos.some(f=>f.size>4194304)){output.textContent='Elegí hasta tres fotos de 4 MB como máximo cada una.';return}
  button.disabled=true;output.textContent='Enviando…';
  try{
    const refs=[];
    for(const photo of photos)refs.push((await api('reference',photo)).id);
    const ticket=await api('inquiries',{...Object.fromEntries(body),photos:refs});
    form.reset();$('.extras').open=false;output.textContent='Ticket #'+ticket.id.slice(0,8).toUpperCase()+' creado. ';
    const link=document.createElement('a');
    link.href='ticket.html?id='+encodeURIComponent(ticket.id);
    link.textContent='Abrir conversación';link.style.textDecoration='underline';output.append(link);
    if('BroadcastChannel' in window)new BroadcastChannel('maree-v2').postMessage('inquiry');
  }catch(error){output.textContent='No se pudo confirmar el envío. '+error.message;if(error.message.includes('Iniciá sesión'))openAccount(true)}
  finally{button.disabled=false}
};

function personalize(data){
  const copy={...defaults.copy,...data.copy};
  for(const [,key,,selector] of copyFields){
    document.querySelectorAll(selector).forEach(el=>el.textContent=copy[key]);
  }
  for(const [key,css] of [['ink','--ink'],['accent','--blue'],['wash','--wash']]){
    document.body.style.setProperty(css,data.theme?.[key]||defaults.theme[key]);
  }
  $('.request-body .label').textContent=data.brand;
  $('.request-cover img').src=data.popupImage||defaults.popupImage;
  if($('.materials img'))$('.materials img').src=data.serviceImage||defaults.serviceImage;
  $('#foot').textContent='© '+new Date().getFullYear()+' '+data.brand+' · '+copy.signature;
  document.querySelectorAll('.custom-section').forEach(el=>{observer?.unobserve(el);el.remove()});
  for(const block of data.blocks||[]){
    if(block.page!==page)continue;
    const section=document.createElement('section');
    section.className='custom-section reveal';
    section.innerHTML=(block.image?'<img loading="lazy" alt="" src="'+esc(block.image)+'">':'')+
      '<div><h2>'+esc(block.title)+'</h2><p>'+esc(block.body)+'</p></div>';
    $('main').append(section);observe(section);
  }
}

const account=document.createElement('button');
account.id='account';
account.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" aria-hidden="true"><circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/></svg><span>Iniciar sesión</span>';
account.setAttribute('aria-label','Iniciar sesión');
mast.append(account);
const gate=document.createElement('dialog');
gate.id='studio-access';
gate.setAttribute('aria-labelledby','access-heading');
gate.innerHTML='<button class="close" aria-label="Cerrar">×</button><div class="access-grid"><div class="access-photo" aria-hidden="true"><span class="wordmark"><span>mareé</span><small>Studio</small></span></div><div class="access-content"><img src="assets/concha.svg" alt=""><h2 id="access-heading"></h2><div id="accountBody"></div><output role="status"></output></div></div>';
document.body.append(gate);
const area=$('#accountBody'),feedback=gate.querySelector('output');
gate.querySelector('.close').onclick=()=>gate.close();
gate.addEventListener('close',()=>{area.replaceChildren();feedback.textContent=''});
gate.addEventListener('click',e=>{if(e.target===gate)gate.close()});
let pending=false,identity;
const invite=document.createElement('button');
invite.className='btn';
invite.textContent='Ingresar para solicitar asesoría';
invite.onclick=()=>beginRequest();
if(direct){form.hidden=true;direct.append(invite)}
async function identify(){
  identity=await api('account');
  const label=identity.admin?'4strid':identity.signed?'Mi cuenta':'Iniciar sesión';
  account.querySelector('span').textContent=label;
  account.title=label;
  account.setAttribute('aria-label',label);
  if(direct){
    invite.hidden=!!identity.profile;
    form.hidden=!identity.profile;
  }
}
const staticHost=location.hostname.endsWith('.vercel.app');
const liveStudio='https://maree-studio.candidshark26.chatgpt.site/';
async function beginRequest(){
  if(staticHost){
    const target=new URL('contacto.html',liveStudio);
    if(serviceField.value)target.searchParams.set('servicio',serviceField.value);
    if(previousPrompt)target.searchParams.set('referencia',previousPrompt);
    location.assign(target.href);
    return;
  }
  pending=true;
  try{
    await identify();
    if(!identity.profile)return openAccount(true);
    pending=false;
    if(consult.open)return;
    if(!direct||!direct.contains(form))showRequest();
    else form.scrollIntoView({block:'center'});
  }catch{openAccount(true)}
}
account.onclick=()=>openAccount(false);
async function openAccount(requesting,signup=false){
  if(staticHost){
    const target=new URL(liveStudio);
    target.searchParams.set(signup?'registro':'cuenta','1');
    if(returnTicket)target.searchParams.set('ticket',resumeId);
    location.assign(target.href);
    return;
  }
  pending=requesting;
  gate.showModal();
  $('#access-heading').textContent='Iniciar sesión';
  area.replaceChildren();feedback.textContent='Cargando…';
  try{
    await identify();
    if(identity.signed&&returnTicket){location.replace(returnTicket);return}
    if(identity.signed)display(identity.profile||identity.admin&&!pending?'home':'profile');
    else if(signup)display('register');
    else if(identity.setup)display(identity.owner?'activate':'register');
    else display('login');
  }catch{feedback.textContent='No se pudo abrir tu cuenta. Volvé a intentar.'}
}
function display(mode){
  gate.scrollTop=0;gate.dataset.view=mode;
  feedback.textContent='';
  const local=identity.provider==='local',profile=identity.profile||{};
  const title={login:'Iniciar sesión',activate:'Activar el estudio',register:'Crear cuenta',profile:'Tus datos',password:'Cambiar contraseña',home:identity.admin?'4strid':'Mi cuenta'};
  $('#access-heading').textContent=title[mode];
  const back='<button data-view="home">Volver a mi cuenta</button>';
  const exit='<button data-view="logout">Cerrar sesión</button>';
  const fields='<label>Nombre y apellido<input name="name" autocomplete="name" maxlength="90" required value="'+esc(profile.name)+'"></label><label>Teléfono IC<input name="phone" type="tel" maxlength="40" required value="'+esc(profile.phone)+'"></label>';
  if(mode==='home'){
    const name=profile.name||(identity.admin?'4strid':'Mi cuenta');
    const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join('').toUpperCase();
    area.innerHTML='<div class="profile-line"><span class="initials">'+esc(initials)+'</span>'+
      '<div><strong>'+esc(name)+'</strong><span>'+esc(identity.email)+'</span></div>'+
      '<button class="account-more" aria-expanded="false" aria-controls="account-options" aria-label="Opciones de cuenta">•••</button></div>'+
      '<div id="account-options" hidden><button data-view="profile">'+(profile.name?'Editar perfil':'Crear perfil')+'</button>'+
      '<button data-view="password">Cambiar contraseña</button>'+exit+'</div>'+
      (identity.admin?'<a class="btn" href="admin.html">Abrir panel del estudio</a>':'')+
      '<div class="my-heading"><h3>Mis tickets</h3><span></span></div><div id="mine" aria-live="polite"></div>'+
      '<button data-view="request" class="btn">Nueva asesoría</button>';
    const options=$('#account-options'),more=$('.account-more');
    more.onclick=()=>{options.hidden=!options.hidden;more.setAttribute('aria-expanded',String(!options.hidden))};
    const list=$('#mine');
    list.textContent=profile.name?'Cargando tickets…':'Aún no tenés asesorías.';
    if(profile.name)api('mine').then(rows=>{
      if(!list.isConnected)return;
      $('.my-heading span').textContent=rows.length;
      list.innerHTML=rows.map(t=>{
        const date=t.updated||t.created;
        return '<a class="ticket-link" href="ticket.html?id='+encodeURIComponent(t.id)+'">'+
          '<span class="ticket-title">'+esc(t.service||t.type||'Asesoría')+'</span>'+
          '<small>#'+esc(t.id.slice(0,8).toUpperCase())+' · '+formatDate(date)+'</small>'+
          '<span class="ticket-badge" data-state="'+esc(t.status)+'">'+esc(t.status)+'</span>'+
          '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 3 5 5-5 5"/></svg></a>';
      }).join('')||'Tus asesorías aparecerán acá cuando envíes la primera solicitud.';
    }).catch(()=>{list.textContent='No se pudieron cargar los tickets.'});
    return;
  }
  const prompt=pending?'<p>Ingresá o creá tu cuenta para solicitar una asesoría y seguir tu ticket.</p>':'';
  if(!local&&!identity.verified){
    const url=new URL(location.href);
    if(pending)url.searchParams.set('asesoria','1');else url.searchParams.set(mode==='register'?'registro':'cuenta','1');
    area.innerHTML=prompt+'<a class="btn" target="_top" href="/signin-with-chatgpt?return_to='+encodeURIComponent(url.pathname+url.search)+'">Continuar con ChatGPT</a><p>Si es tu primera visita, podrás crear tu perfil al entrar.</p>';
    return;
  }
  const activate=mode==='activate'&&identity.owner&&identity.setup;
  const register=mode==='register'||activate,change=mode==='password',edit=mode==='profile';
  const minimum=8;
  const label=activate?'Crear contraseña y entrar':edit?'Guardar y continuar':change?'Guardar contraseña':title[mode];
  const passwordField=(name,caption,autocomplete,min)=>`<label>${caption}
    <span class="secret-field"><input type="password" name="${name}" autocomplete="${autocomplete}" minlength="${min}" maxlength="256" required placeholder="${autocomplete==='new-password'?'Mínimo '+min+' caracteres':'Tu contraseña'}">
    <button type="button" class="reveal-secret" aria-label="Mostrar contraseña" aria-pressed="false"><svg width="21" height="21" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" fill="none" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M3 3L21 21"/></svg></button></span></label>`;
  const help=activate?'<p>Primera visita de 4strid. Elegí una contraseña exclusiva para Mareé Studio.</p>':
    edit?'<p>Estos datos identificarán tus solicitudes.</p>':
    register&&!local?'<p>Para solicitar asesorías, usá tu correo de ChatGPT y una contraseña nueva para Mareé.</p>':
    mode==='login'&&identity.owner&&!pending?'<p>Usá tu correo para ver tus asesorías o <strong>4strid</strong> para entrar al estudio.</p>':
    pending?prompt:'';
  const login=edit||change?'':activate?
    '<label>Usuario<input name="login" value="4strid" autocomplete="username" readonly></label>':
    '<label>'+(register?'Correo electrónico':'Correo o usuario')+'<input name="login" type="'+(register?'email':'text')+'" autocomplete="username" maxlength="160" placeholder="'+(register?'nombre@correo.com':'Tu correo o usuario')+'" required></label>';
  const tabs=change||edit?'':'<div class="account-tabs" role="group" aria-label="Acceso a Mareé">'+
    '<button type="button" data-view="login" aria-pressed="'+(mode==='login')+'">Iniciar sesión</button>'+
    '<button type="button" data-view="register" aria-pressed="'+(mode==='register')+'">Crear cuenta</button></div>';
  const secondary=change||edit?back:identity.owner&&identity.setup&&!activate?
    '<button data-view="activate">Activar el estudio como 4strid</button>':'';
  area.innerHTML=tabs+help+'<form method="post">'+login+
    ((register&&!activate)||edit?fields:'')+
    (edit?'':passwordField('password',change?'Contraseña actual':register?'Nueva contraseña':'Contraseña',register?'new-password':'current-password',minimum))+
    (change?passwordField('next','Nueva contraseña','new-password',minimum):'')+
    (register||change?passwordField('confirmation','Confirmar contraseña','new-password',minimum):'')+
    '<button class="btn" type="submit">'+label+'</button></form>'+secondary;
  for(const toggle of area.querySelectorAll('.reveal-secret')){
    toggle.onclick=()=>{
      const input=toggle.previousElementSibling,show=input.type==='password';
      input.type=show?'text':'password';
      toggle.setAttribute('aria-pressed',String(show));
      toggle.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');
    };
  }
  area.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const data=Object.fromEntries(new FormData(e.target));
    if((register||change)&&data.confirmation!==(change?data.next:data.password)){
      feedback.textContent='Las contraseñas no coinciden.';
      e.target.elements.confirmation.focus();return;
    }
    delete data.confirmation;
    if(change)data.login=identity.admin?'4strid':identity.email;
    const submit=e.target.querySelector('[type=submit]');
    submit.disabled=true;
    feedback.textContent='';
    try{
      await api(activate?'register':mode,data);
      await identify();
      if(!identity.signed)throw Error('No se pudo verificar tu acceso. Intentá otra vez.');
      if(returnTicket){location.replace(returnTicket);return}
      if(pending&&identity.profile){gate.close();await beginRequest()}
      else if(pending)display('profile');
      else if(identity.admin&&!change&&!edit)location.assign('admin.html');
      else{display('home');if(change)feedback.textContent='Contraseña actualizada.'}
    }catch(err){
      feedback.textContent=err.message;
      if(mode==='login'&&err.message==='Usuario o contraseña incorrectos.')
        feedback.textContent+=' Si es tu primera asesoría, elegí «Crear cuenta».';
      feedback.scrollIntoView({block:'nearest'});
    }
    finally{submit.disabled=false}
  };
}
area.onclick=async e=>{
  const mode=e.target.dataset.view;
  if(!mode||e.target===gate)return;
  if(mode==='logout'){
    try{await api('logout',{});location.replace('index.html?cuenta=1')}catch(err){feedback.textContent=err.message}
  }else if(mode==='request'){gate.close();beginRequest()}
  else display(mode);
};
const resume=new URL(location.href);
const resumeId=resume.searchParams.get('ticket')||'';
const returnTicket=/^[a-f0-9-]{36}$/.test(resumeId)?'ticket.html?id='+resumeId:'';
if(resume.searchParams.has('asesoria')){
  resume.searchParams.delete('asesoria');history.replaceState(null,'',resume);beginRequest();
}else if(resume.searchParams.has('registro')){
  resume.searchParams.delete('registro');history.replaceState(null,'',resume);openAccount(false,true);
}else if(resume.searchParams.has('cuenta')){resume.searchParams.delete('cuenta');history.replaceState(null,'',resume);openAccount(false)}else if(direct)beginRequest();
else if(!staticHost)identify().catch(()=>{});
