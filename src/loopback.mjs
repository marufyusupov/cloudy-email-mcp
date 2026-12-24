import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { demoHttp } from './demo-http.mjs'

// Test harness. Only a fixed loopback host can reach the fictional demo.
export async function startDemo() {
  const server=createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
    try {
      const host='127.0.0.1:'+server.address().port
      if(req.headers.host!==host || req.url!=='/mcp')return res.writeHead(404).end()
      const request=new Request('http://'+host+'/mcp',{method:req.method,headers:req.headers,
        ...(req.method==='POST'?{body:Readable.toWeb(req),duplex:'half'}:{})})
      const result=await demoHttp(request)
      res.writeHead(result.status,Object.fromEntries(result.headers))
      res.end(Buffer.from(await result.arrayBuffer()))
    }catch{res.writeHead(400).end()}
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  return {url:'http://127.0.0.1:'+server.address().port+'/mcp',close:()=>{server.close();server.closeAllConnections()}}
}
