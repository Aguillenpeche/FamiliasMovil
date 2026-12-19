"use strict";
// El único HTML guardado es la entrada pública. La lista se genera durante la compilación.
const raiz=self.registration.scope;
const prefijo="biblioteca-familias:"+raiz+":";
const almacen=prefijo+"5644face64ca03c1";
const ficheros=new Set(["./","./assets/index-DF2KTnXv.js","./manifest.webmanifest","./sala-v1.js","./sala-v1.css","./lectura-v2.webp","./bizum.svg","./morado-180.png","./morado-192.png","./morado-512.png","./morado-adaptable-512.png","../pueblo.svg","../manrope.woff2"].map(ruta=>new URL(ruta,raiz).href));

self.addEventListener("install",e=>e.waitUntil((async()=>{
  const cache=await caches.open(almacen);
  await cache.addAll([...ficheros].map(u=>new Request(u,{credentials:"omit",cache:"reload",redirect:"error"})));
  await self.skipWaiting();
})()));

self.addEventListener("activate",e=>e.waitUntil((async()=>{
  const antiguas=(await caches.keys()).filter(k=>k.startsWith(prefijo)&&k!==almacen);
  await Promise.all(antiguas.map(k=>caches.delete(k)));
  await self.clients.claim();
})()));

self.addEventListener("fetch",e=>{
  const r=e.request;
  if(r.method!=="GET")return;
  const u=new URL(r.url);
  if(u.origin!==self.location.origin)return;
  // Nunca se guardan las consultas privadas, el acceso, el panel, las portadas o los libros.
  const entrada=r.mode==="navigate"&&(u.pathname===new URL(raiz).pathname||u.pathname===new URL("index.html",raiz).pathname);
  if(entrada){
    e.respondWith((async()=>{
      try{
        const res=await fetch(r,{cache:"no-cache"});
        if(res.status<500)return res;
      }catch{}
      return (await caches.match(raiz,{cacheName:almacen}))||Response.error();
    })());
    return;
  }
  if(!ficheros.has(u.href)||u.href===raiz)return;
  e.respondWith(caches.match(u.href,{cacheName:almacen}).then(res=>res||fetch(r)));
});
