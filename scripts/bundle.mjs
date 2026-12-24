import { build } from 'esbuild'
import { readFileSync,writeFileSync, mkdirSync,mkdtempSync,copyFileSync,existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve,dirname } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
const out=resolve('build')
mkdirSync(out,{recursive:true})
const dir=mkdtempSync(tmpdir()+'/cloudy-bundle-')
const output=await build({
  entryPoints:['src/demo-stdio.mjs'],bundle:true,platform:'node',target:'node20',format:'cjs',
  outfile:dir+'/demo.cjs',metafile:true,minify:true,legalComments:'inline'
})
const inputs=Object.keys(output.metafile.inputs)
assert.ok(!inputs.some(file=>file.includes('@cloudy-email/sdk')||file.endsWith('config.mjs')))
const notices=new Set()
for(const file of inputs.filter(f=>f.includes('node_modules/'))){
  let folder=dirname(resolve(file))
  while(folder!==dirname(folder)&&folder!==resolve('node_modules')){
    const name=['LICENSE','LICENSE.md','LICENSE.txt','license','LICENSE-MIT'].find(n=>existsSync(folder+'/'+n))
    if(name){notices.add(readFileSync(folder+'/'+name,'utf8'));break}
    folder=dirname(folder)
  }
}
writeFileSync(dir+'/NOTICES.txt',[...notices].join('\n\n'))
const manifest={
 manifest_version:'0.3',name:'cloudy-email-demo',display_name:'Cloudy.Email Demo',version:'0.1.1',
 author:{name:'Cloudy.Email'},description:'Preview Cloudy.Email tools with fictional data. No account, personal data or delivery required.',
 server:{type:'node',entry_point:'demo.cjs',mcp_config:{command:'node',args:['${__dirname}/demo.cjs']}},
 tools_generated:true
}
writeFileSync(dir+'/manifest.json',JSON.stringify(manifest,null,2))
execFileSync('zip',['-q',dir+'/cloudy-demo.mcpb','manifest.json','demo.cjs','NOTICES.txt'],{cwd:dir})
for(const file of ['demo.cjs','cloudy-demo.mcpb','NOTICES.txt'])copyFileSync(dir+'/'+file,out+'/'+file)
const config={mcpServers:{'cloudy-email-demo':{command:process.execPath,args:[out+'/demo.cjs']}}}
for(const file of ['claude_desktop_config.json','cursor-mcp.json'])writeFileSync(out+'/'+file,JSON.stringify(config,null,2)+'\n')
console.log('Demo bundle built without Cloudy API dependencies')
