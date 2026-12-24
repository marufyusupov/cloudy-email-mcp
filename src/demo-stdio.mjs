import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { serverFor } from './server.mjs'
// This entry point deliberately imports no account client or credentials.
serverFor().connect(new StdioServerTransport()).catch(()=>{
  console.error('Cloudy.Email demo connection failed')
  process.exitCode=1
})
