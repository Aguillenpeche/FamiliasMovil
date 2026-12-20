// Los avisos deben seguir usando los destinos y filtros del emisor del grupo.
// Solo cambian la versión de la caché, la carpeta y los archivos de la interfaz.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const files = [
  './',
  'index.html',
  'admin.html',
  'apertura.js',
  'manifest.webmanifest',
  'manifest-admin.webmanifest',
  'terracota-192.png',
  ...readdirSync('dist/assets').map((file) => 'assets/' + file),
  ...readdirSync('..')
    .filter((f) => /^(?:badge-96|icon-(?:admin-)?(?:180|192|512|maskable-512)|icon-admin-casas-(?:180|192|512|maskable-512)|icon-admin-terracota-(?:180|192|512|maskable-512))\.png$/.test(f))
    .map((f) => '../' + f),
].sort();
const base = readFileSync('../sw.js', 'utf8');
// Reutilizar la lógica de avisos de la aplicación original, con las rutas de React.
const avisos = base.indexOf('function destino(ruta)');
if (avisos < 0) throw Error('Revisar el servicio de avisos');
const service = base.slice(avisos)
  .replaceAll("'icon-", "'../icon-")
  .replace("'badge-96.png'", "'../badge-96.png'");
const pantallas = readdirSync('dist')
  .filter((f) => /^arranque-blanco-\d+x\d+\.png$/.test(f))
  .sort();
// Algunos iconos de iPhone ya instalados conservan una de las dos rutas
// anteriores. Ambas deben funcionar antes incluso de que se active el servicio.
const tamanos = JSON.parse(readFileSync('scripts/pantallas.json', 'utf8'));
mkdirSync('dist/inicio', { recursive: true });
for (const [w, h, escala] of tamanos) {
  for (const [ancho, alto] of [[w, h], [h, w]]) {
    const px = `${ancho * escala}x${alto * escala}`;
    const imagen = `dist/arranque-blanco-${px}.png`;
    copyFileSync(imagen, `dist/arranque-${px}.png`);
    copyFileSync(imagen, `dist/inicio/${ancho}x${alto}@${escala}x.png`);
  }
}
const inicio = readFileSync('scripts/inicio-sw.js', 'utf8');
const hash = createHash('sha256').update(service).update(inicio);
for (const file of [...files, ...pantallas])
  hash
    .update(file)
    .update(
      readFileSync(file.startsWith('../') ? file : 'dist/' + (file === './' ? 'index.html' : file)),
    );
writeFileSync(
  'dist/sw.js',
  `'use strict';
const base = self.registration.scope;
const prefijo = 'familias-react:' + base + ':';
const nombre = prefijo + '${hash.digest('hex').slice(0, 16)}';
const recursos = ${JSON.stringify(files)};
const pantallas = ${JSON.stringify(pantallas)};
${inicio}
${service}`,
);
