import {withAlbum,albumPhotos,copyFields,defaults,esc,api,formatDate,stages} from './maree-data.js';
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
  notify('Borrador en esta pestaña. Pulsá Guardar para actualizar el sitio.');
}
window.addEventListener('beforeunload',e=>{if(dirty){draft();e.preventDefault();e.returnValue=true}});
async function init(){
  try{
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
    show(0);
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
  const at=mutation;
  save.disabled=true;
  try{
    const r=await api('save',{version,content});
    version=r.version;historyList.unshift({id:version,created:r.created});
    dirty=mutation!==at;save.classList.toggle('unsaved',dirty);clearTimeout(timer);
    if(dirty)draft();else try{sessionStorage.removeItem('maree-v2-draft')}catch{}
    notify(dirty?'Hay cambios nuevos por guardar.':'Sitio actualizado. Versión '+version+'.');
    channel?.postMessage('site');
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
  if(kind==='area'){el.rows=5;wrap.className='wide'}else el.type=kind;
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
    if(f.size>4194304)throw Error('La foto supera los 4 MB.');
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
    box.append(action(single?'Cambiar imagen':'Añadir foto',()=>library(src=>{
      if(single)item[single]=src;else list.push(src);
      changed();redraw();
    })));
  }
  redraw();
}
function editor(posts){
  const list=posts?content.posts:content.projects;
  const tools=element('div','tools');
  tools.append(action(posts?'Nueva publicación':'Nuevo proyecto',()=>newEntry(tab)));
  function move(from,to){
    if(to<0||to>=list.length||from===to)return;
    list.splice(to,0,...list.splice(from,1));changed();show(tab);
  }
  list.forEach((p,i)=>{
    const card=element('article');
    const tools=element('div','tools',card);
    const handle=element('strong','',tools);
    handle.textContent=posts?(p.published?(new Date(p.date)>new Date()?'Programada':'Publicada'):'Borrador'):'Proyecto '+(i+1);
    handle.draggable=true;handle.style.cursor='grab';
    handle.ondragstart=()=>drag=i;
    handle.ondragend=()=>drag=null;
    card.ondragover=e=>e.preventDefault();
    card.ondrop=e=>{e.preventDefault();if(Number.isInteger(drag))move(drag,i)};
    if(i)tools.append(action('Subir',()=>move(i,i-1)));
    if(i<list.length-1)tools.append(action('Bajar',()=>move(i,i+1)));
    tools.append(action('Eliminar',()=>{if(confirm('¿Quitar «'+p.title+'»?')){list.splice(i,1);changed();show(tab)}}));
    const fields=element('div','fields',card);
    field(fields,p,'title','Título');field(fields,p,'category',posts?'Categoría':'Ambiente');
    if(posts){
      field(fields,p,'date','Fecha y hora local','datetime-local');
      field(fields,p,'published','Publicar desde esa fecha','checkbox');
      field(fields,p,'body','Texto','area');
      fields.oninput=()=>{handle.textContent=p.published?(new Date(p.date)>new Date()?'Programada':'Publicada'):'Borrador'};
    }else{
      field(fields,p,'description','Ubicación o descripción breve');field(fields,p,'detail','Descripción del proyecto','area');
    }
    gallery(card,p);
  });
}
const paths={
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
      const btn=action(tabs[i],()=>{more.close();navigate(i)});
      btn.insertAdjacentHTML('beforeend',icon('arrow'));column.append(btn);
    }
  }
  more.showModal();
}
async function navigate(i){
  if(i<=1)messages=await api('inquiries');
  show(i);window.scrollTo(0,0);
}
function newEntry(i){
  const list=i===2?content.projects:content.posts;
  list.unshift(i===2?{title:'Nuevo proyecto',category:'',description:'',images:[],detail:''}:
    {title:'Nueva entrada',body:'',category:'Estudio',images:[],published:false,date:new Date().toISOString()});
  changed();show(i);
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
  const palette=content.palettes[0];
  if(palette){
    const p=action('',()=>navigate(6));p.className='studio-palette';
    element('small','',p).textContent='Paletas';
    const strip=element('span','palette-strip',p);
    for(const [i,color] of palette.colors.entries()){
      const swatch=element('span','',strip);swatch.style.backgroundColor=color;swatch.title=palette.names[i];
    }
    element('span','',p).textContent=palette.name;
    p.insertAdjacentHTML('beforeend',icon('arrow'));section.append(p);
  }
}
function visualLinks(){
  const links=element('div','collections');
  for(const [i,src,count] of [[2,'costa',content.projects.length],[3,'estudio',content.posts.length],[8,'cocina',content.services.length]]){
    const b=action('',()=>navigate(i));links.append(b);
    const frame=element('span','photo-crop',b);
    const img=element('img','',frame);
    const cover=i===2?content.projects[0]?.images[0]:i===3?content.posts[0]?.images[0]:content.serviceImage;
    const fallback='assets/'+src+'.webp';
    img.onerror=()=>{img.onerror=null;img.src=fallback};
    img.src=cover||fallback;img.alt='';
    element('span','',b).textContent=tabs[i];element('small','',b).textContent=count;
    b.insertAdjacentHTML('beforeend',icon('arrow'));
  }
}
let searchTerm='',layout='list',order='recent',redrawTickets;
const drawer=element('dialog','ticket-sheet',document.body);
drawer.setAttribute('aria-labelledby','ticket-heading');
const fold=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const shortDate=new Intl.DateTimeFormat('es',{day:'2-digit',month:'short',year:'numeric'});
const number=m=>'#'+m.id.slice(0,8).toUpperCase();
const service=m=>m.info.service||m.info.type||'Asesoría';
function matches(m,f){
  return !f||(f==='active'?stages.slice(1,4).includes(m.status):m.status===f);
}
function tag(parent,status){
  const badge=element('span','status-tag',parent);
  badge.dataset.tone=stages.indexOf(status);badge.textContent=status;
}
function inbox(parent){
  const space=element('section','database',parent);
  const head=element('div','db-head',space);
  element('h2','',head).textContent=tab?'Solicitudes':'Tickets de asesoría';
  const views=element('div','views',head);
  const listView=control('list','Tabla',()=>switchView('list'),true);
  const boardView=control('board','Tablero',()=>switchView('board'),true);
  views.append(listView,boardView);
  const bar=element('div','db-toolbar',space);
  const filters=element('div','ticket-filters',bar);
  const tools=element('div','db-controls',bar);
  const search=element('input','find-ticket',space);
  search.type='search';search.placeholder='Buscar por cliente, correo, servicio o número de ticket';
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
  for(const [id,text] of [['recent','Más recientes'],['old','Más antiguos'],['name','Nombre de cliente'],['stage','Estado']])selector.add(new Option(text,id));
  selector.value=order;
  selector.onchange=()=>{order=selector.value;draw()};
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
  const options=[['','Todos'],[stages[0],'Pendientes'],['active','En curso'],[stages[4],'Finalizados']];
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
    rows.sort((a,b)=>order==='name'?a.info.name.localeCompare(b.info.name,'es'):order==='stage'?stages.indexOf(a.status)-stages.indexOf(b.status):order==='old'?a.created.localeCompare(b.created):b.created.localeCompare(a.created));
    const visible=tab||layout==='board'?rows:rows.slice(0,6);
    total.textContent=(visible.length<rows.length?visible.length+' de ':'')+rows.length+(rows.length===1?' ticket':' tickets');
    if(!rows.length){
      const empty=element('div','empty-inbox',result);
      empty.innerHTML=icon(messages.length?'search':'mail');
      element('strong','',empty).textContent=messages.length?'Sin coincidencias':'Tu bandeja está al día';
      element('p','',empty).textContent=messages.length?'Probá con otro nombre o estado.':'Las nuevas solicitudes de asesoría aparecerán aquí.';
      empty.append(messages.length?action('Limpiar filtros',()=>{filter=search.value=searchTerm='';draw()}):control('link','Copiar enlace de asesoría',copyLink,true));
      return;
    }
    if(layout==='board'){
      const board=element('div','kanban',result);
      for(const stage of stages){
        const group=visible.filter(m=>m.status===stage);
        if(!group.length)continue;
        const lane=element('div','lane',board);tag(lane,stage);
        element('small','',lane).textContent=group.length;
        for(const m of group){
          const b=action('',()=>openTicket(m,rows));lane.append(b);
          element('strong','',b).textContent=m.info.name;
          element('span','',b).textContent=service(m);
          element('small','',b).textContent=number(m)+' · '+formatDate(m.created);
        }
      }
    }else{
      const table=element('table','ledger',result);
      table.setAttribute('aria-label','Tickets de asesoría');
      const header=table.createTHead().insertRow();
      const titles=['Estado','Cliente','Servicio','Fecha','Ticket',''];
      for(const title of titles)element('th','',header).textContent=title;
      const body=table.createTBody();
      visible.forEach((m,i)=>{
        const tr=body.insertRow();tr.style.setProperty('--row',Math.min(i,7));
        tag(tr.insertCell(),m.status);
        const open=action(m.info.name,()=>openTicket(m,rows));
        open.setAttribute('aria-label','Abrir ticket '+number(m)+' de '+m.info.name);
        const client=tr.insertCell();client.append(open);
        element('span','mobile-service',client).textContent=service(m);
        tr.insertCell().textContent=service(m);
        tr.insertCell().textContent=shortDate.format(new Date(m.created)).replaceAll(' de ',' ');tr.insertCell().textContent=number(m);
        tr.insertCell().innerHTML=icon('next');tr.onclick=e=>{if(!e.target.closest('button'))open.click()};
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
function releasePhotos(){
  drawer.querySelectorAll('img[src^="blob:"]').forEach(img=>URL.revokeObjectURL(img.src));
}
drawer.onclose=()=>{releasePhotos();drawer.replaceChildren()};
function openTicket(m,rows){
  releasePhotos();drawer.replaceChildren();
  const index=rows.indexOf(m);
  const strip=element('div','sheet-bar',drawer);
  const card=element('article','ticket-detail',drawer);
  const changed=()=>Array.from(card.querySelectorAll('textarea,select')).some(el=>el.value!==el.dataset.initial);
  const safe=()=>!strip.inert&&(!changed()||confirm('¿Descartar los cambios de este ticket?'));
  const close=control('close','Cerrar ticket',()=>{if(safe())drawer.close()});
  const prev=control('back','Ticket anterior',()=>{if(safe())openTicket(rows[index-1],rows)});
  const next=control('next','Ticket siguiente',()=>{if(safe())openTicket(rows[index+1],rows)});
  prev.disabled=!index;next.disabled=index===rows.length-1;
  strip.append(close);
  element('small','',strip).textContent=number(m)+'  /  '+formatDate(m.created);
  strip.append(prev,next);
  drawer.oncancel=e=>{if(!safe())e.preventDefault()};
  drawer.onclick=e=>{if(e.target===drawer&&safe())drawer.close()};
  ticket(m,card,strip);
  for(const field of card.querySelectorAll('textarea,select'))field.dataset.initial=field.value;
  if(!drawer.open)drawer.showModal();
  drawer.scrollTop=0;close.focus({preventScroll:true});
}

function ticket(m,card,strip){
    const info=m.info;
    tag(card,m.status);
    const heading=element('h2','',card);heading.textContent=info.name;heading.id='ticket-heading';
    const meta=element('dl','metadata',card);
    for(const [label,value] of [['Servicio',info.service],['Propiedad',[info.type,info.location].filter(Boolean).join(' · ')],['Estilo',info.style],['Presupuesto',info.budget?'$ '+info.budget+' IC':''],['Teléfono IC',info.phone],['Correo',info.email]]){
      if(!value)continue;
      element('dt','',meta).textContent=label;
      element('dd','',meta).textContent=value;
    }
    element('h3','',card).textContent='Solicitud';
    element('p','message',card).textContent=info.message;
    const photos=element('div','media',card);
    for(const id of info.photos){
      const a=element('a','',photos);a.href='api/media/'+id;a.target='_blank';a.rel='noopener';
      const img=element('img','',a);img.src=a.href;img.alt='Ver referencia';
    }
    for(const event of m.events){
      element('small','',card).textContent='Historial · '+formatDate(event.created);
      element('p','event',card).textContent=event.body;
    }
    const statusLabel=element('label','',card);statusLabel.textContent='Estado del ticket';
    const state=element('select','',statusLabel);state.setAttribute('aria-label','Estado');
    stages.forEach(s=>state.add(new Option(s,s)));state.value=m.status;
    const label=element('label','',card);label.textContent='Presupuesto y notas privadas';
    const quote=element('textarea','',label);quote.value=m.quote;quote.maxLength=2000;
    const publicLabel=element('label','',card);publicLabel.textContent='Respuesta visible en Mis tickets';
    const reply=element('textarea','',publicLabel);reply.maxLength=2000;reply.placeholder='Escribí una respuesta o dejá este campo vacío';
    const feedback=element('output','sheet-error',card);feedback.setAttribute('role','alert');
    const actions=element('div','tools',card);
    const update=action('Guardar ticket',async()=>{
      update.disabled=true;strip.inert=true;card.inert=true;
      try{
        const next={id:m.id,status:state.value,quote:quote.value,reply:reply.value};
        await api('inquiries',next,'PATCH');
        drawer.close();
        try{messages=await api('inquiries');redrawTickets();notify('Ticket actualizado.')}
        catch{notify('Ticket guardado. Actualizá la bandeja para ver los cambios.',true)}
      }catch(error){feedback.textContent=error.message}
      finally{update.disabled=false;strip.inert=false;card.inert=false}
    });
    actions.append(update);
    if(info.email){
      const a=element('a','text',actions);a.href='mailto:'+info.email;a.textContent='Responder por correo';
    }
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
  content.copy={...defaults.copy,...content.copy};
  content.theme={...defaults.theme,...content.theme};
  content.blocks??=[];
  for(const key of ['popupImage','serviceImage'])content[key]??=defaults[key];
  $('h1').textContent=index?tabs[index]:'Mi estudio';
  for(const k of ['palettes','tips','services','paletteImage'])content[k]??=structuredClone(defaults[k]);
  const was=tab;tab=index;panel.replaceChildren();navigation.replaceChildren();
  renderNav(index);
  if(was!==index&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    panel.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:270,easing:'ease-out'});
  }
  if(tab===0){
    const desk=element('div','workspace');
    quickActions(desk);inbox(desk);visualLinks();
  }else if(tab===1)inbox(panel);
  else if(tab===2||tab===3)editor(tab===3);
  else if(tab===4){
    const card=element('article'),fields=element('div','fields',card);
    for(const args of [['brand','Nombre del estudio'],['tagline','Título de inicio'],['intro','Introducción','area'],['aboutTitle','Título de presentación'],['aboutText','Sobre Astrid','area'],['email','Correo','email'],['facebook','Facebrowser','url']])field(fields,content,...args);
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
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>4194304)throw Error('Usá JPG, PNG o WebP de hasta 4 MB.');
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
    notify(errors?errors+' archivos no se pudieron leer. Usá JPG, PNG o WebP de hasta 4 MB.':'Revisá los grupos antes de subir las fotos.',!!errors);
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
        changed();show(2);
      }finally{working=false;if(tab===12)show(12)}
    });
    create.disabled=working;bar.append(create);
  }
}
init();
