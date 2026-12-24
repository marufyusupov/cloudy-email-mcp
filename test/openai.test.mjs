import { MCPServerStdio, MCPServerStreamableHttp, setTracingDisabled } from '@openai/agents-core'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import test from 'node:test'
import { startDemo } from '../src/loopback.mjs'
setTracingDisabled(true)
for(const kind of ['stdio','http'])test('OpenAI Agents core '+kind+' discovery and simulation without a model',async t=>{
 const demo=kind==='http'?await startDemo():null
 const client=demo?new MCPServerStreamableHttp({url:demo.url}):new MCPServerStdio({
   command:process.execPath,args:[fileURLToPath(new URL('../src/stdio.mjs',import.meta.url))],
   env:{CLOUDY_MCP_MODE:'demo'}
 })
 t.after(async()=>{try{await client.close()}finally{demo?.close()}})
 await client.connect()
 const tools=await client.listTools()
 assert.equal(tools.length,7)
 const result=await client.callTool('cloudy_simulate',{subject:'Welcome',text:'Example only',eventId:'openai-01'})
 const body=JSON.parse(result[0].text)
 assert.equal(body.sent,false)
 assert.equal(body.creditsUsed,0)
 assert.equal(body.mode,'demo')
})
