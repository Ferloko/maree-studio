import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
const root=existsSync('public/index.html')?'./public/':'./';
const {defaults}=await import(root+'maree-data.js');
const dir=mkdtempSync(tmpdir()+'/maree-test-');
const password=randomUUID().slice(0,8);
const port=32000+Math.floor(Math.random()*8000);
const base='http://127.0.0.1:'+port+'/';
const auth={},client={};
const cookie=r=>r.headers.get('set-cookie').split(';')[0];
function start(){
  const p=spawn(process.execPath,['server.mjs'],{env:{...process.env,MAREE_DATA:dir,MAREE_ADMIN_PASSWORD:password,PORT:String(port)}});
  return p;
}
function request(path,body,admin=false,method=body?'POST':'GET'){
  return fetch(base+'api/'+path,{headers:{...(admin===true?auth:admin||{}),'content-type':'application/json'},body:JSON.stringify(body),method});
}
test('Mareé Studio',async t=>{
  let p=start();
  t.after(()=>{p.kill();rmSync(dir,{recursive:true,force:true})});
  await once(p.stdout,'data');
  await t.test('Cuentas y permisos',async()=>{
    const credentials={login:'4strid',password};
    assert.equal((await request('login',{...credentials,password:randomUUID()})).status,401);
    auth.cookie=cookie(await request('login',credentials));
    const next=randomUUID().slice(0,8);
    assert.equal((await request('password',{...credentials,next:next.slice(1)},true)).status,400);
    const changed=await request('password',{...credentials,next},true);
    assert.equal((await request('admin',undefined,true)).status,403);
    auth.cookie=cookie(changed);
    assert.equal((await request('login',credentials)).status,401);
    const signup={name:'Carla',phone:'2222',login:'carla@example.org',password};
    assert.equal((await request('register',{...signup,login:'4strid'})).status,400);
    assert.equal((await request('register',{...signup,password:password.slice(1)})).status,400);
    client.cookie=cookie(await request('register',signup));
    assert.equal((await request('admin',undefined,client)).status,403);
    assert.equal((await request('inquiries',{})).status,401);
    assert.equal((await request('reference',{})).status,401);
    assert.equal((await request('mine')).status,401);
  });
  await t.test('Sitio, imágenes y panel',async()=>{
    for(const file of ['','assets/concha.svg',defaults.cover,defaults.heroImage,...defaults.projects.flatMap(p=>p.images).filter(src=>src.startsWith('assets/'))])assert.equal((await fetch(base+file)).status,200);
    const access=await request('account');
    assert.equal((await access.json()).signed,false);
    assert.match(access.headers.get('cache-control'),/no-store/);
    assert.equal((await fetch(base+'admin')).status,401);
    const denied=await fetch(base+'admin.html');
    assert.equal(denied.status,401);

    assert.match(denied.headers.get('cache-control'),/no-store/);
    assert.equal((await fetch(base+'admin.html',{headers:auth})).status,200);
    assert.equal((await request('admin')).status,403);
    assert.equal((await request('save',{content:defaults,version:0})).status,403);
  });
  await t.test('Navegación entre páginas independientes',async()=>{
    const pages=['index','proyectos','proyecto','servicios','estudio','diario','contacto'];
    const titles=new Set();
    for(const page of pages){
      const res=await fetch(base+(page==='index'?'':page));
      assert.equal(res.status,200);
      const html=await res.text();
      assert.ok(!html.includes('href="/admin'));
      assert.ok(html.includes('data-page="'+page+'"'));
      assert.equal(html.includes('class="hero"'),page==='index');
      assert.equal(html.includes('id="directForm"'),page==='contacto');
      assert.equal(html.match(/<h1\b/g)?.length,1);
      titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
      const nav=html.match(/<nav\b[\s\S]*?<\/nav>/)[0];
      for(const to of pages.filter(to=>to!=='proyecto'))assert.ok(nav.includes('href="/'+(to==='index'?'':to)+'"'));
      assert.ok(!nav.includes('href="#'));
    }
    assert.equal(titles.size,pages.length);
  });
  await t.test('Borradores, programación, historial y edición concurrente',async()=>{
    const site=structuredClone(defaults);
    site.posts[0].published=false;site.posts[1].date='2099-12-10T12:00:00Z';
    assert.equal((await request('save',{content:site,version:0},true)).status,200);
    assert.equal((await request('save',{content:site,version:0},true)).status,409);
    assert.equal((await (await request('site')).json()).content.posts.length,1);
    assert.equal((await (await request('site')).json()).content.cover,defaults.cover);site.posts=[];
    assert.equal((await request('save',{content:site,version:1},true)).status,200);
    assert.deepEqual((await (await request('site')).json()).content.posts,[]);
    assert.equal((await (await request('history/1',undefined,true)).json()).posts.length,3);
  });
  await t.test('Fotos de clientes privadas y fotos del catálogo disponibles',async()=>{
    const body=readFileSync(root+'assets/cocina.webp');
    for(const path of ['reference','upload']){
      const r=await fetch(base+'api/'+path,{method:'POST',body,headers:path==='upload'?auth:client});
      assert.equal(r.status,201);
      const {id}=await r.json();
      assert.equal((await request('media/'+id)).status,path==='upload'?200:404);
      const file=await request('media/'+id,undefined,true);
      assert.deepEqual(Buffer.from(await file.arrayBuffer()),body);
    }
  });
  await t.test('Consulta del visitante, bandeja y presupuesto persistente',async()=>{
    const b={service:'Diseño integral',name:'Prueba',email:'',phone:'0000',style:'',budget:'400',location:'',type:'Casa',message:'Consulta',photos:[]};
    assert.equal((await request('inquiries',{...b,message:''},client)).status,400);
    assert.equal((await request('inquiries',b,client)).status,201);
    assert.equal((await request('inquiries')).status,403);
    const [m]=await (await request('inquiries',undefined,true)).json();
    assert.equal(m.info.name,'Carla');
    assert.equal(m.info.email,'carla@example.org');
    assert.equal(m.info.phone,'2222');
    assert.equal((await request('inquiries',{id:m.id,status:'En revisión',quote:'500',reply:'Recibido'},true,'PATCH')).status,200);
    const [mine]=await (await request('mine',undefined,client)).json();
    assert.equal(mine.quote,undefined);
    assert.match(mine.events[0].body,/Recibido/);
    const other={cookie:cookie(await request('register',{name:'Otra',phone:'3333',login:'otra@example.org',password}))};
    assert.deepEqual(await (await request('mine',undefined,other)).json(),[]);
    await request('logout',{},other);
    assert.equal((await request('mine',undefined,other)).status,401);
    p.kill();await once(p,'exit');p=start();await once(p.stdout,'data');
    const [after]=await (await request('inquiries',undefined,true)).json();
    assert.equal(after.quote,'500');assert.equal(after.status,'En revisión');
    assert.equal((await (await request('admin',undefined,true)).json()).version,2);
  });
  await t.test('Modo creador, permisos, colores, eliminación e historial',async()=>{
    const content=structuredClone(defaults);
    const save=async version=>request('save',{version,content},true);
    assert.equal((await request('save',{version:2,content})).status,403);
    content.palettes[0].colors[0]='incorrecto';
    assert.equal((await save(2)).status,400);
    content.palettes[0].colors[0]='#112233';
    content.palettes.push({...structuredClone(content.palettes[0]),name:'Azul'});
    content.services.splice(0,1);
    content.tips[0].name='¿Qué conservar?';
    content.paletteImage='assets/costa.webp';
    content.copy.headline='Diseños del estudio';
    content.blocks=[{page:'index',title:'Luz',body:'Texto de prueba',image:'assets/estudio.webp'}];
    content.theme.ink='#334455';
    content.popupImage='https://example.com/no.webp';
    assert.equal((await save(2)).status,400);
    content.popupImage='assets/salon.webp';
    assert.equal((await save(2)).status,200);
    const saved=(await (await request('site')).json()).content;
    for(const key of ['palettes','services','tips','paletteImage','copy','theme','blocks','popupImage','projects'])assert.deepEqual(saved[key],content[key]);
    content.palettes=[];content.tips=[];content.services=[];
    assert.equal((await save(3)).status,200);
    const empty=(await (await request('site')).json()).content;
    for(const key of ['palettes','services','tips'])assert.deepEqual(empty[key],[]);
    assert.equal((await (await request('history/3',undefined,true)).json()).palettes[0].colors[0],'#112233');
  });
  await t.test('Conversación privada, fotos en ambos sentidos y mensajes persistentes',async()=>{
    for(const file of ['ticket.html','ticket.js','ticket.css'])assert.equal((await fetch(base+file)).status,200);
    const other={cookie:cookie(await request('register',{name:'Eva',phone:'5555',login:'eva@example.org',password}))};
    const bytes=readFileSync(root+'assets/cocina.webp');
    const photo=async(path,who)=>fetch(base+'api/'+path,{headers:who,method:'POST',body:bytes});
    const original=await (await photo('reference',client)).json();
    const b={type:'Sala',style:'',location:'',budget:'',message:'Idea',photos:[original.id]};
    const ticket=await (await request('inquiries',b,client)).json();
    const path='tickets/'+ticket.id;
    const second='tickets/'+(await (await request('inquiries',{...b,photos:[]},client)).json()).id;
    const post=(who,photos,body='')=>request(path+'/messages',{body,photos,author:'studio'},who);
    assert.equal((await request(path)).status,401);
    assert.equal((await request(path,undefined,other)).status,404);
    assert.equal((await photo(path+'/photos',other)).status,404);
    assert.equal((await post(other,[],'hola')).status,404);
    assert.equal((await post(client,[])).status,400);
    const first=await (await photo(path+'/photos',client)).json();
    const reply=await (await photo(path+'/photos',auth)).json();
    assert.equal((await post(client,[reply.id])).status,404);
    assert.equal((await request(second+'/messages',{photos:[first.id]},client)).status,404);
    assert.equal((await post(client,[first.id],'Así se ve la sala')).status,201);
    assert.equal((await post(auth,[reply.id])).status,201);
    assert.equal((await post(client,[],'Me encanta')).status,201);
    assert.equal((await request('inquiries',{id:ticket.id,status:'En revisión',before:'Pendiente',previousQuote:'',quote:'Solo estudio'},true,'PATCH')).status,200);
    assert.equal((await request('inquiries',{id:ticket.id,status:'Pendiente',before:'Pendiente',previousQuote:'',quote:'Otro'},true,'PATCH')).status,409);
    for(const image of [original,first,reply]){
      const route=path+'/photos/'+image.id;
      assert.equal((await request(route,undefined,other)).status,404);
      assert.equal((await request(second+'/photos/'+image.id,undefined,client)).status,404);
      for(const who of [client,auth]){
        const r=await request(route,undefined,who);
        assert.match(r.headers.get('cache-control'),/no-store/);
        assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes);
      }
    }
    p.kill();await once(p,'exit');p=start();await once(p.stdout,'data');
    const thread=await (await request(path,undefined,client)).json();
    assert.equal(thread.quote,undefined);
    assert.equal(thread.info.accountId,undefined);
    assert.deepEqual(thread.messages.map(m=>m.author),['client','studio','client']);
    assert.equal(thread.messages[1].photos[0],reply.id);
    assert.equal(thread.events.length,1);
    const delta=await (await request(path+'?after='+thread.messages[1].id+'&event='+thread.events[0].id,undefined,true)).json();
    assert.equal(delta.quote,'Solo estudio');
    assert.equal(delta.events.length,0);
    assert.equal(delta.messages.length,1);
    const target='message-'+thread.messages[0].id;
    assert.equal((await request(path+'/react',{target,emoji:'❤️'},other)).status,404);
    assert.equal((await request(path+'/react',{target,emoji:'❤️'},auth)).status,200);
    const receipt=thread.messages.at(-1).id;
    await request(path+'/pulse',{typing:true,receipt},auth);
    const live=await (await request(path+'/pulse',{typing:false,receipt},client)).json();
    assert.equal(live.presence.receipt,receipt);
    assert.equal(live.presence.typing,'yes');
    assert.equal(live.reactions[0].emoji,'❤️');
    assert.equal((await request('ticket-status',{id:ticket.id,before:'En revisión',status:'Finalizado'},auth,'PATCH')).status,200);
    assert.equal((await request(path,undefined,client)).status,404);
    assert.equal((await request(path+'/photos/'+reply.id,undefined,client)).status,404);
    assert.equal((await request(path+'/pulse',{receipt},client)).status,404);
    assert.equal((await post(client,[],'Hola')).status,404);
    assert.equal((await request(path,undefined,auth)).status,200);
    assert.equal((await (await request('mine',undefined,client)).json()).some(t=>t.id===ticket.id),false);
  });
  await t.test('Reseñas públicas, avatar privado y perfil',async()=>{
    assert.equal((await request('reviews',{rating:5,body:'Excelente'})).status,401);
    for(const rating of [3,5])assert.equal((await request('reviews',{rating,body:'Excelente'},client)).status,200);
    const reviews=await (await request('reviews')).json();
    assert.equal(reviews.length,1);
    assert.equal(reviews[0].rating,5);
    assert.equal(reviews[0].owner,undefined);
    assert.equal((await request('reviews',{id:reviews[0].id},client,'DELETE')).status,200);
    const r=await fetch(base+'api/avatar',{method:'POST',headers:client,body:readFileSync(root+'assets/cocina.webp')});
    assert.equal(r.status,201);
    assert.equal((await request('avatar')).status,401);
    assert.equal((await request('avatar',undefined,client)).status,200);
    assert.equal((await request('avatar',{},client,'DELETE')).status,200);
  });
  await t.test('Tickets internos y movimientos de estado',async()=>{
    const data={name:'Rosa',phone:'1234',service:'Diseño',message:'Por teléfono',status:'Pendiente',accountId:'falso'};
    assert.equal((await request('internal-tickets',data)).status,403);
    assert.equal((await request('internal-tickets',data,client)).status,403);
    assert.equal((await request('internal-tickets',{...data,name:''},true)).status,400);
    const ticket=await (await request('internal-tickets',data,true)).json();
    assert.equal(ticket.info.internal,true);
    assert.equal(ticket.info.accountId,undefined);
    const {id}=ticket;
    assert.equal((await request('tickets/'+id,undefined,client)).status,404);
    await request('inquiries',{id,status:'Pendiente',quote:'privado'},true,'PATCH');
    const change={id,before:'Pendiente',status:'En revisión'};
    assert.equal((await request('ticket-status',change,client,'PATCH')).status,403);
    assert.equal((await request('ticket-status',change,true,'PATCH')).status,200);
    assert.equal((await request('ticket-status',change,true,'PATCH')).status,409);
    const saved=(await (await request('inquiries',undefined,true)).json()).find(t=>t.id===id);
    assert.equal(saved.quote,'privado');
    assert.equal(saved.status,'En revisión');
    assert.equal(saved.events.length,1);
    assert.equal((await (await request('mine',undefined,client)).json()).some(t=>t.id===id),false);
  });
});
