import {cpSync,mkdirSync} from 'node:fs';
mkdirSync('dist',{recursive:true});
for(const name of ['assets','index.html','proyectos.html','proyecto.html','servicios.html','estudio.html','diario.html','style.css','studio.js','maree-data.js']){
  cpSync(name,'dist/'+name,{recursive:true});
}
