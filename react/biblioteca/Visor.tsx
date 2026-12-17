import {useEffect,useRef,useState} from "react";
import "./visor.css";

// Se reutiliza el motor PDF.js que ya sirve la biblioteca para extraer las portadas.
// No se importa al entrar en el catálogo, ni se comparte el archivo con un visor externo.
type Tarea={promise:Promise<void>;cancel:()=>void};
type Pagina={
  getViewport:(p:{scale:number})=>{width:number;height:number};
  render:(p:object)=>Tarea;
  getTextContent:()=>Promise<{items:{str?:string}[]}>;
  cleanup:()=>void;
};
type Libro={numPages:number;getPage:(n:number)=>Promise<Pagina>};
type Carga={promise:Promise<Libro>;destroy:()=>Promise<void>};
async function motor(){
  const ruta=new URL("./admin/parte-BMZGWDIJ.js",document.baseURI).href;
  const pdf=await import(/* @vite-ignore */ ruta);
  pdf.GlobalWorkerOptions.workerSrc=new URL("./admin/pdf-5.7.284.js",document.baseURI).href;
  return pdf;
}

export function descargarArchivo(blob:Blob,titulo:string,formato:string){
  const enlace=document.createElement("a");
  enlace.href=URL.createObjectURL(blob);
  enlace.download=titulo.replace(/[/\\:*?"<>|]+/g,"-")+"."+formato.toLowerCase();
  document.body.append(enlace);enlace.click();enlace.remove();
  window.setTimeout(()=>URL.revokeObjectURL(enlace.href),60000);
}

const trazos={
  cerrar:"M6 6l12 12M6 18 18 6",guardar:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
  anterior:"m15 5-7 7 7 7",siguiente:"m9 5 7 7-7 7",mas:"M5 12h14M12 5v14",menos:"M5 12h14",
  ajustar:"M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"
};
function Icono({tipo}:{tipo:keyof typeof trazos}){
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.95" aria-hidden="true"><path d={trazos[tipo]}/></svg>;
}

type Props={titulo:string;obtener:(s:AbortSignal)=>Promise<Blob>;cerrar:()=>void};
export function Visor({titulo,obtener,cerrar}:Props){
  const dialogo=useRef<HTMLDialogElement>(null),visor=useRef<HTMLDivElement>(null),hoja=useRef<HTMLDivElement>(null);
  const origen=useRef(obtener),dedo=useRef<{x:number;y:number}|null>(null);
  const [archivo,guardar]=useState<Blob>(),[libro,leer]=useState<Libro>();
  const [pagina,ir]=useState(1),[zoom,ampliar]=useState(1),[hueco,medir]=useState({w:0,h:0});
  const [aviso,informar]=useState("Abriendo el PDF…"),[error,fallo]=useState(""),[texto,contenido]=useState("");
  useEffect(()=>{
    const d=dialogo.current!,zona=visor.current!,control=new AbortController();
    d.showModal();
    const tam=new ResizeObserver(([{contentRect:r}])=>medir({w:r.width,h:r.height}));
    tam.observe(zona);
    let carga:Carga|undefined;
    async function abrir(){
      const peticion=origen.current(control.signal).then(b=>{
        if(!control.signal.aborted)guardar(b);
        return b;
      });
      const [blob,pdf]=await Promise.all([peticion,motor()]);
      const data=new Uint8Array(await blob.arrayBuffer());
      if(control.signal.aborted)return;
      const tarea:Carga=pdf.getDocument({data,useWasm:false,useWorkerFetch:false,enableXfa:false,
        isEvalSupported:false,maxImageSize:32000000});
      carga=tarea;
      const doc=await tarea.promise;
      if(!control.signal.aborted)leer(doc);
    }
    void abrir().catch(()=>{
      if(control.signal.aborted)return;
      informar("");fallo("No se ha podido abrir este PDF. Si está disponible, descárgalo para leerlo en tu dispositivo.");
    });
    return ()=>{
      control.abort();tam.disconnect();d.close();
      void carga?.destroy().catch(()=>{});
    };
  },[]);
  useEffect(()=>{
    if(!libro||!hueco.w||!hueco.h)return;
    const zona=visor.current!,papel=hoja.current!,lienzo=document.createElement("canvas");
    let activa=true,tarea:Tarea|undefined,p:Pagina|undefined;
    informar("Cargando la página "+pagina+"…");fallo("");contenido("");
    async function dibujar(){
      const page=await libro!.getPage(pagina);
      if(!activa)return;
      p=page;
      const base=page.getViewport({scale:1});
      const ajuste=Math.min(hueco.w/base.width,hueco.h/base.height);
      const escala=ajuste*zoom;
      const vista=page.getViewport({scale:escala});
      const densidad=Math.min(Math.max(1.5,devicePixelRatio),3,Math.sqrt(6000000/(vista.width*vista.height)),4096/Math.max(vista.width,vista.height));
      lienzo.width=Math.ceil(vista.width*densidad);lienzo.height=Math.ceil(vista.height*densidad);
      lienzo.style.width=vista.width+"px";lienzo.style.height=vista.height+"px";
      lienzo.setAttribute("aria-hidden","true");
      tarea=page.render({canvas:lienzo,viewport:vista,transform:[densidad,0,0,densidad,0,0],background:"#ffffff"});
      await tarea.promise;
      if(!activa)return;
      papel.replaceChildren(lienzo);zona.scrollTo(0,0);informar("");
      void page.getTextContent().then(({items})=>{
        if(activa)contenido(items.map(i=>i.str).filter(Boolean).join(" "));
      }).catch(()=>{});
    }
    void dibujar().catch(()=>{if(activa){informar("");fallo("No se puede mostrar esta página. Puedes descargar el PDF completo.")}});
    return ()=>{
      activa=false;tarea?.cancel();p?.cleanup();lienzo.remove();lienzo.width=0;lienzo.height=0;
    };
  },[libro,pagina,hueco,zoom]);

  function salto(n:number){if(libro&&Number.isInteger(n)&&n>=1&&n<=libro.numPages)ir(n)}
  return <dialog className="visor" ref={dialogo} aria-labelledby="titulo-visor"
    onCancel={e=>{e.preventDefault();cerrar()}}
    onClick={e=>{if(e.target===e.currentTarget)cerrar()}}
    onKeyDown={e=>{
      if(e.target instanceof HTMLInputElement)return;
      if(e.key==="ArrowLeft")salto(pagina-1);
      if(e.key==="ArrowRight")salto(pagina+1);
    }}>
    <div className="lector">
      <div className="lector-titulo">
        <h2 id="titulo-visor" title={titulo}>{titulo}</h2>
        <button type="button" className="lector-guardar" disabled={!archivo} aria-label="Descargar PDF" title="Descargar PDF"
          onClick={()=>archivo&&descargarArchivo(archivo,titulo,"PDF")}><Icono tipo="guardar"/><span>Descargar</span></button>
        <button type="button" aria-label="Cerrar visor" title="Cerrar" onClick={cerrar}><Icono tipo="cerrar"/></button>
      </div>
      <div className="lector-centro">
        <div className="lector-vista" ref={visor} tabIndex={-1}
          onTouchStart={e=>{
            const t=e.touches[0];dedo.current=zoom===1&&e.touches.length===1?{x:t.clientX,y:t.clientY}:null;
          }}
          onTouchEnd={e=>{
            const t=e.changedTouches[0],inicio=dedo.current;dedo.current=null;
            if(!inicio||!t)return;
            const dx=t.clientX-inicio.x;
            if(Math.abs(dx)>55&&Math.abs(dx)>2*Math.abs(t.clientY-inicio.y))salto(pagina+(dx>0?-1:1));
          }}>
          <div className="lector-hoja" ref={hoja}/>
          <p className="lector-texto">{texto}</p>
        </div>
        <div role="status" className="lector-estado">{error||aviso}</div>
      </div>
      <div className="lector-pie">
        <div>
          <button type="button" aria-label="Página anterior" onClick={()=>salto(pagina-1)} disabled={pagina===1}><Icono tipo="anterior"/></button>
          <form onSubmit={e=>{e.preventDefault();visor.current?.focus({preventScroll:true})}}>
            <input key={pagina} aria-label="Ir a página" disabled={!libro} inputMode="numeric" pattern="[0-9]*" defaultValue={pagina}
              onBlur={e=>{const n=Number(e.target.value);e.target.value=String(pagina);salto(n)}}/>
            <span aria-live="polite"><span className="lector-texto">Página {pagina} de </span><span aria-hidden="true"> / </span>{libro?.numPages||"…"}</span>
          </form>
          <button type="button" aria-label="Página siguiente" onClick={()=>salto(pagina+1)} disabled={!libro||pagina>=libro.numPages}><Icono tipo="siguiente"/></button>
        </div>
        <div>
          <button type="button" aria-label="Reducir" disabled={zoom===1} onClick={()=>ampliar(zoom-.5)}><Icono tipo="menos"/></button>
          <button type="button" aria-label="Ajustar página" title="Ajustar página" disabled={!libro} onClick={()=>ampliar(1)}>{zoom===1?<Icono tipo="ajustar"/>:zoom*100+"%"}</button>
          <button type="button" aria-label="Ampliar" disabled={!libro||zoom>=3} onClick={()=>ampliar(zoom+.5)}><Icono tipo="mas"/></button>
        </div>
      </div>
    </div>
  </dialog>;
}
