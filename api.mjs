// Adapter boundary: auth is resolved by the host, never by the browser.
const stages=['Pendiente','En revisión','Aceptado','En desarrollo','Finalizado'];
const idPattern=/^[a-f0-9-]{36}$/;
const imagePattern=/^(?:assets\/[a-z]+\.webp|api\/media\/[a-f0-9-]{36})$/;
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
function check(condition,error='Revisá los datos del formulario.',status=400){
  if(!condition)throw Object.assign(new Error(error),{status});
}
function str(value,max,required=false){
  check(typeof value==='string'&&value.length<=max&&(!required||value.trim().length));
  return value.trim();
}
function email(value){
  const address=str(value,160);
  check(!address||/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(address),'Revisá el correo.');
  return address;
}
const linkedImages=new Set(["https://i.imgur.com/t2ch2Yz_d.webp?maxwidth=760&fidelity=grand", "https://i.imgur.com/XD9ZRMm_d.webp?maxwidth=760&fidelity=grand", "https://i.imgur.com/oyFQXk3_d.webp?maxwidth=760&fidelity=grand"]);
function image(value){check(typeof value==='string'&&(linkedImages.has(value)||imagePattern.test(value)),'Imagen no válida.');return value}
function validate(s){
  check(s&&Array.isArray(s.projects)&&Array.isArray(s.posts));
  function item(p,post){
    check(p&&Array.isArray(p.images)&&p.images.length<=30);
    const base={title:str(p.title,100,true),category:str(p.category,60),images:p.images.map(image)};
    if(!post)return {...base,description:str(p.description,140),detail:str(p.detail,8000)};
    check(Number.isFinite(Date.parse(p.date)),'Indicá una fecha válida.');
    return {...base,body:str(p.body,16000),published:p.published===true,date:new Date(p.date).toISOString()};
  }
  check(!s.facebook||/^https:\/\/face-es\.gta\.world\//.test(s.facebook),'Usá un enlace de Facebrowser.');
  const extra={};
  for(const k of ['serviceImage','popupImage'])if(s[k]!==undefined)extra[k]=image(s[k]);
  if(s.copy){
    check(Object.keys(s.copy).length<=100);
    extra.copy=Object.fromEntries(Object.entries(s.copy).map(([k,v])=>{
      check(/^[a-z][a-zA-Z]{0,39}$/.test(k));
      return [k,str(v,1000)];
    }));
  }
  if(s.theme){
    extra.theme={};
    for(const k of ['ink','accent','wash']){
      check(typeof s.theme[k]==='string'&&/^#[0-9a-f]{6}$/i.test(s.theme[k]),'Revisá los colores de la web.');
      extra.theme[k]=s.theme[k];
    }
  }
  if(s.blocks!==undefined){
    check(Array.isArray(s.blocks)&&s.blocks.length<=60);
    extra.blocks=s.blocks.map(b=>{
      check(b&&['index','proyectos','estudio','diario','servicios','contacto','proyecto'].includes(b.page));
      return {page:b.page,title:str(b.title,150,true),body:str(b.body,5000),image:b.image?image(b.image):''};
    });
  }
  if(s.paletteImage!==undefined)extra.paletteImage=image(s.paletteImage);
  for(const key of ['palettes','tips','services']){
    if(s[key]===undefined)continue;
    check(Array.isArray(s[key])&&s[key].length<=40,'Cada sección admite hasta 40 entradas.');
    const used=new Set();
    extra[key]=s[key].map(entry=>{
      check(entry&&typeof entry==='object');
      const name=str(entry.name,key==='tips'?180:70,true);
      check(!used.has(name.toLowerCase()),'Hay títulos repetidos en la misma sección.');
      used.add(name.toLowerCase());
      const item={name,tip:str(entry.tip,2000)};
      if(key==='palettes'){
        check(Array.isArray(entry.colors)&&Array.isArray(entry.names)&&entry.colors.length===4&&entry.names.length===4,'Cada paleta necesita cuatro tonos.');
        item.colors=entry.colors.map(c=>{check(typeof c==='string'&&/^#[a-f0-9]{6}$/i.test(c),'Color inválido.');return c});
        item.names=entry.names.map(n=>str(n,40,true));
      }
      return item;
    });
  }
  return {...extra,brand:str(s.brand,50,true),tagline:str(s.tagline,90,true),intro:str(s.intro,500),
    aboutTitle:str(s.aboutTitle,110),aboutText:str(s.aboutText,6000),heroImage:image(s.heroImage),cover:image(s.cover||"assets/salon.webp"),
    email:email(s.email),facebook:str(s.facebook,350),
    projects:s.projects.map(p=>item(p,false)),posts:s.posts.map(p=>item(p,true))};
}
function mime(bytes){
  const b=new Uint8Array(bytes);
  if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
  if([137,80,78,71,13,10,26,10].every((v,i)=>b[i]===v))return 'image/png';
  const tag=i=>String.fromCharCode(...b.slice(i,i+4));
  if(tag(0)==='RIFF'&&tag(8)==='WEBP')return 'image/webp';
  check(false,'Elegí una foto JPG, PNG o WebP.');
}
export async function handle(request,{db,bucket,admin,user,provider}){
  try{
    const url=new URL(request.url),method=request.method;
    const route=url.pathname.replace(/^\/api\//,'');
    const now=new Date().toISOString();
    const query=(sql,...params)=>params.length?db.prepare(sql).bind(...params):db.prepare(sql);
    const all=async(...args)=>(await query(...args).all()).results;
    const latest=async()=>await query('SELECT * FROM revisions ORDER BY id DESC LIMIT 1').first();
    if(method!=='GET'){
      const origin=request.headers.get('origin');
      check(!origin||new URL(origin).host===url.host,'Origen no válido.',403);
      check(request.headers.get('sec-fetch-site')!=='cross-site','Origen no válido.',403);
    }
    async function body(){
      check(request.headers.get('content-type')?.startsWith('application/json'));
      const raw=await request.text();
      check(new TextEncoder().encode(raw).length<750000,'El contenido es demasiado grande.');
      const data=JSON.parse(raw);check(data&&typeof data==='object');return data;
    }
    if(route==='reviews'){
      if(method==='GET'){
        const rows=await all('SELECT r.*,p.name FROM reviews r JOIN profiles p ON p.id=r.owner ORDER BY r.created DESC');
        return json(rows.map(({owner,name,...r})=>({...r,name:name.split(/\s+/)[0],mine:owner===user?.id})));
      }
      check(user,'Iniciá sesión para dejar tu reseña.',401);
      const b=await body();
      if(method==='DELETE'){
        const review=await query('SELECT owner FROM reviews WHERE id=?',str(b.id,36,true)).first();
        check(review&&(admin||user.id===review.owner),'Reseña no disponible.',404);
        await query('DELETE FROM reviews WHERE id=?',b.id).run();
      }else{
        check(method==='POST'&&Number.isInteger(b.rating)&&b.rating>=1&&b.rating<=5);
        check(await query('SELECT id FROM profiles WHERE id=?',user.id).first(),'Completá tu perfil.');
        await query('INSERT INTO reviews VALUES (?,?,?,?,?) ON CONFLICT(owner) DO UPDATE SET body=excluded.body, rating=excluded.rating, created=excluded.created',crypto.randomUUID(),user.id,b.rating,str(b.body,800,true),now).run();
      }
      return json({ok:true});
    }
    if(route==='avatar'){
      check(user,'Iniciá sesión para continuar.',401);
      if(method==='DELETE'){
        await query('DELETE FROM avatars WHERE owner=?',user.id).run();
        return json({ok:true});
      }
      if(method==='GET'){
        const ref=await query('SELECT photo FROM avatars WHERE owner=?',user.id).first();
        check(ref,'Sin foto.',404);
        return await servePhoto(ref.photo,true);
      }
      check(method==='POST');
      return await uploadPhoto('avatar:'+user.id);
    }
    if(route==='account'&&method==='GET'){
      const profile=user?await query('SELECT name,phone,(SELECT photo FROM avatars WHERE owner=profiles.id) AS avatar FROM profiles WHERE id=?',user.id).first():null;
      return json({provider,admin,signed:!!user,email:user?.email||'',profile:profile||null});
    }
    if(route==='profile'&&method==='POST'){
      check(user,'Iniciá sesión.',401);
      const b=await body();
      await query('INSERT INTO profiles VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, phone=excluded.phone',user.id,str(b.name,90,true),str(b.phone,40,true)).run();
      return json({ok:true});
    }
    let profile;
    if(['mine','reference','inquiries'].includes(route)&&!(route==='inquiries'&&method!=='POST')){
      check(user,'Iniciá sesión para continuar.',401);
      profile=await query('SELECT name,phone,(SELECT photo FROM avatars WHERE owner=profiles.id) AS avatar FROM profiles WHERE id=?',user.id).first();
      check(profile,'Completá tu perfil.',401);
    }
    if(route==='mine'&&method==='GET'){
      const rows=await all("SELECT i.id,i.created,i.status,i.info,(SELECT max(created) FROM ticket_messages WHERE ticket=i.id) AS updated FROM inquiries i WHERE json_extract(i.info,'$.accountId')=? AND i.status<>'Finalizado' ORDER BY COALESCE(updated,i.created) DESC",user.id);
      const events=await all("SELECT e.* FROM ticket_events e JOIN inquiries i ON i.id=e.ticket WHERE json_extract(i.info,'$.accountId')=? AND i.status<>'Finalizado' ORDER BY e.id",user.id);
      return json(rows.map(r=>{
        const {service,type,message}=JSON.parse(r.info);
        return {id:r.id,created:r.created,updated:r.updated,status:r.status,service,type,message,events:events.filter(e=>e.ticket===r.id)};
      }));
    }
    if(route==='site'&&method==='GET'){
      const row=await latest();
      if(!row)return json({content:null});
      const content=JSON.parse(row.content);
      content.posts=content.posts.filter(p=>p.published&&p.date<=now).sort((a,b)=>b.date.localeCompare(a.date));
      return json({content});
    }
    async function servePhoto(id,attached=false){
      const row=await query('SELECT kind FROM media WHERE id=?',id).first();
      check(row&&(attached||admin||row.kind==='studio'),'Foto no disponible.',404);
      const file=await bucket.get(id);check(file,'Foto no disponible.',404);
      return new Response(file.body,{headers:{'Content-Type':file.httpMetadata.contentType,'X-Content-Type-Options':'nosniff','Cache-Control':row.kind==='studio'?'public,max-age=86400':'private,no-store'}});
    }
    async function uploadPhoto(kind){
      check(Number(request.headers.get('content-length')||0)<=4194304,'La foto supera los 4 MB.');
      const bytes=await request.arrayBuffer();
      check(bytes.byteLength<=4194304,'La foto supera los 4 MB.');
      const type=mime(bytes),id=crypto.randomUUID();
      await bucket.put(id,bytes,{httpMetadata:{contentType:type}});
      await query('INSERT INTO media (id,kind,created) VALUES (?,?,?)',id,kind,now).run();
      if(kind.startsWith('avatar:'))await query('INSERT INTO avatars VALUES (?,?) ON CONFLICT(owner) DO UPDATE SET photo=excluded.photo',user.id,id).run();
      return json({id},201);
    }
    if(route.startsWith('media/')&&method==='GET'){
      const id=route.slice(6);check(idPattern.test(id));
      return await servePhoto(id);
    }
    if((route==='reference'||(route==='upload'&&admin))&&method==='POST'){
      return await uploadPhoto(route==='upload'?'studio':'reference:'+user.id);
    }
    const thread=route.match(/^tickets\/([a-f0-9-]{36})(?:\/(photos|messages|pulse|react|portrait)(?:\/([a-f0-9-]{36}))?)?$/);
    if(thread){
      check(user,'Iniciá sesión para ver esta asesoría.',401);
      const [,ticket,part,photo]=thread;
      const row=await query('SELECT * FROM inquiries WHERE id=?',ticket).first();
      const info=row&&JSON.parse(row.info);
      check(row&&(admin||(row.status!=='Finalizado'&&!info.internal&&info.accountId===user.id)),'Asesoría no disponible.',404);
      const author=admin?'studio':'client';
      const kind='conversation:'+ticket+':'+author;
      const peer=admin?'client':'studio';
      const portraits=async()=>await all('SELECT owner,photo FROM avatars WHERE owner IN (?,?)','admin',info.accountId||'');
      if(part==='portrait'&&photo&&method==='GET'){
        check((await portraits()).some(v=>v.photo===photo),'Foto no disponible.',404);
        return await servePhoto(photo,true);
      }
      // A live message always has text or at least one photo. Keep its ID for replies and polling.
      const live="(body<>'' OR photos<>'[]')";
      if(part==='messages'&&!photo&&method==='DELETE'){
        const {id}=await body();
        check(Number.isSafeInteger(id)&&id>0&&id<=2147483647);
        const removed=await query("UPDATE ticket_messages SET body='', photos='[]', reply_to=NULL WHERE ticket=? AND id=? AND author=? RETURNING id",ticket,id,author).first();
        check(removed,'Mensaje no disponible.',404);
        await query('DELETE FROM reactions WHERE ticket=? AND target=?',ticket,'message-'+id).run();
        return json({ok:true});
      }
      if(part==='react'&&!photo&&method==='POST'){
        const {target,emoji}=await body();
        check(['','❤️','😂','👍','😍','😮','🙏'].includes(emoji));
        if(target!=='request'){
          check(typeof target==='string'&&/^(message|event)-[0-9]{1,9}$/.test(target));
          const [type,n]=target.split('-');
          check(await query('SELECT id FROM '+(type==='message'?'ticket_messages':'ticket_events')+' WHERE ticket=? AND id=?'+(type==='message'?' AND '+live:''),ticket,Number(n)).first());
        }
        if(emoji)await query('INSERT INTO reactions VALUES (?,?,?,?) ON CONFLICT(ticket,target,author) DO UPDATE SET emoji=excluded.emoji',ticket,target,author,emoji).run();
        else await query('DELETE FROM reactions WHERE ticket=? AND target=? AND author=?',ticket,target,author).run();
        return json({ok:true});
      }
      const pulse=part==='pulse'&&!photo&&method==='POST';
      if(pulse){
        const b=await body();
        check(Number.isInteger(b.receipt)&&b.receipt>=-1&&b.receipt<=2147483647);
        const receipt=b.receipt>0?(await query('SELECT max(id) AS n FROM ticket_messages WHERE ticket=? AND id<=?',ticket,b.receipt).first()).n||0:b.receipt;
        await query('INSERT INTO presence VALUES (?,?,?,?,?) ON CONFLICT(ticket,author) DO UPDATE SET seen=excluded.seen,typing=excluded.typing,receipt=CASE WHEN presence.receipt>excluded.receipt THEN presence.receipt ELSE excluded.receipt END',ticket,author,now,b.typing?'yes':'',receipt).run();
      }
      if(pulse||(!part&&method==='GET')){
        const cursor=Number(url.searchParams.get('after')||0);
        const eventId=Number(url.searchParams.get('event')||0);
        check([cursor,eventId].every(n=>Number.isSafeInteger(n)&&n>=0));
        const events=await all('SELECT id,body,created FROM ticket_events WHERE ticket=? AND id>? ORDER BY id',ticket,eventId);
        const messages=await all('SELECT id,author,created,body,photos,reply_to AS replyTo FROM ticket_messages WHERE ticket=? AND id>? ORDER BY id',ticket,cursor);
        const {accountId,...details}=info;
        const presence=await query('SELECT seen,typing,receipt FROM presence WHERE ticket=? AND author=?',ticket,peer).first();
        const reactions=await all('SELECT target,author,emoji FROM reactions WHERE ticket=?',ticket);
        const avatars=cursor?{}:Object.fromEntries((await portraits()).map(v=>[v.owner==='admin'?'studio':'client',v.photo]));
        const deleted=cursor?await all("SELECT id FROM ticket_messages WHERE ticket=? AND id<=? AND body='' AND photos='[]'",ticket,cursor):[];
        return json({deleted:deleted.map(m=>m.id),presence,now,reactions,avatars,id:ticket,status:row.status,created:row.created,admin:!!admin,
          ...(admin?{quote:row.quote}:{}),info:details,events,
          messages:messages.map(m=>({...m,photos:JSON.parse(m.photos)}))});
      }
      if(part==='photos'&&photo&&method==='GET'){
        const original=info.photos?.includes(photo);
        const attached=original||await query('SELECT 1 FROM ticket_messages WHERE ticket=? AND photos LIKE ? LIMIT 1',ticket,'%"'+photo+'"%').first();
        check(attached,'Foto no disponible.',404);
        return await servePhoto(photo,true);
      }
      if(!photo&&method==='POST'){
        if(part==='photos')return await uploadPhoto(kind);
        if(part==='messages'){
          const b=await body();
          const message=str(b.body??'',3000),photos=b.photos??[];
          check(Array.isArray(photos)&&photos.length<=6&&new Set(photos).size===photos.length,'Elegí hasta seis fotos distintas.');
          check(message||photos.length,'Escribí un mensaje o agregá una foto.');
          if(photos.length){
            check(photos.every(id=>typeof id==='string'&&idPattern.test(id)));
            for(const ref of photos)check(await query('SELECT id FROM media WHERE kind=? AND id=?',kind,ref).first(),'Foto no disponible.',404);
          }
          const reply=b.replyTo??null;
          if(reply!==null&&reply!=='request'){
            check(typeof reply==='string'&&/^(message|event)-[0-9]{1,15}$/.test(reply),'Respuesta inválida.');
            const [kind,n]=reply.split('-');
            const table=kind==='message'?'ticket_messages':'ticket_events';
            check(await query('SELECT id FROM '+table+' WHERE ticket=? AND id=?'+(kind==='message'?' AND '+live:''),ticket,Number(n)).first(),'Mensaje no disponible.',404);
          }
          const record=await query('INSERT INTO ticket_messages(ticket,author,created,body,photos,reply_to) VALUES (?,?,?,?,?,?) RETURNING id',
            ticket,author,now,message,JSON.stringify(photos),reply).first();
          return json({id:record.id},201);
        }
      }
      return json({error:'Operación no disponible.'},405);
    }
    if(route==='inquiries'&&method==='POST'){
      const b=await body();
      check(Array.isArray(b.photos)&&b.photos.length<=3);
      for(const id of b.photos)check(idPattern.test(id)&&await query("SELECT id FROM media WHERE kind=? AND id=?",'reference:'+user.id,id).first(),'Foto no disponible.');
      const info={accountId:user.id,name:profile.name,phone:profile.phone,email:user.email,
        location:str(b.location,100),type:str(b.type,60),style:str(b.style,100),budget:str(b.budget,12),
        message:str(b.message,3000,true),photos:b.photos};
      check(!info.budget||/^\d{1,9}$/.test(info.budget),'Revisá el presupuesto.');
      if(b.service)info.service=str(b.service,70,true);
      const id=crypto.randomUUID();
      await query('INSERT INTO inquiries (id,info,status,quote,created) VALUES (?,?,?,?,?)',id,JSON.stringify(info),stages[0],'',now).run();
      return json({ok:true,id},201);
    }
    check(admin,'Ingresá con la cuenta del estudio.',403);
    if(route==='internal-tickets'&&method==='POST'){
      const b=await body();
      const info={internal:true,name:str(b.name,90,true),phone:str(b.phone,40,true),
        email:email(b.email||''),service:str(b.service,70,true),message:str(b.message,3000,true),photos:[]};
      const id=crypto.randomUUID();
      check(stages.includes(b.status));
      await query('INSERT INTO inquiries (id,info,status,quote,created) VALUES (?,?,?,?,?)',id,JSON.stringify(info),b.status,'',now).run();
      return json({id,info,status:b.status,quote:'',created:now,events:[]},201);
    }
    if(route==='ticket-status'&&method==='PATCH'){
      const b=await body();
      check(stages.includes(b.status)&&stages.includes(b.before)&&idPattern.test(b.id)&&b.status!==b.before);
      const row=await query('UPDATE inquiries SET status=? WHERE id=? AND status=? RETURNING id',b.status,b.id,b.before).first();
      check(row,'Este ticket cambió. Actualizá la bandeja para ver su estado.',409);
      const event=await query('INSERT INTO ticket_events(ticket,created,body) VALUES (?,?,?) RETURNING *',b.id,now,'Estado · '+b.status).first();
      return json({event});
    }
    if(route==='admin'&&method==='GET'){
      const row=await latest();
      return json({content:row?JSON.parse(row.content):null,version:row?.id||0,
        history:await all('SELECT id,created FROM revisions ORDER BY id DESC LIMIT 30'),
        media:await all("SELECT id FROM media WHERE kind='studio' ORDER BY created DESC LIMIT 300")});
    }
    if(route==='inquiries'&&method==='GET'){
      const events=await all('SELECT * FROM ticket_events ORDER BY id');
      return json((await all('SELECT i.*,(SELECT max(created) FROM ticket_messages WHERE ticket=i.id) AS updated FROM inquiries i ORDER BY COALESCE(updated,i.created) DESC')).map(r=>({...r,events:events.filter(e=>e.ticket===r.id),info:JSON.parse(r.info)})));
    }
    if(route==='inquiries'&&method==='PATCH'){
      const b=await body();check(stages.includes(b.status)&&idPattern.test(b.id));
      const current=await query('SELECT status FROM inquiries WHERE id=?',b.id).first();
      check(current,'Ticket inexistente.',404);
      const reply=str(b.reply||'',2000);
      const quote=str(b.quote,2000);
      if(b.before!==undefined){
        const saved=await query('UPDATE inquiries SET status=?,quote=? WHERE id=? AND status=? AND quote=? RETURNING id',
          b.status,quote,b.id,b.before,b.previousQuote).first();
        check(saved,'El ticket cambió en otra ventana. Copiá tus notas y recargá antes de guardar.',409);
      }else await query('UPDATE inquiries SET status=?,quote=? WHERE id=?',b.status,quote,b.id).run();
      if(reply||current.status!==b.status){
        const message=[current.status!==b.status?'Estado · '+b.status:'',reply].filter(Boolean).join('\n');
        await query('INSERT INTO ticket_events(ticket,created,body) VALUES (?,?,?)',b.id,now,message).run();
      }
      return json({ok:true});
    }
    if(route==='save'&&method==='POST'){
      const {content,version}=await body();
      const clean=validate(content);
      const result=await query('INSERT INTO revisions (content,created) SELECT ?,? WHERE COALESCE((SELECT MAX(id) FROM revisions),0)=? RETURNING id',JSON.stringify(clean),now,version).first();
      check(result,'Otra pestaña guardó cambios. Exportá tu copia y recargá antes de continuar.',409);
      return json({version:result.id,created:now});
    }
    if(route.startsWith('history/')&&method==='GET'){
      const row=await query('SELECT content FROM revisions WHERE id=?',Number(route.slice(8))).first();
      check(row,'Versión no disponible.',404);
      return json(JSON.parse(row.content));
    }
    return json({error:'Ruta no disponible.'},404);
  }catch(e){
    if(e.status)return json({error:e.message},e.status);
    if(e instanceof SyntaxError)return json({error:'Datos no válidos.'},400);
    console.error('Mareé',e.name);
    return json({error:'El estudio no está disponible en este momento.'},500);
  }
}
