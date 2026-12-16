import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {PasosInstalacion} from "./GuiaInstalacion";
import "./instalar.css";

type Oferta = Event & {prompt:()=>Promise<void>;userChoice:Promise<{outcome:string}>};
const ventana=matchMedia("(display-mode: standalone)");
export function instalada(){
  return ventana.matches||(navigator as Navigator & {standalone?:boolean}).standalone===true;
}
let oferta:Oferta|undefined,agregada=false;
window.addEventListener("beforeinstallprompt",e=>{
  if(instalada())return;
  e.preventDefault();oferta=e as Oferta;
});
window.addEventListener("appinstalled",()=>{agregada=true;oferta=undefined});

if(import.meta.env.PROD&&window.isSecureContext&&"serviceWorker" in navigator){
  void navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(()=>{
    // El sitio sigue funcionando en los navegadores que desactiven la instalación.
  });
}

function Ayuda({cerrar}:{cerrar:()=>void}){
  const dialogo=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const d=dialogo.current!;
    d.showModal();
    return ()=>d.close();
  },[]);
  return <dialog ref={dialogo} className="instalacion" aria-labelledby="nombre-instalacion"
    onCancel={e=>{e.preventDefault();cerrar()}} onClick={e=>{if(e.target===e.currentTarget)cerrar()}}>
    <div className="guia">
      <div className="instalar-cab">
        <img src="./biblioteca-180.png" width="56" height="56" alt=""/>
        <h2 id="nombre-instalacion">Instalar Biblioteca</h2>
        <button type="button" onClick={cerrar} aria-label="Cerrar instrucciones">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6"/></svg>
        </button>
      </div>
      <PasosInstalacion biblioteca/>
    </div>
  </dialog>;
}

export function Instalar({compacto=false}:{compacto?:boolean}){
  const [oculto,ocultar]=useState(()=>instalada()||agregada),[ayuda,explicar]=useState(false);
  useEffect(()=>{
    const revisar=()=>{ocultar(instalada()||agregada);explicar(false)};
    ventana.addEventListener("change",revisar);
    window.addEventListener("appinstalled",revisar);
    return ()=>{
      ventana.removeEventListener("change",revisar);
      window.removeEventListener("appinstalled",revisar);
    };
  },[]);
  async function instalar(){
    const invitacion=oferta;
    if(!invitacion)return explicar(true);
    oferta=undefined;
    try{
      await invitacion.prompt();
      if((await invitacion.userChoice).outcome==="accepted")ocultar(true);
    }catch{explicar(true)}
  }
  if(oculto)return compacto?null:<span>Familias</span>;
  return <>
    <button className="instalar" type="button" onClick={instalar} aria-label="Instalar Biblioteca" aria-haspopup="dialog">
      <svg width="20" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>
      </svg>
      {compacto?"Instalar":"Instalar Biblioteca"}
    </button>
    {ayuda&&createPortal(<Ayuda cerrar={()=>explicar(false)}/>,document.body)}
  </>;
}
