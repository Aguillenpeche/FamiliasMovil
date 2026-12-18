import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
// La app instalada debe conservar la misma ventana y la prueba guardada en sessionStorage.
// La puerta de Familias reconoce el nombre biblioteca.html y vuelve a ../biblioteca/.
// Usamos sus mismos módulos y su política de seguridad, sin duplicar la autenticación.
export function accesoBiblioteca(){
  const acceso=readFileSync("biblioteca.html","utf8")
    .replace(/^[ \t]*<link rel="apple-touch-startup-image"[^>]+>\n?/gm,"")
    .replaceAll("./assets/","../react/assets/")
    .replaceAll("./terracota-180.png","./biblioteca-180.png")
    .replaceAll("./terracota-192.png","./biblioteca-192.png")
    .replace(/(name="apple-mobile-web-app-title" content=")[^"]+/, "$1Biblioteca")
    .replace("<title>Familias del grupo</title>","<title>Entrar en la Biblioteca</title>");
  if(!acceso.includes('data-individual="1"')||!acceso.includes('src="../react/assets/main-')||!acceso.includes('data-mode="familias"'))
    throw Error("Revisa la página de acceso de Familias");
  mkdirSync("../biblioteca",{recursive:true});
  writeFileSync("../biblioteca/biblioteca.html",acceso);
}
