export const defaults = {
  palettes:[
  {name:'Costa',colors:['#ece5d6','#c6ac8c','#91adb6','#405967'],names:['Lino','Arena','Bruma','Mar'],
    tip:'Dejá las cortinas en lino claro y repetí el azul del mar en dos detalles separados, como un almohadón y un jarrón al otro lado de la sala.'},
  {name:'Olivo',colors:['#f1eadd','#cbb78e','#9aa488','#535e45'],names:['Marfil','Trigo','Salvia','Oliva'],
    tip:'Combiná una encimera clara con frentes en verde salvia. Antes de pintar toda la cocina, probá el tono en una puerta junto a la ventana.'},
  {name:'Arcilla',colors:['#f3dfc6','#dcaf8c','#b76749','#663e32'],names:['Crema','Miel','Teja','Cacao'],
    tip:'Probá una manta color teja al pie de la cama. Una pantalla de lino y una mesa de madera oscura equilibran el contraste con las sábanas claras.'}
],
  tips:[{"name": "¿Cómo sé si el sofá va a caber?", "tip": "Marcá el contorno del sofá en el piso con cinta de papel. Abrí la puerta, caminá hasta la ventana y probá sacar una silla del comedor. Si tenés que esquivar la cinta, probá con menos profundidad o cambiá la orientación."}, {"name": "¿Por qué mi sala se ve fría de noche?", "tip": "Apagá la luz del techo y acercá una lámpara de mesa al sofá. Probá dirigir la luz hacia una pared clara. El reflejo suaviza las sombras y te ayuda a decidir dónde hace falta un segundo punto de luz."}, {"name": "¿Qué puedo conservar al redecorar?", "tip": "Elegí una pieza que quieras seguir usando. Si es una mesa de nogal, llevá una foto de la veta cuando elijas las sillas. Probá una muestra de tela junto a la madera antes de tapizarlas."}, {"name": "¿Qué preparo para la primera consulta?", "tip": "Contame qué ambiente querés cambiar y qué te incomoda al usarlo. Si tenés fotos, elegí una desde la entrada, otra desde el lado opuesto y una del detalle que quieras conservar. Podés adjuntarlas en el formulario."}],
  services:[
 ['Diseño y planificación','Analizamos medidas, circulación y luz natural. Recibís una propuesta de distribución con las piezas principales y una guía para aprovechar cada rincón.'],
 ['Mobiliario y decoración','Elegimos muebles, textiles, luminarias y objetos que dialoguen con lo que ya tenés. Preparamos una selección por ambiente y presupuesto.'],
 ['Asesoría de estilo','Partimos de tus referencias y las traducimos en una paleta, un tablero de inspiración y recomendaciones concretas de color e iluminación.'],
 ['Diseño integral','Te acompañamos desde la primera conversación hasta el último detalle. Definimos etapas, coordinamos las decisiones de diseño y revisamos el resultado con vos.']
].map(([name,tip])=>({name,tip})),
  paletteImage:'assets/estudio.webp',
  brand:'Mareé Studio', tagline:'Espacios con alma.',
  intro:'Diseñamos interiores serenos, donde la luz, las texturas y tu historia encuentran su lugar.',
  aboutTitle:'Hola, soy Astrid.',
  aboutText:'Soy Astrid Williams, diseñadora de interiores y fundadora de Mareé Studio. Me inspiran la luz natural, los materiales nobles y esos pequeños detalles que convierten una casa en un hogar.\n\nAntes de trazar un plano, quiero saber cómo vivís. Dónde tomás el primer café, qué objetos te acompañan y qué rincón de tu casa todavía no sentís tuyo.',
  cover:'assets/salon.webp', heroImage:'assets/astrid.webp', email:'', facebook:'https://face-es.gta.world/profile/astrid',
  projects:[
    {title:'Calma junto al mar',category:'Sala',description:'Pacific Bluffs',detail:'Orientamos la sala hacia el horizonte. Una mesa baja de roble conserva la vista abierta al mar y el lino azul de los almohadones recoge los tonos del agua. La terraza prolonga el encuentro al aire libre.',images:['assets/costa.webp','assets/terraza.webp']},
    {title:'Refugio sereno',category:'Dormitorio',description:'Vinewood Hills',detail:'Un dormitorio donde el ritmo lo marca la luz. Las cortinas de lino filtran el sol de la mañana y la lámpara de fibras proyecta sombras suaves sobre la pared.',images:['assets/dormitorio.webp','assets/estudio.webp']},
    {title:'Esencia natural',category:'Cocina',description:'Rockford Hills',detail:'La isla reúne la preparación de la comida y las conversaciones de sobremesa. El verde salvia contrasta con la piedra clara y los muebles de roble.',images:['assets/cocina.webp']},
    {title:'A la sombra del olivo',category:'Terraza',description:'Chumash',detail:'Una mesa larga entre arcos blancos permite comer al aire libre sin perder el reparo del porche. Las fibras y la madera envejecen con el sol de la costa.',images:['assets/terraza.webp','assets/costa.webp']}
  ],
  posts:[
    {title:'Una nueva etapa para Mareé Studio',category:'Desde el estudio',date:'2026-12-17T12:00:00Z',published:true,images:['assets/estudio.webp'],body:'Abrimos el diario de Mareé para compartir el trabajo que sucede antes de la foto final. Acá vas a encontrar pruebas de color, materiales y algunas de las preguntas que nos hacemos en cada proyecto.\n\nNuestro punto de partida es una conversación. Desde el rincón de lectura hasta la reforma de una casa entera, queremos saber cómo te gustaría habitar ese lugar.'},
    {title:'La belleza de los tonos naturales',category:'Inspiración',date:'2026-12-17T12:00:00Z',published:true,images:['assets/dormitorio.webp'],body:'Probá una muestra de pintura al lado del piso y de las telas que ya tenés. Volvé a mirarla al atardecer. Un mismo blanco puede volverse dorado frente a la madera o adquirir un matiz frío si refleja la luz del mar.\n\nEn el estudio nos gusta empezar por un material que quieras conservar. Del resto se encarga la luz.'},
    {title:'Cada espacio tiene una historia',category:'Filosofía',date:'2026-12-17T12:00:00Z',published:true,images:['assets/terraza.webp'],body:'Pensá en el mueble al que nunca renunciarías. A veces una mesa heredada define las dimensiones del comedor y hasta la altura de las lámparas.\n\nCuando trabajamos con piezas que ya tienen historia, dejamos lugar para que el resto del espacio crezca a su alrededor.'}
  ]
};
export const stages=['Pendiente','En revisión','Aceptado','En desarrollo','Finalizado'];
export const esc=(v='')=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const formatDate=d=>new Date(d).toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
export function unlockHeaders(){const key=globalThis.sessionStorage?.getItem("maree-key");return key?{"X-Maree-Session":key}:{}}
export async function api(path,body,method=body?'POST':'GET'){
  const headers={...unlockHeaders(),'Accept':'application/json'};
  if(body)headers['Content-Type']=body instanceof Blob?body.type:'application/json';
  const r=await fetch('./api/'+path,{method,headers,cache:'no-store',body:body instanceof Blob?body:JSON.stringify(body)});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('El servidor del estudio no está conectado.');
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'No se pudo completar la operación.');
  if(data.key&&['login','register','password'].includes(path))sessionStorage.setItem('maree-key',data.key);
  if(path==='logout')sessionStorage.removeItem('maree-key');
  return data;
}

// Shared field definitions keep the editor and public pages in sync.
export const copyFields=[
  ['Inicio','headline','Título principal','#headline','Diseño de\ninteriores'],
  ['Inicio','sub','Subtítulo','.copy p','Proyectos a medida por Astrid Williams'],
  ['Inicio','rooms','Ambientes','.room-heading h3','Ideas por ambiente'],
  ['Inicio','see','Enlace al portafolio','.room-heading a','Ver proyectos'],
  ['Inicio','color','Etiqueta de paletas','.palette .label','El color en casa'],
  ['Inicio','palette','Título de paletas','#paletteTitle','Elegí una paleta'],
  ['Inicio','use','Botón de paletas','#paletteLink','Quiero usar esta paleta'],
  ['Inicio','advice','Etiqueta de consejos','.advice .label','Consejos de Astrid'],
  ['Inicio','tips','Título de consejos','#tipsTitle','Antes de renovar'],
  ['Inicio','read','Enlace al diario','.advice a','Leer el diario'],
  ['Inicio','closing','Título de cierre','.start h2','¿Qué querés cambiar en casa?'],
  ['Inicio','closingBody','Texto de cierre','.start p','Podés empezar por un rincón o contarme cómo imaginás la casa entera.'],
  ['Inicio','offer','Enlace a servicios','.start .text','Nuestros servicios'],
  ['Navegación','home','Inicio','nav a[href="index.html"],footer a[href="index.html"]','Inicio'],
  ['Navegación','projects','Proyectos','header a[href="proyectos.html"],nav a[href="proyectos.html"],#proyectos h1','Proyectos'],
  ['Navegación','services','Servicios','header a[href="servicios.html"],nav a[href="servicios.html"],#servicios h1','Servicios'],
  ['Navegación','studio','Estudio','header a[href="estudio.html"],nav a[href="estudio.html"],#astrid .label','El estudio'],
  ['Navegación','journal','Diario','nav a[href="diario.html"],footer a[href="diario.html"]','Diario'],
  ['Navegación','contact','Contacto','footer a[href="contacto.html"],#contacto .label','Contacto'],
  ['Navegación','menu','Menú','#toggle span','Menú'],
  ['Navegación','action','Botón de asesoría','#menu a[href="contacto.html"],.copy a,.start .btn,#ficha .btn','Solicitar asesoría'],
  ['Páginas','caption','Nota del portafolio','#proyectos .note','Propuestas conceptuales de interiorismo en San Andreas. Imágenes ilustrativas.'],
  ['Páginas','credit','Crédito de proyecto','#ficha .label','Diseño de interiores · Astrid Williams'],
  ['Páginas','return','Regreso al catálogo','#back','← Volver a proyectos'],
  ['Páginas','more','Detalle de proyecto','#more','Ver detalles ↓'],
  ['Páginas','serviceIntro','Descripción de servicios','#servicios .lead p','Desde elegir una paleta de colores hasta planificar una reforma completa.'],
  ['Páginas','request','Botón de servicio','#services details a','Solicitar este servicio'],
  ['Páginas','signature','Firma y pie de página','.signature','Astrid Williams'],
  ['Páginas','aboutLink','Botón del estudio','.about-link','Hablemos de tu proyecto'],
  ['Páginas','blog','Título del diario','#diario h1','Diario del estudio'],
  ['Páginas','empty','Diario vacío','#emptyJournal','Pronto compartiremos nuevas notas del estudio.'],
  ['Contacto','heading','Título de contacto','#contacto h1','Solicitá una asesoría'],
  ['Contacto','lead','Introducción','#contacto h1 + p','Contame qué tenés en mente. Te contactaré para definir el alcance del trabajo y preparar un presupuesto.'],
  ['Contacto','note','Indicaciones','#contacto .note,.request-body > p','Usá los datos de tu personaje en San Andreas.'],
  ['Contacto','popup','Ventana de asesoría','#consultTitle','Hablemos de tu espacio'],
  ['Contacto','send','Envío','#inquiry button','Enviar consulta']
];
defaults.copy=Object.fromEntries(copyFields.map(([,key,,,value])=>[key,value]));
defaults.serviceImage=defaults.popupImage='assets/estudio.webp';
defaults.blocks=[];
defaults.theme={ink:'#292724',wash:'#f4f1ed',accent:'#332f2d'};

export const albumPhotos=["https://i.imgur.com/t2ch2Yz_d.webp?maxwidth=760&fidelity=grand", "https://i.imgur.com/XD9ZRMm_d.webp?maxwidth=760&fidelity=grand", "https://i.imgur.com/oyFQXk3_d.webp?maxwidth=760&fidelity=grand"];
const brickSeries=[
  {title:'Ladrillo y sombra',category:'Dormitorio',description:'Serie nocturna · 01',detail:'Dos ángulos del mismo dormitorio. Desde la entrada, la cama baja deja a la vista el retrato y la estantería. En la toma inversa se descubre el vestidor detrás del tabique. Las lámparas de pared marcan el recorrido sin iluminar todo el techo.',images:albumPhotos.slice(0,2)},
  {title:'Un baño en ámbar',category:'Baño',description:'Serie nocturna · 02',detail:'La bañera clara ocupa el fondo de un baño estrecho. Una luz puntual sobre el muro deja ver el relieve del ladrillo y dibuja una franja cálida sobre el borde de la bañera.',images:albumPhotos.slice(2)}
];
export function withAlbum(data){
  if(data.copy)return data;
  return {...data,projects:[...data.projects,...brickSeries.filter(p=>!data.projects.some(q=>q.images.includes(p.images[0])))]};
}
defaults.projects.push(...brickSeries);

// Import directly in the browser. Only the resulting file reaches the upload API.
export async function photoFromLink(value){
  let url;
  try{url=new URL(value.trim())}catch{}
  if(url?.protocol!=='https:'||url.username||url.password)throw Error('Pegá un enlace directo HTTPS a la foto.');
  const limit=4194304;
  const response=await fetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(18000)}).catch(()=>null);
  if(!response?.ok||!/^image\/(jpeg|png|webp)\b/i.test(response.headers.get('content-type')||''))
    throw Error('No se pudo importar. Usá un enlace directo que permita la descarga o subí un archivo JPG, PNG o WebP.');
  const reader=response.body.getReader(),parts=[];
  let size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>limit){await reader.cancel();throw Error('La imagen supera los 4 MB.')}
    parts.push(value);
  }
  const type=response.headers.get('content-type').split(';')[0].toLowerCase();
  const file=new File(parts,'foto.'+type.split('/')[1],{type});
  const image=await createImageBitmap(file).catch(()=>null);
  if(!image)throw Error('No se pudo leer la imagen. Probá con otro archivo.');
  image.close();
  return file;
}
export function linkPicker(anchor,accept){
  const box=document.createElement('div');
  box.className='photo-link-box';
  box.innerHTML='<form><h3>Foto por enlace</h3><label>Enlace directo de la imagen<input type="url" placeholder="https://…" required></label><p>JPG, PNG o WebP · Hasta 4 MB</p><div role="status"></div><footer><button type="button">Cancelar</button><button type="submit">Añadir foto</button></footer></form>';
  const dialog=document.createElement('dialog');dialog.className='link-window';dialog.append(box);
  document.body.append(dialog);
  const input=box.querySelector('input'),output=box.querySelector('[role=status]'),submit=box.querySelector('[type=submit]');
  anchor.onclick=()=>{input.value='';output.textContent='';dialog.showModal();input.focus()};
  box.querySelector('[type=button]').onclick=()=>dialog.close();
  let attempt=0;
  dialog.onclose=()=>{attempt++;submit.disabled=false};
  box.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const current=++attempt;submit.disabled=true;output.textContent='Importando…';
    try{
      const file=await photoFromLink(input.value);
      if(dialog.open&&current===attempt){await accept(file);dialog.close()}
    }catch(err){if(current===attempt)output.textContent=err.message}
    finally{if(current===attempt)submit.disabled=false}
  };
}
