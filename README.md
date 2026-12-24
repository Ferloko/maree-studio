# Mareé Studio

Portafolio de interiorismo de Astrid Williams en San Andreas. La rama `preview/maree-v2` conserva el HTML en la raíz y añade un servidor sin dependencias para probar la gestión de contenidos y las consultas.

## Navegación

Inicio, Proyectos, Servicios, El estudio, Diario y Contacto tienen documentos HTML independientes. Al solicitar un servicio, el formulario de Contacto conserva la selección. Las animaciones respetan la preferencia de movimiento reducido. Al mover el mouse, el cursor circular blanco deja una estela que se desvanece en 200 ms. La estela se desactiva en los campos de escritura y con movimiento reducido.

## Probar en tu equipo

Usá Node.js 24 o posterior. En PowerShell, desde la carpeta del proyecto, ejecutá

```powershell
$env:MAREE_ADMIN_PASSWORD = Read-Host 'Contraseña temporal de 16 caracteres o más' -MaskInput
npm start
```

En Bash podés usar

```bash
read -rs -p "Contraseña temporal de 16 caracteres o más " MAREE_ADMIN_PASSWORD
export MAREE_ADMIN_PASSWORD
npm start
```

Abrí [la web](http://127.0.0.1:3000) y [el panel](http://127.0.0.1:3000/admin.html). El usuario local es `astrid`. El servidor escucha en la dirección de bucle local y bloquea Administración si falta la contraseña. Para cerrar la sesión de autenticación básica, cerrá la ventana privada del navegador. Con `npm test` se prueba el servidor en una carpeta temporal.

## Modo creador y consultas

Con el servidor Node y las credenciales configuradas, tocá tres veces el texto de copyright al pie de cualquier página en menos de 1,8 segundos o presioná Alt + Mayús + M. Elegí Iniciar sesión. El navegador te pedirá las credenciales si todavía no las tiene. También podés abrir /admin.html directamente. El enlace se retiró de la navegación pública. El alojamiento estático por sí solo no proporciona un panel privado ni persistencia. En Textos podés editar los títulos y enlaces. En Secciones agregás bloques al final de cualquier página. Identidad permite ajustar los colores del sitio y sus imágenes. En Álbum se agrupan archivos locales por color e intensidad. Revisá los grupos antes de subirlos. Las tres vistas de la serie nocturna dependen de Imgur y se pueden reemplazar en Proyectos. En Paletas podés editar cuatro tonos por combinación, sus nombres, el consejo y la foto compartida. Consejos y Servicios permiten agregar, editar, reordenar o quitar entradas. Guardá para aplicar los cambios. Si retirás todas las paletas o todos los consejos, la sección correspondiente se oculta. Historial permite recuperar una versión como borrador.

Solicitar asesoría abre un formulario emergente. La página Contacto sigue disponible. Cada proyecto abre su propia página con una imagen a pantalla completa. Usá las flechas para pasar las fotos y desplazate para ver los detalles. El enlace se genera a partir del título.


- Probá Enviar consulta y abrí Consultas en el panel. El servicio elegido en la web queda guardado con la consulta. Podés adjuntar hasta tres imágenes de 4 MB. La bandeja admite filtros, cambios de estado y presupuestos privados. No se envían correos automáticos.
- En Proyectos podés arrastrar el título de cada ficha, usar Subir y Bajar, elegir portada y adjuntar fotos. En Portada y contacto, Foto de portada controla la imagen inicial. El carrusel añade hasta tres fotos de proyectos distintos. El desplazamiento tiene un efecto parallax suave que respeta la preferencia de movimiento reducido. Los interiores iniciales son imágenes conceptuales generadas para la propuesta y la acuarela proviene del sitio original.
- Guardar publica los cambios de contenido en el servidor de esa instalación. Las entradas del diario se muestran desde la fecha indicada, al abrir o volver al sitio. El borrador automático se conserva en la pestaña.
- Historial permite recuperar una versión como borrador y exportar o importar JSON v2. El JSON no incluye los archivos ni las consultas. Respaldá la carpeta `data/` completa con el servidor detenido. Para cambiar su ubicación, usá `MAREE_DATA`.
- La versión anterior guardaba cambios y consultas en IndexedDB de cada navegador. El checkpoint de Git conserva exclusivamente los archivos del repositorio. Esta versión no borra ni migra las bases locales anteriores.

## Arquitectura y publicación

`api.mjs` comparte la lógica de revisiones, mensajes y archivos entre adaptadores. `server.mjs` usa SQLite y archivos locales. La demostración privada usa la misma interfaz y lógica con D1, R2 y acceso limitado a la cuenta propietaria. Los entornos mantienen datos independientes.

El HTML se puede servir de forma estática para ver el diseño. La edición y los envíos requieren la API en el mismo origen. GitHub Pages por sí solo no ejecuta el servidor. Antes de habilitar tráfico público se requiere un alojamiento de servidor con HTTPS, control de administradores, límites de solicitudes y almacenamiento, y una política de conservación y borrado de consultas y fotos. El servidor local está pensado para pruebas.

## Volver al original

El checkpoint `checkpoint/2026-12-20-original` apunta a `e373f2b59a96568501c4621bc1ec5f22dfcfaccf`. La propuesta se preparó aparte de `main`. Para comparar sin descartar tu trabajo, abrí el checkpoint en otro directorio con `git worktree add ../maree-original origin/checkpoint/2026-12-20-original`.
