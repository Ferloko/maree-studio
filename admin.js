import {defaults,esc,api,formatDate,stages} from './maree-data.js';
const $=q=>document.querySelector(q);
const panel=$('#panel'),save=$('#save'),picker=$('dialog');
const tabs=['Resumen','Consultas','Proyectos','Diario','Portada y contacto','Historial','Paletas','Consejos','Servicios'];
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
    content=data.content||structuredClone(defaults);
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
        notify('Llegó una nueva consulta. Abrí Consultas para verla.');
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
  for(const src of [...media,...['salon','costa','dormitorio','cocina','terraza','estudio','astrid'].map(n=>'assets/'+n+'.webp')]){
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
function inbox(){
  const tools=element('div','tools');
  const sel=element('select','',tools);sel.setAttribute('aria-label','Filtrar por estado');
  sel.add(new Option('Todas las consultas',''));stages.forEach(s=>sel.add(new Option(s,s)));sel.value=filter;
  sel.onchange=()=>{filter=sel.value;show(1)};
  tools.append(action('Actualizar',async()=>{messages=await api('inquiries');show(1)}));
  const list=messages.filter(m=>!filter||filter===m.status);
  if(!list.length)element('p').textContent='Todavía no hay consultas en esta vista.';
  list.forEach(m=>{
    const info=m.info,card=element('article');
    element('small','',card).textContent=formatDate(m.created)+' · '+m.status;
    element('h3','',card).textContent=info.name;
    element('p','',card).textContent=[info.service,info.phone,info.email,info.type,info.location,info.style,info.budget?'$ '+info.budget+' IC':''].filter(Boolean).join(' · ')+'\n\n'+info.message;
    const photos=element('div','media',card);
    for(const id of info.photos){
      const a=element('a','',photos);a.href='api/media/'+id;a.target='_blank';a.rel='noopener';
      const img=element('img','',a);img.src=a.href;img.alt='Ver referencia';
    }
    const state=element('select','',card);state.setAttribute('aria-label','Estado');
    stages.forEach(s=>state.add(new Option(s,s)));state.value=m.status;
    const label=element('label','',card);label.textContent='Presupuesto y notas privadas';
    const quote=element('textarea','',label);quote.value=m.quote;quote.maxLength=2000;
    const actions=element('div','tools',card);
    actions.append(action('Guardar consulta',async()=>{
      const next={id:m.id,status:state.value,quote:quote.value};
      await api('inquiries',next,'PATCH');Object.assign(m,next);notify('Consulta actualizada.');show(1);
    }));
    if(info.email){
      const a=element('a','text',actions);a.href='mailto:'+info.email;a.textContent='Responder por correo';
    }
  });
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
      if((v.cover&&!/^(assets\/[a-z]+\.webp|api\/media\/[0-9a-f-]{36})$/.test(v.cover))||!Array.isArray(v.projects)||!Array.isArray(v.posts)||![...v.projects,...v.posts].every(p=>Array.isArray(p.images)&&p.images.every(x=>/^(assets\/[a-z]+\.webp|api\/media\/[0-9a-f-]{36})$/.test(x)))||!(/^(assets\/[a-z]+\.webp|api\/media\/[0-9a-f-]{36})$/.test(v.heroImage)))throw Error();
      if(v.paletteImage&&!/^(assets\/[a-z]+\.webp|api\/media\/[0-9a-f-]{36})$/.test(v.paletteImage))throw Error();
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
  for(const k of ['palettes','tips','services','paletteImage'])content[k]??=structuredClone(defaults[k]);
  tab=index;panel.replaceChildren();$('#tabs').replaceChildren();
  tabs.forEach((name,i)=>{
    const b=action(name,async()=>{if(i===1)messages=await api('inquiries');show(i)});
    b.setAttribute('aria-pressed',String(i===tab));$('#tabs').append(b);
  });
  if(tab===0){
    const stats=element('div','stats');
    for(const [name,n,to] of [['Pendientes',messages.filter(m=>m.status===stages[0]).length,1],['Consultas',messages.length,1],['Proyectos',content.projects.length,2],['Entradas',content.posts.length,3]]){
      const b=action(name,()=>{filter=name==='Pendientes'?stages[0]:'';show(to)});
      b.innerHTML='<b>'+n+'</b>'+esc(name);stats.append(b);
    }
    element('h2').textContent='Últimas consultas';
    if(!messages.length)element('p').textContent='Cuando recibas una solicitud aparecerá acá.';
    messages.slice(0,5).forEach(m=>element('article').textContent=m.info.name+' · '+(m.info.service||m.info.type)+' · '+m.status);
  }else if(tab===1)inbox();
  else if(tab===2||tab===3)editor(tab===3);
  else if(tab===4){
    const card=element('article'),fields=element('div','fields',card);
    for(const args of [['brand','Nombre del estudio'],['tagline','Título de inicio'],['intro','Introducción','area'],['aboutTitle','Título de presentación'],['aboutText','Sobre Astrid','area'],['email','Correo','email'],['facebook','Facebrowser','url']])field(fields,content,...args);
    element('h3','',card).textContent='Foto de portada';gallery(card,content,'cover');
    element('h3','',card).textContent='Retrato del estudio';gallery(card,content,'heroImage');
  }else if(tab===5)history();
  else collections(['palettes','tips','services'][tab-6]);
}
init();
