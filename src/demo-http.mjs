import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { serverFor } from './server.mjs'

// Stateless demo. No SDK credentials, outbound calls, tenant data or writable tools.
export async function demoHttp(request) {
  if(request.method!=='POST')return new Response(null,{status:405,headers:{Allow:'POST'}})
  if(request.headers.has('origin'))return new Response(null,{status:403})
  if(request.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return new Response(null,{status:415})
  const bytes=new Uint8Array(32768)
  let offset=0
  try {
    for await(const chunk of request.body){
      if(offset+chunk.length>bytes.byteLength)return new Response(null,{status:413})
      bytes.set(chunk,offset); offset+=chunk.length
    }
    const parsedBody=JSON.parse(new TextDecoder().decode(bytes.subarray(0,offset)))
    if(Array.isArray(parsedBody))return new Response(null,{status:400})
    const server=serverFor()
    const transport=new WebStandardStreamableHTTPServerTransport({sessionIdGenerator:undefined,enableJsonResponse:true})
    await server.connect(transport)
    try {
      const response=await transport.handleRequest(request,{parsedBody})
      response.headers.set('Cache-Control','no-store')
      return response
    } finally {await server.close()}
  } catch {return new Response(null,{status:400})}
}
