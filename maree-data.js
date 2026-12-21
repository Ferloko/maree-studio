export const defaults = {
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
export async function api(path,body,method=body?'POST':'GET'){
  const headers={'Accept':'application/json'};
  if(body)headers['Content-Type']=body instanceof Blob?body.type:'application/json';
  const r=await fetch('./api/'+path,{method,headers,cache:'no-store',body:body instanceof Blob?body:JSON.stringify(body)});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('El servidor del estudio no está conectado.');
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'No se pudo completar la operación.');
  return data;
}
