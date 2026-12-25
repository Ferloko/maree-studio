import postgres from 'npm:postgres@3.4.7';
import {createClient} from 'npm:@supabase/supabase-js@2';
import {handle} from './api.mjs';

const sql=postgres(Deno.env.get('SUPABASE_DB_URL'),{prepare:false,max:2,idle_timeout:15,connect_timeout:10});
const storage=createClient(Deno.env.get('SUPABASE_URL'),Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),{
  auth:{persistSession:false,autoRefreshToken:false}
}).storage;
const bucketName='maree-private';
let ready=false;
const bucket={
  async put(id,bytes,{httpMetadata}){
    if(!ready){
      const config={public:false,fileSizeLimit:4194304,allowedMimeTypes:['image/jpeg','image/png','image/webp']};
      const {error}=await storage.createBucket(bucketName,config);
      if(error&&!(await storage.getBucket(bucketName)).data)throw error;
      ready=true;
    }
    const {error}=await storage.from(bucketName).upload(id,bytes,{contentType:httpMetadata.contentType});
    if(error)throw error;
  },
  async get(id){
    const {data}=await storage.from(bucketName).download(id);
    return data?{body:data,httpMetadata:{contentType:data.type}}:null;
  }
};
function adapter(tx){
  return {prepare(statement){
    let args=[],i=0;
    const q=statement.replaceAll("json_extract(i.info,'$.accountId')","(i.info::jsonb->>'accountId')")
      .replace('json_each(m.photos) p','jsonb_array_elements_text(m.photos::jsonb) p(value)')
      .replace('json_each(?)','jsonb_array_elements_text(?::jsonb) AS p(value)')
      .replace('count(*) AS n','count(*)::integer AS n').replace('AS replyTo','AS "replyTo"')
      .replaceAll('COALESCE(updated,i.created)','updated DESC NULLS LAST,i.created')
      .replaceAll('updated DESC NULLS LAST,i.created DESC','greatest(i.created,(SELECT max(created) FROM ticket_messages WHERE ticket=i.id)) DESC')
      .replaceAll('?',()=>'$'+(++i));
    const run=()=>tx.unsafe(q,args);
    return {bind(...values){args=values;return this},run,first:async()=>(await run())[0],all:async()=>({results:await run()})};
  }};
}
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}});
const error=(message,status=400)=>json({error:message},status);
const invalid=()=>error('Usuario o contraseña incorrectos.',401);
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
async function accounts(tx,req,route,user,token,owner){
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return error('Solicitud inválida.');
  if(route==='logout'){
    await tx`delete from sessions where token=${token}`;
    return json({ok:true});
  }
  const raw=await req.text();
  if(raw.length>4096)return error('Formulario demasiado largo.');
  const b=JSON.parse(raw);
  let login=String(b.login||'').trim().toLowerCase();
  if(login===owner)login='4strid';
  const valid=p=>typeof p==='string'&&p.trim().length>=8&&p.length<=256;
  if(!valid(b.password)||!login||login.length>160)return invalid();
  const admin=login==='4strid';
  const now=Date.now();
  const [budget]=await tx`insert into throttles values (${login},1,now()+interval '10 minutes')
    on conflict(key) do update set attempts=case when throttles.until_at<=now() then 1 else throttles.attempts+1 end,
    until_at=case when throttles.until_at<=now() then now()+interval '10 minutes' else throttles.until_at end returning attempts`;
  if(budget.attempts>10)return error('Demasiados intentos. Volvé a intentar en diez minutos.',429);
  const password=await digest(b.password);
  let id;
  if(route==='register'){
    if(admin){
      if(!/^[a-f0-9]{48}$/.test(b.code||''))return error('El acceso del estudio está reservado.',403);
      const rows=await tx`delete from activation where code=${b.code} returning 1`;
      if(!rows.length)return error('Código inválido o ya utilizado.',403);
    }else if(!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(login)||!b.name?.trim()||!b.phone?.trim()||b.name.length>90||b.phone.length>40)return error('Revisá tu nombre, teléfono y correo.');
    id=admin?'admin':crypto.randomUUID();
    const created=await tx`insert into accounts values (${id},${login},extensions.crypt(${password},extensions.gen_salt('bf',11))) on conflict do nothing returning id`;
    if(!created.length)return error('Ya existe esa cuenta. Iniciá sesión.',409);
    if(!admin)await tx`insert into profiles values(${id},${b.name.trim()},${b.phone.trim()})`;
  }else{
    const [row]=await tx`select id from accounts where login=${login} and secret=extensions.crypt(${password},secret) for update`;
    if(!row)return invalid();
    id=row.id;
    if(route==='password'){
      if(user?.id!==id)return invalid();
      if(!valid(b.next)||b.next===b.password)return error('Elegí otra contraseña de al menos 8 caracteres.');
      await tx`update accounts set secret=extensions.crypt(${await digest(b.next)},extensions.gen_salt('bf',11)) where id=${id}`;
      await tx`delete from sessions where owner=${id}`;
    }
  }
  await tx`delete from throttles where key=${login} or until_at<now()`;
  await tx`delete from sessions where expires<=${now}`;
  const key=crypto.randomUUID()+crypto.randomUUID();
  await tx`insert into sessions values(${await digest(key)},${id},${now+43200000})`;
  return json({key});
}
Deno.serve(async req=>{
  const url=new URL(req.url);
  const route=url.pathname.split('/api/')[1];
  if(!route)return error('Ruta inválida.',404);
  const origin=req.headers.get('origin');
  if(origin&&origin!=='https://mareest.vercel.app')return error('Origen inválido.',403);
  try{
    const token=await digest(req.headers.get('x-maree-session')||'');
    return await sql.begin(async tx=>{
      await tx.unsafe('set local search_path=maree,pg_catalog');
      const [row]=await tx`select id,login from accounts join sessions on owner=id where token=${token} and expires>${Date.now()}`;
      const [{email:owner}]=await tx`select email from settings limit 1`;
      const admin=row?.id==='admin';
      const user=row?{id:row.id,email:admin?owner:row.login}:null;
      if(['login','logout','register','password'].includes(route))return accounts(tx,req,route,user,token,owner);
      if(admin&&route==='save')await tx.unsafe('lock table revisions in share row exclusive mode');
      const request=new Request('https://mareest.vercel.app/api/'+route+url.search,req);
      return handle(request,{db:adapter(tx),bucket,admin,user,provider:'maree'});
    });
  }catch(e){console.error('Maree',e.code||e.name);return error('No se pudo procesar la solicitud. Intentá de nuevo.',500)}
});
