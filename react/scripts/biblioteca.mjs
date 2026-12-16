import {rm} from "node:fs/promises";
import {build} from "vite";
import {resolve} from "node:path";
// La biblioteca no comparte el arranque ni el servicio sin conexión de la aplicación.
// Conserva el panel independiente en biblioteca/admin.
await rm(resolve("../biblioteca/assets"),{recursive:true,force:true});
await build({
  configFile:false,root:resolve("biblioteca"),base:"./",
  build:{outDir:resolve("../biblioteca"),emptyOutDir:false,target:["es2022","safari16"]}
});
