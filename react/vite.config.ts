import { defineConfig } from 'vite';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export default defineConfig({
  root: 'app',
  base: './',
  plugins: [
    {
      name: 'inicio-familias',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          // Adelantar las mismas descargas que hará abrir.ts sin bloquear el primer pintado.
          const archivos = Object.keys(ctx.bundle || {});
          const fuente = archivos.find((f) => /^assets\/manrope-.*\.woff2$/.test(f));
          const letra = fuente
            ? `@font-face{font-family:Portada;src:url("./${fuente}") format("woff2");font-weight:200 800;font-display:optional}`
            : '';
          const adelantar = archivos
            .filter((f) => /^assets\/(main|react)-.*\.(js|css)$/.test(f))
            .map((f) =>
              f.endsWith('.js')
                ? `<link rel="modulepreload" crossorigin href="./${f}">`
                : `<link rel="preload" as="style" crossorigin href="./${f}">`,
            );
          const estilos = readFileSync('app/inicio.css', 'utf8');
          const portada = readFileSync('app/inicio.html', 'utf8');
          const enlaces = readdirSync('app/public/inicio')
            .sort()
            .map((nombre) => {
              const tam = /^(\d+)x(\d+)@(\d)x\.png$/.exec(nombre);
              if (!tam) return '';
              const [, ancho, alto, escala] = tam;
              const media = `(device-width: ${ancho}px) and (device-height: ${alto}px) and (-webkit-device-pixel-ratio: ${escala}) and (orientation: portrait)`;
              return `<link rel="apple-touch-startup-image" media="${media}" href="./inicio/${nombre}">`;
            });
          return html
            .replace(
              '<!-- inicio:estilos -->',
              `<style>${letra}${estilos}</style>\n    ${[...adelantar, ...enlaces].join('\n    ')}`,
            )
            .replace('<!-- inicio:portada -->', portada);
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
