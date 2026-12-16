import {useEffect,useRef,useState} from "react";

type Obtener=(signal:AbortSignal)=>Promise<Blob>;
type Tarea={cargar:Obtener;control:AbortController;recibir:Set<(b:Blob)=>void>;activa:boolean};

// Cada sesión tiene su propio álbum. Solo almacena portadas, nunca libros ni credenciales.
export class Portadas{
  private fotos=new Map<string,Blob>();
  private pendientes=new Map<string,Tarea>();
  private activas=0;
  private bytes=0;
  private borrar(clave:string){
    this.bytes-=this.fotos.get(clave)?.size||0;
    this.fotos.delete(clave);
  }
  conservar(claves:Set<string>){
    for(const clave of this.fotos.keys())if(!claves.has(clave))this.borrar(clave);
    for(const [clave,t] of this.pendientes)if(!claves.has(clave)){
      t.control.abort();this.pendientes.delete(clave);
    }
  }
  cerrar(){this.conservar(new Set())}
  pedir(clave:string,cargar:Obtener,mostrar:(b:Blob)=>void){
    const guardada=this.fotos.get(clave);
    if(guardada){
      this.fotos.delete(clave);this.fotos.set(clave,guardada);
      mostrar(guardada);
      return ()=>{};
    }
    let tarea=this.pendientes.get(clave);
    if(!tarea){
      tarea={cargar,control:new AbortController(),recibir:new Set(),activa:false};
      this.pendientes.set(clave,tarea);
    }
    tarea.recibir.add(mostrar);
    this.avanzar();
    return ()=>{
      tarea.recibir.delete(mostrar);
      if(!tarea.recibir.size&&!tarea.activa&&this.pendientes.get(clave)===tarea)this.pendientes.delete(clave);
    };
  }
  private avanzar(){
    for(const [clave,t] of this.pendientes){
      if(this.activas>=4)break;
      if(t.activa)continue;
      this.activas++;t.activa=true;
      void t.cargar(t.control.signal).then(b=>{
        if(t.control.signal.aborted||!b.size)return;
        this.fotos.set(clave,b);this.bytes+=b.size;
        while(this.fotos.size>48||this.bytes>12*1024*1024)this.borrar(this.fotos.keys().next().value!);
        for(const mostrar of t.recibir)mostrar(b);
      }).catch(()=>{/* Mantiene el marcador y permite reintentar al volver a la ficha. */}).finally(()=>{
        if(this.pendientes.get(clave)===t)this.pendientes.delete(clave);
        this.activas--;this.avanzar();
      });
    }
  }
}

export function usePortada(album:Portadas,clave:string,cargar:Obtener){
  const marco=useRef<HTMLSpanElement>(null);
  const [imagen,asignar]=useState({clave:"",src:""});
  const obtener=useRef(cargar);
  obtener.current=cargar;
  useEffect(()=>{
    const nodo=marco.current;
    if(!nodo||!clave)return;
    let url="",soltar:(()=>void)|undefined;
    function cerca(visible:boolean){
      if(visible&&!soltar){
        soltar=album.pedir(clave,obtener.current,b=>{
          url=URL.createObjectURL(b);asignar({clave,src:url});
        });
      }else if(!visible&&soltar){
        soltar();soltar=undefined;
        if(url){URL.revokeObjectURL(url);url="";asignar({clave:"",src:""})}
      }
    }
    const observador=typeof IntersectionObserver==="undefined"?null:
      new IntersectionObserver(([entrada])=>cerca(entrada.isIntersecting),{rootMargin:"300px 0px"});
    if(observador)observador.observe(nodo);else cerca(true);
    return ()=>{observador?.disconnect();soltar?.();if(url)URL.revokeObjectURL(url)};
  },[album,clave]);
  return {marco,src:imagen.clave===clave?imagen.src:""};
}
