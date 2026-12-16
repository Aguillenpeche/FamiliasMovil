import React,{useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import "./estilo.css";

type Edicion={formato:string;bytes:number};
type Recurso={formatos?:Edicion[];id:string;titulo:string;descripcion:string;tipo:"app"|"libro";icono:string;enlace:string;formato:string;bytes:number;portada:boolean};
type Fondo={obras:Recurso[];bizum:string;fin:number};
const url="https://familias-el-berrueco.pages.dev/api/biblioteca";
const llave="biblioteca.eb.1", temporal=llave+".inicio";
const hex=(bytes:Uint8Array)=>Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
function solicitud(token:string,sufijo="",accion?:unknown){
  return fetch(url+sufijo,{method:accion?"POST":"GET",mode:"cors",cache:"no-store",credentials:"omit",
    redirect:"error",referrerPolicy:"no-referrer",keepalive:!!accion,
    headers:{"X-Biblioteca":"1",...(token?{"X-EB-Sesion":token}:{}),...(accion?{"Content-Type":"application/json"}:{})},
    body:accion?JSON.stringify(accion):undefined});
}
async function entrar(){
  const prueba=hex(crypto.getRandomValues(new Uint8Array(32)));
  const reto=hex(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(prueba))));
  sessionStorage.removeItem(llave);
  sessionStorage.setItem(temporal,prueba);
  location.replace(new URL("../react/biblioteca.html#"+reto,location.href));
}
function Cubierta({o,obtener}:{o:Recurso;obtener:(o:Recurso,parte:string)=>Promise<Blob>}){
  const [src,asignar]=useState("");
  useEffect(()=>{
    let activo=true,local="";
    if(o.portada)void obtener(o,"portada").then(blob=>{if(activo){local=URL.createObjectURL(blob);asignar(local)}}).catch(()=>{});
    return ()=>{activo=false;if(local)URL.revokeObjectURL(local)};
  },[o]);
  const foto=src||(!o.portada && o.icono?"./iconos/"+o.icono+".png":"");
  return foto?<img className="foto" src={foto} alt=""/>:<div className="foto inicial" aria-hidden>{o.titulo.slice(0,1)}</div>;
}
const volverABizum=llave+".colaborar";
function LogoBizum(){
  return <img className="bizum" src="./bizum.svg" width="100" height="30" alt="Bizum"/>;
}
function BotonBizum({abrir}:{abrir:()=>void}){
  return <button className="colaborar" type="button" aria-haspopup="dialog" onClick={abrir}>
    Colaborar con <LogoBizum/>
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
function Descargas({obra,descarga,guardar}:{obra:Recurso;descarga:string;guardar:(o:Recurso,tipo:string)=>void}){
  const lista=obra.formatos||[{formato:obra.formato,bytes:obra.bytes}];
  return <div className="descargas" role="group" aria-label={"Descargas de "+obra.titulo}>
    {lista.filter(f=>["PDF","EPUB"].includes(f.formato)).map(({formato,bytes})=>{
      const pdf=formato==="PDF",activo=descarga===obra.id+"."+formato;
      const peso=bytes<1048576?Math.max(1,Math.round(bytes/1024))+" KB":(bytes/1048576).toLocaleString("es-ES",{maximumFractionDigits:1})+" MB";
      return <button key={formato} className={"edicion "+formato} disabled={!!descarga}
        aria-label={"Descargar "+formato+" de "+obra.titulo+" ("+peso+")"} aria-busy={activo}
        onClick={()=>guardar(obra,formato)}>
        <svg width="22" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {pdf?<path d="M14 2H5a1 1 0 0 0-1 1v18a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V8l-6-6v6h6M8 12h8M8 16h6"/>:
          <path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14M6 9h2m-2 4h2m8-4h2m-2 4h2"/>}
        </svg>
        <span>{formato}<em aria-live="polite">{activo?"Bajando…":peso}</em></span>
        <svg className="flecha" width="15" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 2v10m-4-4 4 4 4-4M3 13v4h14v-4"/></svg>
      </button>;
    })}
  </div>;
}
function Biblioteca(){
  const [fondo,mostrar]=useState<Fondo|null>(null),[espera,esperar]=useState(true),[aviso,avisar]=useState("");
  const [filtro,filtrar]=useState("Todo"),[busca,buscar]=useState(""),[descarga,descargar]=useState("");
  const [apoyo,verApoyo]=useState(false);
  const token=useRef(""), reloj=useRef<number>(0),secuencia=useRef(0);
  function cerrar(msg:string){
    ++secuencia.current;
    window.clearTimeout(reloj.current);token.current="";
    try{sessionStorage.removeItem(llave);sessionStorage.removeItem(temporal);sessionStorage.removeItem(volverABizum)}catch{}
    verApoyo(false);mostrar(null);esperar(false);avisar(msg);filtrar("Todo");buscar("");
  }
  async function abrir(colaborar=false){
    verApoyo(false);esperar(true);
    try{
      if(colaborar)sessionStorage.setItem(volverABizum,"1");
      else sessionStorage.removeItem(volverABizum);
      await entrar();
    }catch{cerrar("Abre la biblioteca en el navegador y permite guardar la sesión de esta pestaña.")}
  }
  async function actualizar(){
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
      mostrar({...lista,bizum});esperar(false);avisar("");
      if(sessionStorage.getItem(volverABizum)){
        sessionStorage.removeItem(volverABizum);
        verApoyo(true);
      }
    }catch{if(turno===secuencia.current)cerrar("No se pudo consultar la biblioteca. Comprueba tu conexión y vuelve a entrar.")}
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
          const r=await solicitud("","",{accion:"canjear",pase,prueba});
          if(!r.ok)throw Error();
          const datos=await r.json();
          if(!/^[a-f0-9]{64}$/.test(datos.token))throw Error();
          sessionStorage.setItem(llave,datos.token);
        }
        token.current=sessionStorage.getItem(llave)||"";
        if(token.current)await actualizar();else esperar(false);
      }catch{cerrar("No se pudo completar el acceso. Vuelve a entrar con tu cuenta de Familias.")}
    }
    void iniciar();
    const recargar=()=>{if(!document.hidden && token.current)void actualizar()};
    const volver=(e:PageTransitionEvent)=>{if(e.persisted)location.reload()};
    document.addEventListener("visibilitychange",recargar);window.addEventListener("pageshow",volver);
    return ()=>{document.removeEventListener("visibilitychange",recargar);window.removeEventListener("pageshow",volver);window.clearTimeout(reloj.current)};
  },[]);
  async function obtener(o:Recurso,parte:string){
    const t=token.current;
    const r=await solicitud(t,"?id="+encodeURIComponent(o.id)+"&parte="+parte);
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
      const a=document.createElement("a");a.href=URL.createObjectURL(blob);
      a.download=o.titulo.replace(/[/\\:*?"<>|]+/g,"-")+"."+formato.toLowerCase();
      document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch{if(token.current)avisar("No se ha podido descargar el libro. Actualiza la página para comprobar si sigue disponible.")}
    finally{descargar("")}
  }
  const limpia=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim();
  const lista=fondo?.obras.filter(o=>(filtro==="Todo"||filtro===(o.tipo==="app"?"Aplicaciones":"Libros"))&&limpia(o.titulo+" "+o.descripcion).includes(limpia(busca)))||[];
  const salir=()=>{const t=token.current;cerrar("Has salido de la biblioteca.");void solicitud(t,"",{accion:"salir"}).catch(()=>avisar("Se ha cerrado esta pestaña. Si compartes el dispositivo, sal también de Familias."))};
  return <div className={"web "+(fondo?"dentro":"fuera")}>
    <header><img className="marca" src="./marca.svg" alt=""/>
      {fondo?<div className="acciones">
        {fondo.bizum&&<BotonBizum abrir={()=>verApoyo(true)}/>}
        <button className="salir" onClick={salir}>Salir</button>
      </div>:<span>Familias</span>}</header>
    {!fondo?<main className="inicio">
      <div className="saludo">
        <h1>Biblioteca de<br/>las familias<span>.</span></h1>
        <p>Libros y aplicaciones para las familias del grupo. Entra con tu cuenta habitual para acceder gratis a la colección.</p>
        {espera?<p role="status">Comprobando el acceso…</p>:<button className="primario" onClick={()=>abrir()}>Entrar con Familias</button>}
        {aviso&&<p role="status">{aviso}</p>}
        {!espera&&<div className="apoyo">
          <BotonBizum abrir={()=>verApoyo(true)}/>
          <p>Tu donativo nos ayuda a seguir creando libros y aplicaciones para las familias.</p>
        </div>}
      </div>
      <div className="pueblo"><img src="../pueblo.svg" alt="" /></div>
    </main>:<main className="coleccion">
      <div className="titulo"><h1>Biblioteca<span>.</span></h1>
        <input type="search" value={busca} onChange={e=>buscar(e.target.value)} placeholder="Buscar por título o tema" aria-label="Buscar en la biblioteca"/></div>
      <nav aria-label="Colección">{["Todo","Libros","Aplicaciones"].map(f=><button key={f} onClick={()=>filtrar(f)} aria-pressed={filtro===f}>{f}</button>)}</nav>
      {aviso&&<p role="alert">{aviso}</p>}
      {!lista.length&&<p className="vacio">{busca?"No hay resultados para esa búsqueda.":filtro==="Libros"?"Los libros aparecerán aquí en cuanto se publiquen.":"Todavía no hay publicaciones en esta sección."}</p>}
      <div className="obras">{lista.map(o=><article key={o.id} className={o.tipo}>
        <Cubierta o={o} obtener={obtener}/>
        <div><small>{o.tipo==="app"?"Aplicación":"Libro"}</small>
        <h2>{o.titulo}</h2>{o.descripcion&&<p>{o.descripcion}</p>}
        {o.tipo==="libro"?<Descargas obra={o} descarga={descarga} guardar={guardar}/>:
        <a className="accion" href={o.enlace} target="_blank" rel="noopener noreferrer">Abrir aplicación</a>}
        </div></article>)}</div>
      {lista.some(o=>o.tipo==="app")&&<details><summary>Cómo instalar una aplicación en el móvil</summary>
        <p>Abre la aplicación que quieras instalar. En iPhone o iPad, usa Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». En Android, abre el menú de Chrome y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</p>
      </details>}
    </main>}
    {apoyo&&<Donativo key={fondo?.bizum} numero={fondo?.bizum} entrar={()=>abrir(true)} cerrar={()=>verApoyo(false)}/>}
  </div>;
}
createRoot(document.getElementById("biblioteca")!).render(<Biblioteca/>);
