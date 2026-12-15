// Mantén la dirección de los iconos anteriores como puerta a la versión vigente.
import { ADMIN, DEMO } from './almacen.js';
import { borrarSesion } from './sesion.js';
const destino = new URL(ADMIN ? './react/admin.html' : './react/', location.href);
if (DEMO) destino.search = '?demo';
destino.hash = location.hash;
if (!DEMO)
  await Promise.race([
    borrarSesion().catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);
location.replace(destino.href);
