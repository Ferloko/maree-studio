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
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
try{
  const account=await api('account');
  notice.textContent='';
  await ($('#profile')?profile(account):reviews(account));
}catch(error){notice.textContent=error.message}
async function reviews(account){
  const form=$('#review'),login=$('#login'),order=$('#order'),submitButton=form.querySelector('button');
  const canPost=!!account.profile;
  login.hidden=canPost;
  $('#story').hidden=submitButton.hidden=!canPost;
  if(account.signed){
    $('#account-link').textContent='Mis tickets';
    login.href='perfil.html#datos';login.textContent='Completar mi perfil';
  }
  const star='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2 15 8.6 22 9.4 16.8 14.3 18.1 21.5 12 18 5.9 21.5 7.2 14.3 2 9.4 9 8.6Z"/></svg>';
  const labels=['','Muy mala','Mala','Regular','Buena','Excelente'];
  const ratings=$('.rating');
  const selection=()=>Number(form.elements.rating.value);
  function paint(n){
    for(const el of ratings.children)el.classList.toggle('lit',Number(el.control.value)<=n);
    $('#score').textContent=labels[n];
  }
  for(let n=1;n<=5;n++){
    const label=document.createElement('label');
    label.innerHTML='<input type="radio" name="rating" value="'+n+'" aria-label="'+n+' de 5 · '+labels[n]+'" required>'+star;
    ratings.append(label);
    label.onpointerenter=()=>paint(n);
    label.control.onchange=()=>{
      paint(n);
      if(!canPost)try{sessionStorage.setItem('review-rating',String(n))}catch{}
    };
  }
  ratings.onpointerleave=()=>paint(selection());
  const counter=()=>$('#story small').textContent=form.elements.body.value.length+' / 800';
  form.elements.body.oninput=counter;
  function stars(n){
    const icons=Array.from({length:5},(_,i)=>{
      const fraction=Math.max(0,Math.min(1,n-i));
      if(fraction===1)return '<i class="lit">'+star+'</i>';
      const partial=fraction?'<span class="part lit" style="width:'+Math.round(fraction*100)+'%">'+star+'</span>':'';
      return '<i>'+star+partial+'</i>';
    });
    return '<span class="review-stars" role="img" aria-label="'+n+' de 5">'+icons.join('')+'</span>';
  }
  let rows=[];
  function draw(){
    const list=$('#comments');list.replaceChildren();
    if(!rows.length){
      list.innerHTML='<div class="first-review"><img src="assets/concha.svg" alt=""><h3>La primera historia puede ser la tuya</h3><p>Si ya trabajaste con el estudio, contanos qué detalle de tu espacio disfrutás más.</p></div>';
      return;
    }
    const sorted=rows.slice();
    if(order.value!=='latest')sorted.sort((a,b)=>(a.rating-b.rating)*(order.value==='low'?1:-1));
    for(const r of sorted){
      const card=document.createElement('article');
      card.innerHTML='<div class="review-by"><b aria-hidden="true">'+esc(Array.from(r.name)[0]?.toUpperCase())+'</b><div><strong>'+esc(r.name)+(r.mine?' · Vos':'')+'</strong><time>'+formatDate(r.created)+'</time></div>'+stars(r.rating)+'</div><p>'+esc(r.body)+'</p>';
      if(r.mine){
        const edit=document.createElement('button');edit.textContent='Editar';
        edit.onclick=()=>{form.elements.body.focus();$('#share').scrollIntoView({block:'center'})};
        card.append(edit);
      }
      if(r.mine||account.admin){
        const del=document.createElement('button');del.textContent='Eliminar';
        del.onclick=async()=>{
          if(!confirm('¿Eliminar esta reseña?'))return;
          try{await api('reviews',{id:r.id},'DELETE');form.querySelector('output').textContent='';await render()}catch(e){notice.textContent=e.message}
        };
        card.append(del);
      }
      list.append(card);
    }
  }
  async function render(){
    rows=await api('reviews');
    const mine=rows.find(r=>r.mine);
    form.reset();
    let pending=0;
    try{
      pending=Number(sessionStorage.getItem('review-rating'));
      if(canPost)sessionStorage.removeItem('review-rating');
    }catch{}
    form.elements.rating.value=String(mine?.rating||pending);
    form.elements.body.value=mine?.body||'';
    paint(selection());counter();
    $('#share h2').textContent=mine?'Editar tu reseña':'Tu experiencia';
    submitButton.textContent=mine?'Guardar cambios':'Publicar reseña';
    $('#share-link').textContent=mine?'Editar mi reseña ↓':'Escribir una reseña ↓';
    order.hidden=rows.length<2;
    $('#summary').hidden=!rows.length;
    if(rows.length){
      const mean=rows.reduce((sum,r)=>sum+r.rating,0)/rows.length;
      $('#summary').innerHTML='<strong>'+mean.toFixed(1).replace('.',',')+'</strong>'+stars(Number(mean.toFixed(1)))+'<small>'+rows.length+(rows.length===1?' reseña':' reseñas')+'</small>';
    }
    draw();
    $('#reviews').hidden=false;
  }
  order.onchange=draw;
  if(canPost)submit(form,async({rating,body})=>{await api('reviews',{rating:Number(rating),body});await render()});
  else form.onsubmit=e=>e.preventDefault();
  await render();
}
