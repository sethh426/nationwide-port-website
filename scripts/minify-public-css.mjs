import fs from 'node:fs';
import { transform } from 'esbuild';
for (const name of fs.readdirSync('dist').filter(n=>n.endsWith('.css'))) {
 const file='dist/'+name;
 const source=fs.readFileSync(file,'utf8');
 const result=await transform(source,{loader:'css',minify:true});
 fs.writeFileSync(file,result.code);
 console.log(`${name}: ${Buffer.byteLength(source)} -> ${Buffer.byteLength(result.code)} bytes`);
}
