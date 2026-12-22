import {createRequire} from 'node:module'
import {fileURLToPath} from 'node:url'
import {join,resolve} from 'node:path'
import {readFileSync,writeFileSync,copyFileSync,existsSync,unlinkSync,mkdirSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const here=fileURLToPath(new URL('.',import.meta.url))
const deps=process.env.TURN_UI_DEPS||here
const modules=join(deps,'node_modules')
const require=createRequire(join(deps,'package.json'))
const esbuild=require('esbuild')
const out=resolve(here,'../assets')
const maps=join(modules,'@mapplsworld/maps-gl')
mkdirSync(join(out,'maps'),{recursive:true})
for(const name of ['LICENSE','NOTICE.md'])copyFileSync(join(maps,name),join(out,'maps',name))
for(const name of readdirSync(join(maps,'dist'))){
 if(/^mappls-[\w-]+\.(css|js)$/.test(name))copyFileSync(join(maps,'dist',name),join(out,'maps',name))
}
esbuild.buildSync({entryPoints:[join(here,'photogrammetry.js')],outfile:join(out,'photogrammetry.js'),minify:true,format:'esm',target:'es2022',bundle:true,nodePaths:[modules]})
writeFileSync(join(out,'photogrammetry-licenses.txt'),['three','3d-tiles-renderer'].map(name=>readFileSync(join(modules,name,'LICENSE'),'utf8')).join('\n'))
const result=esbuild.buildSync({entryPoints:[join(here,'shell.tsx')],outfile:join(out,'shell.js'),minify:true,metafile:true,jsx:'automatic',bundle:true,target:'es2022',nodePaths:[modules],define:{'process.env.NODE_ENV':'"production"'},legalComments:'eof'})
const licenses=new Set()
for(const name of Object.keys(result.metafile.inputs)){
 const part=name.split('node_modules/').pop()
 if(part===name)continue
 const pkg=part.split('/').slice(0,part.startsWith('@')?2:1).join('/')
 for(const filename of ['LICENSE','LICENSE.md','LICENSE.txt','license','LICENSE-MIT']){
   const path=join(modules,pkg,filename)
   if(existsSync(path)){licenses.add(pkg+'\n'+readFileSync(path,'utf8'));break}
 }
}
for(const font of ['geist','manrope']){
 const folder=join(modules,'@fontsource-variable',font)
 copyFileSync(join(folder,'files',font+'-latin-wght-normal.woff2'),join(out,font+'.woff2'))
 licenses.add(font+'\n'+readFileSync(join(folder,'LICENSE'),'utf8'))
}
writeFileSync(join(out,'ui-licenses.txt'),[...licenses].join('\n\n'))
const input=join(deps,'turn-tokens.css')
const source=here.replaceAll('\\','/')
writeFileSync(input,'@import "tailwindcss/theme.css" layer(theme);\n@import "tailwindcss/utilities.css" layer(utilities) source(none);\n@source "'+source+'**/*.tsx";\n'+readFileSync(join(here,'theme.css'),'utf8'))
try{
 execFileSync(process.execPath,[join(modules,'@tailwindcss/cli/dist/index.mjs'),'-i',input,'-o',join(out,'ui.css'),'--minify'],{cwd:deps,stdio:'inherit'})
}finally{unlinkSync(input)}
console.log('Built UI')


