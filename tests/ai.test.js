'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createHandler } = require('../server/school-ai');
const ctx = { school:'Escola de teste', conflict:{key:'sala|s1|a1+a2',tipo:'sala',titulo:'Sala reservada duas vezes',descricao:'Aulas sobrepostas na sala 1.'}, lessons:[{id:'a1',disciplina:'Matemática',professor:'Ana',turma:'6º A',sala:'Sala 1',horario:'Segunda, 08:00–08:50'}],options:[{id:'op_1',aulaId:'a1',texto:'Trocar para Sala 2'}] };
const env = { AI_ADMIN_SECRET:'a'.repeat(64), OPENAI_API_KEY:'test-ai', RESEND_API_KEY:'test-mail', MAIL_FROM:'Escola <avisos@example.org>',MAIL_ALLOWED_RECIPIENTS:'ana@example.org,gestao@example.org' };
async function fixture(t, overrides = {}, mock) {
 const calls=[];
 const provider = mock || (async (url,options) => {
  calls.push({url,options,body:JSON.parse(options.body)});
  if (url.includes('openai')) return new Response('data: '+JSON.stringify({choices:[{delta:{content:'Diagnóstico: sobreposição. Use op_1.'}}]})+'\n\ndata: [DONE]\n\n',{status:200});
  return Response.json({id:'mail-id'});
 });
 const server=http.createServer(createHandler({...env,...overrides},provider));
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base=`http://127.0.0.1:${server.address().port}`;
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const post=(data,cookie='',origin=base)=>fetch(base,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin,Cookie:cookie},body:JSON.stringify(data)});
 const login=async()=>{const res=await post({action:'login',code:env.AI_ADMIN_SECRET}); assert.equal(res.status,200);return res.headers.get('set-cookie').split(';')[0];};
 return {post,login,calls,base};
}
test('sem configuração: falha fechada, sem acesso ao provedor',async t=>{const f=await fixture(t,{AI_ADMIN_SECRET:''});const r=await f.post({action:'status'});assert.equal(r.status,503);assert.equal(f.calls.length,0);});
test('rejeita visitante e código incorreto',async t=>{const f=await fixture(t);assert.equal((await f.post({action:'analyze',context:ctx})).status,401);assert.equal((await f.post({action:'login',code:'admin123'})).status,401);assert.equal(f.calls.length,0);});
test('rejeita outra origem e cookie adulterado',async t=>{const f=await fixture(t);const c=await f.login();assert.equal((await f.post({action:'status'},c,'https://outro.example')).status,403);assert.equal((await f.post({action:'status'},c+'fake')).status,401);});
test('cookie HttpOnly, status autorizado e logout revoga no navegador',async t=>{const f=await fixture(t);const r=await f.post({action:'login',code:env.AI_ADMIN_SECRET});assert.match(r.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);const c=r.headers.get('set-cookie').split(';')[0];const data=await (await f.post({action:'status'},c)).json();assert.equal(data.ai,true);assert.equal(data.email,true);const out=await f.post({action:'logout'},c);assert.match(out.headers.get('set-cookie'),/Max-Age=0/);});
test('análise chega em SSE e conclui; não transmite senhas/contatos',async t=>{const f=await fixture(t);const c=await f.login();const r=await f.post({action:'analyze',context:{...ctx,senha:'nao-transmitir',email:'nao-transmitir'}},c);assert.equal(r.status,200);const stream=await r.text();assert.match(stream,/event: delta/);assert.match(stream,/event: done/);assert.ok(!JSON.stringify(f.calls[0].body).includes('nao-transmitir'));assert.equal(f.calls[0].body.stream,true);});
test('interrupção do provedor não é marcada como concluída',async t=>{const f=await fixture(t,{},async()=>new Response('data: {"choices":[{"delta":{"content":"Parcial"}}]}\n\n'));const r=await f.post({action:'analyze',context:ctx},await f.login());const stream=await r.text();assert.match(stream,/event: error/);assert.doesNotMatch(stream,/event: done/);});
test('erro de provedor não expõe conteúdo sensível',async t=>{const f=await fixture(t,{},async()=>new Response('segredo do provedor',{status:401}));const r=await f.post({action:'analyze',context:ctx},await f.login());assert.equal(r.status,502);assert.ok(!(await r.text()).includes('segredo'));});
test('limites de corpo, alternativas e campos',async t=>{const f=await fixture(t);const c=await f.login();assert.equal((await f.post({action:'analyze',context:{...ctx,school:'x'.repeat(40001)}},c)).status,413);assert.equal((await f.post({action:'analyze',context:{...ctx,options:Array(49).fill(ctx.options[0])}},c)).status,400);assert.equal(f.calls.length,0);});
test('não envia sem confirmação ou fora da lista autorizada',async t=>{const f=await fixture(t);const c=await f.login();assert.equal((await f.post({action:'notify',context:ctx,recipients:['ana@example.org']},c)).status,400);assert.equal((await f.post({action:'notify',context:ctx,confirmed:true,recipients:['intruso@example.org']},c)).status,403);assert.equal(f.calls.length,0);});
test('envio individual, prévia detalhada e idempotência estável',async t=>{const f=await fixture(t);const c=await f.login();const data={action:'notify',context:ctx,confirmed:true,recipients:['gestao@example.org','ana@example.org'],analysis:'Diagnóstico revisado: op_1.'};const r=await f.post(data,c);const out=await r.json();assert.equal(out.accepted.length,2);assert.equal(out.failed.length,0);await f.post(data,c);assert.equal(f.calls[0].options.headers['Idempotency-Key'],f.calls[2].options.headers['Idempotency-Key']);assert.equal(f.calls[0].body.to.length,1);assert.match(f.calls[0].body.text,/Diagnóstico revisado/);});
test('falha parcial não vira sucesso total e permite retry',async t=>{const f=await fixture(t,{},async(url,options)=>JSON.parse(options.body).to[0]==='ana@example.org'?Response.json({id:'ok'}):new Response('erro',{status:422}));const out=await (await f.post({action:'notify',context:ctx,confirmed:true,recipients:['ana@example.org','gestao@example.org']},await f.login())).json();assert.equal(out.accepted.length,1);assert.deepEqual(out.failed,['gestao@example.org']);});
test('credenciais ausentes não são descritas como serviço ativo',async t=>{const f=await fixture(t,{OPENAI_API_KEY:'',RESEND_API_KEY:''});const c=await f.login();assert.equal((await f.post({action:'analyze',context:ctx},c)).status,503);assert.equal((await f.post({action:'notify',context:ctx,confirmed:true,recipients:['ana@example.org']},c)).status,503);});

test('identifica falta de créditos sem revelar resposta bruta',async t=>{const f=await fixture(t,{},async()=>Response.json({error:{code:'insufficient_quota',type:'insufficient_quota',message:'conteúdo confidencial'}},{status:429}));const r=await f.post({action:'analyze',context:ctx},await f.login());const data=await r.json();assert.match(data.error,/sem cota\/créditos/);assert.ok(!data.error.includes('confidencial'));});
test('distingue chave inválida de falta de saldo',async t=>{const f=await fixture(t,{},async()=>Response.json({error:{code:'invalid_api_key',message:'chave sensível'}},{status:401}));const r=await f.post({action:'analyze',context:ctx},await f.login());const data=await r.json();assert.match(data.error,/rejeitou a chave/);assert.ok(!data.error.includes('sensível'));});
test('distingue modelo indisponível e limite temporário',async t=>{for(const [code,status,expected] of [['model_not_found',404,/modelo configurado/],['rate_limit_exceeded',429,/limitou temporariamente/]]){const f=await fixture(t,{},async()=>Response.json({error:{code}},{status}));const data=await (await f.post({action:'analyze',context:ctx},await f.login())).json();assert.match(data.error,expected);}});
