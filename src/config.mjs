import { Cloudy } from '@cloudy-email/sdk'
export function config(env) {
  const mode=env.CLOUDY_MCP_MODE ?? 'demo'
  if(mode==='demo')return {mode}
  const {CLOUDY_API_KEY:apiKey,CLOUDY_WEBSITE:websiteId,CLOUDY_FROM:sender}=env
  if(!['test','read'].includes(mode)||!apiKey?.startsWith(mode==='test'?'ce_test_':'ce_live_'))throw Error('Key mode mismatch')
  if(mode==='test'&&!/^[a-z0-9._+-]+@[a-z0-9.-]+\.[a-z0-9-]+$/.test(sender||''))throw Error('Missing test sender')
  const api=new Cloudy({apiKey,websiteId,timeoutMs:10000})
  return {mode,api,sender}
}
