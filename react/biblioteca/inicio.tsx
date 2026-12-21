import React,{useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {createRoot} from "react-dom/client";
import "./estilo.css";
import {Orden,useOrden,Temas,porTemas,temaDe,normalizar} from "./Orden";
import "./orden.css";
import {Portadas,usePortada} from "./portadas";
import {Visor,descargarArchivo} from "./Visor";
import {Instalar,instalada} from "./Instalar";
import {GuiaInstalacion,iconoApp} from "./GuiaInstalacion";

type Edicion={formato:string;bytes:number};
type Recurso={formatos?:Edicion[];id:string;titulo:string;descripcion:string;tipo:"app"|"libro";icono:string;enlace:string;formato:string;bytes:number;portada:boolean;tema?:string;revision?:number};
type Fondo={obras:Recurso[];bizum:string;fin:number};
import {aplicarVia,solicitud,sesionGuardada} from "./red.js";
aplicarVia();
const llave="biblioteca.eb.1", temporal=llave+".inicio";
const hex=(bytes:Uint8Array)=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
async function entrar(){
  const prueba=hex(crypto.getRandomValues(new Uint8Array(32)));
  const reto=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(prueba))));
  sessionStorage.removeItem(llave);
  sessionStorage.setItem(temporal,prueba);
  const acceso=instalada()?"./biblioteca.html":"../react/biblioteca.html";
  location.replace(new URL(acceso+"#"+reto,location.href));
}
const ediciones=(o:Recurso)=>o.formatos??[{formato:o.formato,bytes:o.bytes}];
const tienePDF=(o:Recurso)=>o.tipo==="libro"&&ediciones(o).some(f=>f.formato==="PDF");
const claveFoto=(o:Recurso,ciclo:number)=>o.portada?o.id+":"+(o.revision??ciclo):"";
function Cubierta({o,album,ciclo,obtener,abrir}:{o:Recurso;album:Portadas;ciclo:number;
  obtener:(o:Recurso,parte:string,signal:AbortSignal)=>Promise<Blob>;abrir:()=>void}){
  const {marco,src}=usePortada(album,claveFoto(o,ciclo),signal=>obtener(o,"portada",signal));
  const foto=src||(!o.portada&&o.icono?iconoApp(o.icono):"");
  const cubierta=<span ref={marco} className="marco-foto" aria-hidden="true">
    {foto?<img className="foto" src={foto} decoding="async" alt=""/>:
      <span className="foto inicial">{o.titulo.slice(0,1)}</span>}
  </span>;
  if(o.tipo==="app")return <a className="abrir-portada" href={o.enlace} target="_blank" rel="noopener noreferrer"
    aria-label={"Abrir "+o.titulo+" en otra pestaña"} tabIndex={-1}>{cubierta}</a>;
  return tienePDF(o)?<button type="button" className="abrir-portada" onClick={abrir}
    aria-label={"Abrir "+o.titulo+" en el visor PDF"}>{cubierta}</button>:cubierta;
}
const volverABizum=llave+".colaborar";
function LogoBizum(){
  return <img className="bizum" src="./bizum.svg" width="100" height="30" alt="Bizum"/>;
}
function BotonBizum({abrir}:{abrir:()=>void}){
  return <button className="colaborar" type="button" aria-haspopup="dialog" onClick={abrir}>
    <span>Colaborar con</span><LogoBizum/>
  </button>;
}
function Donativo({numero,entrar,cerrar}:{numero?:string;entrar:()=>void;cerrar:()=>void}){
  const ventana=useRef<HTMLDialogElement>(null);
  const telefono=useRef<HTMLElement>(null);
  const [mensaje,informar]=useState("");
  useEffect(()=>{
    const dialogo=ventana.current!;
    dialogo.showModal();
    return ()=>dialogo.close();
  },[]);
  async function copiar(){
    if(!numero)return;
    try{
      await navigator.clipboard.writeText(numero);
      informar("Número copiado");
    }catch{
      const seleccion=window.getSelection();
      if(seleccion && telefono.current){
        telefono.current.classList.add("copiable");
        seleccion.removeAllRanges();
        seleccion.selectAllChildren(telefono.current);
      }
      informar("Mantén pulsado el número y elige «Copiar».");
    }
  }
  return <dialog className="donativo" ref={ventana} aria-labelledby="apoyo-titulo" onClose={cerrar}
    onClick={e=>{if(e.target===e.currentTarget)ventana.current?.close()}}>
    <div className="contenido-apoyo">
      <button className="cerrar-apoyo" type="button" aria-label="Cerrar" onClick={()=>ventana.current?.close()}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M6 18L18 6"/></svg>
      </button>
      <LogoBizum/>
      <h2 id="apoyo-titulo">Apoya nuevos proyectos</h2>
      <p>Con tu ayuda podemos seguir ofreciendo libros y aplicaciones gratis a las familias.</p>
      {numero===undefined ? <>
        <p>Entra con tu cuenta de Familias para ver el número de Bizum.</p>
        <button className="primario" type="button" onClick={entrar}>Entrar con Familias</button>
      </> : numero ? <>
        <p>Desde la app de tu banco, envía la cantidad que quieras a este móvil.</p>
        <strong className="telefono" ref={telefono}>{numero.match(/.{3}/g)?.join(" ")}</strong>
        <button className="primario" type="button" onClick={copiar}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          Copiar número
        </button>
        <div className="estado-copia" role="status">{mensaje}</div>
      </> : <p>Las aportaciones están desactivadas en este momento.</p>}
    </div>
  </dialog>;
}
function TipoObra({tipo}:{tipo:Recurso["tipo"]}){
  const app=tipo==="app";
  return <small>
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {app?<>
        <rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/>
        <rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>
      </>:<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14"/>}
    </svg>
    {app?"Aplicación":"Libro"}
  </small>;
}

function AccionesObra({obra,descarga,guardar,abrir}:{obra:Recurso;descarga:string;guardar:(o:Recurso,tipo:string)=>void;abrir:()=>void}){
  if(obra.tipo==="app")return <div className="acciones-obra">
    <a className="accion" href={obra.enlace} target="_blank" rel="noopener noreferrer"
      aria-label={"Abrir aplicación "+obra.titulo+" en otra pestaña"}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M14 3h7v7m0-7L10 14M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>
      </svg>
      Abrir aplicación
    </a>
  </div>;
  return <div className="acciones-obra descargas" role="group" aria-label={"Formatos de "+obra.titulo}>
    {ediciones(obra).filter(f=>["PDF","EPUB"].includes(f.formato)).sort((a,b)=>a.formato===b.formato?0:a.formato==="PDF"?-1:1).map(({formato,bytes})=>{
      const pdf=formato==="PDF",activo=descarga===obra.id+"."+formato;
      const peso=bytes<1048576?Math.max(1,Math.round(bytes/1024))+" KB":(bytes/1048576).toLocaleString("es-ES",{maximumFractionDigits:1})+" MB";
      const accion=pdf?"Leer PDF":"Descargar EPUB";
      return <button key={formato} className={"edicion "+formato} disabled={!pdf&&!!descarga}
        aria-label={accion+" de "+obra.titulo+" ("+peso+")"} aria-busy={activo}
        onClick={()=>pdf?abrir():guardar(obra,formato)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {pdf?<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>:
          <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>}
        </svg>
        <span>{accion}<em aria-live="polite">{activo?"Bajando…":peso}</em></span>
      </button>;
    })}
  </div>;
}
function Biblioteca(){
  const [fondo,mostrar]=useState<Fondo|null>(null),[espera,esperar]=useState(true),[aviso,avisar]=useState("");
  const [filtro,filtrar]=useState("Todo"),[busca,buscar]=useState(""),[descarga,descargar]=useState("");
  const [album]=useState(()=>new Portadas()),[libro,leer]=useState("");
  const ciclo=useRef(0);
  const [tema,elegirTema]=useState("");
  const {orden,cambiar,ordenar}=useOrden();
  const [conectada,conectar]=useState(()=>navigator.onLine);
  const [apoyo,verApoyo]=useState(false);
  const token=useRef(""), reloj=useRef<number>(0),secuencia=useRef(0);
  function cerrar(msg:string){
    ++secuencia.current;
    window.clearTimeout(reloj.current);token.current="";
    try{sessionStorage.removeItem(llave);sessionStorage.removeItem(temporal);sessionStorage.removeItem(volverABizum)}catch{}
    album.cerrar();leer("");cambiar("ultimos");elegirTema("");verApoyo(false);mostrar(null);esperar(false);avisar(msg);filtrar("Todo");buscar("");
  }
  async function abrir(colaborar=false){
    if(!navigator.onLine){conectar(false);return esperar(false)}
    verApoyo(false);esperar(true);
    try{
      if(colaborar)sessionStorage.setItem(volverABizum,"1");
      else sessionStorage.removeItem(volverABizum);
      await entrar();
    }catch{cerrar("Abre la biblioteca en el navegador y permite guardar la sesión de esta pestaña.")}
  }
  async function actualizar(){
    if(!navigator.onLine){esperar(false);return}
    const turno=++secuencia.current,actual=token.current;
    try{
      const res=await solicitud(actual);
      if(turno!==secuencia.current)return;
      if(res.status===401)return cerrar("Tu sesión ha terminado. Vuelve a entrar con Familias.");
      if(!res.ok)throw Error();
      const lista=await res.json() as Fondo;
      if(turno!==secuencia.current)return;
      if(!Array.isArray(lista.obras)||!Number.isSafeInteger(lista.fin))throw Error();
      const plazo=lista.fin*1000-Date.now();
      if(plazo<=0)return cerrar("Tu sesión ha caducado.");
      window.clearTimeout(reloj.current);
      reloj.current=window.setTimeout(()=>cerrar("Tu sesión ha terminado."),Math.min(plazo,2147483647));
      // El móvil procede de la sesión y no se incluye en el código público ni en el almacenamiento web.
      const bizum=typeof lista.bizum==="string" && /^[67]\d{8}$/.test(lista.bizum)?lista.bizum:"";
      // Los catálogos sin revisión individual se renuevan al volver tras dos minutos.
      if(Date.now()-ciclo.current>120000)ciclo.current=Date.now();
      album.conservar(new Set(lista.obras.filter(o=>o.portada).map(o=>claveFoto(o,ciclo.current))));
      leer(id=>lista.obras.some(o=>o.id===id&&tienePDF(o))?id:"");
      mostrar({...lista,bizum});esperar(false);avisar("");
      if(sessionStorage.getItem(volverABizum)){
        sessionStorage.removeItem(volverABizum);
        verApoyo(true);
      }
    }catch{
      if(!navigator.onLine){esperar(false);return}
      if(turno===secuencia.current){
        esperar(false);
        avisar("No se ha podido actualizar la colección. Comprueba tu conexión.");
      }
    }
  }
  useEffect(()=>{
    async function iniciar(){
      const hash=location.hash;history.replaceState(null,"",location.pathname);
      if(hash==="#entrar")return abrir();
      try{
        if(hash.startsWith("#pase=")){
          const pase=hash.slice(6),prueba=sessionStorage.getItem(temporal);
          sessionStorage.removeItem(temporal);
          if(!prueba||!/^[a-f0-9]{64}$/.test(pase))throw Error();
          const r=await solicitud("",{accion:"canjear",pase,prueba});
          if(!r.ok)throw Error();
          const datos=await r.json();
          if(!/^[a-f0-9]{64}$/.test(datos.token))throw Error();
          sessionStorage.setItem(llave,datos.token);
        }
        token.current=sessionStorage.getItem(llave)||"";
        if(!token.current&&await sesionGuardada()){
          token.current=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,"0")).join("");
          sessionStorage.setItem(llave,token.current);
        }
        if(token.current)await actualizar();else esperar(false);
      }catch{cerrar("No se pudo completar el acceso. Vuelve a entrar con tu cuenta de Familias.")}
    }
    void iniciar();
    const recargar=()=>{if(!document.hidden && token.current)void actualizar()};
    const volver=(e:PageTransitionEvent)=>{if(e.persisted)location.reload()};
    const red=()=>{conectar(navigator.onLine);if(navigator.onLine)recargar()};
    window.addEventListener("online",red);window.addEventListener("offline",red);
    document.addEventListener("visibilitychange",recargar);window.addEventListener("pageshow",volver);
    return ()=>{
      window.removeEventListener("online",red);window.removeEventListener("offline",red);
      album.cerrar();document.removeEventListener("visibilitychange",recargar);window.removeEventListener("pageshow",volver);window.clearTimeout(reloj.current)};
  },[]);
  async function obtener(o:Recurso,parte:string,signal?:AbortSignal){
    const t=token.current;
    const r=await solicitud(t,{accion:"archivo",id:o.id,parte},signal);
    if(r.status===401 && t===token.current)cerrar("Vuelve a entrar con tu cuenta de Familias.");
    if(!r.ok)throw Error();
    const blob=await r.blob();
    if(t!==token.current || !blob.size)throw Error();
    return blob;
  }
  async function guardar(o:Recurso,formato:string){
    if(descarga)return;
    avisar("");descargar(o.id+"."+formato);
    try{
      const blob=await obtener(o,o.formatos?formato.toLowerCase():"libro");
      descargarArchivo(blob,o.titulo,formato);
    }catch{if(token.current)avisar("No se ha podido descargar el libro. Actualiza la página para comprobar si sigue disponible.")}
    finally{descargar("")}
  }
  const reintentar=()=>{esperar(true);avisar("");void actualizar()};
  const seleccionado=fondo?.obras.find(o=>o.id===libro&&tienePDF(o));
  const filtradas=fondo?.obras.filter(o=>filtro==="Todo"||filtro===(o.tipo==="app"?"Aplicaciones":"Libros"))||[];
  const {secciones,temas,valor,total}=porTemas(ordenar(filtradas,filtro==="Todo"),tema,normalizar(busca));
  const hayApps=secciones.some(g=>g.obras.some(o=>o.tipo==="app"));
  const salir=()=>{const t=token.current;cerrar("Has salido de la biblioteca.");void solicitud(t,{accion:"salir"}).catch(()=>avisar("Se ha cerrado esta pestaña. Si compartes el dispositivo, sal también de Familias."))};
  const libros=fondo?.obras.filter(o=>o.tipo==="libro").length||0;
  const apps=(fondo?.obras.length||0)-libros;
  return <div className={"web "+(fondo?"dentro":"fuera")}>
    {token.current&&createPortal(<button type="button" className="salir" onClick={salir}>Salir</button>,document.getElementById("acciones-barra")!)}
    {!conectada&&<p role="status" className="sin-red">Sin conexión. Para acceder a la colección necesitas internet.</p>}
    {!fondo?<main className="inicio-sala">
      <section className="ficha-inicio" aria-labelledby="saludo">
        <div className="arco">
          <h1 id="saludo">Libros y<br/>aplicaciones</h1>
        </div>
        <div className="contenido-acceso">
          <h2>Biblioteca de las familias</h2>
          <p>Entra con tu cuenta de Familias para leer los libros y acceder a las aplicaciones del grupo.</p>
          {espera?<p role="status">Comprobando el acceso…</p>:token.current?
            <button type="button" className="primario" disabled={!conectada} onClick={reintentar}>Reintentar</button>
            :<button className="primario" disabled={!conectada} onClick={()=>abrir()}>Entrar con Familias <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg></button>}
          {aviso&&<p className="aviso" role="status">{aviso}</p>}
          {!espera&&<div className="apoyo"><BotonBizum abrir={()=>verApoyo(true)}/></div>}
        </div>
      </section>
      <Instalar/>
    </main>:<main className="coleccion envoltorio">
      <div className="arco">
        <h1>La colección</h1>
        <p>{libros} {libros===1?"libro":"libros"} · {apps} {apps===1?"app":"apps"}</p>
      </div>
      <div className="herramientas">
      <nav className="segmentos" aria-label="Colección">{["Todo","Libros","Aplicaciones"].map(f=><button key={f} onClick={()=>{filtrar(f);if(tema!=="*")elegirTema("")}} aria-pressed={filtro===f}>{f}</button>)}</nav>
      <label className="buscador">
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 5 5"/></svg>
        <input type="search" value={busca} onChange={e=>buscar(e.target.value)} placeholder="Título o tema" aria-label="Buscar en la biblioteca"/>
      </label>
      <div className="ordenar">
        <Temas temas={temas} valor={valor} cambiar={elegirTema}/>
        <Orden orden={orden} cambiar={cambiar} todo={filtro==="Todo"}/>
      </div></div>
      <div className="cuenta"><span role="status">{total} {total===1?"resultado":"resultados"}</span>
        {fondo.bizum&&<BotonBizum abrir={()=>verApoyo(true)}/>}</div>
      {aviso&&<p className="aviso" role="alert">{aviso} <button type="button" disabled={!conectada||espera} onClick={reintentar}>Actualizar</button></p>}
      {!total&&<p className="vacio">{busca||valor&&valor!=="*"?"No hay resultados para esa búsqueda.":filtro==="Libros"?"Los libros aparecerán aquí en cuanto se publiquen.":"Todavía no hay publicaciones en esta sección."}
        {(busca||valor)&&<button type="button" onClick={()=>{buscar("");elegirTema("")}}>Quitar filtros</button>}</p>}
      <div className="obras paso" key={filtro}>{secciones.map(g=><React.Fragment key={g.nombre}>
        {g.nombre&&<h2 className="grupo-tema">{g.nombre}<b>{g.obras.length}</b></h2>}
        {g.obras.map(o=><article key={o.id} className={o.tipo}>
          <Cubierta o={o} album={album} ciclo={ciclo.current} obtener={obtener} abrir={()=>leer(o.id)}/>
          <div className="datos-obra">
            <TipoObra tipo={o.tipo}/>
            <h2>{o.titulo}</h2>
            {!g.nombre&&temaDe(o)!=="Sin clasificar"&&<p className="tema-obra">{temaDe(o)}</p>}
            {o.descripcion&&<p>{o.descripcion}</p>}
          </div>
          <AccionesObra obra={o} descarga={descarga} guardar={guardar} abrir={()=>leer(o.id)}/>
        </article>)}
      </React.Fragment>)}</div>
      {hayApps&&<GuiaInstalacion/>}
      <div className="pie-sala"><Instalar/></div>
    </main>}
    {seleccionado&&<Visor key={seleccionado.id} titulo={seleccionado.titulo}
      obtener={signal=>obtener(seleccionado,seleccionado.formatos?"pdf":"libro",signal)} cerrar={()=>leer("")}/>}
    {apoyo&&<Donativo key={fondo?.bizum} numero={fondo?.bizum} entrar={()=>abrir(true)} cerrar={()=>verApoyo(false)}/>}
  </div>;
}
createRoot(document.getElementById("biblioteca")!).render(<Biblioteca/>);
