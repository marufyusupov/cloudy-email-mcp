import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { fileURLToPath } from 'node:url'
import { serverFor } from '../src/server.mjs'
import { config } from '../src/config.mjs'
import { demoHttp } from '../src/demo-http.mjs'

const url=new URL('https://example.invalid/mcp')
const site='00000000-0000-4000-8000-000000000001'
const key=kind=>'ce_'+kind+'_'+'a'.repeat(96)
const env=mode=>({CLOUDY_MCP_MODE:mode,CLOUDY_WEBSITE:site,CLOUDY_API_KEY:key(mode==='test'?'test':'live'),CLOUDY_FROM:'hello@example.org'})
const payload={subject:'Hi',text:'<script>hello & welcome</script>',eventId:'demo.01'}
const call=(client,name,args={})=>client.callTool({name:'cloudy_'+name,arguments:args})
const client=()=>new Client({name:'cloudy-contract-tests',version:'1.0.0'})
async function local(t,mode){
  const [a,b]=InMemoryTransport.createLinkedPair()
  const server=serverFor(config(env(mode)))
  const c=client()
  t.after(async()=>{await c.close();await server.close()})
  await server.connect(b)
  await c.connect(a)
  return c
}
for(const kind of ['stdio','streamable HTTP'])test(kind+' handshake, discovery and all seven demo calls',async t=>{
 const c=client()
 const transport=kind==='stdio'?new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../src/stdio.mjs',import.meta.url))],env:{CLOUDY_MCP_MODE:'demo'}}):
 new StreamableHTTPClientTransport(url,{fetch:(url,options)=>demoHttp(new Request(url,options))})
 t.after(()=>c.close())
 await c.connect(transport)
 assert.equal(c.getServerVersion().name,'cloudy-email')
 const {tools}=await c.listTools()
 assert.equal(tools.length,7)
 assert.ok(tools.every(x=>x.annotations.readOnlyHint && !x.annotations.openWorldHint && x.inputSchema.additionalProperties===false))
 assert.equal((await call(c,'status')).structuredContent.deliveryEnabled,false)
 assert.equal((await call(c,'docs',{topic:'sending'})).structuredContent.url,'https://app.cloudy.email/docs/sending.html')
 assert.match((await call(c,'template',{template:'reset'})).structuredContent.text,/reset_link/)
 assert.match((await call(c,'draft',{subject:payload.subject,text:payload.text})).structuredContent.html,/&lt;script&gt;hello &amp;/)
 assert.equal((await call(c,'simulate',payload)).structuredContent.sent,false)
 const list=(await call(c,'lists',{purpose:'marketing'})).structuredContent.lists
 assert.equal(list.length,1)
 assert.equal((await call(c,'list_summary',{listId:list[0].listId})).structuredContent.count,42)
 assert.equal((await call(c,'simulate',{...payload,to:'other@example.org'})).isError,true)
 assert.equal((await call(c,'send',payload)).isError,true)
})
test('defaults to isolated demo even with credentials present and rejects mismatched modes',()=>{
 assert.deepEqual(config({...env('test'),CLOUDY_MCP_MODE:undefined}),{mode:'demo'})
 for(const mode of ['test','read','send','live'])assert.throws(()=>config({...env(mode),CLOUDY_API_KEY:key(mode==='test'?'live':'test')}))
 assert.throws(()=>config({...env('read'),CLOUDY_WEBSITE:'x'}))
})
test('test mode routes only key check and simulation through the installed SDK',async t=>{
 const c=await local(t,'test'), calls=[]
 t.mock.method(globalThis,'fetch',async (uri,opts)=>{
   calls.push([uri,opts])
   return Response.json(uri.endsWith('key-check')?{website:site,mode:'test',scope:'auth:check'}:{id:'example',status:'simulated',credits_used:0,replayed:false})
 })
 assert.equal((await call(c,'status')).structuredContent.authenticated,true)
 assert.equal((await call(c,'simulate',payload)).structuredContent.creditsUsed,0)
 for(const extra of [{from:'wrong@example.com'},{to:'wrong@example.com'},{websiteId:site},{apiKey:'dummy'},{eventId:''}]){
   assert.equal((await call(c,'simulate',{...payload,...extra})).isError,true)
 }
 assert.equal((await call(c,'lists')).isError,true)
 assert.equal(calls.length,2)
 assert.ok(calls[0][0].endsWith('/cloudy-email-key-check'))
 assert.ok(calls[1][0].endsWith('/cloudy-email-transactional'))
 assert.equal(calls[1][1].headers['X-Cloudy-Website'],site)
 assert.equal(calls[1][1].headers['Idempotency-Key'],payload.eventId)
 assert.equal(JSON.parse(calls[1][1].body).to,'reader@example.com')
})
test('read mode limits actions and strips unrelated fields',async t=>{
 const c=await local(t,'read'),calls=[]
 t.mock.method(globalThis,'fetch',async (url,req)=>{
   if(String(url).endsWith('key-check'))return Response.json({website:site,mode:'live',scope:'auth:check'})
   const action=JSON.parse(req.body).action
   calls.push(action)
   const record={name:'Example',purpose:'marketing',createdAt:'2026-01-01',listId:site,count:3,emails:['private@example.com']}
   return Response.json(action==='list'?{lists:[record],next:null}:record)
 })
 assert.equal((await call(c,'lists')).structuredContent.lists[0].name,'Example')
 assert.equal((await call(c,'list_summary',{listId:site})).structuredContent.emails,undefined)
 for(const name of ['simulate','send','import','remove','create','move'])assert.equal((await call(c,name)).isError,true)
 assert.equal((await call(c,'lists',{action:'remove'})).isError,true)
 assert.deepEqual(calls,['list','get'])
})
test('credentials and provider response errors stay private',async t=>{
 const c=await local(t,'read')
 t.mock.method(globalThis,'fetch',async()=>Response.json({error:key('live')},{status:403}))
 const result=await call(c,'status')
 assert.ok(result.isError)
 assert.ok(!JSON.stringify(result).includes(key('live')))
})
test('demo HTTP rejects oversized, malformed, cross-origin and non-POST requests',async()=>{
 for(const [code,body,options] of [[405,null,{}],[403,'{}',{origin:'https://other.example'}],[400,'{',{}],[413,'a'.repeat(33000),{}],[400,'[]',{}],[415,'{}',{'content-type':'text/plain'}]]){
  const res=await demoHttp(new Request(url,{method:body?'POST':'GET',body,headers:{'content-type':'application/json',...options}}))
  assert.equal(res.status,code)
 }
})

test('two production clients enforce separate website, key and list boundaries on every read', async t=>{
 const other='00000000-0000-4000-8000-000000000002'
 const clients=[]
 const tokens=[key('live'),'ce_live_'+'b'.repeat(96)]
 const sites=[site,other]
 const connect=async(i,token)=>{
   const [a,b]=InMemoryTransport.createLinkedPair()
   const server=serverFor(config({...env('read'),CLOUDY_WEBSITE:sites[i],CLOUDY_API_KEY:token}))
   const c=client()
   t.after(async()=>{await c.close();await server.close()})
   await server.connect(b);await c.connect(a)
   return c
 }
 let reads=0,override=null
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
   const website=opts.headers['X-Cloudy-Website']
   const i=sites.indexOf(website)
   if(i<0||opts.headers.Authorization!=='Bearer '+tokens[i])return new Response(null,{status:401})
   if(url.endsWith('key-check'))return Response.json({website,mode:'live',scope:'auth:check',...override})
   reads++
   if(!url.endsWith('contacts')||opts.redirect!=='error')throw Error()
   const {action,listId}=JSON.parse(opts.body)
   const item={listId:website,name:'List '+i,purpose:'transactional',count:i+1,createdAt:'2026-01-01'}
   if(action==='list')return Response.json({lists:[item],next:null})
   if(action==='get'&&listId===website)return Response.json(item)
   return new Response(null,{status:403})
 })
 for(const i of [0,1]){
   const c=await connect(i,tokens[i]);clients.push(c)
   assert.equal((await call(c,'status')).structuredContent.authenticated,true)
   assert.deepEqual((await call(c,'lists')).structuredContent.lists.map(x=>x.listId),[sites[i]])
   assert.equal((await call(c,'list_summary',{listId:sites[i]})).structuredContent.count,i+1)
   assert.equal((await call(c,'list_summary',{listId:sites[1-i]})).isError,true)
   assert.equal((await call(c,'lists',{websiteId:sites[1-i]})).isError,true)
   const wrong=await connect(i,tokens[1-i])
   assert.equal((await call(wrong,'lists')).isError,true)
 }
 for(override of [{website:other},{scope:'send'},{mode:'test'}]){
   assert.equal((await call(clients[0],'list_summary',{listId:site})).isError,true)
 }
 override=null
 tokens[0]=null
 assert.equal((await call(clients[0],'lists')).isError,true)
 assert.equal(reads,6)
})
