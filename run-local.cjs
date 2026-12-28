const fs=require('fs'),cp=require('child_process')
for(const f of fs.readdirSync('tests').filter(f=>/\.[cm]js$/.test(f)&&f!=='staging.mjs')){
const r=cp.spawnSync(process.execPath,['tests/'+f],{encoding:'utf8'})
console.log(f,r.status)
if(r.status!==0){console.log(r.stderr.slice(0,270));process.exitCode=1}
}
