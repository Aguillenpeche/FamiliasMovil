import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document = { documentElement: { dataset: { mode: 'familias', individual: '1' } } };
globalThis.location = new URL('https://example.invalid/FamiliasMovil/react/entrar.html?via=alternativa');
const memoria = new Map();
globalThis.localStorage = { getItem:k=>memoria.get(k), setItem:(k,v)=>memoria.set(k,v),removeItem:k=>memoria.delete(k) };
const acceso = await import('../app/acceso.js?via');
const directa = 'https://familias-el-berrueco.pages.dev/api/grupo';
const alternativa = 'https://familias-acceso-agp.netlify.app/api/grupo';
const sesion = 'a'.repeat(64);
test('El enlace directo elige la vía alternativa sin incluir la sesión en ninguna dirección',async t=>{
  assert.ok(acceso.viaAlternativa());
  assert.equal(acceso.otraVia(),'./entrar.html?via=directa');
  const red=t.mock.method(globalThis,'fetch',async(u,o)=>{
    assert.equal(u,alternativa);
    assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.cache,'no-store');
    assert.equal(o.headers['X-Sesion'],undefined);
    if(JSON.parse(o.body).accion==='entrar'){
      assert.equal(o.headers.Authorization,undefined);
      return Response.json({sesion,familia:'ejemplo',fin:Math.floor(Date.now()/1000)+3600});
    }
    assert.equal(o.headers.Authorization,'Bearer '+sesion);
    return Response.json({ok:true});
  });
  await acceso.autenticar('Solo para este test');
  await acceso.pedir('vigente');
  assert.equal(red.mock.callCount(),2);
  assert.deepEqual([...memoria.values()],['alternativa']);
  await acceso.cerrarAcceso();
});
test('Una página de acceso de red no cierra la sesión, un rechazo explícito sí',async t=>{
  let salidas=0;
  acceso.prepararAcceso('movil',()=>salidas++);
  acceso.recordar(sesion,Math.floor(Date.now()/1000)+3600);
  let html=true;
  t.mock.method(globalThis,'fetch',async()=>html?new Response('Acceso',{status:401,headers:{'Content-Type':'text/html'}}):Response.json({error:'Caducada'},{status:401}));
  await assert.rejects(acceso.pedir('vigente'),{status:502});assert.equal(salidas,0);
  html=false;
  await assert.rejects(acceso.pedir('vigente'),{status:401});assert.equal(salidas,1);
});
test('No se vuelve a mandar una contraseña ni una escritura por otra vía',async t=>{
  const red=t.mock.method(globalThis,'fetch',async()=>{throw new TypeError('sin conexión')});
  await assert.rejects(acceso.autenticar('ejemplo'));
  await assert.rejects(acceso.servidor.escribir('datos.json','{}','version',sesion));
  assert.deepEqual(red.mock.calls.map(c=>c.arguments[0]),[alternativa,alternativa]);
  acceso.elegirVia(false);
  await assert.rejects(acceso.autenticar('ejemplo'));
  assert.equal(red.mock.calls[2].arguments[0],directa);
  assert.equal(memoria.size,0);
});
test('Un parámetro de la URL no puede redirigir las claves a otro servidor',async t=>{
  globalThis.location=new URL('https://example.invalid/FamiliasMovil/react/?via=https://example.invalid');
  const otra=await import('../app/acceso.js?otro');
  const red=t.mock.method(globalThis,'fetch',async()=>{throw new TypeError()});
  await assert.rejects(otra.autenticar('ejemplo'));
  assert.equal(red.mock.calls[0].arguments[0],directa);
});
