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
export async function api(path,body,method=body?'POST':'GET'){
  const headers={'Accept':'application/json'};
  if(body)headers['Content-Type']=body instanceof Blob?body.type:'application/json';
  const r=await fetch('./api/'+path,{method,headers,cache:'no-store',body:body instanceof Blob?body:JSON.stringify(body)});
  if(!r.headers.get('content-type')?.includes('application/json'))throw Error('El servidor del estudio no está conectado.');
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'No se pudo completar la operación.');
  return data;
}
