import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import pantallas from './scripts/pantallas.json';

// iOS elige la imagen antes de que arranque JavaScript. Las medidas del
// dispositivo se expresan en puntos y el archivo se nombra en píxeles.
const imagenes = pantallas.flatMap(([ancho, alto, escala]) =>
  ['portrait', 'landscape'].map((orientacion) => {
    const [w, h] = orientacion === 'portrait' ? [ancho, alto] : [alto, ancho];
    const media = `screen and (device-width:${ancho}px) and (device-height:${alto}px) and (-webkit-device-pixel-ratio:${escala}) and (orientation:${orientacion})`;
    const imagen = `arranque-blanco-${w * escala}x${h * escala}.png`;
    return { media, imagen };
  }),
);

const marca = readFileSync('scripts/logotipo.svg', 'utf8').trim();

export default defineConfig({
  root: 'app',
  base: './',
  plugins: [
    {
      name: 'imagenes-ios',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          const enlaces = imagenes.map(({ media, imagen }) =>
            `<link rel="apple-touch-startup-image" media="${media}" href="${imagen}">`,
          );
          // El primer dibujo no necesita descargar una imagen, una fuente ni el CSS.
          const estilos: string[] = [];
          return html
            .replace(/<link rel="stylesheet"[^>]*>/g, (link) => {
              estilos.push(link);
              return link.replace('rel="stylesheet"', 'rel="preload" as="style"');
            })
            .replace('<!-- imagenes-ios -->', enlaces.join('\n    '))
            .replace('<!-- logotipo -->', marca)
            .replace('<!-- estilos-app -->', estilos.join('\n'));
        },
      },
    },
  ],
  server: { fs: { allow: [resolve('..')] } },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    target: ['es2022', 'safari16'],
    rollupOptions: {
      input: { familias: resolve('app/index.html'), admin: resolve('app/admin.html') },
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/')) return 'react';
        },
      },
    },
  },
});
