// Los avisos deben seguir usando los destinos y filtros del emisor del grupo.
// Solo cambian la versión de la caché, la carpeta y los archivos de la interfaz.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const files = [
  './',
  'index.html',
  'admin.html',
  'manifest.webmanifest',
  'manifest-admin.webmanifest',
  ...readdirSync('dist/assets').map((file) => 'assets/' + file),
  ...readdirSync('..')
    .filter((f) => /^(?:badge-96|icon-(?:admin-)?(?:180|192|512|maskable-512))\.png$/.test(f))
    .map((f) => '../' + f),
].sort();
const base = readFileSync('../sw.js', 'utf8');
if (!base.includes('const estaticos = new Set(')) throw Error('Revisar el servicio sin conexión');
const service = base
  .slice(base.indexOf('const estaticos = new Set('))
  .replaceAll("'icon-", "'../icon-")
  .replace("'badge-96.png'", "'../badge-96.png'");
const pantallas = readdirSync('dist/inicio')
  .filter((f) => /^\d+x\d+@\dx\.png$/.test(f))
  .map((f) => 'inicio/' + f)
  .sort();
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
