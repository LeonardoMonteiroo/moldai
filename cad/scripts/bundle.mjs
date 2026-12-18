import { build } from "esbuild";
import { readFile,writeFile } from "node:fs/promises";
import { transformAsync } from "@babel/core";
import linker from "@angular/compiler-cli/linker/babel";

await build({
 entryPoints:["out/main.js"],bundle:true,format:"iife",outfile:"../public/cad/editor.js",
 minify:true, define:{ngDevMode:"false"}, legalComments:"eof",
 plugins:[{name:"angular",setup(ctx){
   ctx.onLoad({filter:/@angular[\\/].*\.mjs$/},async({path})=>{
     const {code} = await transformAsync(await readFile(path,"utf8"),{filename:path,plugins:[linker],configFile:false,babelrc:false,compact:true});
     return {contents:code,loader:"js"};
   });
 }}]
});
const css = await Promise.all([
  "../styles/moldai-palette.css",
  "src/theme.css",
  "src/cad.css",
  "src/host.css",
].map(file => readFile(file, "utf8")));
await writeFile("../public/cad/editor.css",css.join("\n"));
