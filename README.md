# Mareé Studio

[Visitar el estudio](https://mareest.vercel.app) · [Solicitar una asesoría](https://mareest.vercel.app/?asesoria=1) · [Mi cuenta](https://mareest.vercel.app/?cuenta=1)

Portafolio de interiorismo de Astrid Williams en San Andreas. Inicio, Proyectos, Servicios, El estudio, Diario y Contacto tienen páginas propias. Cada proyecto abre una galería a pantalla completa.

## Acceso y asesorías

El sitio publicado permite recorrer el portafolio sin iniciar sesión. Para crear una cuenta, ingresá un correo (sin verificación), nombre, teléfono IC y una contraseña propia de al menos ocho caracteres.

En **Mis tickets**, cada solicitud abre su propia página. El cliente y Astrid pueden intercambiar mensajes y fotos. Se admiten tres fotos al enviar la solicitud y seis en cada mensaje posterior, de hasta 25 MB por imagen en JPG, PNG o WebP. Se convierten a WebP de hasta 4 MB antes de subir. La pestaña Fotos reúne los archivos del ticket. El enlace exige iniciar sesión y tener acceso a esa asesoría.

En **Tickets**, el estudio puede buscar, filtrar, mover solicitudes entre estados, responder y guardar notas privadas. Los tickets internos quedan reservados al estudio. La conversación se actualiza cada 3 segundos mientras está visible. No se envían correos automáticos.

## Gestión del contenido

El panel requiere la cuenta exclusiva de `4strid`. Para cambiar la contraseña, abrí **Mi perfil → Cambiar contraseña**.

- **Proyectos** permite buscar y filtrar en galería o lista, ordenar las fichas y editar la portada, el texto y las fotos de cada espacio.
- **Editar sitio** reúne portada, textos, secciones, identidad, servicios, consejos y paletas. La serie nocturna usa imágenes alojadas en Imgur. Se pueden reemplazar en Proyectos.
- **Guardar sitio** publica los cambios de contenido. El historial permite recuperar versiones y exportar o importar contenido JSON. La exportación excluye los archivos y las consultas.
- Los tickets y mensajes se guardan independientemente de los cambios de contenido.

## Producción

Vercel sirve dist y reenvía /api a la función maree. Para desplegar la función, empaquetá backend/index.js junto a api.mjs en el mismo directorio. La función valida sus propias sesiones de 30 días con cookie HttpOnly. En una instalación nueva ejecutá backend/schema.sql y backend/community.sql en una transacción y añadí el correo reservado en maree.settings en minúsculas. El código privado de maree.activation se consume en /?activar=1 al elegir la contraseña. El bucket privado se crea con la primera carga.

## Ejecutar el repositorio

Usá Node.js 24 o posterior. El servidor local utiliza SQLite y archivos locales. Los datos y las contraseñas son independientes del sitio publicado, que utiliza PostgreSQL y Storage en Supabase. El servidor de este repositorio usa registro local por correo sin verificación externa. GitHub Pages por sí solo no ejecuta la API.

Definí `MAREE_ADMIN_PASSWORD` al iniciar por primera vez para crear la cuenta local `4strid`. Esta variable no reemplaza una contraseña existente. No guardes credenciales en el repositorio.

### PowerShell

```powershell
$env:MAREE_ADMIN_PASSWORD = Read-Host 'Contraseña inicial de al menos 8 caracteres' -MaskInput
npm start
```

### Bash

```bash
read -rs -p "Contraseña inicial de al menos 8 caracteres " MAREE_ADMIN_PASSWORD
export MAREE_ADMIN_PASSWORD
npm start
```

Abrí [el servidor local](http://127.0.0.1:3000). Ejecutá `npm test` para verificar cuentas, permisos, contenido, tickets y archivos en una base temporal. Para respaldar una instalación local, detené el servidor y copiá la carpeta `data/` completa. Podés elegir otra ubicación con `MAREE_DATA`.

## Historial

El punto de restauración `checkpoint/2026-12-20-original` conserva el código original en `e373f2b59a96568501c4621bc1ec5f22dfcfaccf`. Las versiones antiguas que usaban IndexedDB conservan sus datos en el navegador de origen. Git no incluye esos datos.

