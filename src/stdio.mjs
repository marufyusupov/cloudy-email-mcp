#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { config } from './config.mjs'
import { serverFor } from './server.mjs'
try {
  const server=serverFor(config(process.env))
  await server.connect(new StdioServerTransport())
} catch {
  console.error('Cloudy MCP startup failed. Check the mode, website ID, key type and test sender.')
  process.exitCode=1
}
