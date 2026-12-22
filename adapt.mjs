import {cpSync,existsSync,lstatSync,mkdirSync,realpathSync,renameSync,writeFileSync} from "node:fs"
import {resolve} from "node:path"
// Preserve the previous generated bundle outside the upload. Never merge stale hashed chunks.
if(existsSync("dist")){
 const root=realpathSync(".")
 mkdirSync(".tanstack",{recursive:true})
 for(const dir of ["dist",".tanstack"]){
   if(lstatSync(dir).isSymbolicLink()||realpathSync(dir)!==resolve(root,dir))throw Error("Unexpected build path")
 }
 renameSync(resolve(root,"dist"),resolve(root,".tanstack","previous-"+Date.now()))
}
cpSync('.output/public','dist/client',{recursive:true});
cpSync('.output/server','dist/server',{recursive:true,filter:p=>!p.endsWith('wrangler.json')});
writeFileSync('dist/server/index.js','export {default} from "./index.mjs";\n');
