import {useState} from "react";

const opciones=[
  ["ultimos","Últimos añadidos"],["primeros","Primeros añadidos"],
  ["az","Título de A a Z"],["za","Título de Z a A"],
  ["libro","Libros primero"],["app","Aplicaciones primero"]
];
const etiquetas:Record<string,string>={ultimos:"Recientes",primeros:"Antiguos",az:"A a Z",za:"Z a A",libro:"Libros antes",app:"Apps antes"};
const alfabeto=new Intl.Collator("es",{numeric:true,sensitivity:"base"});
type Ficha={titulo:string;tipo:string};

export function useOrden(){
  const [orden,cambiar]=useState("ultimos");
  function ordenar<T extends Ficha>(lista:T[],todo:boolean){
    // El servidor coloca las altas nuevas al principio. Ordenamos solo la copia filtrada.
    if(orden==="primeros")return lista.reverse();
    if(orden==="az"||orden==="za")
      return lista.sort((a,b)=>(orden==="az"?1:-1)*alfabeto.compare(a.titulo,b.titulo));
    if(todo&&(orden==="libro"||orden==="app"))
      return lista.sort((a,b)=>Number(b.tipo===orden)-Number(a.tipo===orden));
    return lista;
  }
  return {orden,cambiar,ordenar};
}

export function Orden({orden,cambiar,todo}:{orden:string;cambiar:(o:string)=>void;todo:boolean}){
  const lista=todo?opciones:opciones.slice(0,4);
  const [valor,texto]=lista.find(([v])=>v===orden)??lista[0];
  return <label className="orden-fichas">
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.85">
      <path d="M7 20V4m-4 4 4-4 4 4M17 4v16m-4-4 4 4 4-4"/>
    </svg>
    <span aria-hidden="true">{etiquetas[valor]??texto}</span>
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m3 6 5 5 5-5"/></svg>
    <select value={valor} aria-label="Ordenar la colección" onChange={e=>cambiar(e.target.value)}>
      {lista.map(([v,t])=><option key={v} value={v}>{t}</option>)}
    </select>
  </label>;
}

export const normalizar=(s:string)=>s.toLocaleLowerCase("es").normalize("NFD").replace(/\p{M}/gu,"").trim().replace(/\s+/g," ");
type ObraConTema=Ficha & {descripcion:string;tema?:string};
const reglas:[string,RegExp][]=[
  ["Liturgia y sacramentos",/\b(misal|liturgia|misa|liturgic\w*|eucarist\w*|sacramentos?|bautismo|confirmacion|confesion|comunion)\b/],
  ["Matrimonio y familia",/\b(familia|familias|matrimonio\w*|noviazgo|conyuges|esposos|paternidad|maternidad)\b/],
  ["Educación",/\b(educa\w*|hijos|ninos|jovenes|adolescentes?|colegio\w*)\b/],
  ["Biblia y Evangelio",/\b(biblia|biblic\w*|evangelios?|sagrada escritura|antiguo testamento|nuevo testamento)\b/],
  ["Oración",/\b(ora(?:cion|ciones|r)|rezar|rezos?|rosario|devocionario|novenas?|via crucis|salmos?|adoracion|meditacion(?:es)?)\b/],
  ["Santos y biografías",/\b(santos?|santa|santas|biografia\w*|vidas de santos)\b/],
  ["Formación cristiana",/\b(circulo de estudios|catequesis|catecismo|doctrina|formacion|teologia|apologetica)\b/],
  ["Vida espiritual",/\b(espiritual\w*|retiros?|santidad|fe|cristo|jesu[sc]\w*|cruz|virtud\w*|gracia|alma|dios)\b/],
  ["Vida cotidiana",/\b(ahorro|cesta|compra\w*|hogar|agenda|presupuesto|economia)\b/]
];
export const sugerencias=reglas.map(([nombre])=>nombre);
const sinTema="Sin clasificar";
export function temaDe(o:ObraConTema){
  if(o.tema?.trim())return o.tema.trim().replace(/\s+/g," ");
  for(const texto of [o.titulo,o.descripcion]){
    const s=normalizar(texto);
    const regla=reglas.find(([,patron])=>patron.test(s));
    if(regla)return regla[0];
  }
  return sinTema;
}

export function porTemas<T extends ObraConTema>(obras:T[],filtro:string,consulta:string){
  const temas=new Map<string,string>(),grupos=new Map<string,T[]>();
  const mezcladas:T[]=[];
  for(const o of obras){
    const nombre=temaDe(o),clave=normalizar(nombre).replace(/^\*/,"**");
    if(!temas.has(clave))temas.set(clave,nombre);
    if(consulta&&!normalizar(o.titulo+" "+o.descripcion+" "+nombre).includes(consulta))continue;
    if(!grupos.has(clave))grupos.set(clave,[]);
    grupos.get(clave)!.push(o);
    mezcladas.push(o);
  }
  const ordenados=[...temas].sort(([a],[b])=>a===normalizar(sinTema)?1:b===normalizar(sinTema)?-1:alfabeto.compare(a,b));
  const valor=filtro==="*"||temas.has(filtro)?filtro:"";
  const secciones=valor==="*"?ordenados.filter(([clave])=>grupos.has(clave)).map(([clave,nombre])=>({nombre,obras:grupos.get(clave)!}))
    :[{nombre:"",obras:valor?(grupos.get(valor)||[]):mezcladas}];
  return {secciones,valor,temas:ordenados,total:secciones.reduce((n,g)=>n+g.obras.length,0)};
}

export function Temas({temas,valor,cambiar}:{temas:[string,string][];valor:string;cambiar:(f:string)=>void}){
  const titulo=valor==="*"?"Por temas":temas.find(([v])=>v===valor)?.[1]||"Temas";
  return <label className={"orden-fichas tema-fichas"+(valor?" activo":"")+(titulo.length>12?" largo":"")}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8">
      <path d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>
    </svg>
    <span aria-hidden="true">{titulo}</span>
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m3 6 5 5 5-5"/></svg>
    <select value={valor} aria-label="Filtrar o agrupar por temas" onChange={e=>cambiar(e.target.value)}>
      <option value="">Todos los temas</option>
      <option value="*">Agrupar por temas</option>
      {temas.length>0&&<optgroup label="Elegir tema">{temas.map(([v,t])=><option key={v} value={v}>{t}</option>)}</optgroup>}
    </select>
  </label>;
}
