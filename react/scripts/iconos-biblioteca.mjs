// Exporta la marca vectorial original al tamaño que pide cada plataforma.
// Se ejecuta al cambiar el SVG con «node scripts/iconos-biblioteca.mjs» e Inkscape.
import {readFileSync} from "node:fs";
import {execFileSync} from "node:child_process";
const carpeta="biblioteca/public/";
const marca=readFileSync(carpeta+"marca.svg","utf8").replace(/^[\s\S]*?<svg /,"<svg ");
for(const [nombre,lado,escala] of [["180",180,.78],["192",192,.78],["512",512,.78],["adaptable",512,.61]]){
  const alto=lado*escala,ancho=alto*100.2/125;
  const logo=marca.replace("<svg ",`<svg x="${(lado-ancho)/2}" y="${(lado-alto)/2}" width="${ancho}" height="${alto}" `);
  const input=`<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}"><rect width="100%" height="100%" fill="white"/>${logo}</svg>`;
  execFileSync("inkscape",["--pipe","--export-area-page","--export-filename="+carpeta+"biblioteca-"+nombre+".png"],{input});
}
