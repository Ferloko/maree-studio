import * as data from './maree-data.js';
const {api,stages,formatDate}=data;
const $=id=>document.getElementById(id);
const id=new URLSearchParams(location.search).get('id')||'';
const valid=value=>typeof value==='string'&&/^[a-f0-9-]{36}$/.test(value);
const path='tickets/'+id;
const urlFor=id=>'/ticket?id='+encodeURIComponent(id);
const login='/?cuenta=1&ticket='+encodeURIComponent(id);
const media=new Map(),queue=[];
let ticket,lastMessage=0,lastEvent=0,refreshing,activePhoto=0,busy=false,stopped=false;
let savedStatus,savedNotes;
function node(parent,tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!=null)el.textContent=text;
  parent.append(el);
  return el;
}
function warn(text){$('notice').textContent=text}
function failure(message,signIn=false){
  stopped=true;
  for(const photo of media.values())if(photo.url)URL.revokeObjectURL(photo.url);
  $('flow').replaceChildren();$('album').replaceChildren();
  $('workspace').hidden=true;$('siblings').hidden=true;
  if($('photo-viewer').open)$('photo-viewer').close();
  $('waiting').hidden=false;$('waiting').textContent=message;
  node($('waiting'),'a','',signIn?'Iniciar sesión':'Volver a mi cuenta').href=signIn?login:'/perfil';
}
function timestamp(date){
  return new Date(date).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
}
function status(value){
  $('badge').textContent=value;
  $('badge').dataset.state=value;
}
function build(t){
  ticket=t;
  $('waiting').hidden=true;$('workspace').hidden=false;
  const info=t.info;
  $('number').textContent='#'+id.slice(0,8).toUpperCase();
  $('service').textContent=info.service||info.type||'Asesoría';
  document.title=$('service').textContent+' · '+$('number').textContent+' | Mareé';
  $('properties').open=matchMedia('(min-width:741px)').matches;
  for(const [label,value] of [['Cliente',info.name],['Fecha',formatDate(t.created)],['Espacio',info.type],['Ubicación',info.location],['Estilo',info.style],['Presupuesto',info.budget&&'$ '+info.budget+' IC'],['Teléfono IC',info.phone],['Sanmail',info.email]]){
    if(!value)continue;
    node($('metadata'),'dt','',label);
    const dd=node($('metadata'),'dd');
    if(label==='Sanmail'&&t.admin)node(dd,'a','',value).href='mailto:'+value;
    else dd.textContent=value;
  }
  if(t.admin){
    $('back').href='/admin#tickets';$('back').querySelector('span').textContent='Tickets';
    $('management').hidden=false;
    for(const stage of stages)$('status').add(new Option(stage,stage));
    $('draft').placeholder=info.internal?'Escribí una nota interna…':'Escribí un mensaje para '+info.name+'…';
    if(info.internal)node($('metadata'),'dt','','Solo visible para el estudio');
    let order;
    try{order=JSON.parse(sessionStorage.getItem('maree-ticket-order'))}catch{}
    if(Array.isArray(order)&&order.includes(id)){
      for(const offset of [-1,1]){
        const other=order[order.indexOf(id)+offset];
        if(!valid(other))continue;
        $('siblings').hidden=false;
        const link=node($('siblings'),'a','',offset<0?'‹':'›');
        link.href=urlFor(other);link.setAttribute('aria-label',offset<0?'Ticket anterior':'Ticket siguiente');
      }
    }
  }
  entry({author:info.internal?'studio':'client',body:info.message,photos:info.photos,created:t.created});
}
let replyTo=null;
const originals=new Map();
const quoteBar=document.createElement('div');
quoteBar.className='quote';quoteBar.hidden=true;$('composer').prepend(quoteBar);
function selectReply(key){
  replyTo=key;quoteBar.replaceChildren();quoteBar.hidden=!key;
  if(!key)return;
  node(quoteBar,'span','',originals.get(key).text);
  const cancel=node(quoteBar,'button','','×');cancel.type='button';
  cancel.setAttribute('aria-label','Cancelar respuesta');
  cancel.onclick=()=>selectReply(null);
  $('draft').focus();bottom();
}
const emojis=['❤️','😂','👍','😍','😮','🙏'];
let typingUntil=0,read=-1;
const confirmation=$('confirm-delete');
let pendingDelete=null;
function askDelete(id){
  pendingDelete=id;
  $('delete-error').textContent='';
  confirmation.showModal();
}
$('cancel-delete').onclick=()=>confirmation.close();
confirmation.oncancel=e=>{if($('delete-now').disabled)e.preventDefault()};
$('delete-now').onclick=async()=>{
  const id=pendingDelete;
  $('delete-now').disabled=$('cancel-delete').disabled=true;
  try{
    await api(path+'/messages',{id},'DELETE');
    markDeleted('message-'+id);
  }catch(e){$('delete-error').textContent=e.message}
  finally{$('delete-now').disabled=$('cancel-delete').disabled=false}
};
function markDeleted(key){
  const record=originals.get(key);
  if(!record||record.deleted)return;
  if(confirmation.open&&key==='message-'+pendingDelete)confirmation.close();
  record.deleted=true;
  record.text='Mensaje eliminado';
  if(replyTo===key)selectReply(null);
  for(const quote of $('flow').querySelectorAll('.quote')){
    if(quote.dataset.target===key)quote.textContent=record.text;
  }
  const main=record.el.lastElementChild,line=main.firstElementChild;
  const hasPhotos=!!main.querySelector('.gallery');
  line.querySelector('.tools')?.remove();
  main.replaceChildren(line);
  node(main,'small','erased',record.text);
  if(!hasPhotos)return;
  if(viewer.open)viewer.close();
  for(const [ref,photo] of media){
    photo.buttons=photo.buttons.filter(btn=>btn.isConnected);
    if(photo.buttons.length===1){
      photo.buttons[0].remove();
      if(photo.url)URL.revokeObjectURL(photo.url);
      media.delete(ref);
    }
  }
  let index=0;
  for(const photo of media.values()){
    photo.index=index++;
    for(const btn of photo.buttons){
      btn.setAttribute('aria-label','Ampliar foto '+index);
      if(btn.firstElementChild)btn.firstElementChild.alt='Foto '+index;
    }
  }
  $('count').textContent=media.size;
}
function controls(line,main,key,item){
  const options=node(line,'div','tools');
  function icon(name,shape){
    const el=node(options,'button');
    el.title=name;el.setAttribute('aria-label',name);
    el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true">'+shape+'</svg>';
    return el;
  }
  icon('Responder','<path d="M10 5 3 11l7 6v-4q7 0 11 6 0-10-11-10z"/>').onclick=()=>selectReply(key);
  const smile=icon('Reaccionar','<circle cx="12" cy="12" r="9"/><path d="M9 9v1m6-1v1m-7 4q4 5 8 0"/>');
  const picker=node(main,'div','reactions');picker.hidden=true;
  smile.onclick=()=>{
    for(const other of document.querySelectorAll('.reactions'))if(other!==picker)other.hidden=true;
    picker.hidden=!picker.hidden;
    if(!picker.hidden)picker.scrollIntoView({block:'nearest'});
  };
  const record=originals.get(key);
  record.badges=node(main,'div','marks');
  record.mine=item.author===(ticket.admin?'studio':'client');
  if(record.mine&&item.id&&!item.event){
    const remove=icon('Eliminar mensaje','<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>');
    remove.className='delete-message';
    remove.onclick=()=>askDelete(item.id);
  }
  if(record.mine&&!item.event&&!ticket.info.internal){
    record.receipt=node(main,'small','receipt','✓ Enviado');record.num=item.id||0;
  }
  record.react=async emoji=>{
    picker.hidden=true;
    try{
      await api(path+'/react',{target:key,emoji:record.emoji===emoji?'':emoji});
      if(refreshing)await refreshing;
      await refresh();
    }catch(e){warn(e.message)}
  };
  for(const emoji of emojis)node(picker,'button','',emoji).onclick=()=>record.react(emoji);
}
function sync(t){
  const peer=$('peer'),p=t.presence;
  if(!t.info.internal){
    peer.hidden=false;
    peer.querySelector('strong').textContent=t.admin?t.info.name:'Astrid';
    const age=p?Date.parse(t.now)-Date.parse(p.seen):Infinity;
    const online=age<11000,away=!online&&age<300000;
    peer.classList.toggle('online',online);
    peer.classList.toggle('away',away);
    peer.querySelector('.activity').textContent=online?'En línea':away?'Ausente':p?'Última vez · '+timestamp(p.seen):'Sin conexión';
    const typing=$('typing');
    if(typing!==$('flow').lastElementChild)$('flow').append(typing);
    typing.hidden=!(age<5000&&p?.typing);
    if(!typing.hidden&&!typing.firstElementChild.textContent)
      typing.firstElementChild.textContent=peer.querySelector('strong').textContent+' está escribiendo';
  }
  for(const id of t.deleted||[])markDeleted('message-'+id);
  const marks=new Map();
  for(const r of t.reactions){
    if(!marks.has(r.target))marks.set(r.target,[]);
    marks.get(r.target).push(r);
  }
  for(const [key,record] of originals){
    if(record.deleted)continue;
    if(record.receipt&&p&&p.receipt>=record.num&&!record.receipt.classList.contains('seen')){
      record.receipt.classList.add('seen');record.receipt.textContent='✓✓ Leído';
    }
    const values=marks.get(key)||[],signature=JSON.stringify(values);
    if(record.previous===signature)continue;
    record.previous=signature;record.badges.replaceChildren();record.emoji='';
    for(const r of values){
      const mine=(r.author==='studio')===t.admin;
      const btn=node(record.badges,'button',mine?'selected':'',r.emoji);
      btn.title=mine?'Quitar mi reacción':r.author==='studio'?'Astrid':t.info.name;
      if(mine)record.emoji=r.emoji;
      btn.onclick=()=>record.react(r.emoji);
    }
  }
}
function entry(item){
  const studio=item.author==='studio';
  const name=studio?'Astrid · Mareé Studio':ticket.info.name;
  const el=node($('flow'),'article','entry '+item.author);
  const avatar=node(el,'span','avatar');
  avatar.setAttribute('aria-hidden','true');
  if(studio===ticket.admin)el.classList.add('mine');
  const face=ticket.avatars[item.author];
  if(face)node(avatar,'img','portrait').src='api/'+path+'/portrait/'+face;
  else if(studio)node(avatar,'img').src='assets/concha.svg';
  else avatar.textContent=name.split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase();
  const main=node(el,'div'),line=node(main,'div','byline');
  node(line,'strong','',name);
  node(line,'time','',timestamp(item.created)).dateTime=item.created;
  const key=item.id?(item.event?'event-':'message-')+item.id:'request';
  originals.set(key,{el,text:name+' · '+(item.body||'Fotografía').slice(0,120)});

  if(item.id&&!item.event&&!item.body&&!item.photos.length)return markDeleted(key);
  if(item.replyTo){
    const quote=node(main,'button','quote',originals.get(item.replyTo)?.text||'Ver mensaje original');
    quote.dataset.target=item.replyTo;
    quote.onclick=()=>{
      const ref=originals.get(item.replyTo);
      if(ref){ref.el.scrollIntoView({block:'center'});ref.el.animate([{background:'#e3ebdf'},{background:'transparent'}],1200)}
    };
  }
  if(item.body)node(main,'p','',item.body);
  if(item.photos?.length){
    const grid=node(main,'div','gallery');
    for(const ref of item.photos){
      if(!media.has(ref)){
        media.set(ref,{index:media.size,buttons:[]});
        tile($('album'),ref);
        loadPhoto(ref);
      }
      tile(grid,ref);
    }
    $('count').textContent=media.size;
  }
  controls(line,main,key,item);
}
function tile(grid,ref){
  const photo=media.get(ref),button=node(grid,'button','photo');
  button.type='button';button.setAttribute('aria-label','Ampliar foto '+(photo.index+1));
  photo.buttons.push(button);
  button.onclick=()=>photo.url?view(photo.index):loadPhoto(ref);
  if(photo.url)paint(button,photo);
}
function paint(button,photo){
  button.replaceChildren();
  const img=node(button,'img');
  img.alt='Foto '+(photo.index+1);img.src=photo.url;
}
async function loadPhoto(ref){
  const photo=media.get(ref);
  if(photo.loading)return;
  photo.loading=true;
  try{
    const result=await fetch('api/'+path+'/photos/'+ref,{cache:'no-store'});
    if(!result.ok||!result.headers.get('content-type')?.startsWith('image/'))throw Error();
    const blob=await result.blob();
    if(media.get(ref)!==photo)return;
    photo.url=URL.createObjectURL(blob);photo.ext=blob.type.split('/')[1];
    for(const button of photo.buttons)paint(button,photo);
    if(viewer.open&&$('strip').children[photo.index])paint($('strip').children[photo.index],photo);
  }catch{
    for(const button of photo.buttons)button.textContent='Reintentar';
  }finally{photo.loading=false;if(media.has(ref)&&viewer.open&&photo.index===activePhoto)view(activePhoto)}
}
const viewer=$('photo-viewer'),stage=$('stage'),picture=stage.querySelector('img');
let zoomed=false,gesture=null;
function zoom(on){
  zoomed=on;
  stage.classList.toggle('zoomed',on);
  $('zoom').setAttribute('aria-pressed',String(on));
  $('zoom').setAttribute('aria-label',on?'Reducir foto':'Ampliar foto');
  stage.scrollTo((stage.scrollWidth-stage.clientWidth)/2,(stage.scrollHeight-stage.clientHeight)/2);
}
function view(index){
  const photos=[...media.values()];
  activePhoto=(index+photos.length)%photos.length;
  const photo=photos[activePhoto];
  if(!viewer.open)viewer.showModal();
  zoom(false);
  picture.hidden=!photo.url;
  if(photo.url)picture.src=photo.url;
  $('position').textContent='Foto '+(activePhoto+1)+' de '+photos.length+(photo.url?'':photo.loading?' · Cargando…':' · No disponible');
  $('zoom').hidden=$('download').hidden=!photo.url;
  if(photo.url){
    $('download').href=photo.url;
    $('download').download='Maree-'+id.slice(0,8)+'-'+(activePhoto+1)+'.'+photo.ext;
  }
  viewer.querySelector('.film').hidden=photos.length<2;
  const strip=$('strip');
  for(const p of photos){
    let btn=strip.children[p.index];
    if(!btn){
      btn=node(strip,'button','thumb');
      btn.setAttribute('aria-label','Ver foto '+(p.index+1));
      btn.onclick=()=>view(p.index);
    }
    if(p.url&&!btn.firstChild)paint(btn,p);
    btn.setAttribute('aria-current',String(p===photo));
  }
  const current=strip.children[activePhoto];
  strip.scrollLeft=current.offsetLeft-(strip.clientWidth-current.offsetWidth)/2;
}
$('prev').onclick=()=>view(activePhoto-1);
$('next').onclick=()=>view(activePhoto+1);
$('close').onclick=()=>viewer.close();
$('zoom').onclick=()=>zoom(!zoomed);
viewer.onkeydown=e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();
    view(activePhoto+(e.key==='ArrowLeft'?-1:1));
  }
};
stage.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||picture.hidden)return;
  stage.setPointerCapture(e.pointerId);
  gesture={x:e.clientX,y:e.clientY,left:stage.scrollLeft,top:stage.scrollTop};
};
stage.onpointermove=e=>{
  if(gesture&&zoomed&&e.isPrimary)stage.scrollTo(gesture.left+gesture.x-e.clientX,gesture.top+gesture.y-e.clientY);
};
stage.onpointercancel=()=>gesture=null;
stage.onpointerup=e=>{
  if(!gesture||!e.isPrimary)return;
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  gesture=null;
  if(Math.hypot(dx,dy)<7)zoom(!zoomed);
  else if(!zoomed&&Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)&&media.size>1)view(activePhoto+(dx<0?1:-1));
};
viewer.onclose=()=>{gesture=null;$('strip').replaceChildren();picture.removeAttribute('src')};
function switchView(photos){
  $('chat').setAttribute('aria-pressed',String(!photos));
  $('photos').setAttribute('aria-pressed',String(photos));
  $('album').hidden=!photos;$('flow').hidden=$('composer').hidden=photos;
}
$('photos').onclick=()=>switchView(true);
$('chat').onclick=()=>switchView(false);
function bottom(){
  $('flow').scrollTop=$('flow').scrollHeight;
  $('unread').hidden=true;
}
$('unread').onclick=()=>{switchView(false);bottom()};
function atEnd(){
  const log=$('flow');
  return !log.hidden&&log.scrollHeight-log.scrollTop-log.clientHeight<65;
}
$('flow').onscroll=()=>{if(atEnd())$('unread').hidden=true};
function appendUpdates(t){
  const first=!ticket;
  const follow=first||atEnd();
  if(first)build(t);
  if(t.admin!==ticket.admin){location.reload();return}
  status(t.status);
  if(t.admin&&(first||!modified())){
    $('status').value=savedStatus=t.status;
    $('notes').value=savedNotes=t.quote;
  }
  const combined=[...t.messages,...t.events.map(e=>({...e,author:'studio',event:true}))];
  combined.sort((a,b)=>a.created.localeCompare(b.created));
  for(const item of combined){
    if(item.event){
      lastEvent=Math.max(lastEvent,item.id);
      if(item.body.startsWith('Estado · ')){
        const [state,...text]=item.body.split('\n');
        node($('flow'),'div','update',state+'  ·  '+timestamp(item.created));
        if(!text.length)continue;
        item.body=text.join('\n');
      }
    }else lastMessage=Math.max(lastMessage,item.id);
    entry(item);
  }
  sync(t);
  if(follow)bottom();
  else if(combined.length)$('unread').hidden=false;
}
// Keep fetching messages when idle, without refreshing the last-active timestamp.
let lastActivity=Date.now();
function activity(){
  const idle=Date.now()-lastActivity>=30000;
  lastActivity=Date.now();
  if(idle&&!document.hidden)refresh();
}
for(const event of ['keydown','pointerdown','pointermove','wheel','touchmove','input','focus'])
  window.addEventListener(event,activity,{passive:true});
async function refresh(){
  if(stopped)return;
  if(refreshing)return refreshing;
  $('reload').disabled=true;
  refreshing=(async()=>{
    try{
      const active=!document.hidden&&document.hasFocus();
      if(ticket&&active&&atEnd())read=lastMessage;
      const pulse=active&&Date.now()-lastActivity<30000&&!ticket?.info.internal;
      const t=await api(path+(pulse?'/pulse':'')+'?after='+lastMessage+'&event='+lastEvent,pulse?{receipt:read,typing:Date.now()<typingUntil}:undefined);
      appendUpdates(t);
      if($('notice').dataset.offline){delete $('notice').dataset.offline;warn('')}
    }catch(err){
      const signIn=err.message.includes('Iniciá sesión');
      if(!ticket||signIn||err.message==='Asesoría no disponible.')failure(err.message,signIn);
      else{$('notice').dataset.offline='yes';warn('No se pudo actualizar. Volveremos a intentar.')}
    }finally{$('reload').disabled=false;refreshing=null}
  })();
  return refreshing;
}
$('reload').onclick=refresh;
document.addEventListener('visibilitychange',()=>{if(!document.hidden){activity();refresh()}});
setInterval(()=>{if(!document.hidden&&!stopped)refresh()},3000);
window.addEventListener('focus',refresh);
window.addEventListener('pageshow',e=>{if(e.persisted)refresh()});
function modified(){
  return ticket?.admin&&($('status').value!==savedStatus||$('notes').value!==savedNotes);
}
$('management').onsubmit=async e=>{
  e.preventDefault();
  const form=e.currentTarget,output=form.querySelector('output');
  if(refreshing)await refreshing;
  if(stopped)return;
  form.inert=true;output.textContent='Guardando…';
  try{
    const change={id,status:$('status').value,quote:$('notes').value,before:savedStatus,previousQuote:savedNotes};
    await api('inquiries',change,'PATCH');
    savedStatus=change.status;savedNotes=change.quote;status(savedStatus);
    output.textContent='Cambios guardados.';
    await refresh();
  }catch(err){output.textContent=err.message}
  finally{form.inert=false}
};
function updateSend(){
  $('send').disabled=busy||(!queue.length&&!$('draft').value.trim());
}
function previews(){
  $('queue').replaceChildren();
  queue.forEach((item,i)=>{
    const div=node($('queue'),'div'),img=node(div,'img');
    img.src=item.url;img.alt=item.file.name;
    const remove=node(div,'button','','×');
    remove.type='button';remove.setAttribute('aria-label','Quitar foto '+(i+1));
    remove.onclick=()=>{URL.revokeObjectURL(item.url);queue.splice(i,1);previews();warn('')};
  });
  updateSend();
}
$('attach').onclick=()=>$('files').click();
$('files').onchange=()=>{
  const files=Array.from($('files').files);
  $('files').value='';
  warn('');
  if(files.length+queue.length>6)return warn('Elegí hasta seis fotos por mensaje.');
  if(files.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>26214400))
    return warn('Elegí fotos JPG, PNG o WebP de hasta 25 MB cada una.');
  for(const file of files)queue.push({file,url:URL.createObjectURL(file)});
  previews();
};
$('draft').oninput=()=>{
  updateSend();
  const wasTyping=Date.now()<typingUntil;
  typingUntil=$('draft').value.trim()?Date.now()+4000:0;
  if(wasTyping!==(typingUntil>0))refresh();
};
$('draft').onkeydown=e=>{
  if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!e.repeat){e.preventDefault();$('composer').requestSubmit()}
};
$('composer').onsubmit=async e=>{
  e.preventDefault();
  if(busy||$('send').disabled)return;
  typingUntil=0;busy=true;$('composer').inert=true;updateSend();
  try{
    let index=0;
    for(const item of queue){
      warn('Subiendo foto '+(++index)+' de '+queue.length+'…');
      if(!item.ref)item.ref=(await api(path+'/photos',item.file)).id;
    }
    warn('Enviando…');
    await api(path+'/messages',{body:$('draft').value.trim(),photos:queue.map(item=>item.ref),replyTo});
    selectReply(null);
    queue.forEach(item=>URL.revokeObjectURL(item.url));queue.length=0;
    $('draft').value='';previews();warn('');
    if(refreshing)await refreshing;
    await refresh();bottom();
  }catch(err){warn(err.message)}
  finally{busy=false;$('composer').inert=false;updateSend();$("draft").focus()}
};
window.addEventListener('beforeunload',e=>{
  if(modified()||busy||queue.length||$('draft').value.trim()){e.preventDefault();e.returnValue=true}
});
if(valid(id))refresh();else failure('El enlace de esta asesoría está incompleto.');
