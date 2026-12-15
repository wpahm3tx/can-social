import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const logo = readFileSync(fileURLToPath(new URL("./Uluyan Kurt ve Kızıl Dünya Logo.png", import.meta.url)));
const width = logo.readUInt32BE(16), height = logo.readUInt32BE(20);
const manifest = JSON.parse(readFileSync(fileURLToPath(new URL("./public/manifest.webmanifest", import.meta.url)), "utf8"));
manifest.icons = [{src:"/app-icon.png",sizes:width+"x"+height,type:"image/png",purpose:"any"}];
export default defineConfig({
  plugins: [{
    name:"can-social-pwa-branding",
    generateBundle() {
      this.emitFile({type:"asset",fileName:"app-icon.png",source:logo});
      this.emitFile({type:"asset",fileName:"manifest.webmanifest",source:JSON.stringify(manifest,null,2)});
    },
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        const path=req.url?.split("?")[0];
        if(path==="/app-icon.png"){res.setHeader("Content-Type","image/png");res.end(logo);return;}
        if(path==="/manifest.webmanifest"){res.setHeader("Content-Type","application/manifest+json");res.end(JSON.stringify(manifest));return;}
        next();
      });
    }
  }]
});
