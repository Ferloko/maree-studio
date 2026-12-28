import {withAlbum,albumPhotos,copyFields,defaults,esc,api,stages} from './maree-data.js';
const $=q=>document.querySelector(q);
const panel=$('#panel'),save=$('#save'),picker=$('dialog');
const tabs=['Resumen','Tickets','Proyectos','Diario','Portada y contacto','Historial','Paletas','Consejos','Servicios','Textos','Secciones','Identidad','Álbum'];
const channel='BroadcastChannel' in window?new BroadcastChannel('maree-v2'):null;
let content,version,media,historyList,messages,dirty=false,tab=0,choose,drag,filter='',timer,mutation=0;
let hideNotice;
function notify(text,error=false){
  clearTimeout(hideNotice);
  $('#notice').hidden=false;
  if(!error)hideNotice=setTimeout(()=>{$('#notice').hidden=true},3400);
  $('#notice').textContent=text;
  $('#notice').classList.toggle('error',error);
}
function draft(){
  try{sessionStorage.setItem('maree-v2-draft',JSON.stringify({version,content}))}catch{notify('Guardá tus cambios antes de cerrar esta pestaña.',true)}
}
function changed(){
  mutation++;dirty=true;save.classList.add('unsaved');
  clearTimeout(timer);timer=setTimeout(draft,300);
  clearTimeout(previewTimer);previewTimer=setTimeout(paintPreview,140);
  if(preview.hidden&&tab!==2)notify('Borrador en esta pestaña. Pulsá Guardar para actualizar el sitio.');
}
window.addEventListener('beforeunload',e=>{if(dirty){draft();e.preventDefault();e.returnValue=true}});
async function init(){
  try{
    if(!(await api("account")).admin){location.replace("index.html?cuenta=1");return}
    const data=await api('admin');
    version=data.version;media=data.media.map(m=>'api/media/'+m.id);historyList=data.history;
    messages=await api('inquiries');
    content=structuredClone(withAlbum(data.content||defaults));
    let old;
    try{old=JSON.parse(sessionStorage.getItem('maree-v2-draft'))}catch{}
    if(old&&old.version===version&&confirm('¿Recuperar el borrador de esta pestaña?')){
      content=old.content;changed();
    }else $('#notice').hidden=true;
    save.disabled=false;
    show(location.hash==='#tickets'?1:0);
    if(channel)channel.onmessage=async event=>{
      if(event.data==='inquiry'){
        messages=await api('inquiries');
        if(tab<=1)redrawTickets();
        notify('Llegó una nueva consulta. Abrí Tickets para verla.');
      }
    };
  }catch(e){notify(e.message,true)}
}
save.onclick=async()=>{
  if(!dirty){notify('El sitio ya está guardado. Los tickets se guardan por separado.');return}
  const untitled=content.projects.find(p=>!p.title.trim());
  if(untitled){openProject(untitled,true);notify('Añadí un título antes de guardar el proyecto.',true);return}
  const at=mutation;
  save.disabled=true;
  try{
    const r=await api('save',{version,content});
    version=r.version;historyList.unshift({id:version,created:r.created});
    dirty=mutation!==at;save.classList.toggle('unsaved',dirty);clearTimeout(timer);
    if(dirty)draft();else try{sessionStorage.removeItem('maree-v2-draft')}catch{}
    notify(dirty?'Hay cambios nuevos por guardar.':'Sitio actualizado. Versión '+version+'.');
    paintPreview();channel?.postMessage('site');
    if(tab===5)show(tab);
  }catch(e){notify(e.message,true)}
  finally{save.disabled=false}
};
function action(text,fn){
  const b=document.createElement('button');b.textContent=text;
  b.onclick=async()=>{try{await fn()}catch(e){notify(e.message,true)}};
  return b;
}
function field(parent,obj,key,label,kind='text'){
  const wrap=document.createElement('label');
  wrap.textContent=label;
  const el=document.createElement(kind==='area'?'textarea':'input');
  el.dataset.key=key;
  if(kind==='area'){el.rows=5;wrap.className='wide'}else el.type=kind;
  if(kind==="email")el.placeholder="nombre@sanmail.com";
  if(kind==='checkbox'){el.checked=obj[key];wrap.prepend(el)}
  else{
    el.value=kind==='datetime-local'?new Date(new Date(obj[key])-new Date(obj[key]).getTimezoneOffset()*60000).toISOString().slice(0,16):obj[key]||'';
    wrap.append(el);
  }
  el.oninput=()=>{
    if(kind==='datetime-local'&&!el.value)return;
    obj[key]=kind==='checkbox'?el.checked:kind==='datetime-local'?new Date(el.value).toISOString():el.value;
    changed();
  };
  parent.append(wrap);
}
function element(tag,cls='',parent=panel){
  const el=document.createElement(tag);el.className=cls;parent.append(el);return el;
}
function library(fn){
  choose=fn;
  const box=$('#library');box.replaceChildren();$('#feedback').textContent='';
  for(const src of [...media,...albumPhotos,...['salon','costa','dormitorio','cocina','terraza','estudio','astrid'].map(n=>'assets/'+n+'.webp')]){
    const b=action('Usar imagen',()=>{choose(src);picker.close()});
    const img=document.createElement('img');img.src=src;img.alt='';b.prepend(img);box.append(b);
  }
  picker.showModal();
}
$('.close').onclick=()=>picker.close();
$('#upload').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    $('#feedback').textContent='Subiendo imagen…';
    const src='api/media/'+(await api('upload',f)).id;media.unshift(src);choose(src);picker.close();
  }catch(err){$('#feedback').textContent=err.message}
  finally{e.target.value=''}
};
function gallery(parent,item,single=''){
  const box=element('div','media',parent);
  function redraw(){
    box.replaceChildren();
    const list=single?[item[single]||defaults[single]]:item.images;
    list.forEach((src,i)=>{
      const div=element('div','',box);
      const img=element('img','',div);img.src=src;img.alt='Imagen '+(i+1);
      if(!single){
        div.append(action('Quitar',()=>{list.splice(i,1);changed();redraw()}));
        if(i)div.append(action('Portada',()=>{list.unshift(...list.splice(i,1));changed();redraw()}));
      }
    });
    const pick=action(single?'Cambiar imagen':'Añadir foto',()=>library(src=>{
      if(single)item[single]=src;else list.push(src);
      changed();redraw();
    }));
    if(single)pick.dataset.key=single;box.append(pick);
  }
  redraw();
}
function journalEditor(){
  const list=content.posts;
  const tools=element('div','tools');
  tools.append(action('Nueva publicación',()=>newEntry(tab)));
  function move(from,to){
    if(to<0||to>=list.length||from===to)return;
    list.splice(to,0,...list.splice(from,1));changed();show(tab);
  }
  list.forEach((p,i)=>{
    const card=element('article');
    const tools=element('div','tools',card);
    const handle=element('strong','',tools);
    handle.textContent=p.published?(new Date(p.date)>new Date()?'Programada':'Publicada'):'Borrador';
    handle.draggable=true;handle.style.cursor='grab';
    handle.ondragstart=()=>drag=i;
    handle.ondragend=()=>drag=null;
    card.ondragover=e=>e.preventDefault();
    card.ondrop=e=>{e.preventDefault();if(Number.isInteger(drag))move(drag,i)};
    if(i)tools.append(action('Subir',()=>move(i,i-1)));
    if(i<list.length-1)tools.append(action('Bajar',()=>move(i,i+1)));
    tools.append(action('Eliminar',()=>{if(confirm('¿Quitar «'+p.title+'»?')){list.splice(i,1);changed();show(tab)}}));
    const fields=element('div','fields',card);
    field(fields,p,'title','Título');field(fields,p,'category','Categoría');
      field(fields,p,'date','Fecha y hora local','datetime-local');
      field(fields,p,'published','Publicar desde esa fecha','checkbox');
      field(fields,p,'body','Texto','area');
      fields.oninput=()=>{handle.textContent=p.published?(new Date(p.date)>new Date()?'Programada':'Publicada'):'Borrador'};
    gallery(card,p);
  });
}
// Portafolio: el orden del arreglo coincide con el de la web pública.
const catalog={view:'gallery',query:'',room:'',scroll:0};
function projectPhoto(parent,src,label){
  const missing=()=>{
    parent.classList.add('no-image');
    const placeholder=element('span','photo-placeholder',parent);
    placeholder.innerHTML=icon('image');
    placeholder.append(src?'Imagen no disponible':'Sin portada');
  };
  if(!src){missing();return}
  const photo=element('img','',parent);
  photo.alt=label;photo.draggable=false;
  photo.onerror=()=>{photo.remove();missing()};
  photo.src=src;
}
function projectMenu(parent,project,onMove){
  const index=content.projects.indexOf(project);
  const toggle=control('ellipsis','Más opciones de '+project.title,()=>{
    const menu=element('div','project-popover',document.body);
    menu.popover='auto';
    menu.onbeforetoggle=e=>toggle.setAttribute('aria-expanded',String(e.newState==='open'));
    menu.ontoggle=e=>{if(e.newState==='closed')menu.remove()};
    const option=(symbol,name,fn)=>{
      const btn=control(symbol,name,()=>{menu.hidePopover();fn()},true);
      menu.append(btn);
      return btn;
    };
    option('up','Mover arriba',()=>onMove(index-1)).disabled=!index;
    option('down','Mover abajo',()=>onMove(index+1)).disabled=index===content.projects.length-1;
    option('duplicate','Duplicar',()=>{
      const copy=structuredClone(project);
      copy.title=copy.title.slice(0,92)+' (copia)';
      content.projects.splice(index+1,0,copy);
      changed();openProject(copy,true);
    });
    option('trash','Eliminar',()=>{
      if(!confirm('¿Eliminar «'+project.title+'» del portafolio al guardar el sitio?'))return;
      content.projects.splice(index,1);changed();show(2);
    }).classList.add('danger');
    menu.showPopover();
    const r=toggle.getBoundingClientRect();
    menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.right-menu.offsetWidth))+'px';
    menu.style.top=Math.max(8,r.bottom+menu.offsetHeight+8<innerHeight?r.bottom+5:r.top-menu.offsetHeight-5)+'px';
    menu.querySelector('button:not(:disabled)').focus({preventScroll:true});
  });
  toggle.setAttribute('aria-expanded','false');
  toggle.classList.add('item-options');
  parent.append(toggle);
}
function moveProject(project,to){
  const list=content.projects,from=list.indexOf(project);
  if(from<0||from===to||to<0||to>=list.length)return;
  list.splice(to,0,...list.splice(from,1));
  changed();
}
function projectCatalog(){
  const toolbar=element('div','portfolio-bar');
  const modes=element('div','portfolio-modes',toolbar);
  const search=element('label','portfolio-search',toolbar);
  search.innerHTML=icon('search');
  const query=element('input','',search);
  query.type='search';query.placeholder='Buscar proyectos';query.value=catalog.query;
  query.setAttribute('aria-label','Buscar proyectos');
  const room=element('select','room-filter',toolbar);
  room.setAttribute('aria-label','Filtrar por ambiente');
  room.add(new Option('Todos los ambientes',''));
  for(const value of new Set(content.projects.map(p=>p.category).filter(Boolean)))room.add(new Option(value,value));
  room.value=catalog.room;
  if(room.selectedIndex<0)room.selectedIndex=0;
  catalog.room=room.value;
  const add=control('plus','Nuevo proyecto',()=>newEntry(2),true);
  add.classList.add('project-create');toolbar.append(add);
  const grid=element('div','portfolio');
  const count=element('small','portfolio-count');
  count.setAttribute('role','status');
  const views=['gallery','rows'].map((key,i)=>{
    const b=control(i?'list':'grid',i?'Lista':'Galería',()=>{catalog.view=key;draw()},true);
    modes.append(b);return b;
  });
  let dragged;
  function draw(){
    const cards=catalog.view==='gallery';
    views.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===0?cards:!cards)));
    grid.dataset.layout=catalog.view;grid.replaceChildren();
    const results=content.projects.filter(p=>(!catalog.room||p.category===catalog.room)&&
      fold([p.title,p.category,p.description].join(' ')).includes(fold(catalog.query.trim())));
    count.textContent=results.length+(results.length===1?' proyecto':' proyectos');
    if(!results.length){
      const empty=element('div','empty-inbox',grid);
      element('strong','',empty).textContent=content.projects.length?'No hay coincidencias':'Tu portafolio empieza aquí';
      empty.append(content.projects.length?action('Limpiar filtros',()=>{catalog.query=query.value=catalog.room=room.value='';draw()}):action('Crear proyecto',()=>newEntry(2)));
    }
    for(const p of results){
      const tile=element('div','project-tile',grid);
      const open=action('',()=>{catalog.scroll=scrollY;openProject(p)});
      open.className='open-project';
      open.setAttribute('aria-label','Editar '+p.title);tile.append(open);
      const photo=element('span','project-thumb',open);
      projectPhoto(photo,p.images[0],'');
      element('strong','',open).textContent=p.title||'Sin título';
      element('span','project-room',open).textContent=p.category||'Sin ambiente';
      element('span','project-place',open).textContent=p.description||'Sin ubicación';
      const total=element('span','project-total',open);
      total.innerHTML=icon('image');total.append(String(p.images.length));
      projectMenu(tile,p,to=>{moveProject(p,to);draw()});
      tile.draggable=true;
      tile.ondragstart=e=>{dragged=p;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',p.title);tile.classList.add('dragging')};
      tile.ondragover=e=>{if(dragged&&dragged!==p){e.preventDefault();tile.classList.add('target')}};
      tile.ondragleave=e=>{if(!tile.contains(e.relatedTarget))tile.classList.remove('target')};
      tile.ondragend=()=>{dragged=null;tile.classList.remove('dragging');grid.querySelectorAll('.target').forEach(t=>t.classList.remove('target'))};
      tile.ondrop=e=>{e.preventDefault();if(dragged){moveProject(dragged,content.projects.indexOf(p));dragged=null;draw()}};
    }
  }
  query.oninput=()=>{catalog.query=query.value;draw()};
  room.onchange=()=>{catalog.room=room.value;draw()};
  draw();
}
function openProject(p,selectTitle=false){
  if(tab!==2)show(2);
  const list=content.projects;
  const i=list.indexOf(p);
  if(i<0)return;
  document.body.classList.add('editing-project');
  positions[2]=i;
  loadPreview(2);
  panel.replaceChildren();
  const nav=element('div','project-crumbs');
  const back=control('back','Proyectos',()=>{show(2);window.scrollTo({top:catalog.scroll,behavior:'instant'})},true);
  nav.append(back);
  const crumb=element('span','crumb-name',nav);crumb.textContent=p.title;
  const pos=element('small','page-number',nav);
  pos.textContent=(i+1)+' / '+list.length;
  for(const step of [-1,1]){
    const b=control(step<0?'back':'next',step<0?'Proyecto anterior':'Proyecto siguiente',()=>openProject(list[i+step]));
    b.disabled=!list[i+step];nav.append(b);
  }
  projectMenu(nav,p,to=>{moveProject(p,to);openProject(p)});
  const hero=element('div','project-hero');
  const page=element('div','project-page');
  function editable(parent,key,caption,limit,placeholder,multiline=false){
    const input=element(multiline?'textarea':'input','prop-'+key,parent);
    input.setAttribute('aria-label',caption);input.maxLength=limit;
    input.placeholder=placeholder;input.value=p[key]||'';
    const fit=()=>{
      if(!multiline||CSS.supports('field-sizing','content'))return;
      input.style.height='auto';input.style.height=(input.scrollHeight+2)+'px';
    };
    if(multiline){input.rows=1;requestAnimationFrame(fit)}
    input.oninput=()=>{
      if(key==='title'){
        input.value=input.value.replace(/[\r\n]+/g,' ');
        crumb.textContent=input.value||'Sin título';
      }
      p[key]=input.value;fit();changed();
    };
    return input;
  }
  const title=editable(page,'title','Título',100,'Sin título',true);
  title.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();category.focus()}};
  function property(symbol,label){
    const line=element('label','project-prop',page);
    const caption=element('span','',line);
    caption.innerHTML=icon(symbol);caption.append(label);
    return line;
  }
  const category=editable(property('grid','Ambiente'),'category','Ambiente',60,'Añadir ambiente');
  const rooms=element('datalist','',page);rooms.id='project-rooms';
  for(const value of new Set(list.map(item=>item.category).filter(Boolean)))rooms.append(new Option(value,value));
  category.setAttribute('list',rooms.id);
  editable(property('pin','Ubicación'),'description','Ubicación o descripción breve',140,'Añadir ubicación');
  const section=element('div','project-copy',page);
  element('h2','',section).textContent='Sobre el proyecto';
  editable(section,'detail','Descripción del proyecto',8000,'Escribí aquí la historia de este espacio…',true);
  const bar=element('div','project-photos-head',page);
  const heading=element('h2','',bar);
  const add=control('plus','Añadir foto',()=>library(src=>{p.images.push(src);changed();paint()}),true);
  bar.append(add);
  const strip=element('div','project-photos',page);
  function paint(){
    hero.replaceChildren();strip.replaceChildren();
    const n=p.images.length;
    heading.textContent='Fotografías · '+n;
    add.disabled=n>=30;
    projectPhoto(hero,p.images[0],p.title);
    const change=control('image',n?'Cambiar portada':'Añadir portada',()=>library(src=>{
      const old=p.images.indexOf(src);
      if(old>=0)p.images.splice(old,1);
      else if(p.images.length>=30){notify('Quitá una imagen antes de añadir otra.',true);return}
      p.images.unshift(src);changed();paint();
    }),true);
    hero.append(change);
    let source;
    p.images.forEach((src,index)=>{
      const cell=element('div','photo-block',strip);
      const image=element('div','photo-frame',cell);projectPhoto(image,src,'Fotografía '+(index+1));
      const bar=element('div','photo-actions',cell);
      if(!index)element('span','current-photo',bar).textContent='Portada';
      else bar.append(action('Usar de portada',()=>{p.images.unshift(...p.images.splice(index,1));changed();paint()}));
      bar.append(control('close','Quitar foto '+(index+1),()=>{
        if(!confirm('¿Quitar esta foto del proyecto?'))return;
        p.images.splice(index,1);changed();paint();
      }));
      cell.draggable=true;
      cell.ondragstart=e=>{source=index;e.dataTransfer.setData('text/plain',String(index))};
      cell.ondragover=e=>{if(source!==undefined){e.preventDefault();cell.classList.add('target')}};
      cell.ondragleave=e=>{if(!cell.contains(e.relatedTarget))cell.classList.remove('target')};
      cell.ondragend=()=>{source=undefined;strip.querySelectorAll('.target').forEach(el=>el.classList.remove('target'))};
      cell.ondrop=e=>{
        e.preventDefault();
        if(source===undefined||source===index)return;
        p.images.splice(index,0,...p.images.splice(source,1));changed();paint();
      };
    });
    if(!n)strip.append(action('Elegir fotos de la biblioteca',()=>add.click()));
  }
  paint();
  window.scrollTo({top:0,behavior:'instant'});
  if(selectTitle){title.focus({preventScroll:true});title.select()}
}
const paths={
  ellipsis:'M5 12h.1M12 12h.1M19 12h.1',
  up:'M6 15L12 9L18 15',duplicate:'M8 8H21V21H8ZM4 16H3V3H16V4',
  trash:'M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17',
  pin:'M20 10C20 16 12 22 12 22S4 16 4 10A8 8 0 1 1 20 10ZM15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',

  home:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  mail:'M3 5H21V19H3ZM3 6L12 13L21 6',
  folder:'M2 6Q2 4 4 4H9L11 7H20Q22 7 22 9V18Q22 20 20 20H4Q2 20 2 18ZM2 10H22',
  book:'M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20',
  grid:'M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z',
  plus:'M12 4V20M4 12H20',write:'M15 5L19 9M4 20L9 19L21 7L17 3L5 15ZM13 21H21',
  image:'M3 3H21V21H3ZM3 16L9 10L15 16L18 13L21 16M15 7H16V8H15Z',
  arrow:'M5 19L19 5M5 5H19V19',right:'M5 12H19M13 6L19 12L13 18',
  list:'M3 5H21V19H3ZM3 10H21M3 14.5H21M9 5V19',
  board:'M3 4H8V19H3ZM10.5 4H15.5V13H10.5ZM18 4H23V16H18Z',
  search:'M18 10.5A7.5 7.5 0 1 1 3 10.5A7.5 7.5 0 0 1 18 10.5M16 16L21 21',
  sort:'M7 20V4L3 8M7 4L11 8M17 4V20L21 16M17 20L13 16',
  refresh:'M20 10A8 8 0 1 0 19 16M20 4V10H14',
  close:'M5 5L19 19M19 5L5 19',back:'M15 5L8 12L15 19',next:'M9 5L16 12L9 19',
  link:'M9 15L15 9M10 7L12 5A5 5 0 0 1 19 12L17 14M14 17L12 19A5 5 0 0 1 5 12L7 10',
  calendar:'M4 5H20V21H4ZM8 3V7M16 3V7M4 10H20',
  down:'M6 9L12 15L18 9',clock:'M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12M12 7V12L15 14'
};
const icon=name=>'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
function control(name,label,fn,withText=false){
  const b=action('',fn);
  b.innerHTML=icon(name)+(withText?'<span>'+esc(label)+'</span>':'');
  b.title=label;b.setAttribute('aria-label',label);
  b.className=withText?'named':'glyph';
  return b;
}
const topbar=$('header'), navigation=$('#tabs');
save.textContent='Guardar sitio';save.title='Publicar los cambios de contenido del sitio';
topbar.insertBefore(navigation,topbar.querySelector('.text'));
navigation.setAttribute('role','navigation');
navigation.setAttribute('aria-label','Estudio');
const cover=element('div','desk-cover',$('main'));
cover.append($('main>.label'),$('h1'));
$('main').prepend(cover);
const day=new Intl.DateTimeFormat('es',{weekday:'long',day:'numeric',month:'long'}).format(new Date());
const more=element('dialog','section-menu',document.body);
more.setAttribute('aria-label','Personalizar el sitio');
more.onclick=e=>{if(e.target===more)more.close()};
function sectionsMenu(){
  more.replaceChildren();
  more.append(control('close','Cerrar',()=>more.close()));
  element('h2','',more).textContent='Editar el sitio';
  for(const [group,items] of [['Contenido',[4,8,6,7,12]],['Diseño',[9,10,11,5]]]){
    const column=element('div','section-links',more);
    element('small','',column).textContent=group;
    for(const i of items){
      const btn=action(tabs[i],()=>{more.close();return navigate(i)});
      btn.insertAdjacentHTML('beforeend',icon('arrow'));column.append(btn);
    }
  }
  more.showModal();
}
async function navigate(i){
  show(i);window.scrollTo(0,0);
  if(i<=1){
    const previous=messages;
    const latest=await api('inquiries');
    if(tab===i&&messages===previous&&!moving){messages=latest;redrawTickets()}
  }
}
function newEntry(i){
  const list=i===2?content.projects:content.posts;
  list.unshift(i===2?{title:'Nuevo proyecto',category:'',description:'',images:[],detail:''}:
    {title:'Nueva entrada',body:'',category:'Estudio',images:[],published:false,date:new Date().toISOString()});
  changed();
  if(i===2){catalog.query=catalog.room='';catalog.scroll=0;openProject(list[0],true);return}
  show(i);
  const input=panel.querySelector('article input');
  input?.focus();input?.select();
}
function renderNav(index){
  cover.querySelector('.label').textContent=index?'Estudio  /  '+(index===1?'Asesorías':'Edición'):day;
  document.body.dataset.section=index;
  for(const [i,symbol] of ['home','mail','folder','book'].entries()){
    const b=control(symbol,i===0?'Inicio':tabs[i],()=>navigate(i),true);
    b.setAttribute('aria-pressed',String(i===index));
    navigation.append(b);
  }
  const extra=control('grid','Editar sitio',sectionsMenu,true);
  extra.setAttribute('aria-haspopup','dialog');
  extra.setAttribute('aria-pressed',String(index>3));
  navigation.append(extra);
}
function quickActions(parent){
  const section=element('aside','shortcuts',parent);
  element('h2','',section).textContent='Acciones rápidas';
  for(const [symbol,label,fn] of [
    ['plus','Nuevo proyecto',()=>newEntry(2)],['write','Escribir en el diario',()=>newEntry(3)],
    ['image','Organizar fotos',()=>navigate(12)],['clock','Ver historial',()=>navigate(5)]
  ])section.append(control(symbol,label,fn,true));
  paletteWidget(section);
}
let activePalette=0;
const positions={2:0,3:0,8:0};
function paletteWidget(section){
  const list=content.palettes;
  const widget=element('div','studio-palette',section);
  function paint(){
    widget.replaceChildren();
    const head=element('div','widget-heading',widget);
    const title=action('Paletas',()=>navigate(6));head.append(title);
    if(!list.length){widget.append(action('Crear una paleta',()=>{show(6);panel.querySelector('.tools button').click()}));return}
    activePalette=Math.max(0,Math.min(activePalette,list.length-1));
    if(list.length>1)for(const step of [-1,1])head.append(control(step<0?'back':'next',step<0?'Paleta anterior':'Siguiente paleta',()=>{
      activePalette=(activePalette+step+list.length)%list.length;paint();
    }));
    const palette=list[activePalette];
    const strip=element('div','palette-strip',widget);
    for(const [i,color] of palette.colors.entries()){
      const swatch=element('label','color-chip',strip);
      const input=element('input','',swatch);input.type='color';input.value=color;
      input.setAttribute('aria-label','Editar '+palette.names[i]);
      swatch.style.backgroundColor=color;swatch.title=palette.names[i]+' · '+color;
      input.oninput=()=>{
        palette.colors[i]=input.value;swatch.style.backgroundColor=input.value;
        swatch.title=palette.names[i]+' · '+input.value;changed();
      };
    }
    const edit=action(palette.name,()=>editItem(6,activePalette));
    edit.className='item-link';edit.insertAdjacentHTML('beforeend',icon('write'));widget.append(edit);
  }
  paint();
}
function editItem(i,index){
  if(i===2){catalog.scroll=0;openProject(content.projects[index]);return}
  show(i);
  const card=panel.querySelectorAll(':scope > article')[index+(i===6?1:0)];
  if(!card)return;
  card.scrollIntoView({block:'start'});
  card.querySelector('input:not([type=checkbox])')?.focus({preventScroll:true});
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)card.animate([{background:'#e3eddf'},{background:'white'}],{duration:850});
}
function visualLinks(){
  const links=element('div','collections');
  for(const [i,src,list] of [[2,'costa',content.projects],[3,'estudio',content.posts],[8,'cocina',content.services]]){
    const section=element('div','collection',links);
    function paint(){
      section.replaceChildren();
      const index=positions[i]=Math.max(0,Math.min(positions[i],list.length-1));
      const item=list[index],caption=item?.title||item?.name||tabs[i];
      const frame=action('',()=>item?editItem(i,index):navigate(i));
      frame.className='photo-crop';frame.setAttribute('aria-label','Editar '+caption);
      section.append(frame);
      const img=element('img','',frame),fallback='assets/'+src+'.webp';
      img.onerror=()=>{img.onerror=null;img.src=fallback};
      img.src=item?.images?.[0]||(i===8&&content.serviceImage)||fallback;img.alt='';
      element('span','photo-label',frame).textContent=caption;
      frame.insertAdjacentHTML('beforeend',icon('write'));
      const row=element('div','widget-heading',section);
      const link=action(tabs[i],()=>navigate(i));
      element('small','',link).textContent=list.length;row.append(link);
      if(list.length>1)for(const step of [-1,1])row.append(control(step<0?'back':'next',tabs[i]+(step<0?' anterior':' siguiente'),()=>{
        positions[i]=(index+step+list.length)%list.length;paint();
      }));
      row.append(control('plus','Añadir a '+tabs[i],()=>{
        if(i===8){show(i);panel.querySelector('.tools button').click();window.scrollTo(0,0)}
        else newEntry(i);
      }));
    }
    paint();
  }
}
function setupCover(){
  const choices=['salon','estudio','costa','dormitorio','terraza','cocina'];
  let index=0;
  try{index=Math.max(0,choices.indexOf(localStorage.getItem('maree-desk-cover')))}catch{}
  const tools=element('div','cover-controls',cover);
  const view=element('a','named',tools);view.href='index.html';view.target='_blank';view.rel='noopener';
  view.innerHTML=icon('arrow')+'Ver sitio';
  const paint=()=>cover.style.setProperty('--desk-photo','url("assets/'+choices[index]+'.webp")');
  paint();
  const change=control('image','Cambiar portada',()=>{
    index=(index+1)%choices.length;paint();
    try{localStorage.setItem('maree-desk-cover',choices[index]);notify('Portada del panel guardada en este navegador.')}
    catch{notify('Portada cambiada para esta visita.')}
  },true);
  change.title='Cambiar la imagen del panel en este navegador';
  tools.append(change);
}
setupCover();
let searchTerm='',layout='list',order='recent',reverse=false,redrawTickets;
function ticketURL(m){return 'ticket.html?id='+encodeURIComponent(m.id)}
function ticketLink(m,rows){
  const link=document.createElement('a');link.className='ticket-open';
  link.href=ticketURL(m);link.draggable=false;
  link.addEventListener('click',()=>rememberTickets(rows));
  return link;
}
function rememberTickets(rows){
  try{sessionStorage.setItem('maree-ticket-order',JSON.stringify(rows.map(t=>t.id)))}catch{}
}
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const shortDate=new Intl.DateTimeFormat('es',{day:'2-digit',month:'short',year:'numeric'});
const number=m=>'#'+m.id.slice(0,8).toUpperCase();
const activity=m=>m.updated||m.created;
const service=m=>m.info.service||m.info.type||'Asesoría';
function matches(m,f){
  return !f?m.status!==stages[4]:(f==='active'?stages.slice(1,4).includes(m.status):m.status===f);
}
function tag(parent,status){
  const badge=element('span','status-tag',parent);
  badge.dataset.tone=stages.indexOf(status);badge.textContent=status;
}
const createDialog=element('dialog','new-ticket',document.body);
createDialog.setAttribute('aria-labelledby','new-title');
function newTicket(status=stages[0]){
  createDialog.innerHTML=`<form method="post">
    <div class="wide"><h2 id="new-title">Nuevo ticket</h2>
    <p>Registrá una consulta externa. Solo el estudio verá este ticket.</p></div>
    <label>Nombre y apellido<input name="name" required maxlength="90" autocomplete="off"></label>
    <label>Teléfono IC<input name="phone" type="tel" required maxlength="40" autocomplete="off"></label>
    <label class="wide">Sanmail opcional<input name="email" placeholder="nombre@sanmail.com" type="email" maxlength="160" autocomplete="off"></label>
    <label>Servicio<input name="service" list="studio-services" required maxlength="70" placeholder="Elegir o escribir"><datalist id="studio-services"></datalist></label>
    <label>Estado<select name="status"></select></label>
    <label class="wide">Solicitud<textarea name="message" required maxlength="3000" rows="4" placeholder="¿Qué necesita el cliente?"></textarea></label>
    <output class="wide sheet-error" role="alert"></output>
    <div class="wide form-actions"><button type="button">Cancelar</button><button type="submit" class="btn">Crear ticket</button></div>
  </form>`;
  const form=createDialog.querySelector('form'),submit=form.querySelector('[type=submit]');
  for(const item of content.services)form.querySelector('datalist').append(new Option(item.name,item.name));
  for(const value of stages)form.elements.status.add(new Option(value,value,false,value===status));
  const dismiss=()=>{if(!submit.disabled&&(!form.dataset.dirty||confirm('¿Descartar el ticket sin guardar?')))createDialog.close()};
  form.oninput=()=>form.dataset.dirty='true';
  form.querySelector('[type=button]').onclick=dismiss;
  createDialog.oncancel=e=>{e.preventDefault();dismiss()};
  form.onsubmit=async e=>{
    e.preventDefault();submit.disabled=true;
    try{
      const created=await api('internal-tickets',Object.fromEntries(new FormData(form)));
      messages=[created,...messages.filter(m=>m.id!==created.id)];
      searchTerm=filter='';order='recent';reverse=false;
      createDialog.close();show(tab);notify('Ticket '+number(created)+' creado.');
      rememberTickets(messages);location.assign(ticketURL(created));
    }catch(err){form.querySelector('output').textContent=err.message}
    finally{submit.disabled=false}
  };
  createDialog.showModal();
}
let moving=null,draggingCard=null;
async function moveTicket(m,status){
  if(moving||status===m.status)return;
  moving=m.id;
  const result=panel.querySelector('.ticket-result');
  result.inert=true;
  try{
    const {event}=await api('ticket-status',{id:m.id,before:m.status,status},'PATCH');
    for(const current of messages)if(current.id===m.id){
      current.status=status;current.events.push(event);
    }
    notify(number(m)+' · '+status);
  }catch(e){notify(e.message,true)}
  finally{
    moving=null;result.inert=false;
    if(tab<=1)redrawTickets();
  }
}
function editableStatus(parent,m){
  const wrap=element('label','status-tag status-choice',parent);
  wrap.dataset.tone=stages.indexOf(m.status);
  element('span','',wrap).textContent=m.status;
  wrap.insertAdjacentHTML('beforeend',icon('down'));
  const select=element('select','',wrap);
  select.setAttribute('aria-label','Estado de '+m.info.name);
  for(const value of stages)select.add(new Option(value,value,false,value===m.status));
  select.onchange=()=>moveTicket(m,select.value);
}
function renderBoard(result,rows){
  const board=element('div','kanban',result);
  for(const stage of stages){
    const group=rows.filter(m=>m.status===stage);
    const lane=element('div','lane',board);
    const head=element('div','lane-top',lane);
    tag(head,stage);element('small','',head).textContent=group.length;
    head.append(control('plus','Crear ticket en '+stage,()=>newTicket(stage)));
    lane.ondragover=e=>{
      if(!draggingCard||draggingCard.status===stage)return;
      e.preventDefault();e.dataTransfer.dropEffect='move';lane.classList.add('drop-target');
      const bounds=result.getBoundingClientRect();
      if(e.clientX>bounds.right-45)result.scrollLeft+=20;
      if(e.clientX<bounds.left+45)result.scrollLeft-=20;
    };
    lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('drop-target')};
    lane.ondrop=e=>{
      e.preventDefault();lane.classList.remove('drop-target');
      if(draggingCard)moveTicket(draggingCard,stage);
      draggingCard=null;
    };
    for(const m of group){
      const card=element('div','work-card',lane);
      card.draggable=true;
      card.ondragstart=e=>{
        draggingCard=m;e.dataTransfer.effectAllowed='move';
        e.dataTransfer.setData('text/plain',number(m));card.classList.add('dragging');
      };
      card.ondragend=()=>{
        draggingCard=null;card.classList.remove('dragging');
        board.querySelectorAll('.drop-target').forEach(el=>el.classList.remove('drop-target'));
      };
      const b=ticketLink(m,rows);card.append(b);
      element('strong','',b).textContent=m.info.name;
      element('span','',b).textContent=service(m);
      element('small','',b).textContent=number(m)+' · '+shortDate.format(new Date(activity(m)));
      editableStatus(card,m);
    }
    if(!group.length){
      const add=action('＋ Nuevo ticket',()=>newTicket(stage));add.className='lane-add';lane.append(add);
    }
  }
}
function inbox(parent){
  const space=element('section','database',parent);
  const head=element('div','db-head',space);
  element('h2','',head).textContent=tab?'Solicitudes':'Tickets de asesoría';
  const views=element('div','views',head);
  const listView=control('list','Tabla',()=>switchView('list'),true);
  const boardView=control('board','Tablero',()=>switchView('board'),true);
  views.append(listView,boardView);
  const add=control('plus','Nuevo ticket',()=>newTicket(stages.includes(filter)?filter:stages[0]),true);
  add.classList.add('create-ticket');head.append(add);
  const bar=element('div','db-toolbar',space);
  const filters=element('div','ticket-filters',bar);
  const tools=element('div','db-controls',bar);
  const search=element('input','find-ticket',space);
  search.type='search';search.placeholder='Buscar por cliente, Sanmail, servicio o número de ticket';
  search.setAttribute('aria-label','Buscar tickets');search.value=searchTerm;search.hidden=!searchTerm;
  const find=control('search','Buscar tickets',()=>{
    search.hidden=!search.hidden;
    if(search.hidden){searchTerm=search.value='';draw()}else search.focus();
    find.setAttribute('aria-expanded',String(!search.hidden));
  });
  find.setAttribute('aria-expanded',String(!search.hidden));
  search.oninput=()=>{searchTerm=search.value;draw()};
  search.onkeydown=e=>{if(e.key==='Escape'){find.click();find.focus()}};
  const sort=element('label','ticket-sort',tools);
  sort.innerHTML=icon('sort');sort.title='Ordenar tickets';
  const selector=element('select','',sort);selector.setAttribute('aria-label','Ordenar tickets');
  for(const [id,text] of [['recent','Más recientes'],['old','Más antiguos'],['name','Nombre de cliente'],['stage','Estado'],['service','Servicio'],['number','Número de ticket']])selector.add(new Option(text,id));
  selector.value=order;
  selector.onchange=()=>{order=selector.value;reverse=false;draw()};
  const refresh=control('refresh','Actualizar tickets',async()=>{
    refresh.disabled=true;
    try{messages=await api('inquiries');draw();notify('Bandeja actualizada.')}finally{refresh.disabled=false}
  });
  tools.append(find,refresh);
  const result=element('div','ticket-result',space);
  const bottom=element('div','db-bottom',space);
  const total=element('span','',bottom);total.setAttribute('role','status');
  if(tab===0)bottom.append(control('right','Ver todos los tickets',async()=>{filter=searchTerm='';await navigate(1)},true));
  else if(messages.length)bottom.append(control('link','Copiar enlace de asesoría',copyLink,true));
  const options=[['','Abiertos'],[stages[0],'Pendientes'],['active','En curso'],[stages[4],'Archivo']];
  if(tab)options.splice(2,1,...stages.slice(1,4).map(s=>[s,s]));
  if(!options.some(([value])=>filter===value))filter='';
  const buttons=options.map(([key,name])=>{
    const b=action(name,()=>{filter=key;draw()});filters.append(b);
    return [key,b,element('span','',b)];
  });
  function switchView(mode){
    layout=mode;draw();result.scrollLeft=0;
  }
  function draw(){
    for(const [key,b,count] of buttons){
      count.textContent=messages.filter(m=>matches(m,key)).length;
      b.setAttribute('aria-pressed',String(key===filter));
    }
    listView.setAttribute('aria-pressed',String(layout==='list'));
    boardView.setAttribute('aria-pressed',String(layout==='board'));
    result.replaceChildren();
    const query=fold(searchTerm.trim());
    const rows=messages.filter(m=>matches(m,filter)&&fold([m.info.name,m.info.service,m.info.email,m.info.phone,m.info.type,m.info.location,number(m),m.id].join(' ')).includes(query));
    rows.sort((a,b)=>order==='service'?service(a).localeCompare(service(b),'es'):order==='number'?a.id.localeCompare(b.id):order==='name'?a.info.name.localeCompare(b.info.name,'es'):order==='stage'?stages.indexOf(a.status)-stages.indexOf(b.status):order==='old'?activity(a).localeCompare(activity(b)):activity(b).localeCompare(activity(a)));
    if(reverse)rows.reverse();
    const visible=tab||layout==='board'?rows:rows.slice(0,6);
    total.textContent=(visible.length<rows.length?visible.length+' de ':'')+rows.length+(rows.length===1?' ticket':' tickets');
    if(!rows.length&&layout==='list'){
      const empty=element('div','empty-inbox',result);
      empty.innerHTML=icon(messages.length?'search':'mail');
      element('strong','',empty).textContent=query?'Sin coincidencias':filter?'Sin tickets en '+buttons.find(([k])=>k===filter)[1].firstChild.textContent.toLowerCase():'Tu bandeja está al día';
      element('p','',empty).textContent=query||filter?'Probá con otro nombre o estado.':'Creá un ticket interno o compartí el enlace de asesoría.';
      empty.append(query||filter?action('Limpiar filtros',()=>{filter=search.value=searchTerm='';draw()}):control('link','Copiar enlace de asesoría',copyLink,true));
      return;
    }
    if(layout==='board'){
      if(query||filter){
        const clear=action('Quitar filtros · '+rows.length+' resultados',()=>{filter=searchTerm=search.value='';draw()});
        clear.className='clear-board';result.append(clear);
      }
      renderBoard(result,rows);
    }else{
      const table=element('table','ledger',result);
      table.setAttribute('aria-label','Tickets de asesoría');
      const header=table.createTHead().insertRow();
      for(const [title,key] of [['Estado','stage'],['Cliente','name'],['Servicio','service'],['Actividad','recent'],['Ticket','number'],['','']]){
        const th=element('th','',header);
        if(!key)continue;
        const active=order===key||(key==='recent'&&order==='old');
        const b=action(title,()=>{
          if(key==='recent'){order=order==='recent'?'old':'recent';reverse=false}
          else{reverse=order===key?!reverse:false;order=key}
          selector.value=order;draw();
        });
        if(active){
          const desc=order==='recent'||reverse;
          th.setAttribute('aria-sort',desc?'descending':'ascending');
          b.append(desc?' ↓':' ↑');
        }
        th.append(b);
      }
      const body=table.createTBody();
      visible.forEach((m,i)=>{
        const tr=body.insertRow();tr.style.setProperty('--row',Math.min(i,7));
        editableStatus(tr.insertCell(),m);
        const open=ticketLink(m,rows);open.textContent=m.info.name;
        open.setAttribute('aria-label','Abrir ticket '+number(m)+' de '+m.info.name);
        const client=tr.insertCell();client.append(open);
        element('span','mobile-service',client).textContent=service(m);
        tr.insertCell().textContent=service(m);
        tr.insertCell().textContent=shortDate.format(new Date(activity(m))).replaceAll(' de ',' ');tr.insertCell().textContent=number(m);
        tr.insertCell().innerHTML=icon('next');tr.onclick=e=>{if(!e.target.closest('a,button,label,select'))open.click()};
      });
    }
  }
  redrawTickets=draw;draw();
}
async function copyLink(){
  const url=new URL('contacto.html',location.href).href;
  try{await navigator.clipboard.writeText(url);notify('Enlace de asesoría copiado.')}
  catch{window.prompt('Copiá el enlace de asesoría',url)}
}
function history(){
  const tools=element('div','tools');
  tools.append(action('Exportar contenido',()=>{
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'}));
    a.download='maree-v2.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }),action('Restaurar diseño inicial',()=>{if(confirm('¿Cargar la versión inicial como borrador?')){content=structuredClone(defaults);changed()}}));
  const file=element('input','',tools);file.type='file';file.accept='.json';file.setAttribute('aria-label','Importar contenido');
  file.onchange=async()=>{
    try{
      const v=JSON.parse(await file.files[0].text());
      const allowed=x=>albumPhotos.includes(x)||/^(assets\/[a-z]+\.webp|api\/media\/[0-9a-f-]{36})$/.test(x);
      if(!allowed(v.heroImage)||!Array.isArray(v.projects)||!Array.isArray(v.posts)||![...v.projects,...v.posts].every(p=>Array.isArray(p.images)&&p.images.every(allowed)))throw Error();
      for(const src of [v.cover,v.paletteImage,v.serviceImage,v.popupImage,...(v.blocks||[]).map(b=>b.image)])if(src&&!allowed(src))throw Error();
      for(const key of ['tips','services','palettes']){
        if(v[key]===undefined)continue;
        if(!Array.isArray(v[key])||v[key].length>40)throw Error();
        for(const item of v[key]){
          if(typeof item.name!=='string'||typeof item.tip!=='string')throw Error();
          if(key==='palettes'&&(!Array.isArray(item.names)||item.names.length!==4||!Array.isArray(item.colors)||item.colors.length!==4||!item.colors.every(c=>/^#[a-f0-9]{6}$/i.test(c))))throw Error();
        }
      }
      if(confirm('¿Cargar esta copia como borrador?')){content=v;changed();show(tab)}
    }catch{notify('Elegí una copia válida de Mareé v2.',true)}
  };
  element('p').textContent='La copia incluye textos y rutas de imágenes de esta instalación. Las consultas y los archivos de la biblioteca se conservan por separado.';
  for(const r of historyList){
    const row=element('article','tools');
    element('strong','',row).textContent='Versión '+r.id+' · '+new Date(r.created).toLocaleString('es-AR');
    row.append(action('Recuperar borrador',async()=>{
      if(confirm('¿Cargar esta versión para revisarla antes de guardar?')){content=await api('history/'+r.id);changed();show(tab)}
    }));
  }
}
function collections(key){
  const list=content[key];
  const palette=key==='palettes',tip=key==='tips';
  const title=palette?'Nueva paleta':tip?'Nuevo consejo':'Nuevo servicio';
  const bar=element('div','tools');
  bar.append(action(title,()=>{
    if(list.length>=40)throw Error('Límite de 40 entradas.');
    const entry={name:title,tip:''};
    if(palette)Object.assign(entry,{colors:['#f3e8d8','#cdb999','#a2826e','#5d463e'],names:['Crema','Arena','Tierra','Café']});
    list.unshift(entry);changed();show(tab);
  }));
  if(palette){
    const image=element('article');
    element('strong','',image).textContent='Foto junto a las paletas';
    gallery(image,content,'paletteImage');
  }
  if(!list.length)element('p').textContent='Sin entradas. Guardá para retirar el contenido de esta sección.';
  list.forEach((entry,i)=>{
    const card=element('article');
    const tools=element('div','tools',card);
    const heading=element('strong','',tools);heading.textContent=entry.name;
    function move(to){list.splice(to,0,...list.splice(i,1));changed();show(tab)}
    if(i)tools.append(action('Subir',()=>move(i-1)));
    if(i<list.length-1)tools.append(action('Bajar',()=>move(i+1)));
    tools.append(action('Eliminar',()=>{
      if(confirm('¿Eliminar «'+entry.name+'» al guardar?')){list.splice(i,1);changed();show(tab)}
    }));
    const fields=element('div','fields',card);
    field(fields,entry,'name',tip?'Pregunta':'Nombre');
    fields.querySelector('input').maxLength=tip?180:70;
    fields.oninput=()=>heading.textContent=entry.name;
    if(palette){
      const swatches=element('div','swatch-edit wide',fields);
      entry.colors.forEach((color,j)=>{
        const pair=element('div','',swatches);
        field(pair,entry.colors,j,'Tono '+(j+1),'color');
        field(pair,entry.names,j,'Nombre del tono');
        pair.querySelector('input[type=text]').maxLength=40;
      });
    }
    field(fields,entry,'tip',tip?'Respuesta':palette?'Consejo para combinar los colores':'Descripción','area');
    fields.querySelector('textarea').maxLength=2000;
  });
}
function show(index){
  document.body.classList.remove('editing-project');
  content.copy={...defaults.copy,...content.copy};
  content.theme={...defaults.theme,...content.theme};
  content.blocks??=[];
  for(const key of ['popupImage','serviceImage'])content[key]??=defaults[key];
  $('h1').textContent=index?tabs[index]:'Mi estudio';
  for(const k of ['palettes','tips','services','paletteImage'])content[k]??=structuredClone(defaults[k]);
  const was=tab;tab=index;panel.replaceChildren();navigation.replaceChildren();
  renderNav(index);
  loadPreview(index===2?0:index);
  if(was!==index&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    panel.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:270,easing:'ease-out'});
  }
  if(tab===0){
    const desk=element('div','workspace');
    quickActions(desk);inbox(desk);visualLinks();
  }else if(tab===1)inbox(panel);
  else if(tab===2)projectCatalog();
  else if(tab===3)journalEditor();
  else if(tab===4){
    const card=element('article'),fields=element('div','fields',card);
    for(const args of [['brand','Nombre del estudio'],['tagline','Título de inicio'],['intro','Introducción','area'],['aboutTitle','Título de presentación'],['aboutText','Sobre Astrid','area'],['email','Sanmail','email'],['facebook','Facebrowser','url']])field(fields,content,...args);
    element('h3','',card).textContent='Foto de portada';gallery(card,content,'cover');
    element('h3','',card).textContent='Retrato del estudio';gallery(card,content,'heroImage');
  }else if(tab===5)history();
  else if(tab===9){
    for(const group of new Set(copyFields.map(f=>f[0]))){
      const card=element('article');
      element('h3','',card).textContent=group;
      const fields=element('div','fields',card);
      for(const [g,key,label,,sample] of copyFields)if(g===group)field(fields,content.copy,key,label,key==='headline'||sample.length>55?'area':'text');
    }
  }else if(tab===10)blocks();
  else if(tab===11){
    const card=element('article');
    element('h3','',card).textContent='Colores del sitio';
    const colors=element('div','swatch-edit',card);
    for(const [key,label] of [['ink','Texto'],['accent','Botones'],['wash','Fondos suaves']])field(colors,content.theme,key,label,'color');
    for(const [key,label] of [['serviceImage','Imagen de servicios'],['popupImage','Imagen de asesoría']]){
      element('h3','',card).textContent=label;gallery(card,content,key);
    }
  }else if(tab===12)albumEditor();
  else collections(['palettes','tips','services'][tab-6]);
}
function blocks(){
  const list=content.blocks;
  const bar=element('div','tools');
  bar.append(action('+ Nueva sección',()=>{
    if(list.length>=60)throw Error('Se alcanzó el límite de 60 secciones.');
    list.unshift({page:'index',title:'Nueva sección',body:'',image:''});changed();show(tab);
  }));
  element('p').textContent='Cada sección aparece al final de la página elegida, antes del pie. Podés combinar una foto con texto o publicar solo texto.';
  list.forEach((block,i)=>{
    const card=element('article'),bar=element('div','tools',card);
    const select=element('select','',bar);select.setAttribute('aria-label','Página de destino');
    for(const [key,name] of Object.entries({index:'Inicio',proyectos:'Proyectos',proyecto:'Todas las fichas',servicios:'Servicios',estudio:'Estudio',diario:'Diario',contacto:'Contacto'}))select.add(new Option(name,key));
    select.value=block.page;select.onchange=()=>{block.page=select.value;changed()};
    function move(to){list.splice(to,0,...list.splice(i,1));changed();show(tab)}
    if(i)bar.append(action('Subir',()=>move(i-1)));
    if(i+1<list.length)bar.append(action('Bajar',()=>move(i+1)));
    bar.append(action('Eliminar',()=>{if(confirm('¿Quitar esta sección?')){list.splice(i,1);changed();show(tab)}}));
    const fields=element('div','fields',card);
    field(fields,block,'title','Título');field(fields,block,'body','Contenido','area');
    if(block.image){
      gallery(card,block,'image');
      bar.append(action('Quitar imagen',()=>{block.image='';changed();show(tab)}));
    }else bar.append(action('Añadir imagen',()=>library(src=>{block.image=src;changed();show(tab)})));
  });
}

// Local suggestions only. Files are uploaded after the creator confirms a group.
const albumFiles=[];
let groupNumber=0,working=false;
function fingerprint(pixels){
  const bins=new Float32Array(16);
  for(let i=0;i<pixels.length;i+=4){
    const [r,g,b]=[pixels[i],pixels[i+1],pixels[i+2]];
    const level=Math.min(3,Math.floor((r*.3+g*.6+b*.1)/64));
    const tint=g>r+12&&g>b+12?3:r>b+16?1:b>r+16?2:0;
    bins[4*level+tint]+=4/pixels.length;
  }
  return bins;
}
function difference(a,b){
  return a.reduce((sum,x,i)=>sum+Math.abs(x-b[i]),0)/2;
}
async function readPhoto(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>26214400)throw Error('Usá JPG, PNG o WebP de hasta 25 MB.');
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement('canvas');
  canvas.width=32;canvas.height=24;
  const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0,32,24);bitmap.close();
  const vector=fingerprint(ctx.getImageData(0,0,32,24).data);
  let best=.24,group=0;
  for(const p of albumFiles){
    const d=difference(vector,p.vector);
    if(d<best){group=p.group;best=d}
  }
  albumFiles.push({file,vector,group:group||++groupNumber,url:URL.createObjectURL(file)});
}
function albumEditor(){
  const intro=element('article');
  element('h3','',intro).textContent='Organizá tus fotografías';
  element('p','',intro).textContent='Elegí varias fotos para agruparlas por luz y color. Revisá los muebles y acabados antes de crear el proyecto. Los grupos son temporales y se pierden al recargar.';
  const pick=element('input','',intro);pick.type='file';pick.multiple=true;pick.accept='image/jpeg,image/png,image/webp';pick.disabled=working;
  pick.setAttribute('aria-label','Elegir fotografías del álbum');
  pick.onchange=async()=>{
    const files=[...pick.files];if(!files.length||working)return;
    if(files.length+albumFiles.length>100){notify('Elegí hasta 100 fotos por vez.',true);return}
    working=pick.disabled=true;
    let errors=0;
    for(const f of files){try{await readPhoto(f)}catch{errors++}}
    working=false;if(tab===12)show(12);
    notify(errors?errors+' archivos no se pudieron leer. Usá JPG, PNG o WebP de hasta 25 MB.':'Revisá los grupos antes de subir las fotos.',!!errors);
  };
  const groups=[...new Set(albumFiles.map(p=>p.group))];
  for(const group of groups){
    const photos=albumFiles.filter(p=>p.group===group);
    const card=element('article');
    element('h3','',card).textContent='Grupo '+group+' · '+photos.length;
    const grid=element('div','album-grid',card);
    for(const photo of photos){
      const tile=element('div','',grid);
      const img=element('img','',tile);img.src=photo.url;img.alt=photo.file.name;
      const sel=element('select','',tile);sel.setAttribute('aria-label','Mover '+photo.file.name);
      for(const n of groups)sel.add(new Option('Grupo '+n,n));
      sel.add(new Option('Separar','new'));sel.add(new Option('Quitar','remove'));
      sel.value=group;sel.disabled=working;
      sel.onchange=()=>{
        if(working)return;
        if(sel.value==='remove'){URL.revokeObjectURL(photo.url);albumFiles.splice(albumFiles.indexOf(photo),1)}
        else photo.group=sel.value==='new'?++groupNumber:Number(sel.value);
        show(12);
      };
    }
    const bar=element('div','tools',card);
    const create=action('Crear proyecto con este grupo',async()=>{
      if(working)return;
      if(photos.length>30)throw Error('Separá el grupo en proyectos de hasta 30 fotos.');
      if(!confirm('¿Subir estas fotos a la biblioteca del estudio y crear un borrador?'))return;
      working=true;show(12);
      try{
        for(const [i,p] of photos.entries()){
          notify('Subiendo '+(i+1)+' de '+photos.length);
          if(!p.src){p.src='api/media/'+(await api('upload',p.file)).id;media.unshift(p.src)}
        }
        content.projects.unshift({title:'Proyecto '+group,category:'',description:'',images:photos.map(p=>p.src),detail:''});
        for(const p of photos){URL.revokeObjectURL(p.url);albumFiles.splice(albumFiles.indexOf(p),1)}
        changed();catalog.room=catalog.query='';catalog.scroll=0;openProject(content.projects[0],true);
      }finally{working=false;if(tab===12)show(12)}
    });
    create.disabled=working;bar.append(create);
  }
}
// The editor owns the draft. Only the same-origin preview gets a copy.
const preview=$('#preview'),stage=$('#stage'),frame=stage.querySelector('iframe');
const pageSelect=$('#preview-page'),foldPreview=$('#fold'),expand=$('#expand');
let device='desktop',destination={},previewTimer;
const defaultViews={2:['proyecto','.hero'],3:['diario','#posts'],4:['index','.hero'],5:['index','.hero'],6:['index','.palette'],7:['index','.advice'],8:['servicios','#services'],9:['index','.hero'],10:['index','.custom-section'],11:['index','.hero']};
function fitPreview(){
  if(!stage.clientWidth)return;
  const width=device==='desktop'?1280:390;
  const scale=Math.min(stage.clientWidth/width,stage.clientHeight/(device==='desktop'?720:780),1);
  frame.style.width=width+'px';
  frame.style.height=Math.min(device==='desktop'?980:860,Math.round(stage.clientHeight/scale))+'px';
  frame.style.transform='translate(-50%,-50%) scale('+scale+')';
}
new ResizeObserver(fitPreview).observe(stage);
function paintPreview(){
  if(preview.hidden)return;
  $('#draft-status').textContent=dirty?'Borrador':'Publicado';
  if($("#preview-content").hidden)return;
  const child=frame.contentWindow;
  if(child?.renderDraft&&child.document.body.dataset.page===destination.page){
    child.renderDraft(structuredClone(content),{...destination,project:positions[2]});
    frame.style.opacity=1;
  }
}
frame.onload=paintPreview;
window.addEventListener("message",e=>{if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data==="maree-ready")paintPreview()});
function point(page,selector='',index=0,story=false){
  const popup=page==='consulta';
  pageSelect.value=page;
  if(popup)page='index';
  if(page!==destination.page){
    frame.style.opacity=0;
    frame.src=page+'.html?vista=1';
  }
  destination={page,selector,index,story,popup};
  paintPreview();
}
function loadPreview(index){
  const view=defaultViews[index];
  preview.hidden=!view;
  document.body.classList.toggle('with-preview',!!view);
  if(!view){
    destination={};
    frame.removeAttribute('src');
    enlarged(false);
    return;
  }
  if(index===10&&content.blocks.length)point(content.blocks[0].page,'.custom-section');else point(...view);
}
function enlarged(active){
  preview.classList.toggle('large',active);
  expand.setAttribute('aria-pressed',String(active));
  expand.title=active?'Reducir':'Ampliar';
  expand.setAttribute('aria-label',expand.title);
  document.body.classList.toggle('full-preview',active);
  fitPreview();
}
expand.onclick=()=>enlarged(!preview.classList.contains('large'));
window.addEventListener('keydown',e=>{if(e.key==='Escape')enlarged(false)});
foldPreview.onclick=()=>{
  const hide=!$('#preview-content').hidden;
  $('#preview-content').hidden=hide;
  foldPreview.setAttribute('aria-expanded',String(!hide));
  foldPreview.textContent=hide?'Mostrar':'Ocultar';
  preview.classList.toggle('folded',hide);
  if(!hide){fitPreview();paintPreview()}
};
for(const size of ['desktop','mobile'])$('#'+size).onclick=()=>{
  device=size;
  for(const button of ['desktop','mobile'])$('#'+button).setAttribute('aria-pressed',String(size===button));
  fitPreview();
};
pageSelect.onchange=()=>point(pageSelect.value);
function locate(el){
  if(preview.hidden)return;
  const key=el.dataset.key;
  const card=el.closest('article');
  const i=[...panel.querySelectorAll(':scope>article')].indexOf(card);
  if(tab===2)return point('proyecto',el.classList.contains('prop-detail')?'#ficha':'.hero');
  if(tab===3&&i>=0)return point('diario','#posts',i,true);
  if(tab===6)return point('index','.palette',Math.max(0,i-1));
  if(tab===7||tab===8)return point(...defaultViews[tab],Math.max(0,i));
  if(tab===10&&content.blocks[i]){
    const entry=content.blocks[i];
    return point(entry.page,'.custom-section',content.blocks.slice(0,i).filter(b=>b.page===entry.page).length);
  }
  if(!key)return;
  if(tab===9){
    const selector=copyFields.find(f=>f[1]===key)?.[3]?.split(',')[0];
    const pages={caption:'proyectos',credit:'proyecto',more:'proyecto',return:'proyecto',serviceIntro:'servicios',request:'servicios',aboutLink:'estudio',blog:'diario',empty:'diario',heading:'contacto',lead:'contacto',note:'contacto',popup:'consulta',send:'consulta'};
    return point(pages[key]||'index',selector);
  }
  if(['aboutTitle','aboutText','heroImage'].includes(key))point('estudio','#astrid');
  else if(['email','facebook'].includes(key))point('contacto','#contacto');
  else if(key==='serviceImage')point('servicios','.materials');
  else if(key==='popupImage')point('consulta');
  else if(['tagline','intro'].includes(key))point('index','.lead');
  else if(tab===4)point('index','.hero');
}
panel.addEventListener('focusin',e=>locate(e.target));
panel.addEventListener('change',e=>{if(tab===10)locate(e.target)});

init();
