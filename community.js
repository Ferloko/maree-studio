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
  if(!account.signed){location.replace('/?cuenta=1');return}
  const form=$('#details'),person=account.profile||{};
  const fields=form.elements,remove=$('#remove'),undo=$('#undo'),status=form.querySelector('output');
  let stored=person.avatar?'api/avatar?v='+person.avatar:'',pending='',deleting=false;
  function portrait(el,src,name){
    el.textContent=(name||'Astrid').trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase();
    if(src){
      const img=new Image();img.alt='';img.src=src;el.replaceChildren(img);
    }
  }
  function changed(){
    status.textContent='';
    undo.hidden=!(pending||deleting||fields.name.value!==(person.name||'')||fields.phone.value!==(person.phone||''));
  }
  function draw(){
    const src=deleting?'':pending||stored;
    portrait($('#photo-sample'),src,person.name);
    $('#upload-label').textContent=src?'Cambiar foto':'Subir foto';
    remove.hidden=!src;
    changed();
  }
  function resetPhoto(){
    if(pending)URL.revokeObjectURL(pending);
    pending='';deleting=false;fields.photo.value='';
  }
  function restore(){
    resetPhoto();
    fields.name.value=person.name||'';
    fields.phone.value=person.phone||'';
    fields.email.value=account.email;
    $('h1').textContent=person.name||'Astrid';
    portrait($('#portrait'),stored,person.name);
    draw();undo.hidden=true;
  }
  restore();
  undo.onclick=restore;
  remove.onclick=()=>{resetPhoto();deleting=!!stored;draw()};
  fields.name.oninput=fields.phone.oninput=changed;
  fields.photo.onchange=()=>{
    const file=fields.photo.files[0];
    if(!file)return;
    if(pending)URL.revokeObjectURL(pending);
    pending='';deleting=false;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>26214400||!file.size){
      resetPhoto();draw();status.textContent='Elegí una imagen JPG, PNG o WebP de hasta 25 MB.';return;
    }
    pending=URL.createObjectURL(file);draw();
  };
  submit(form,async({name,phone,photo})=>{
    name=name.trim();phone=phone.trim();
    if(!name||!phone)throw Error('Completá tu nombre y teléfono.');
    if(name!==person.name||phone!==person.phone){
      await api('profile',{name,phone});
      person.name=name;person.phone=phone;$('h1').textContent=name;
    }
    if(deleting){await api('avatar',{},'DELETE');stored=''}
    else if(photo.size)stored='api/avatar?v='+(await api('avatar',photo)).id;
    restore();
  });
  submit($('#password'),async({password,next,repeat})=>{
    if(next!==repeat)throw Error('Las contraseñas no coinciden.');
    await api('password',{login:account.admin?'4strid':account.email,password,next});
    $('#password').reset();
  });
  $('#exit').onclick=async()=>{
    try{await api('logout',{});location.replace('/')}catch(e){notice.textContent=e.message}
  };
  $('#profile').hidden=false;
  if(account.admin){
    $('#tickets').innerHTML='<a class="row" href="/admin#tickets">Gestionar tickets y archivo ↗</a><a class="row" href="/admin">Abrir el estudio ↗</a>';
  }else{
    const rows=person.name?await api('mine'):[];
    $('#total').textContent=rows.length;
    $('#total').hidden=false;
    $('#tickets').innerHTML=rows.map(t=>`
      <a class="case" href="/ticket?id=${encodeURIComponent(t.id)}">
        <span class="case-meta"><span class="ticket-badge" data-state="${esc(t.status)}">${esc(t.status)}</span>
          <small>#${esc(t.id.slice(0,8).toUpperCase())}</small></span>
        <strong>${esc(t.service||t.type||'Asesoría')}</strong>
        ${t.message?'<span class="excerpt">'+esc(t.message)+'</span>':''}
        <small class="case-date">${t.updated?'Último mensaje':'Solicitud'} · ${formatDate(t.updated||t.created)}</small>
        <span class="open-case"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></span>
      </a>`).join('')||'<div class="empty-cases">No tenés asesorías abiertas.</div>';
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
    login.href='/perfil#datos';login.textContent='Completar mi perfil';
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
