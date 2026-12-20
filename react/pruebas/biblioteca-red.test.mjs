import test from 'node:test';
import assert from 'node:assert/strict';
import { solicitud, guardarVia, viaGuardada, comprobarDirecta } from '../biblioteca/red.js';

const memoria = new Map();
globalThis.sessionStorage = {
  setItem:(k,v)=>memoria.set(k,v), getItem:k=>memoria.get(k), removeItem:k=>memoria.delete(k)
};
const sesion = 'a'.repeat(64);
const servidor = 'https://familias-el-berrueco.pages.dev/api/';
const enlace = 'https://familias-acceso-agp.netlify.app/api/biblioteca';
test.beforeEach(()=>memoria.clear());

test('Se comprueba la conexión del grupo y la del catálogo sin enviar credenciales',async t=>{
  const red=t.mock.method(globalThis,'fetch',async(u,o)=>{
    assert.equal(o.credentials,'omit');
    assert.equal(o.cache,'no-store');
    assert.equal(o.headers.Authorization,undefined);
    assert.equal(o.headers['X-EB-Sesion'],undefined);
    if(u===servidor+'grupo')assert.deepEqual(JSON.parse(o.body),{accion:'vigente',admin:false,version:2});
    else assert.equal(u,servidor+'biblioteca');
    return Response.json({error:'Sin sesión'},{status:401});
  });
  assert.equal(await comprobarDirecta(servidor+'grupo'),true);
  assert.equal(red.mock.callCount(),2);
});

test('El catálogo puede cambiar de conexión y un libro conserva la vía que respondió',async t=>{
  const red=t.mock.method(globalThis,'fetch',async(u,o)=>{
    if (u===servidor+'biblioteca') throw new TypeError('sin conexión directa');
    assert.equal(u,enlace);
    assert.equal(o.headers.Authorization,'Bearer '+sesion);
    assert.equal(o.headers['X-EB-Sesion'],undefined);
    assert.equal(o.method,'POST');
    const datos=JSON.parse(o.body);
    if(datos.accion==='catalogo')return Response.json({obras:[]});
    assert.deepEqual(datos,{accion:'archivo',id:'libro-1',parte:'epub'});
    return new Response(new Uint8Array([0,255,1]),{headers:{'Content-Type':'application/epub+zip'}});
  });
  assert.deepEqual(await (await solicitud(sesion)).json(),{obras:[]});
  assert.equal(viaGuardada(),true);
  const bytes=await (await solicitud(sesion,{accion:'archivo',id:'libro-1',parte:'epub'})).arrayBuffer();
  assert.deepEqual([...new Uint8Array(bytes)],[0,255,1]);
  assert.equal(red.mock.callCount(),3);
  assert.deepEqual([...memoria.values()],['alternativa']);
});

test('Un rechazo o límite de intentos se respeta sin cambiar de vía',async t=>{
  const estados=[401,403,429];
  const red=t.mock.method(globalThis,'fetch',async()=>Response.json({error:'No permitido'},{status:estados.shift()}));
  for (const status of [401,403,429]) assert.equal((await solicitud(sesion)).status,status);
  assert.equal(red.mock.callCount(),3);
  assert.equal(viaGuardada(),false);
});

test('Una interrupción no duplica el canje ni el cierre de sesión',async t=>{
  const red=t.mock.method(globalThis,'fetch',async()=>{throw new TypeError('respuesta perdida')});
  await assert.rejects(solicitud('',{accion:'canjear',pase:'b'.repeat(64),prueba:'c'.repeat(64)}));
  assert.equal(viaGuardada(),true);
  await assert.rejects(solicitud(sesion,{accion:'salir'}));
  assert.equal(red.mock.callCount(),2);
});

test('Cancelar el visor no lanza otra descarga en segundo plano',async t=>{
  guardarVia(true);
  const control=new AbortController();
  const red=t.mock.method(globalThis,'fetch',async(u,o)=>{
    control.abort();
    throw o.signal.reason;
  });
  await assert.rejects(solicitud(sesion,{accion:'archivo',id:'libro-2',parte:'pdf'},control.signal));
  assert.equal(red.mock.callCount(),1);
  assert.equal(viaGuardada(),true);
});
