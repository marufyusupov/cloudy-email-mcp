import test from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
for(const name of ['claude_desktop_config.json','cursor-mcp.json','cloudy-demo.mcpb']){
 test('MCP reference client using '+name,async t=>{
   let options
   if(name.endsWith('.mcpb')){
     const dir=mkdtempSync(tmpdir()+'/cloudy-check-')
     execFileSync('unzip',['-q','build/'+name,'-d',dir])
     const manifest=JSON.parse(readFileSync(dir+'/manifest.json'))
     const {command,args}=manifest.server.mcp_config
     options={command,args:args.map(s=>s.replace('${__dirname}',dir))}
   }else options=JSON.parse(readFileSync('build/'+name)).mcpServers['cloudy-email-demo']
   const c=new Client({name:'reference-client',version:'1.0.0'})
   t.after(()=>c.close())
   await c.connect(new StdioClientTransport({...options,env:{CLOUDY_MCP_MODE:'read',CLOUDY_API_KEY:'invalid'}}))
   assert.equal((await c.listTools()).tools.length,7)
   const result=await c.callTool({name:'cloudy_status',arguments:{}})
   assert.equal(result.structuredContent.mode,'demo')
   assert.equal(result.structuredContent.deliveryEnabled,false)
   assert.equal(result.structuredContent.authenticated,false)
 })
}
