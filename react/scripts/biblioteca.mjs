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
