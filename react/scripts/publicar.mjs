import { accesoBiblioteca } from "./acceso-biblioteca.mjs";
// GitHub Pages sirve gh-pages directamente.
import { incluirEstilos } from './estilos-biblioteca.mjs';
import { copyFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
const next = readdirSync('dist/assets');
mkdirSync('assets', { recursive: true });
mkdirSync('inicio', { recursive: true });
for (const f of next) copyFileSync('dist/assets/' + f, 'assets/' + f);
for (const file of [
  'index.html',
  'admin.html',
  'apertura.js',
  'manifest.webmanifest',
  'manifest-admin.webmanifest',
  'sw.js',
  ...readdirSync('dist').filter((f) => /^arranque-(?:blanco-)?\d+x\d+\.png$/.test(f)),
  ...readdirSync('dist').filter((f) => /^terracota-[\w-]+\.png$/.test(f)),
  ...readdirSync('dist/inicio').map((file) => 'inicio/' + file),
])
  copyFileSync('dist/' + file, file);
// La primera visita del invitado debe poder abrirse aunque aún tenga en caché la versión 2.0.
copyFileSync('dist/index.html', 'invitacion.html');
// Accesos de recuperación servidos por la red aunque la PWA conserve otra versión.
// Son las mismas páginas y usan las mismas comprobaciones de sesión.
copyFileSync('dist/index.html', 'entrar.html');
copyFileSync('dist/admin.html', 'entrar-admin.html');
for (const file of readdirSync('assets')) {
  if (
    !next.includes(file) &&
    /^(?:abrir|main|react|demostracion|pueblo|manrope)-[\w-]+\.(js|css|svg|woff2)$/.test(file)
  )
    unlinkSync('assets/' + file);
}

// Ruta de acceso a la tienda disponible incluso antes de actualizar la PWA.
copyFileSync('dist/index.html', 'tienda.html');
incluirEstilos('dist/index.html', 'biblioteca.html');
accesoBiblioteca();
