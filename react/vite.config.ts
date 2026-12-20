import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const inicio = readFileSync('scripts/inicio.html', 'utf8');

export default defineConfig({
  root: 'app',
  base: './',
  plugins: [
    {
      name: 'apertura',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          // El primer dibujo no necesita descargar una imagen, una fuente ni el CSS.
          const estilos: string[] = [];
          return html
            .replace(/<link rel="stylesheet"[^>]*>/g, (link) => {
              estilos.push(link);
              return link.replace('rel="stylesheet"', 'rel="preload" as="style"');
            })
            .replace('<!-- inicio -->', inicio)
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
