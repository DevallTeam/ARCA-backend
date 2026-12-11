import { randomUUID } from 'node:crypto';
const B=process.env.API_URL??'http://localhost:3000', K=process.env.APP_API_KEY??'dev-api-key-change-me-0123456789', DEV=randomUUID();
const h=(extra={})=>({'content-type':'application/json','x-api-key':K,'x-device-id':DEV,...extra});
const rec=(over={})=>({
  id:randomUUID(),deviceId:DEV,registrador:'Ana',formVersion:'1.0.0',
  startedAt:'2026-12-09T10:00:00-05:00',endedAt:'2026-12-09T10:10:00-05:00',createdAt:'2026-12-09T10:10:00-05:00',
  consent:'si',context:{evento:'inundacion',punto:'vivienda',canton:'1301',parroquia:'130150',comunidad:'Centro'},
  head:{docTipo:'cedula',docNum:'1710034065',nombres:'Maria Perez',edad:34,sexo:'mujer',cond:['embarazada'],celular:'0991234567'},
  hayMas:'si',members:[{docTipo:'cedula',docNum:'0926687856',nombres:'Juan Perez',edad:4,sexo:'hombre',cond:['ninguna'],estado:'presente'}],
  vivienda:{danoViv:'parcial',ubic:'vivienda',bienes:['ropa']},medioVida:{medio:'comercio',afMv:'parcial',perd:['local']},
  necesidades:{nec:['alimentos','agua']},ayuda:{organizacion:'Cruz Roja',tipos:['alimentos'],detalle:'1 kit'},
  gps:{lat:-1.05,lng:-80.45,accuracy:12.5,capturedAt:'2026-12-09T10:09:00-05:00'},...over});
const j=async(r)=>{const t=await r.text();try{return [r.status,JSON.parse(t)]}catch{return [r.status,t.slice(0,120)]}};
const a=rec(), b=rec({head:{...rec().head,docNum:'1710034065'}}), bad=rec({context:{evento:'x',punto:'vivienda',canton:'1301',parroquia:'130150',comunidad:'C'}});
console.log('sin key', (await fetch(B+'/sync/ping')).status);
console.log('key mala', (await fetch(B+'/sync/ping',{headers:{'x-api-key':'x'}})).status);
console.log('ping', await j(await fetch(B+'/sync/ping',{headers:h()})));
console.log('lote', JSON.stringify(await j(await fetch(B+'/sync/records',{method:'POST',headers:h(),body:JSON.stringify({records:[a,b,bad]})}))));
console.log('reintento', JSON.stringify(await j(await fetch(B+'/sync/records',{method:'POST',headers:h(),body:JSON.stringify({records:[a,b]})}))));
console.log('otro device', JSON.stringify(await j(await fetch(B+'/sync/records',{method:'POST',headers:h({'x-device-id':randomUUID()}),body:JSON.stringify({records:[rec()]})}))));
const lr=await j(await fetch(B+'/sync/records',{headers:h()})); console.log('restore', lr[0], lr[1].items?.length);
const [,login]=await j(await fetch(B+'/auth/login',{method:'POST',headers:h(),body:JSON.stringify({email:'admin@admin.com',password:'123Root'})}));
console.log('login', !!login.accessToken, login.user);
console.log('login mal', (await fetch(B+'/auth/login',{method:'POST',headers:h(),body:JSON.stringify({email:'admin@admin.com',password:'nope'})})).status);
const A=(extra={})=>({'x-api-key':K,authorization:'Bearer '+login.accessToken,...extra});
console.log('admin sin token',(await fetch(B+'/admin/stats',{headers:{'x-api-key':K}})).status);
console.log('stats', JSON.stringify((await j(await fetch(B+'/admin/stats',{headers:A()})))[1]).slice(0,700));
const li=await j(await fetch(B+'/admin/records?pageSize=5',{headers:A()})); console.log('records',li[0],li[1].total,JSON.stringify(li[1].items[0]).slice(0,300));
console.log('detail', (await j(await fetch(B+'/admin/records/'+a.id,{headers:A()})))[0]);
console.log('dups', JSON.stringify((await j(await fetch(B+'/admin/duplicates',{headers:A()})))[1]).slice(0,500));
console.log('hist', JSON.stringify((await j(await fetch(B+'/admin/duplicates/cedula/1710034065',{headers:A()})))[1]).slice(0,200));
console.log('filtro', (await j(await fetch(B+'/admin/records?q=maria&canton=1301&from=2026-12-01&to=2026-12-31',{headers:A()})))[1].total);
const x=await fetch(B+'/admin/export.xlsx',{headers:A()}); console.log('xlsx',x.status,x.headers.get('content-type'),(await x.arrayBuffer()).byteLength);
console.log('delete', JSON.stringify(await j(await fetch(B+'/sync/records/'+a.id,{method:'DELETE',headers:h()}))), JSON.stringify(await j(await fetch(B+'/sync/records/'+a.id,{method:'DELETE',headers:h()}))));
// Misma persona registrada otra vez pero SIN ayuda, con lugar de entrega distinto: registro repetido, no ayuda repetida.
const sin=rec({head:{...rec().head,docNum:'0926687856',nombres:'Juan Perez'},members:[],hayMas:'no',ayuda:{tipos:['ninguna']},
  entrega:{mismaUbicacion:false,lat:-1.06,lng:-80.46,referencia:'Casa de la hermana'}});
console.log('sin ayuda', JSON.stringify(await j(await fetch(B+'/sync/records',{method:'POST',headers:h(),body:JSON.stringify({records:[sin]})}))));
const d2=(await j(await fetch(B+'/admin/records/'+sin.id,{headers:A()})))[1];
console.log('detalle sin ayuda', d2.recibioAyuda, d2.organizacion, d2.entregaMisma, d2.entregaLat, d2.entregaReferencia, JSON.stringify(d2.persons.map(p=>[p.vecesRegistrado,p.ayudasRecibidas])));
const st=(await j(await fetch(B+'/admin/stats',{headers:A()})))[1].totals;
console.log('stats repetidos', st.registrosSinAyuda, st.personasConRegistroMultiple, st.personasConAyudaMultiple);
const dr=(await j(await fetch(B+'/admin/duplicates?tipo=registro',{headers:A()})))[1], da=(await j(await fetch(B+'/admin/duplicates?tipo=ayuda',{headers:A()})))[1];
console.log('dups registro', dr.total, JSON.stringify(dr.items.map(i=>[i.docNum,i.registros,i.ayudas])), 'dups ayuda', da.total, JSON.stringify(da.items.map(i=>[i.docNum,i.registros,i.ayudas])));
const x2=await fetch(B+'/admin/export.xlsx',{headers:A()}); console.log('xlsx 2',x2.status,(await x2.arrayBuffer()).byteLength);
console.log('dups tras delete', (await j(await fetch(B+'/admin/duplicates',{headers:A()})))[1].total);
console.log('docs', (await fetch(B+'/docs')).status, (await fetch(B+'/openapi.json')).status, (await fetch(B+'/health')).status);
