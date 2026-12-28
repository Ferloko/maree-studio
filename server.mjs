import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {accounts} from './accounts.mjs';
import {handle} from './api.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const port=Number(process.env.PORT||3000);
const dir=process.env.MAREE_DATA||root+'data';
const password=process.env.MAREE_ADMIN_PASSWORD;
mkdirSync(dir,{recursive:true,mode:0o700});
const sqlite=new DatabaseSync(dir+'/maree.sqlite');
sqlite.exec(readFileSync(root+'schema.sql','utf8').replaceAll('CREATE TABLE ','CREATE TABLE IF NOT EXISTS '));
if(!sqlite.prepare('PRAGMA table_info(ticket_messages)').all().some(c=>c.name==='reply_to'))
  sqlite.exec('ALTER TABLE ticket_messages ADD COLUMN reply_to TEXT');
const auth=await accounts(sqlite,password);
const db={prepare(sql){
  const statement=sqlite.prepare(sql);
  let args=[];
  return {bind(...values){args=values;return this},first:()=>statement.get(...args),
    all:()=>({results:statement.all(...args)}),run:()=>statement.run(...args)};
}};
const bucket={
  put(id,bytes,{httpMetadata}){
    writeFileSync(dir+'/'+id,Buffer.from(bytes));
    writeFileSync(dir+'/'+id+'.mime',httpMetadata.contentType);
  },
  get(id){
    if(!existsSync(dir+'/'+id))return null;
    return {body:readFileSync(dir+'/'+id),httpMetadata:{contentType:readFileSync(dir+'/'+id+'.mime','utf8')}};
  }
};
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',svg:'image/svg+xml',webp:'image/webp'};
createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,'http://'+req.headers.host);
    const route=url.pathname==='/'?'/index':url.pathname;
    const path=/^\/(index|servicios|proyectos|proyecto|estudio|diario|contacto|admin|ticket|perfil|resenas)$/.test(route)?route+'.html':route;
    const identity=auth.session(req);
    const {admin,user}=identity;
    res.setHeader('X-Content-Type-Options','nosniff');
    if(path==='/admin.html')res.setHeader('Cache-Control','private, no-store');
    if(path==='/admin.html'&&!admin){
      res.writeHead(401);return res.end('Acceso reservado al estudio.');
    }
    if(path.startsWith('/api/')){
      const parts=[];let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>4194304){res.writeHead(413);return res.end()}
        parts.push(chunk);
      }
      const request=new Request(url,{method:req.method,headers:req.headers,body:size?Buffer.concat(parts):undefined});
      const reply=['/api/login','/api/password','/api/logout','/api/register'].includes(path)
        ?await auth.respond(request,identity,req.socket.remoteAddress)
        :await handle(request,{db,bucket,admin,user,provider:'local'});
      res.writeHead(reply.status,Object.fromEntries(reply.headers));
      return res.end(Buffer.from(await reply.arrayBuffer()));
    }
    if(!/^\/((?:index|servicios|proyectos|proyecto|estudio|diario|contacto|admin|ticket|perfil|resenas)\.html|(ticket|community)\.(css|js)|admin\.css|style\.css|admin\.js|studio\.js|maree-data\.js|assets\/[a-z]+\.(svg|webp))$/.test(path)){
      res.writeHead(404);return res.end();
    }
    const base=existsSync(root+'public/index.html')?root+'public':root;
    if(!existsSync(base+path)){res.writeHead(404);return res.end()}
    res.setHeader('Content-Type',types[path.split('.').pop()]);
    res.end(readFileSync(base+path));
  }catch{res.writeHead(400);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Mareé Studio en http://127.0.0.1:'+port));
