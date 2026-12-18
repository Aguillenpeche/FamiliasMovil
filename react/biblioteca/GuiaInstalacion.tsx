import React,{useState} from "react";
import "./guia.css";

const iconos:Record<string,string>=import.meta.env.ICONOS_APPS??{};
export function iconoApp(nombre:string){
  return iconos[nombre]??"./iconos/"+nombre+".png";
}

function PortadaGuia(){
  return <summary>
    <span className="guia-paisaje" aria-hidden="true">
      <img className="guia-pueblo" src="../pueblo.svg" alt="" />
      <span className="guia-telefono">
        {["misal","oraciones","mental","familias","circulo","cesta"].map(icono=>
          <img key={icono} src={iconoApp(icono)} width="48" height="48" alt=""/>)}
      </span>
      <svg className="guia-estrellas" viewBox="0 0 160 110" fill="#ffda98">
        <path d="M17 23q0 8-7 9 7 0 7 9 1-9 7-9-6-1-7-9M35 10q0 5-4 5 4 0 4 5 1-5 5-5-4 0-5-5M148 55q0 7-6 7 6 1 6 8 1-7 7-8-6 0-7-7"/>
        <circle cx="7" cy="51" r="1.5"/><circle cx="139" cy="84" r="1.5"/>
      </svg>
    </span>
    <span className="guia-nombre">Cómo instalar una aplicación en el móvil</span>
    <span className="guia-abrir" aria-hidden="true">
      <span>Ver guía</span><span>Cerrar guía</span>
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 8 5 5 5-5"/></svg>
    </span>
  </summary>;
}

function Navegador({android}:{android:boolean}){
  return <svg width="25" height="25" viewBox="0 0 32 32" aria-hidden="true">
    {android ? <>
      <circle cx="16" cy="16" r="15" fill="#1e9855"/>
      <path d="M3 8.5A15 15 0 0 1 29.4 9H16L10 19.5Z" fill="#e94436"/>
      <path d="M29.27 9A15 15 0 0 1 16 31l6.03-11.42L16 9Z" fill="#fabc10"/>
      <circle cx="16" cy="16" r="6.8" fill="#2981ef" stroke="white" strokeWidth="1.8"/>
    </> : <>
      <circle cx="16" cy="16" r="15" fill="#137cea"/>
      <circle cx="16" cy="16" r="12" fill="none" stroke="white" strokeWidth="2.7" strokeDasharray=".75 2.39"/>
      <path fill="white" d="m5 27 9-13 4 4Z"/>
      <path fill="#ff422f" stroke="#f33c27" strokeWidth=".8" d="m27 5-9 13-4-4Z"/>
    </>}
  </svg>;
}

// Las ilustraciones señalan el control en el navegador. Las instrucciones también se leen sin ellas.
function Toque({x,y,ancho=0}:{x:number;y:number;ancho?:number}){
  return <g transform={`translate(${x} ${y})`}>
    <g fill="#ffc15b" fillOpacity={ancho?0:.14} stroke="#e89830" strokeWidth="2">
      {ancho ? <rect x={-ancho/2} y="-17" width={ancho} height="34" rx="17"/> : <circle r="19"/>}
    </g>
    <path d="M2 5q-2-5 2-6 3-1 5 3l5 9c0-4 5-6 8-2 2-4 7-4 9-1 3-2 7-1 9 3l2 5q2 5 0 11l-1 4-20 8-4-4L1 26q-5-3-2-7 2-2 6 0l6 2Z" fill="white" stroke="#173955" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" transform={`translate(${ancho?ancho*.25:4} 7) scale(.66)`}/>
  </g>;
}

function Barra({android}:{android:boolean}){
  return <g stroke="#45607c" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {android ? <>
      <path d="m24 44 9-8 9 8v9h-6v-6h-6v6h-6Z"/>
      <rect x="53" y="31" width="114" height="26" rx="13" fill="#e9eff6" stroke="none"/>
      <path d="M65 41h3m4 0h5m-12 6h7m3 0h2" strokeWidth="1.5"/>
      <circle cx="70" cy="41" r="1.7" strokeWidth="1.5"/><circle cx="74" cy="47" r="1.7" strokeWidth="1.5"/>
      <path d="M87 44h62" stroke="#a8bacb" strokeWidth="4"/>
      <rect x="180" y="36" width="16" height="16" rx="4"/>
      {[36,44,52].map(y=><circle key={y} cx="226" cy={y} r="2.1" fill="#143d62" stroke="none"/>)}
    </> : <>
      <path d="m41 35-9 9 9 9m36-18 9 9-9 9"/>
      <path stroke="#0566c2" d="M127 41h-4v14h18V41h-4m-5 6V31m-5 5 5-5 5 5"/>
      <path d="M179 39q-5-3-10-2v15q5-1 10 2 5-3 10-2V37q-5-1-10 2v15"/>
      <rect x="219" y="40" width="14" height="14" rx="3"/><path d="M224 40v-2a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-2"/>
    </>}
  </g>;
}

function Dibujo({paso,android}:{paso:number;android:boolean}){
  return <div className="guia-dibujo" aria-hidden="true">
    <svg viewBox="0 0 264 88" fill="#162f47" fontSize="13" fontWeight="680">
      <rect x="11" y={paso===3?8:20} width="242" height={paso===3?72:48} rx="15" fill="white" className="guia-sombra"/>
      {paso===1 ? <>
        <Barra android={android}/>
        <Toque x={android?226:132} y={44}/>
      </> : paso===2 ? android ? <>
        <g fill="none" stroke="#234a69" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M42 35H29q-2 0-2 2v14q0 2 2 2h13q2 0 2-2v-3m-8-8v8m-4-4h8"/>
        </g>
        <text x="54" y="41">Instalar y crear</text><text x="54" y="56">acceso directo</text>
        <path d="m223 39 5 5-5 5" fill="none" stroke="#234a69" strokeWidth="2" strokeLinecap="round"/>
        <Toque x={226} y={44}/>
      </> : <>
        <text x="25" y="49">Añadir a pantalla de inicio</text>
        <g fill="none" stroke="#173955" strokeWidth="1.8" strokeLinecap="round">
          <rect x="215" y="34" width="20" height="20" rx="4"/>
          <path d="M225 39v10m-5-5h10"/>
        </g>
        <Toque x={225} y={44}/>
      </> : android ? <>
        <text x="25" y="33" fontSize="14">¿Instalar aplicación?</text>
        <text x="84" y="61" fill="#185ca7">Cancelar</text>
        <rect x="158" y="43" width="80" height="26" fill="#0c63c6" rx="15"/>
        <text x="175" y="61" fill="white">Instalar</text>
        <Toque x={198} y={56} ancho={88}/>
      </> : <>
        <text x="26" y="33" fill="#56708c">Cancelar</text>
        <text x="196" y="33" fill="#075eb3" fontWeight="800">Añadir</text>
        <path d="M25 42h210" stroke="#e4ecf1"/>
        <text x="26" y="65">Abrir como app web</text>
        <rect x="186" y="50" width="38" height="21" rx="10.5" fill="#28b761"/>
        <circle cx="213" cy="60.5" r="8.5" fill="white"/>
        <Toque x={216} y={27} ancho={62}/>
      </>}
    </svg>
  </div>;
}

const pasosSafari=[
  ["Pulsa Compartir","Si no ves el icono de la flecha, abre el menú de página de Safari."],
  ["Añade el icono","Elige «Añadir a pantalla de inicio». En el iPad, busca en «Ver más»."],
  ["Confirma la instalación","Activa «Abrir como app web» si aparece y toca «Añadir»."]
];
const pasosChrome=[
  ["Abre el menú","Pulsa los tres puntos a la derecha de la barra de direcciones de Chrome."],
  ["Busca esta opción","Toca «Instalar y crear acceso directo». En algunas versiones verás «Añadir a pantalla de inicio»."],
  ["Pulsa Instalar","Confirma la instalación y busca el icono junto a tus otras aplicaciones."]
];

export function GuiaInstalacion(){
  return <details className="guia" onToggle={e=>{
    const guia=e.currentTarget;
    if(e.target===guia && guia.open && guia.getBoundingClientRect().bottom>window.innerHeight){
      guia.scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
    }
  }}>
    <PortadaGuia/>
    <PasosInstalacion/>
  </details>;
}

export function PasosInstalacion({biblioteca=false}:{biblioteca?:boolean}){
  const [sistema,elegir]=useState(()=>{
    if(/Android/i.test(navigator.userAgent))return "android";
    if(!biblioteca||/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.maxTouchPoints>1)return "ios";
    return "pc";
  });
  const android=sistema==="android";
  return <div className="guia-interior">
      <div className="guia-sistemas" role="group" aria-label="Elige tu dispositivo">
        <button type="button" aria-pressed={sistema==="ios"} onClick={()=>elegir("ios")}>
          <Navegador android={false}/>iPhone y iPad
        </button>
        <button type="button" aria-pressed={android} onClick={()=>elegir("android")}>
          <Navegador android/>Android
        </button>
        {biblioteca&&<button type="button" aria-pressed={sistema==="pc"} onClick={()=>elegir("pc")}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4M7 21h10"/>
          </svg>Ordenador
        </button>}
      </div>
      {sistema==="pc"?<div className="guia-pc">
        <h3>Google Chrome</h3>
        <p>Busca el icono de instalación en la barra de direcciones y confirma con <strong>Instalar</strong>. También puedes hacerlo desde el menú de los tres puntos.</p>
        <h3>Safari en Mac</h3>
        <p>Abre <strong>Archivo</strong>, selecciona <strong>Añadir al Dock</strong> y confirma con <strong>Añadir</strong>.</p>
      </div>:<div key={sistema} className="guia-instrucciones">
        {biblioteca?<p className="guia-previo">Con esta página abierta en <strong>{android?"Chrome":"Safari"}</strong>, sigue estos tres pasos.</p>
        :<p className="guia-previo">Pulsa <strong>«Abrir aplicación»</strong> en la ficha y sigue estos pasos en <strong>{android?"Chrome":"Safari"}</strong>.</p>}
        <ol role="list">
          {(android?pasosChrome:pasosSafari).map(([titulo,texto],i)=>
            <li key={titulo}>
              <Dibujo paso={i+1} android={android}/>
              <h3><span aria-hidden="true">{i+1}</span>{titulo}</h3>
              <p>{texto}</p>
            </li>)}
        </ol>
        <details className="guia-ayuda">
          <summary>¿No encuentras la opción?</summary>
          <p>{android?"Si el menú ofrece «Instalar aplicación», pulsa ahí. Si solo ves «Crear acceso directo», puedes pulsarlo y elegir «Añadir» para abrir la aplicación desde un icono de Chrome.":"En el iPhone, baja hasta el final de la lista de Compartir. Toca «Editar acciones» y pulsa el signo + junto a «Añadir a pantalla de inicio»."}</p>
        </details>
      </div>}
    </div>;
}
