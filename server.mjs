import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {timingSafeEqual} from 'node:crypto';
import {handle} from './api.mjs';

const root=fileURLToPath(new URL('.',import.meta.url));
const port=Number(process.env.PORT||3000);
const dir=process.env.MAREE_DATA||root+'data';
const password=process.env.MAREE_ADMIN_PASSWORD;
const auth=password?.length>=16?Buffer.from('Basic '+Buffer.from('astrid:'+password).toString('base64')):null;
if(!auth)console.warn('Panel bloqueado. Definí MAREE_ADMIN_PASSWORD con al menos 16 caracteres.');
mkdirSync(dir,{recursive:true,mode:0o700});
const sqlite=new DatabaseSync(dir+'/maree.sqlite');
sqlite.exec(readFileSync(root+'schema.sql','utf8').replaceAll('CREATE TABLE ','CREATE TABLE IF NOT EXISTS '));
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
    const path=url.pathname==='/'?'/index.html':url.pathname;
    const supplied=Buffer.from(req.headers.authorization||'');
    const admin=Boolean(auth&&auth.length===supplied.length&&timingSafeEqual(auth,supplied));
    res.setHeader('X-Content-Type-Options','nosniff');
    if(path==='/api/studio-access'&&req.method==='GET'){
      res.writeHead(auth?200:503,{'Content-Type':'application/json','Cache-Control':'private, no-store'});
      return res.end(JSON.stringify(auth?{provider:'local'}:{error:'Panel sin configurar.'}));
    }
    if(path==='/admin.html')res.setHeader('Cache-Control','private, no-store');
    if(path==='/admin.html'&&!admin){
      if(auth)res.setHeader('WWW-Authenticate','Basic realm="Maree", charset="UTF-8"');
      res.writeHead(auth?401:503);return res.end('Acceso reservado al estudio.');
    }
    if(path.startsWith('/api/')){
      const parts=[];let size=0;
      for await(const chunk of req){
        size+=chunk.length;
        if(size>4194304){res.writeHead(413);return res.end()}
        parts.push(chunk);
      }
      const request=new Request(url,{method:req.method,headers:req.headers,body:size?Buffer.concat(parts):undefined});
      const reply=await handle(request,{db,bucket,admin});
      res.writeHead(reply.status,Object.fromEntries(reply.headers));
      return res.end(Buffer.from(await reply.arrayBuffer()));
    }
    if(!/^\/((?:index|servicios|proyectos|proyecto|estudio|diario|contacto|admin)\.html|admin\.css|style\.css|admin\.js|studio\.js|maree-data\.js|assets\/[a-z]+\.(svg|webp))$/.test(path)){
      res.writeHead(404);return res.end();
    }
    const base=existsSync(root+'public/index.html')?root+'public':root;
    if(!existsSync(base+path)){res.writeHead(404);return res.end()}
    res.setHeader('Content-Type',types[path.split('.').pop()]);
    res.end(readFileSync(base+path));
  }catch{res.writeHead(400);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Mareé Studio en http://127.0.0.1:'+port));
