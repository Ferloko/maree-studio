import {defaults,esc,api,formatDate} from './maree-data.js';
const $=q=>document.querySelector(q);
const page=document.body.dataset.page;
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
const services=[
 ['Diseño y planificación','Analizamos medidas, circulación y luz natural. Recibís una propuesta de distribución con las piezas principales y una guía para aprovechar cada rincón.'],
 ['Mobiliario y decoración','Elegimos muebles, textiles, luminarias y objetos que dialoguen con lo que ya tenés. Preparamos una selección por ambiente y presupuesto.'],
 ['Asesoría de estilo','Partimos de tus referencias y las traducimos en una paleta, un tablero de inspiración y recomendaciones concretas de color e iluminación.'],
 ['Diseño integral','Te acompañamos desde la primera conversación hasta el último detalle. Definimos etapas, coordinamos las decisiones de diseño y revisamos el resultado con vos.']
];
const serviceField=$('select[name="service"]');
for(const [name,desc] of services){
  if(serviceField){
    const selected=new URLSearchParams(location.search).get('servicio')===name;
    serviceField.add(new Option(name,name,selected,selected));
  }
  if(page!=='servicios')continue;
  const item=document.createElement('details');
  item.name='services';
  item.open=name===services[0][0];
  item.innerHTML='<summary>'+esc(name)+'</summary><p>'+esc(desc)+'</p>';
  const link=document.createElement('a');
  link.textContent='Solicitar este servicio';
  link.href='contacto.html?servicio='+encodeURIComponent(name);
  link.className='text';
  item.append(link);
  $('#services').append(item);
}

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
  $('.story a').onclick=()=>modal.close();
  modal.onclick=e=>{
    const rect=modal.getBoundingClientRect();
    if(e.target===modal&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))modal.close();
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
function cards(target,list,journal=false){
  const box=$(target);
  for(const item of box.children)observer?.unobserve(item);
  box.replaceChildren();
  for(const p of list){
    const b=document.createElement('button');
    const title='<strong>'+esc(p.title)+'</strong>';
    const info='<span>'+esc([p.category,journal?formatDate(p.date):p.description].filter(Boolean).join(' · '))+'</span>';
    b.className='tile reveal';
    b.style.setProperty('--i',box.childElementCount%3);
    b.innerHTML='<div><img loading="lazy" src="'+esc(p.images[0]||'assets/estudio.webp')+'" alt=""></div>'+(journal?info+title:title+info);
    b.onclick=()=>openItem(p);
    box.append(b);
    observe(b);
  }
}
let signature='';
function render(data){
  if(signature===JSON.stringify(data))return;
  signature=JSON.stringify(data);
  const {brand,tagline,intro,aboutTitle,aboutText,heroImage,email,facebook,projects,posts}=data;
  document.title=title+' | '+brand;
  $('.wordmark span').textContent=brand.replace(/\s+studio$/i,'');
  $('.wordmark').setAttribute('aria-label',brand+', inicio');
  $('#foot').textContent='© '+new Date().getFullYear()+' '+brand+' · Astrid Williams';
  if(page==='index'){
    $('#tagline').textContent=tagline;
    $('#intro').textContent=intro;
    $('#previewProject').src=projects.find(p=>p.images.length)?.images[0]||'assets/costa.webp';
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
  if(page!=='proyectos')return;
  const sel=$('#category');
  const old=sel.value;
  sel.innerHTML='<option value="">Todos los ambientes</option>';
  for(const c of new Set(projects.map(p=>p.category).filter(Boolean)))sel.add(new Option(c,c));
  if(projects.some(p=>p.category===old))sel.value=old;
  sel.onchange=()=>cards('#cards',projects.filter(p=>!sel.value||p.category===sel.value));
  sel.onchange();
  $('#proyectos .note').textContent=projects.length?'Propuestas conceptuales de interiorismo en San Andreas. Imágenes ilustrativas.':'Próximamente, nuevos proyectos.';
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
const form=$('#inquiry');
if(form)form.onsubmit=async e=>{
  e.preventDefault();
  const output=form.querySelector('output'),button=form.querySelector('button');
  const body=new FormData(form);
  const photos=body.getAll('photos').filter(f=>f.size);
  body.delete('photos');
  if(photos.length>3||photos.some(f=>f.size>4194304)){output.textContent='Elegí hasta tres fotos de 4 MB como máximo cada una.';return}
  button.disabled=true;output.textContent='Enviando…';
  try{
    const refs=[];
    for(const photo of photos)refs.push((await api('reference',photo)).id);
    await api('inquiries',{...Object.fromEntries(body),photos:refs});
    form.reset();$('.extras').open=false;output.textContent='Gracias. Tu consulta llegó a la bandeja de Mareé Studio.';
    if('BroadcastChannel' in window)new BroadcastChannel('maree-v2').postMessage('inquiry');
  }catch(error){output.textContent='No se pudo confirmar el envío. '+error.message}
  finally{button.disabled=false}
};
