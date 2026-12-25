import {defineConfig} from "vite";
import react from "@vitejs/plugin-react";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";

export default defineConfig({
  define: {__PORT_BUILD__: JSON.stringify(/^[a-f0-9]{40}$/.test(process.env.GITHUB_SHA??"") ? process.env.GITHUB_SHA : null)},
  plugins:[react(),{
    name:"verify-private-build",
    apply:"build",
    enforce:"post",
    writeBundle(_,bundle){
      const edge=readFileSync(resolve("../../deploy/port-intelligence-nginx.conf"),"utf8");
      const rule=edge.match(/if \(\$request_uri !~ "([^"]+)"/)?.[1];
      if(!rule)throw Error("Private asset rule missing");
      const allowed=new RegExp(rule);
      for(const path of Object.keys(bundle)){
        if(!allowed.test("/private/"+path))throw Error("Unexpected private build output: "+path);
      }
      const html=readFileSync(resolve("dist-admin/admin.html"),"utf8");
      if(!html.includes('name="robots" content="noindex,nofollow"') || /rel=["']canonical|https?:\/\//i.test(html))
        throw Error("Invalid private shell metadata");
    }
  }],
  base:"/private/",publicDir:false,
  build:{sourcemap:false,outDir:"dist-admin",rollupOptions:{input:"admin.html"}}
});
