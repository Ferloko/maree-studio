import {api,esc,formatDate} from './maree-data.js';
const $=q=>document.querySelector(q);
const notice=$('#notice');
function submit(form,save){
  form.onsubmit=async e=>{
    e.preventDefault();
    const output=form.querySelector('output');
    form.inert=true;output.textContent='Guardando…';
    try{await save(Object.fromEntries(new FormData(form)));output.textContent='Cambios guardados.'}
    catch(error){output.textContent=error.message}
    finally{form.inert=false}
  };
}
async function profile(account){
  if(!account.signed){location.replace('index.html?cuenta=1');return}
  const form=$('#details'),person=account.profile||{};
  const title=person.name||'Astrid';
  $('h1').textContent=title;
  $('#portrait').textContent=title[0].toUpperCase();
  const preview=src=>{const img=new Image();img.alt='';img.src=src;$('#portrait').replaceChildren(img)};
  if(person.avatar)preview('api/avatar?v='+person.avatar);
  const remove=$('#remove');
  remove.hidden=!person.avatar;
  remove.onclick=async()=>{
    if(!confirm('¿Quitar tu foto de perfil?'))return;
    try{await api('avatar',{},'DELETE');location.reload()}catch(e){notice.textContent=e.message}
  };
  const fields=form.elements;
  fields.name.value=person.name||'';
  fields.phone.value=person.phone||'';
  fields.email.value=account.email;
  fields.photo.onchange=()=>{if(fields.photo.files.length)preview(URL.createObjectURL(fields.photo.files[0]))};
  submit(form,async({name,phone,photo})=>{
    if(!name.trim()||!phone.trim())throw Error('Completá tu nombre y teléfono.');
    if(photo.size)await api('avatar',photo);
    await api('profile',{name,phone});
    $('h1').textContent=name.trim();
    if(photo.size){remove.hidden=false;fields.photo.value=''}
  });
  submit($('#password'),async({password,next,repeat})=>{
    if(next!==repeat)throw Error('Las contraseñas no coinciden.');
    await api('password',{login:account.admin?'4strid':account.email,password,next});
    $('#password').reset();
  });
  $('#exit').onclick=async()=>{
    try{await api('logout',{});location.replace('index.html')}catch(e){notice.textContent=e.message}
  };
  $('#profile').hidden=false;
  if(account.admin){
    $('#tickets').innerHTML='<a class="row" href="admin.html#tickets">Gestionar tickets y archivo ↗</a><a class="row" href="admin.html">Abrir el estudio ↗</a>';
  }else{
    const rows=person.name?await api('mine'):[];
    $('#tickets').innerHTML=rows.map(t=>'<a class="row" href="ticket.html?id='+encodeURIComponent(t.id)+'"><div><small>'+esc(t.status)+' · '+formatDate(t.updated||t.created)+'</small>'+esc(t.service||t.type)+'</div>↗</a>').join('')||'No tenés asesorías abiertas.';
  }
}
async function reviews(account){
  const form=$('#review'),login=$('#login');
  login.hidden=!!account.profile;form.hidden=!account.profile;
  if(account.signed){login.href='perfil.html#datos';login.textContent='Completar mi perfil'}
  async function render(){
    const rows=await api('reviews');
    const list=$('#comments');list.replaceChildren();
    if(!rows.length)list.textContent='Todavía no hay reseñas. ¿Cómo fue trabajar con Astrid?';
    form.reset();form.querySelector('button').textContent='Publicar reseña';
    for(const r of rows){
      const card=document.createElement('article');
      card.innerHTML='<span aria-label="'+r.rating+' de 5">'+'★'.repeat(r.rating)+'</span><p>'+esc(r.body)+'</p><strong>'+esc(r.name)+'</strong><time>'+formatDate(r.created)+'</time>';
      if(r.mine){
        form.elements.rating.value=r.rating;form.elements.body.value=r.body;
        form.querySelector('button').textContent='Actualizar reseña';
      }
      if(r.mine||account.admin){
        const del=document.createElement('button');del.textContent='Eliminar reseña';
        del.onclick=async()=>{
          if(!confirm('¿Eliminar esta reseña?'))return;
          try{await api('reviews',{id:r.id},'DELETE');await render()}catch(e){notice.textContent=e.message}
        };
        card.append(del);
      }
      list.append(card);
    }
    $('#reviews').hidden=false;
  }
  submit(form,async({rating,body})=>{await api('reviews',{rating:Number(rating),body});await render()});
  await render();
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
try{
  const account=await api('account');
  notice.textContent='';
  await ($('#profile')?profile(account):reviews(account));
}catch(error){notice.textContent=error.message}
