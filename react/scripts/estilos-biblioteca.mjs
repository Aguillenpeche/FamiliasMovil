import {readFileSync,writeFileSync} from "node:fs";
import {dirname,resolve} from "node:path";

// Sirve la página con todos los estilos, incluso si falla la petición del CSS.
// Las rutas de imágenes y fuentes pasan a ser relativas al HTML.
export function incluirEstilos(archivo,destino=archivo){
  let html=readFileSync(archivo,"utf8");
  const estilos=[];
  html=html.replace(/<link\b[^>]*>/gi,etiqueta=>{
    if (/\brel="preload"/i.test(etiqueta)&&/\bas="style"/i.test(etiqueta)) return "";
    if (etiqueta.includes("sala-v1.css") || !/\brel="stylesheet"/i.test(etiqueta)) return etiqueta;
    const ruta=etiqueta.match(/\bhref="\.\/assets\/([\w-]+\.css)"/i)?.[1];
    if (!ruta) throw Error("No se reconoce la hoja de estilos de "+archivo);
    const css=readFileSync(resolve(dirname(archivo),"assets",ruta),"utf8")
      .replace(/url\(\s*(["']?)\.\//gi,(_,comilla)=>"url("+comilla+"./assets/");
    if (!css.trim()||/<\/style|@import\b/i.test(css)) throw Error("CSS no válido en "+ruta);
    estilos.push(css);
    return "";
  });
  if (!estilos.length||!html.includes("</head>")) throw Error("Faltan los estilos de "+archivo);
  html=html.replace(/^[ \t]+\n/gm,"").replace("</head>",()=>'<style data-biblioteca>'+estilos.join("\n")+'</style>\n</head>');
  writeFileSync(destino,html);
}
