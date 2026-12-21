import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import "./gestion.css";
import {cuentaActual,entrarAdministracion,salirNube} from "../app/nube.js";
import {leerCatalogo,guardarCatalogo,guardarAjustes,subirArchivo,borrarArchivo,leerArchivo} from "./nube-biblioteca.js";

type Obra={id:string;tipo:"libro"|"app";titulo:string;descripcion:string;tema?:string;enlace:string;icono:string;
  formato:string;bytes:number;portada:boolean;formatos?:{formato:string;bytes:number}[];partes?:Record<string,number>;revision?:number};
const ICONOS=["misal","oraciones","mental","biblia","familias","circulo","cesta"];
const APPS:Partial<Obra>[]=[
  {titulo:"Misal Romano",descripcion:"La Santa Misa paso a paso, con las lecturas del día.",icono:"misal",enlace:"https://aguillenpeche.github.io/MisalRomano/"},
  {titulo:"Libro de oraciones",descripcion:"Oraciones de cada momento del día y el Santo Rosario.",icono:"oraciones",enlace:"https://aguillenpeche.github.io/OracionesMovil/react/"},
  {titulo:"Oración mental",descripcion:"Meditaciones para escuchar cada día.",icono:"mental",enlace:"https://aguillenpeche.github.io/OracionesMovil/mental/"},
  {titulo:"Sagrada Biblia",descripcion:"Los 73 libros, la Palabra de hoy y la lectura en voz alta.",icono:"biblia",enlace:"https://aguillenpeche.github.io/Biblia/"},
  {titulo:"Familias",descripcion:"El punto de encuentro del grupo.",icono:"familias",enlace:"https://aguillenpeche.github.io/FamiliasMovil/react/"},
];
const id=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>n.toString(16).padStart(2,"0")).join("");
const peso=(b:number)=>b<1048576?Math.max(1,Math.round(b/1024))+" KB":(b/1048576).toLocaleString("es-ES",{maximumFractionDigits:1})+" MB";

// La portada se guarda como JPEG de 600 px de ancho como máximo.
async function reducir(f:File){
  const img=await createImageBitmap(f);
  const k=Math.min(1,600/img.width),c=document.createElement("canvas");
  c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
  c.getContext("2d")!.drawImage(img,0,0,c.width,c.height);
  const b:Blob=await new Promise(r=>c.toBlob(x=>r(x!),"image/jpeg",0.82));
  return b.arrayBuffer();
}

function Acceso({listo}:{listo:()=>void}){
  const [clave,poner]=useState(""),[error,fallo]=useState(""),[espera,esperar]=useState(false);
  async function entrar(e:React.FormEvent){
    e.preventDefault();esperar(true);fallo("");
    try{await entrarAdministracion(clave);listo()}
    catch(err:any){fallo(err?.aviso||"Revisa la contraseña de Administración.")}
    finally{esperar(false)}
  }
  return <form className="tarjeta acceso" onSubmit={entrar}>
    <h1>Gestionar la Biblioteca</h1>
    <p>Entra con la contraseña de Administración de Familias.</p>
    <input type="password" value={clave} onChange={e=>poner(e.target.value)} autoComplete="current-password" aria-label="Contraseña de Administración"/>
    {error&&<p className="error" role="alert">{error}</p>}
    <button className="primario" disabled={espera||!clave}>{espera?"Entrando…":"Entrar"}</button>
  </form>;
}

function Editor({obra,guardar,cancelar}:{obra:Obra;guardar:(o:Obra,archivos:Record<string,File|null>)=>Promise<void>;cancelar:()=>void}){
  const [o,cambiar]=useState<Obra>(obra);
  const [archivos,elegir]=useState<Record<string,File|null>>({});
  const [estado,informar]=useState("");
  const poner=(k:keyof Obra)=>(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement>)=>cambiar({...o,[k]:e.target.value});
  async function enviar(e:React.FormEvent){
    e.preventDefault();
    if(!o.titulo.trim())return informar("Falta el título.");
    if(o.tipo==="app"&&!/^https:\/\//.test(o.enlace))return informar("El enlace de la aplicación debe empezar por https://");
    informar("Guardando…");
    try{await guardar(o,archivos)}catch{informar("No se ha podido guardar. Comprueba la conexión.")}
  }
  const tiene=(p:string)=>!!o.partes?.[p];
  return <form className="tarjeta editor" onSubmit={enviar}>
    <h2>{obra.titulo?"Editar":"Añadir"}</h2>
    <label>Tipo<select value={o.tipo} onChange={poner("tipo")}><option value="libro">Libro</option><option value="app">Aplicación</option></select></label>
    <label>Título<input value={o.titulo} onChange={poner("titulo")}/></label>
    <label>Descripción<textarea rows={3} value={o.descripcion} onChange={poner("descripcion")}/></label>
    <label>Tema<input value={o.tema||""} onChange={poner("tema")} placeholder="Por ejemplo: Vida espiritual"/></label>
    {o.tipo==="libro"?<>
      <label>Portada (imagen){tiene("portada")&&<small> · ya tiene portada</small>}<input type="file" accept="image/*" onChange={e=>elegir({...archivos,portada:e.target.files?.[0]||null})}/></label>
      <label>PDF{tiene("pdf")&&<small> · ya tiene PDF</small>}<input type="file" accept="application/pdf,.pdf" onChange={e=>elegir({...archivos,pdf:e.target.files?.[0]||null})}/></label>
      <label>EPUB{tiene("epub")&&<small> · ya tiene EPUB</small>}<input type="file" accept="application/epub+zip,.epub" onChange={e=>elegir({...archivos,epub:e.target.files?.[0]||null})}/></label>
    </>:<>
      <label>Enlace<input value={o.enlace} onChange={poner("enlace")} placeholder="https://aguillenpeche.github.io/…"/></label>
      <label>Icono<select value={o.icono} onChange={poner("icono")}>{ICONOS.map(i=><option key={i}>{i}</option>)}</select></label>
    </>}
    {estado&&<p className="estado" role="status">{estado}</p>}
    <div className="botones"><button type="button" onClick={cancelar}>Cancelar</button><button className="primario">Guardar</button></div>
  </form>;
}

function Gestion(){
  const [dentro,entrar]=useState<boolean|null>(null);
  const [obras,poner]=useState<Obra[]>([]),[rev,ponerRev]=useState(0),[bizum,ponerBizum]=useState("");
  const [editando,editar]=useState<Obra|null>(null),[aviso,avisar]=useState("");
  async function cargar(){
    const c=await leerCatalogo();poner(c.obras);ponerRev(c.rev);ponerBizum(c.bizum);
  }
  useEffect(()=>{void cuentaActual().then(c=>{const ok=c?.id==="A";entrar(ok);if(ok)void cargar()})},[]);
  async function publicar(lista:Obra[]){
    const c=await leerCatalogo();
    if(c.rev!==rev)throw Error("Otro cambio");
    await guardarCatalogo(lista,rev);poner(lista);ponerRev(rev+1);
  }
  async function guardar(o:Obra,archivos:Record<string,File|null>){
    const nueva={...o,id:o.id||id(),partes:{...(o.partes||{})},revision:Date.now()};
    for(const parte of ["portada","pdf","epub"]){
      const f=archivos[parte];if(!f)continue;
      avisar("Subiendo "+parte.toUpperCase()+"…");
      const datos=parte==="portada"?await reducir(f):await f.arrayBuffer();
      const antes=nueva.partes[parte]||0;
      const n=await subirArchivo(nueva.id,parte,datos,(p:number)=>avisar("Subiendo "+parte.toUpperCase()+"… "+Math.round(p*100)+" %"));
      if(antes>n)await borrarArchivo(nueva.id,parte,antes).catch(()=>{});
      nueva.partes[parte]=n;
      if(parte!=="portada"){
        const fs=(nueva.formatos||[]).filter(x=>x.formato!==parte.toUpperCase());
        fs.push({formato:parte.toUpperCase(),bytes:datos.byteLength});nueva.formatos=fs;
      }
    }
    nueva.portada=!!nueva.partes.portada;
    const pdf=nueva.formatos?.find(x=>x.formato==="PDF")||nueva.formatos?.[0];
    nueva.formato=pdf?.formato||"";nueva.bytes=pdf?.bytes||0;
    const lista=obras.some(x=>x.id===nueva.id)?obras.map(x=>x.id===nueva.id?nueva:x):[nueva,...obras];
    await publicar(lista);editar(null);avisar("Guardado.");
  }
  async function quitar(o:Obra){
    if(!confirm("¿Quitar «"+o.titulo+"» de la Biblioteca?"))return;
    try{
      await publicar(obras.filter(x=>x.id!==o.id));
      for(const [p,n] of Object.entries(o.partes||{}))await borrarArchivo(o.id,p,n).catch(()=>{});
      avisar("Quitado.");
    }catch{avisar("No se ha podido quitar. Actualiza la página e inténtalo de nuevo.")}
  }
  async function mover(i:number,d:number){
    const l=[...obras],j=i+d;if(j<0||j>=l.length)return;[l[i],l[j]]=[l[j],l[i]];
    try{await publicar(l)}catch{avisar("No se ha podido cambiar el orden.")}
  }
  async function anadirApps(){
    const nuevas=APPS.filter(a=>!obras.some(o=>o.tipo==="app"&&o.enlace===a.enlace)).map(a=>({id:id(),tipo:"app",tema:"Aplicaciones",formato:"",bytes:0,portada:false,...a}) as Obra);
    try{await publicar([...obras,...nuevas]);avisar(nuevas.length+" aplicaciones añadidas.")}catch{avisar("No se han podido añadir.")}
  }
  async function verPortada(o:Obra){
    try{const b=await leerArchivo(o,"portada");window.open(URL.createObjectURL(b),"_blank")}catch{}
  }
  if(dentro===null)return <p className="tarjeta">Comprobando…</p>;
  if(!dentro)return <Acceso listo={()=>{entrar(true);void cargar()}}/>;
  if(editando)return <Editor obra={editando} guardar={guardar} cancelar={()=>editar(null)}/>;
  return <main>
    <header className="cabecera"><h1>Biblioteca · <span>gestión</span></h1>
      <button onClick={()=>{void salirNube().then(()=>entrar(false))}}>Salir</button></header>
    {aviso&&<p className="estado" role="status">{aviso}</p>}
    <div className="acciones">
      <button className="primario" onClick={()=>editar({id:"",tipo:"libro",titulo:"",descripcion:"",tema:"",enlace:"",icono:"misal",formato:"",bytes:0,portada:false})}>Añadir libro o app</button>
      <button onClick={anadirApps}>Añadir las apps del grupo</button>
    </div>
    <section className="tarjeta">
      <h2>Colaborar con Bizum</h2>
      <label>Móvil para Bizum (vacío = desactivado)<input inputMode="numeric" value={bizum} onChange={e=>ponerBizum(e.target.value.replace(/\D/g,"").slice(0,9))}/></label>
      <button onClick={()=>{if(bizum&&!/^[67]\d{8}$/.test(bizum))return avisar("El móvil debe tener 9 cifras y empezar por 6 o 7.");void guardarAjustes({bizum}).then(()=>avisar("Bizum guardado.")).catch(()=>avisar("No se ha podido guardar."))}}>Guardar Bizum</button>
    </section>
    <ul className="lista">{obras.map((o,i)=><li key={o.id} className="tarjeta">
      <div><small>{o.tipo==="app"?"Aplicación":"Libro"}{o.tema?" · "+o.tema:""}</small><strong>{o.titulo}</strong>
        <span>{o.tipo==="libro"?(o.formatos||[]).map(f=>f.formato+" "+peso(f.bytes)).join(" · ")||"Sin archivos":o.enlace}</span></div>
      <div className="botones">
        <button aria-label="Subir" onClick={()=>mover(i,-1)}>↑</button><button aria-label="Bajar" onClick={()=>mover(i,1)}>↓</button>
        {o.portada&&<button onClick={()=>verPortada(o)}>Portada</button>}
        <button onClick={()=>editar(o)}>Editar</button><button onClick={()=>quitar(o)}>Quitar</button>
      </div>
    </li>)}</ul>
    {!obras.length&&<p className="tarjeta">Todavía no hay nada en la Biblioteca.</p>}
  </main>;
}
createRoot(document.getElementById("gestion")!).render(<Gestion/>);
