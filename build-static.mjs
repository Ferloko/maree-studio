import {copyFileSync, mkdirSync, rmSync} from 'node:fs';

const root = new URL('./', import.meta.url);
const output = new URL('dist/', root);
const pages = ['index', 'contacto', 'proyectos', 'proyecto', 'servicios', 'estudio', 'diario', 'admin', 'ticket', 'perfil', 'resenas'];
const files = [
  ...pages.map(page => page + '.html'),
  'community.js', 'community.css', 'style.css', 'studio.js', 'maree-data.js', 'admin.js', 'admin.css', 'ticket.js', 'ticket.css',
  'assets/concha.svg', 'assets/astrid.webp', 'assets/cocina.webp', 'assets/costa.webp',
  'assets/dormitorio.webp', 'assets/estudio.webp', 'assets/salon.webp', 'assets/terraza.webp'
];

// Publish only reviewed files, even when the build directory is reused.
rmSync(output, {recursive: true, force: true});
mkdirSync(new URL('assets/', output), {recursive: true});
for (const file of files) copyFileSync(new URL(file, root), new URL(file, output));
