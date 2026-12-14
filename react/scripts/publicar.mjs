// GitHub Pages sirve gh-pages directamente.
import { copyFileSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs';
const next = readdirSync('dist/assets');
mkdirSync('assets', { recursive: true });
mkdirSync('inicio', { recursive: true });
for (const f of next) copyFileSync('dist/assets/' + f, 'assets/' + f);
for (const file of [
  'index.html',
  'admin.html',
  'manifest.webmanifest',
  'manifest-admin.webmanifest',
  'sw.js',
  ...readdirSync('dist').filter((f) => /^arranque-(?:blanco-)?\d+x\d+\.png$/.test(f)),
  ...readdirSync('dist').filter((f) => /^blanco-[\w-]+\.png$/.test(f)),
  ...readdirSync('dist/inicio').map((file) => 'inicio/' + file),
])
  copyFileSync('dist/' + file, file);
for (const file of readdirSync('assets')) {
  if (
    !next.includes(file) &&
    /^(?:abrir|main|react|demostracion|pueblo|manrope)-[\w-]+\.(js|css|svg|woff2)$/.test(file)
  )
    unlinkSync('assets/' + file);
}
