import {accesoBiblioteca} from "./acceso-biblioteca.mjs";
import {createHash} from "node:crypto";
import {readdirSync,readFileSync,writeFileSync} from "node:fs";
import {incluirEstilos} from "./estilos-biblioteca.mjs";
import {build} from "vite";
import {resolve} from "node:path";
// La guía y las fichas comparten el mismo PNG. Su URL cambia al renovar el icono.
const iconos=resolve("biblioteca/public/iconos");
const rutasIconos=Object.fromEntries(readdirSync(iconos).filter(f=>f.endsWith(".png")).map(f=>{
  const version=createHash("sha256").update(readFileSync(resolve(iconos,f))).digest("hex").slice(0,12);
  return [f.slice(0,-4),"./iconos/"+f+"?v="+version];
}));
// Generar el acceso de esta versión sin cambiar las páginas publicadas de Familias.
const acceso=resolve("dist/biblioteca-acceso");
await build({configFile:resolve("vite.config.ts"),build:{outDir:acceso}});
// La biblioteca no comparte el arranque ni el servicio sin conexión de la aplicación.
// Conserva el panel y los recursos de páginas que el navegador aún puede tener en caché.
await build({
  configFile:false,root:resolve("biblioteca"),base:"./",
  define:{"import.meta.env.ICONOS_APPS":JSON.stringify(rutasIconos)},
  build:{outDir:resolve("../biblioteca"),emptyOutDir:false,target:["es2022","safari16"],
    rollupOptions:{input:{index:resolve("biblioteca/index.html"),gestion:resolve("biblioteca/gestion.html")}}}
});
// La gestión sustituye al panel anterior en /biblioteca/admin/.
{
  const g=resolve("../biblioteca/gestion.html");
  const html=readFileSync(g,"utf8").replaceAll('"./assets/','"../assets/');
  writeFileSync(resolve("../biblioteca/admin/index.html"),html);
}
incluirEstilos(resolve("../biblioteca/index.html"));

accesoBiblioteca(acceso);
const carpeta=resolve("../biblioteca");
const html=readFileSync(resolve(carpeta,"index.html"),"utf8");
const js=html.match(/<script[^>]+src="(\.\/assets\/index-[\w-]+\.js)"/)?.[1];
if(!js||!html.includes('rel="manifest"'))throw Error("Falta el inicio de la Biblioteca");
const publicos=["./",js,"./manifest.webmanifest","./sala-v1.js?inicio=2","./sala-v1.css?inicio=2","./lectura-v3.webp","./bizum.svg",
  "./libro-180.png","./libro-192.png","./libro-512.png","./libro-adaptable-512.png",
  "../pueblo.svg","../manrope.woff2"];
const plantilla=readFileSync("scripts/servicio-biblioteca.js","utf8");
const resumen=createHash("sha256").update(plantilla);
for(const ruta of publicos)resumen.update(ruta).update(readFileSync(resolve(carpeta,ruta==="./"?"index.html":ruta.split("?")[0])));
const worker=plantilla.replace("__PUBLICOS__",JSON.stringify(publicos)).replace("__VERSION__",resumen.digest("hex").slice(0,16));
writeFileSync(resolve(carpeta,"sw.js"),worker);
