// Same-origin boundary. Never return session tokens to browser scripts.
const endpoint='https://znnoojwxplykxrtayfbk.supabase.co/functions/v1/maree/api/';
const origin='https://mareest.vercel.app';
const fail=(error,status)=>Response.json({error},{status,headers:{'Cache-Control':'no-store'}});
export default {
  async fetch(req){
    const url=new URL(req.url);
    const route=url.searchParams.get('route')||url.pathname.slice(5);
    url.searchParams.delete('route');
    if(!/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(route))return fail('Ruta inválida.',404);
    const method=req.method;
    if(method!=='GET'&&(req.headers.get('origin')!==origin||req.headers.get('sec-fetch-site')==='cross-site'))
      return fail('Origen inválido.',403);
    const headers={};
    const token=req.headers.get('cookie')?.match(/(?:^|; *)__Host-maree=([a-f0-9-]{72})(?:;|$)/)?.[1];
    if(token)headers['x-maree-session']=token;
    let body;
    if(method!=='GET'){
      headers['content-type']=req.headers.get('content-type')||'';
      body=await req.arrayBuffer();
    }
    const result=await fetch(endpoint+route+url.search,{method,headers,body,redirect:'error'});
    const reply={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
    if(result.ok&&['register','login','password','logout'].includes(route)){
      const data=await result.json();
      if(route!=='logout'&&!data.key)return fail('No se pudo iniciar la sesión.',502);
      reply['Set-Cookie']='__Host-maree='+(data.key||'')+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age='+(data.key?2592000:0);
      return Response.json({ok:true},{headers:reply});
    }
    reply['Content-Type']=result.headers.get('content-type')||'application/octet-stream';
    return new Response(result.body,{status:result.status,headers:reply});
  }
};
