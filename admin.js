import {withAlbum,albumPhotos,copyFields,defaults,esc,api,formatDate,stages} from './maree-data.js';
const $=q=>document.querySelector(q);
const panel=$('#panel'),save=$('#save'),picker=$('dialog');
const tabs=['Resumen','Tickets','Proyectos','Diario','Portada y contacto','Historial','Paletas','Consejos','Servicios','Textos','Secciones','Identidad','Álbum'];
const channel='BroadcastChannel' in window?new BroadcastChannel('maree-v2'):null;
let content,version,media,historyList,messages,dirty=false,tab=0,choose,drag,filter='',timer,mutation=0;
function notify(text,error=false){
  $('#notice').textContent=text;
  $('#notice').classList.toggle('error',error);
}
function draft(){
  try{sessionStorage.setItem('maree-v2-draft',JSON.stringify({version,content}))}catch{notify('Guardá tus cambios antes de cerrar esta pestaña.',true)}
}
function changed(){
  mutation++;dirty=true;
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
    }else notify('Los cambios del sitio se publican al guardar. Las consultas se actualizan por separado.');
    save.disabled=false;
    show(0);
    if(channel)channel.onmessage=async event=>{
      if(event.data==='inquiry'){
        messages=await api('inquiries');
        if(tab===0)show(0);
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
    dirty=mutation!==at;clearTimeout(timer);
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
  tools.append(action(posts?'Nueva publicación':'Nuevo proyecto',()=>{
    list.unshift(posts?{title:'Nueva entrada',body:'',category:'Estudio',images:[],published:false,date:new Date().toISOString()}:
      {title:'Nuevo proyecto',category:'',description:'',images:[],detail:''});
    changed();show(tab);
  }));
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
let selectedTicket,searchTerm='';
function inbox(){
  const tools=element('div','tools ticket-tools');
  const search=element('input','',tools);
  search.type='search';search.placeholder='Buscar por nombre, correo, servicio o número';
  search.setAttribute('aria-label','Buscar tickets');search.value=searchTerm;
  const sel=element('select','',tools);sel.setAttribute('aria-label','Filtrar por estado');
  sel.add(new Option('Todos los estados',''));stages.forEach(s=>sel.add(new Option(s,s)));sel.value=filter;
  tools.append(action('Actualizar',async()=>{messages=await api('inquiries');show(1)}));
  const board=element('div','tickets'),rows=element('div','ticket-list',board),detail=element('article','ticket-detail',board);
  function draw(){
    rows.replaceChildren();detail.replaceChildren();
    const list=messages.filter(m=>(!filter||filter===m.status)&&
      [m.info.name,m.info.service,m.info.email,m.info.phone,'#'+m.id].join(' ').toLowerCase().includes(searchTerm.trim().toLowerCase()));
    element('small','',rows).textContent=list.length+' de '+messages.length+' tickets';
    if(!list.length){detail.textContent='No hay tickets en esta vista.';return}
    const current=list.find(m=>m.id===selectedTicket)||list[0];
    selectedTicket=current.id;
    for(const m of list){
      const btn=action('',()=>{selectedTicket=m.id;draw()});
      btn.setAttribute('aria-pressed',String(m===current));
      element('small','',btn).textContent='#'+m.id.slice(0,8).toUpperCase()+' · '+formatDate(m.created);
      element('strong','',btn).textContent=m.info.name;
      element('span','',btn).textContent=m.info.service||m.info.type;
      element('em','',btn).textContent=m.status;
      rows.append(btn);
    }
    ticket(current,detail);
  }
  search.oninput=()=>{searchTerm=search.value;draw()};
  sel.onchange=()=>{filter=sel.value;draw()};
  draw();
}
function ticket(m,card){
    const info=m.info;
    element('small','',card).textContent='#'+m.id.slice(0,8).toUpperCase()+' · '+formatDate(m.created)+' · '+m.status;
    element('h3','',card).textContent=info.name;
    element('p','',card).textContent=[info.service,info.phone,info.email,info.type,info.location,info.style,info.budget?'$ '+info.budget+' IC':''].filter(Boolean).join(' · ')+'\n\n'+info.message;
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
    const actions=element('div','tools',card);
    const update=action('Guardar ticket',async()=>{
      update.disabled=true;
      try{
      const next={id:m.id,status:state.value,quote:quote.value,reply:reply.value};
      await api('inquiries',next,'PATCH');messages=await api('inquiries');show(1);notify('Ticket actualizado.');
      }finally{update.disabled=false}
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
  tab=index;panel.replaceChildren();$('#tabs').replaceChildren();
  for(const i of [0,1,2,12,3,8,6,7,4,9,10,11,5]){
    const name=tabs[i];
    const b=action(name,async()=>{if(i===1)messages=await api('inquiries');show(i)});
    b.setAttribute('aria-pressed',String(i===tab));$('#tabs').append(b);
  }
  if(tab===0){
    const stats=element('div','stats');
    for(const [name,n,to] of [['Pendientes',messages.filter(m=>m.status===stages[0]).length,1],['Tickets',messages.length,1],['Proyectos',content.projects.length,2],['Entradas',content.posts.length,3]]){
      const b=action(name,()=>{filter=name==='Pendientes'?stages[0]:'';show(to)});
      b.innerHTML='<b>'+n+'</b>'+esc(name);stats.append(b);
    }
    const shortcuts=element('div','tools');
    for(const [name,to] of [['Organizar fotos',12],['Editar textos',9],['Añadir secciones',10]])shortcuts.append(action(name,()=>show(to)));
    element('h2').textContent='Últimos tickets';
    if(!messages.length)element('p').textContent='Cuando recibas una solicitud aparecerá acá.';
    messages.slice(0,5).forEach(m=>element('article').append(action('#'+m.id.slice(0,8).toUpperCase()+' · '+m.info.name+' · '+(m.info.service||m.info.type)+' · '+m.status,()=>{selectedTicket=m.id;filter=searchTerm='';show(1)})));
  }else if(tab===1)inbox();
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
