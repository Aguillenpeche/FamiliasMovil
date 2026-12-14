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

export default defineConfig({
  root: 'app',
  base: './',
  plugins: [
    {
      name: 'imagenes-ios',
      transformIndexHtml(html) {
        const enlaces = imagenes.map(({ media, imagen }) =>
          `<link rel="apple-touch-startup-image" media="${media}" href="${imagen}">`,
        );
        // Si iOS entrega el control antes del primer render, el documento
        // conserva la misma imagen sin cubrir la aplicación ni retrasarla.
        const fondos = imagenes.map(({ media, imagen }) =>
          `@media ${media}{body[data-view=carga]{background-image:url("${imagen}")}}`,
        );
        return html.replace(
          '<!-- imagenes-ios -->',
          enlaces.join('\n    ') + '\n    <style>' + fondos.join('\n') + '</style>',
        );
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
