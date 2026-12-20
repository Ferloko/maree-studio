/* Mareé Studio — almacenamiento local para la primera versión editable.
   Los cambios se guardan en este navegador mediante IndexedDB. */
(() => {
  const DB_NAME = 'maree-studio-editor';
  const STORE = 'content';
  const KEY = 'site';
  const defaults = {
    brand: 'Mareé Studio',
    tagline: 'El arte de crear espacios con alma.',
    intro: 'Diseñamos ambientes que invitan a quedarse. Una mirada sensible, natural y atemporal inspirada en la calma del mar.',
    aboutTitle: 'Hola, soy Astrid.',
    aboutText: 'Soy Astrid Williams, diseñadora de interiores y fundadora de Mareé Studio. Me inspira la belleza de lo simple: la luz natural, las texturas nobles, los colores suaves y esos pequeños detalles que convierten una casa en un hogar.\n\nCreo en los espacios que cuentan historias y acompañan la vida cotidiana. Mi objetivo es escuchar tus ideas y transformarlas en ambientes cálidos, funcionales y con identidad propia.',
    heroImage: 'assets/astrid-acuarela.png',
    email: '',
    facebook: 'https://face-es.gta.world/profile/astrid',
    posts: [
      {id:'n1',title:'Una nueva etapa para Mareé Studio',category:'Desde el estudio',body:'Mareé Studio abre sus puertas a nuevas ideas, espacios y posibilidades. Un proyecto que nace de la pasión por el diseño y de la búsqueda de crear ambientes que transmitan calma, identidad y personalidad.\n\nEl arte de crear espacios con alma.',image:'',published:true,date:'2026-12-17T12:00:00.000Z'},
      {id:'n2',title:'La belleza de los tonos naturales',category:'Inspiración',body:'Esta temporada nos inspiramos en la costa: tonos arena, blancos cálidos, azules suaves y materiales nobles. Una combinación pensada para crear espacios luminosos, acogedores y atemporales.',image:'',published:true,date:'2026-12-17T12:00:00.000Z'},
      {id:'n3',title:'Cada espacio tiene una historia',category:'Filosofía del estudio',body:'Detrás de cada proyecto hay una idea, una necesidad y una personalidad. En Mareé Studio creemos que diseñar no es solamente decorar, sino encontrar la manera de hacer que cada ambiente se sienta propio.',image:'',published:true,date:'2026-12-17T12:00:00.000Z'}
    ],
    projects: [
      {id:'p1',title:'Calma junto al mar',description:'Living · Texturas naturales · Luz suave',image:'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=900&q=85',position:'center'},
      {id:'p2',title:'Refugio sereno',description:'Dormitorio · Tonos arena · Simplicidad',image:'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=900&q=85',position:'center'},
      {id:'p3',title:'Esencia natural',description:'Espacio integrado · Madera · Verde',image:'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85',position:'center'}
    ]
  };
  function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB_NAME,1);req.onupgradeneeded=()=>req.result.createObjectStore(STORE);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
  async function read(){try{const db=await openDB();return await new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readonly').objectStore(STORE).get(KEY);r.onsuccess=()=>resolve(r.result||null);r.onerror=()=>reject(r.error);});}catch(e){console.warn('No se pudo leer el contenido local',e);return null;}}
  async function write(value){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,KEY);tx.oncomplete=()=>{try{if('BroadcastChannel' in window){const channel=new BroadcastChannel('maree-studio-updates');channel.postMessage({type:'content-updated'});channel.close();}}catch(e){};resolve(true);};tx.onerror=()=>reject(tx.error);});}
  async function readMessages(){try{const db=await openDB();return await new Promise((resolve,reject)=>{const r=db.transaction(STORE,'readonly').objectStore(STORE).get('messages');r.onsuccess=()=>resolve(r.result||[]);r.onerror=()=>reject(r.error);});}catch(e){return [];}}
  async function writeMessages(value){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,'messages');tx.oncomplete=()=>resolve(true);tx.onerror=()=>reject(tx.error);});}
  window.MareeStore={defaults,read,write,readMessages,writeMessages,async get(){const saved=await read();const merged={...structuredClone(defaults), ...(saved||{})};if(!Array.isArray(merged.posts)||merged.posts.length===0)merged.posts=structuredClone(defaults.posts);return merged;}};
})();
