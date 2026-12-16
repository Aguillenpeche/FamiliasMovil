import React,{useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import "./estilo.css";

type Recurso={id:string;titulo:string;descripcion:string;tipo:"app"|"libro";icono:string;enlace:string;formato:string;bytes:number;portada:boolean};
type Fondo={obras:Recurso[];bizum:string;fin:number};
const url="https://tienda-el-berrueco.gracefulbookmark2.chatgpt.site/api/biblioteca";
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
function Colaborar({numero}:{numero:string}){
  const [texto,cambiar]=useState("Copiar número");
  return <details className="colaborar"><summary>Colaborar por Bizum</summary>
    <p>Todos los libros y aplicaciones son gratuitos. Si te apetece apoyar nuevos proyectos, puedes enviar una aportación voluntaria por Bizum.</p>
    <div><strong>{numero.match(/.{1,3}/g)?.join(" ")}</strong>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(numero);cambiar("Número copiado")}catch{cambiar("Selecciona el número para copiarlo")}}}>{texto}</button>
    </div>
  </details>;
}
function Biblioteca(){
  const [fondo,mostrar]=useState<Fondo|null>(null),[espera,esperar]=useState(true),[aviso,avisar]=useState("");
  const [filtro,filtrar]=useState("Todo"),[busca,buscar]=useState(""),[descarga,descargar]=useState("");
  const token=useRef(""), reloj=useRef<number>(0),secuencia=useRef(0);
  function cerrar(msg:string){
    ++secuencia.current;
    window.clearTimeout(reloj.current);token.current="";
    try{sessionStorage.removeItem(llave);sessionStorage.removeItem(temporal)}catch{}
    mostrar(null);esperar(false);avisar(msg);filtrar("Todo");buscar("");
  }
  async function abrir(){
    esperar(true);
    try{await entrar()}catch{cerrar("Abre la biblioteca en el navegador y permite guardar la sesión de esta pestaña.")}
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
      mostrar(lista);esperar(false);avisar("");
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
  async function guardar(o:Recurso){
    if(descarga)return;
    avisar("");descargar(o.id);
    try{
      const blob=await obtener(o,"libro");
      const a=document.createElement("a");a.href=URL.createObjectURL(blob);
      a.download=o.titulo.replace(/[/\\:*?"<>|]+/g,"-")+"."+o.formato.toLowerCase();
      document.body.append(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch{if(token.current)avisar("No se ha podido descargar el libro. Actualiza la página para comprobar si sigue disponible.")}
    finally{descargar("")}
  }
  const limpia=(s:string)=>s.toLowerCase().normalize("NFD").replace(/\p{M}/gu,"").trim();
  const lista=fondo?.obras.filter(o=>(filtro==="Todo"||filtro===(o.tipo==="app"?"Aplicaciones":"Libros"))&&limpia(o.titulo+" "+o.descripcion).includes(limpia(busca)))||[];
  const salir=()=>{const t=token.current;cerrar("Has salido de la biblioteca.");void solicitud(t,"",{accion:"salir"}).catch(()=>avisar("Se ha cerrado esta pestaña. Si compartes el dispositivo, sal también de Familias."))};
  return <div className={"web "+(fondo?"dentro":"fuera")}>
    <header><div className="marca"><img src="./marca.svg" alt=""/>El Berrueco</div>
      {fondo?<button className="salir" onClick={salir}>Salir</button>:<span>Familias</span>}</header>
    {!fondo?<main className="inicio">
      <div className="saludo">
        <p className="rotulo">El Berrueco</p>
        <h1>Biblioteca de<br/>las familias<span>.</span></h1>
        <p>Libros y aplicaciones para las familias del grupo. Entra con tu cuenta habitual para acceder gratis a la colección.</p>
        {espera?<p role="status">Comprobando el acceso…</p>:<button className="primario" onClick={abrir}>Entrar con Familias</button>}
        {aviso&&<p role="status">{aviso}</p>}
      </div>
      <div className="pueblo"><img src="../pueblo.svg" alt="" /></div>
    </main>:<main className="coleccion">
      <div className="titulo"><div><p className="rotulo">El Berrueco</p><h1>Biblioteca<span>.</span></h1></div>
        <input type="search" value={busca} onChange={e=>buscar(e.target.value)} placeholder="Buscar por título o tema" aria-label="Buscar en la biblioteca"/></div>
      <nav aria-label="Colección">{["Todo","Libros","Aplicaciones"].map(f=><button key={f} onClick={()=>filtrar(f)} aria-pressed={filtro===f}>{f}</button>)}</nav>
      {aviso&&<p role="alert">{aviso}</p>}
      {!lista.length&&<p className="vacio">{busca?"No hay resultados para esa búsqueda.":filtro==="Libros"?"Los libros aparecerán aquí en cuanto se publiquen.":"Todavía no hay publicaciones en esta sección."}</p>}
      <div className="obras">{lista.map(o=><article key={o.id} className={o.tipo}>
        <Cubierta o={o} obtener={obtener}/>
        <div><small>{o.tipo==="app"?"Aplicación":o.formato+" · "+(o.bytes/1048576).toLocaleString("es-ES",{maximumFractionDigits:1})+" MB"}</small>
        <h2>{o.titulo}</h2><p>{o.descripcion}</p>
        {o.tipo==="libro"?<button className="accion" disabled={!!descarga} onClick={()=>guardar(o)}>{descarga===o.id?"Descargando…":"Descargar "+o.formato}</button>:
        <a className="accion" href={o.enlace} target="_blank" rel="noopener noreferrer">Abrir aplicación</a>}
        </div></article>)}</div>
      {lista.some(o=>o.tipo==="app")&&<details><summary>Cómo instalar una aplicación en el móvil</summary>
        <p>Abre la aplicación que quieras instalar. En iPhone o iPad, usa Safari, pulsa Compartir y elige «Añadir a pantalla de inicio». En Android, abre el menú de Chrome y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</p>
      </details>}
      {fondo.bizum&&<Colaborar numero={fondo.bizum}/>}
    </main>}
  </div>;
}
createRoot(document.getElementById("biblioteca")!).render(<Biblioteca/>);
