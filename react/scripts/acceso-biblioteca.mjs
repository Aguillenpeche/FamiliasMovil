import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {incluirEstilos} from "./estilos-biblioteca.mjs";
// Usar siempre el acceso publicado de Familias. Se conserva la ventana del pase.
export function accesoBiblioteca(){
  incluirEstilos("index.html","biblioteca.html");
  const entrada=readFileSync("biblioteca.html","utf8")
    .replace(/^[ \t]*<link rel="apple-touch-startup-image"[^>]+>\n?/gm,"")
    .replace(/(name="apple-mobile-web-app-title" content=")[^"]+/, "$1Biblioteca")
    .replace("<title>Familias del grupo</title>","<title>Entrar en la Biblioteca</title>")
    .replace("./terracota-180.png","../biblioteca/estante-180.png")
    .replace("./terracota-192.png","../biblioteca/estante-192.png")
    .replace('href="./manifest.webmanifest"','href="../biblioteca/manifest.webmanifest"')
    .replace("</head>",`<style>
      html:not(.noche){--app:#204d86;--gold:#204d86;--dorado:#204d86;--frente:#fff}
      html.noche{--app:#9bc6fa;--gold:#9bc6fa;--dorado:#9bc6fa}
      .bar .bt.marca svg.barrio{display:none}
      .bar .bt.marca::before{content:"";width:38px;height:38px;border-radius:23%;background:center/cover url(../biblioteca/estante-180.png)}
      .entrada .panorama{display:none}
      .entrada .interior{padding-top:1.75rem}
      .entrada .interior::before{content:"";display:block;width:60px;height:60px;margin:0 auto 1rem;border-radius:22%;background:center/cover url(../biblioteca/estante-180.png)}
      .entrada .btn.entrar{background:var(--dorado);color:var(--frente)}
    </style></head>`);
  if(!entrada.includes('data-individual="1"')||!entrada.includes('src="./assets/main-')||!entrada.includes('data-mode="familias"'))
    throw Error("Revisa la página de acceso de Familias");
  mkdirSync("../biblioteca",{recursive:true});
  writeFileSync("biblioteca.html",entrada);
  writeFileSync("../biblioteca/biblioteca.html",entrada.replaceAll("./assets/","../react/assets/"));
}
