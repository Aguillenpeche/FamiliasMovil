import {readFileSync,writeFileSync,mkdirSync,copyFileSync,readdirSync} from "node:fs";
import {incluirEstilos} from "./estilos-biblioteca.mjs";
// El acceso comparte el código de Familias, sin repetir su pantalla de arranque.
export function accesoBiblioteca(carpeta="dist"){
  incluirEstilos(carpeta+"/index.html","biblioteca.html");
  mkdirSync("assets",{recursive:true});
  for (const f of readdirSync(carpeta+"/assets")) {
    if (!f.endsWith(".css")) copyFileSync(carpeta+"/assets/"+f, "assets/"+f);
  }
  const entrada=readFileSync("biblioteca.html","utf8")
    .replace(readFileSync("scripts/inicio.html","utf8").trim(),"")
    .replace(/^[ \t]*<link rel="apple-touch-startup-image"[^>]+>\n?/gm,"")
    .replace(/(name="apple-mobile-web-app-title" content=")[^"]+/, "$1Biblioteca")
    .replace("<title>Familias del grupo</title>","<title>Entrar en la Biblioteca</title>")
    .replace("./terracota-180.png","../biblioteca/libro-180.png")
    .replace("./terracota-192.png","../biblioteca/libro-192.png")
    .replace('href="./manifest.webmanifest"','href="../biblioteca/manifest.webmanifest"')
    .replace("</head>",`<style>
      html:not(.noche){--app:#204d86;--gold:#204d86;--dorado:#204d86;--frente:#fff}
      html.noche{--app:#9bc6fa;--gold:#9bc6fa;--dorado:#9bc6fa}
      .bar .bt.marca svg.barrio{display:none}
      
      .entrada .panorama{display:none}
      .entrada .interior{padding-top:1.75rem}
      .entrada .interior::before{content:"";display:block;width:60px;height:60px;margin:0 auto 1rem;border-radius:22%;background:center/cover url(../biblioteca/libro-180.png)}
      .entrada .btn.entrar{background:var(--dorado);color:var(--frente)}
    </style></head>`);
  if(entrada.includes("apertura.js"))throw Error("El acceso no debe volver a mostrar el arranque de Familias");
  if(!entrada.includes('data-individual="1"')||!entrada.includes('src="./assets/main-')||!entrada.includes('data-mode="familias"'))
    throw Error("Revisa la página de acceso de Familias");
  mkdirSync("../biblioteca",{recursive:true});
  writeFileSync("biblioteca.html",entrada);
  writeFileSync("../biblioteca/biblioteca.html",entrada.replaceAll("./assets/","../react/assets/"));
}
