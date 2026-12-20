import {defaults,esc,api,formatDate} from './maree-data.js';
const $=q=>document.querySelector(q);
const menu=open=>{
  $('#nav').classList.toggle('open',open);
  $('#toggle').setAttribute('aria-expanded',String(open));
};
$('#toggle').onclick=()=>menu(!$('#nav').classList.contains('open'));
document.addEventListener('click',e=>{if(!e.target.closest('#toggle'))menu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
function active(){
  const sections=[...document.querySelectorAll('main section[id]')];
  const id=sections.filter(s=>s.getBoundingClientRect().top<=135).pop()?.id||'inicio';
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash==='#'+id));
}
window.addEventListener('scroll',active,{passive:true});
$('#olas').innerHTML=Array.from({length:20},(_,i)=>'<path fill="none" stroke="#7695a3" stroke-opacity=".42" stroke-width=".8" d="M-10 '+(44+i*6)+' C200 '+(160+i*2)+' 340 '+(-80+i*11)+' 710 '+(78+i*6)+'"/>').join('');
const services=[
 ['Diseño y planificación','Analizamos medidas, circulación y luz natural. Recibís una propuesta de distribución con las piezas principales y una guía para aprovechar cada rincón.','M3 3H29V29H3ZM15 3V15H3M15 22V29M22 15H29'],
 ['Mobiliario y decoración','Elegimos muebles, textiles, luminarias y objetos que dialoguen con lo que ya tenés. Preparamos una selección por ambiente y presupuesto.','M7 15V10Q7 5 12 5H20Q25 5 25 10V15M7 26V29M25 26V29M3 18Q3 13 8 16V20H24V16Q29 13 29 18V25H3Z'],
 ['Asesoría de estilo','Partimos de tus referencias y las traducimos en una paleta, un tablero de inspiración y recomendaciones concretas de color e iluminación.','M4 27V5H12V27ZM12 15L20 5L26 10L12 27M17 20H29V27H12M7 23H9'],
 ['Diseño integral','Te acompañamos desde la primera conversación hasta el último detalle. Definimos etapas, coordinamos las decisiones de diseño y revisamos el resultado con vos.','M2 15L16 3L30 15M6 12V28H26V12M13 28V18H19V28']
];
$('#services').innerHTML=services.map(([name,desc,d],i)=>`<details ${i===0?'open':''}><summary><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="${d}"/></svg><span>${name}</span></summary><p>${desc}</p></details>`).join('');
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
modal.querySelector('.close').onclick=()=>modal.close();
$('.story a').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal && !modal.matches(':hover'))modal.close()};
function openItem(p){
  $('#title').textContent=p.title;
  $('.story p').textContent=p.body||p.detail;
  $('.story .label').textContent=[p.category,p.date?formatDate(p.date):p.description].filter(Boolean).join(' · ');
  const move=carousel($('#viewer'),p.images.length?p.images:['assets/estudio.webp'],(src,i)=>{
    $('#large').src=src;$('#large').alt=p.title+' · '+(i+1);
  });
  modal.onkeydown=e=>{if(e.key==='ArrowRight')move(1);if(e.key==='ArrowLeft')move(-1)};
  modal.showModal();modal.scrollTop=0;
}
function cards(target,list,journal=false){
  const box=$(target);
  box.replaceChildren();
  for(const p of list){
    const b=document.createElement('button');
    const title='<strong>'+esc(p.title)+'</strong>';
    const info='<span>'+esc([p.category,journal?formatDate(p.date):p.description].filter(Boolean).join(' · '))+'</span>';
    b.className='tile';
    b.innerHTML='<div><img loading="lazy" src="'+esc(p.images[0]||'assets/estudio.webp')+'" alt=""></div>'+(journal?info+title:title+info);
    b.onclick=()=>openItem(p);
    box.append(b);
  }
}
let signature='';
function render(data){
  if(signature===JSON.stringify(data))return;
  signature=JSON.stringify(data);
  const {brand,tagline,intro,aboutTitle,aboutText,heroImage,email,facebook,projects,posts}=data;
  document.title=brand+' | Diseño de interiores';
  $('.logo span').firstChild.textContent=brand.replace(/\s+studio$/i,'');
  const words=tagline.trim().split(/\s+/);
  $('h1').innerHTML=esc(words.shift())+'<br><em>'+esc(words.join(' '))+'</em>';
  $('#intro').textContent=intro;
  $('#aboutTitle').textContent=aboutTitle;
  $('#about').textContent=aboutText;
  $('#portrait').src=heroImage;
  $('#mail').hidden=!email;$('#mail').href='mailto:'+email;
  $('#face').hidden=!facebook;$('#face').href=facebook;
  $('#foot').textContent='© '+new Date().getFullYear()+' '+brand+' · Astrid Williams';
  const show=projects.filter(p=>p.images.length);
  carousel($('#slides'),show.length?show:[defaults.projects[0]],p=>{
    const img=$('#hero');
    img.src=p.images[0];img.alt=p.title+' · '+p.category;
    $('#featured').textContent=p.title;$('#featured').onclick=()=>openItem(p);
    $('#featured').hidden=!show.length;
  });
  const sel=$('#category');
  const old=sel.value;
  sel.innerHTML='<option value="">Todos los ambientes</option>';
  for(const c of new Set(projects.map(p=>p.category).filter(Boolean)))sel.add(new Option(c,c));
  if(projects.some(p=>p.category===old))sel.value=old;
  sel.onchange=()=>cards('#cards',projects.filter(p=>!sel.value||p.category===sel.value));
  sel.onchange();
  $('#proyectos .note').textContent=projects.length?'Propuestas conceptuales de interiorismo en San Andreas. Imágenes ilustrativas.':'Próximamente, nuevos proyectos.';
  cards('#posts',posts,true);
  $('#diario').hidden=$('nav a[href="#diario"]').hidden=!posts.length;
  active();
}
async function refresh(){
  try{const {content}=await api('site');render(content||defaults)}
  catch{if(!signature)render(defaults)}
}
refresh();
window.addEventListener('focus',refresh);
if('BroadcastChannel' in window)new BroadcastChannel('maree-v2').onmessage=refresh;
const form=$('#inquiry');
form.onsubmit=async e=>{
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
    form.reset();output.textContent='Gracias. Tu consulta llegó a la bandeja de Mareé Studio.';
    if('BroadcastChannel' in window)new BroadcastChannel('maree-v2').postMessage('inquiry');
  }catch(error){output.textContent='No se pudo confirmar el envío. '+error.message}
  finally{button.disabled=false}
};
