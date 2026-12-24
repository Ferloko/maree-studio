import {randomBytes,randomUUID,createHash,scrypt,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const digest=s=>createHash('sha256').update(s).digest('hex');
async function hash(password,salt=randomBytes(16).toString('hex')){
  return salt+':'+(await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:67108864})).toString('hex');
}
export async function accounts(sql,initial){
  const get=login=>sql.prepare('SELECT * FROM accounts WHERE login=?').get(login);
  if(!get('4strid')&&initial?.length>=16){
    sql.prepare('INSERT INTO accounts VALUES (?,?,?)').run('admin','4strid',await hash(initial));
  }
  const attempts=new Map();
  function session(req){
    const key=digest(req.headers.cookie?.match(/(?:^|; *)maree=([0-9a-f]{64})(?:;|$)/)?.[1]||'');
    const row=sql.prepare('SELECT id,login FROM sessions JOIN accounts ON owner=id WHERE token=? AND expires>?').get(key,Date.now());
    return {key,user:row?{id:row.id,email:row.id==='admin'?'':row.login}:null,admin:row?.id==='admin'};
  }
  async function respond(request,{key,user},ip){
    const route=new URL(request.url).pathname;
    const reply=(status,error,token)=>Response.json(error?{error}:{ok:true},{status,headers:{'Cache-Control':'no-store',
      ...(token!==undefined?{'Set-Cookie':'maree='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(token?43200:0)+(/^localhost$|^127\.0\.0\.1$/.test(new URL(request.url).hostname)?'':'; Secure')}:{})}});
    if(request.method!=='POST'||!request.headers.get('content-type')?.startsWith('application/json')||request.headers.get('sec-fetch-site')==='cross-site'||(request.headers.has('origin')&&new URL(request.headers.get('origin')).host!==new URL(request.url).host))return reply(403,'Origen inválido.');
    if(route==='/api/logout'){
      sql.prepare('DELETE FROM sessions WHERE token=?').run(key);
      return reply(200,null,'');
    }
    const b=await request.json();
    const login=String(b.login||'').trim().toLowerCase();
    const now=Date.now();
    for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
    for(const k of ['ip:'+ip,'login:'+login.slice(0,160)]){
      const entry=attempts.get(k)||{count:0,until:now+600000};
      attempts.set(k,entry);
      if(++entry.count>(k.startsWith('ip:')?80:12))return reply(429,'Demasiados intentos. Probá en diez minutos.');
    }
    if(typeof b.password!=='string'||b.password.length<12||b.password.length>256)return reply(400,'Usá entre 12 y 256 caracteres.');
    let row=get(login);
    if(route==='/api/register'){
      const name=String(b.name||'').trim(),phone=String(b.phone||'').trim();
      if(!/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(login)||login.length>160||!name||name.length>90||!phone||phone.length>40)return reply(400,'Revisá tu nombre, teléfono y correo.');
      const id=randomUUID(),secret=await hash(b.password);
      if(get(login))return reply(409,'No se pudo crear la cuenta. Revisá tus datos o iniciá sesión.');
      sql.exec('BEGIN');
      try{
        sql.prepare('INSERT INTO accounts VALUES (?,?,?)').run(id,login,secret);
        sql.prepare('INSERT INTO profiles VALUES (?,?,?)').run(id,name,phone);
        sql.exec('COMMIT');
      }catch(e){sql.exec('ROLLBACK');throw e}
      row=get(login);
    }else{
      const result=await hash(b.password,row?.secret.split(':')[0]);
      if(!row||!timingSafeEqual(Buffer.from(result),Buffer.from(row.secret))||get(login).secret!==row.secret)return reply(401,'Usuario o contraseña incorrectos.');
      if(route==='/api/password'){
        if(user?.id!==row.id||typeof b.next!=='string'||b.next.length<16||b.next.length>256)return reply(400,'La nueva contraseña debe tener entre 16 y 256 caracteres.');
        const replacement=await hash(b.next);
        if(!sql.prepare('UPDATE accounts SET secret=? WHERE id=? AND secret=?').run(replacement,row.id,row.secret).changes)return reply(409,'Iniciá sesión de nuevo.');
        sql.prepare('DELETE FROM sessions WHERE owner=?').run(row.id);
      }
    }
    const token=randomBytes(32).toString('hex');
    sql.prepare('DELETE FROM sessions WHERE token=? OR expires<=?').run(key,now);
    sql.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token),row.id,now+43200000);
    attempts.delete('login:'+login.slice(0,160));
    return reply(200,null,token);
  }
  return {session,respond};
}
