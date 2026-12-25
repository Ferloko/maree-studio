import {cpSync,mkdirSync} from 'node:fs';
mkdirSync('dist',{recursive:true});
for(const name of ['assets','contacto.html','admin.html','admin.js','admin.css','ticket.html','ticket.css','ticket.js','index.html','proyectos.html','proyecto.html','servicios.html','estudio.html','diario.html','style.css','studio.js','maree-data.js']){
  cpSync(name,'dist/'+name,{recursive:true});
}
