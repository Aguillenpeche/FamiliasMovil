import {build} from "vite";
import {resolve} from "node:path";
// La biblioteca no comparte el arranque ni el servicio sin conexión de la aplicación.
await build({
  configFile:false,root:resolve("biblioteca"),base:"./",
  build:{outDir:resolve("../biblioteca"),emptyOutDir:true,target:["es2022","safari16"]}
});
