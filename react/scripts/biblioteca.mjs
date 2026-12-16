import {accesoBiblioteca} from "./acceso-biblioteca.mjs";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync} from "node:fs";
import {incluirEstilos} from "./estilos-biblioteca.mjs";
import {build} from "vite";
import {resolve} from "node:path";
// La biblioteca no comparte el arranque ni el servicio sin conexión de la aplicación.
// Conserva el panel y los recursos de páginas que el navegador aún puede tener en caché.
await build({
  configFile:false,root:resolve("biblioteca"),base:"./",
  build:{outDir:resolve("../biblioteca"),emptyOutDir:false,target:["es2022","safari16"]}
});
incluirEstilos(resolve("../biblioteca/index.html"));

accesoBiblioteca();
const carpeta=resolve("../biblioteca");
const html=readFileSync(resolve(carpeta,"index.html"),"utf8");
const js=html.match(/<script[^>]+src="(\.\/assets\/index-[\w-]+\.js)"/)?.[1];
if(!js||!html.includes('rel="manifest"'))throw Error("Falta el inicio de la Biblioteca");
const publicos=["./",js,"./manifest.webmanifest","./marca.svg","./bizum.svg",
  "./biblioteca-180.png","./biblioteca-192.png","./biblioteca-512.png","./biblioteca-adaptable.png",
  "../pueblo.svg","../manrope.woff2"];
const plantilla=readFileSync("scripts/servicio-biblioteca.js","utf8");
const resumen=createHash("sha256").update(plantilla);
for(const ruta of publicos)resumen.update(ruta).update(readFileSync(resolve(carpeta,ruta==="./"?"index.html":ruta)));
const worker=plantilla.replace("__PUBLICOS__",JSON.stringify(publicos)).replace("__VERSION__",resumen.digest("hex").slice(0,16));
writeFileSync(resolve(carpeta,"sw.js"),worker);
