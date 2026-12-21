import {cpSync,writeFileSync} from 'node:fs';
cpSync('.output/public','dist/client',{recursive:true});
cpSync('.output/server','dist/server',{recursive:true,filter:p=>!p.endsWith('wrangler.json')});
writeFileSync('dist/server/index.js','export {default} from "./index.mjs";\n');
