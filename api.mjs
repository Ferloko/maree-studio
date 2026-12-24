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
export async function handle(request,{db,bucket,admin}){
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
    if(route==='site'&&method==='GET'){
      const row=await latest();
      if(!row)return json({content:null});
      const content=JSON.parse(row.content);
      content.posts=content.posts.filter(p=>p.published&&p.date<=now).sort((a,b)=>b.date.localeCompare(a.date));
      return json({content});
    }
    if(route.startsWith('media/')&&method==='GET'){
      const id=route.slice(6);check(idPattern.test(id));
      const row=await query('SELECT kind FROM media WHERE id=?',id).first();
      check(row&&(admin||row.kind==='studio'),'Foto no disponible.',404);
      const file=await bucket.get(id);check(file,'Foto no disponible.',404);
      return new Response(file.body,{headers:{'Content-Type':file.httpMetadata.contentType,'X-Content-Type-Options':'nosniff','Cache-Control':row.kind==='studio'?'public,max-age=86400':'private,no-store'}});
    }
    if((route==='reference'||(route==='upload'&&admin))&&method==='POST'){
      check(Number(request.headers.get('content-length')||0)<=4194304,'La foto supera los 4 MB.');
      const bytes=await request.arrayBuffer();
      check(bytes.byteLength<=4194304,'La foto supera los 4 MB.');
      const type=mime(bytes),id=crypto.randomUUID();
      await bucket.put(id,bytes,{httpMetadata:{contentType:type}});
      await query('INSERT INTO media (id,kind,created) VALUES (?,?,?)',id,route==='upload'?'studio':'reference',now).run();
      return json({id},201);
    }
    if(route==='inquiries'&&method==='POST'){
      const b=await body();
      check(Array.isArray(b.photos)&&b.photos.length<=3);
      for(const id of b.photos)check(idPattern.test(id)&&await query("SELECT id FROM media WHERE kind='reference' AND id=?",id).first(),'Foto no disponible.');
      const info={name:str(b.name,90,true),phone:str(b.phone,40,true),email:email(b.email),
        location:str(b.location,100),type:str(b.type,60),style:str(b.style,100),budget:str(b.budget,12),
        message:str(b.message,3000,true),photos:b.photos};
      check(!info.budget||/^\d{1,9}$/.test(info.budget),'Revisá el presupuesto.');
      if(b.service)info.service=str(b.service,70,true);
      const id=crypto.randomUUID();
      await query('INSERT INTO inquiries (id,info,status,quote,created) VALUES (?,?,?,?,?)',id,JSON.stringify(info),stages[0],'',now).run();
      return json({ok:true},201);
    }
    check(admin,'Ingresá con la cuenta del estudio.',403);
    if(route==='admin'&&method==='GET'){
      const row=await latest();
      return json({content:row?JSON.parse(row.content):null,version:row?.id||0,
        history:await all('SELECT id,created FROM revisions ORDER BY id DESC LIMIT 30'),
        media:await all("SELECT id FROM media WHERE kind='studio' ORDER BY created DESC LIMIT 300")});
    }
    if(route==='inquiries'&&method==='GET'){
      return json((await all('SELECT * FROM inquiries ORDER BY created DESC')).map(r=>({...r,info:JSON.parse(r.info)})));
    }
    if(route==='inquiries'&&method==='PATCH'){
      const b=await body();check(stages.includes(b.status)&&idPattern.test(b.id));
      await query('UPDATE inquiries SET status=?,quote=? WHERE id=?',b.status,str(b.quote,2000),b.id).run();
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
