import fs from "node:fs";
const html=fs.readFileSync("client/dist/index.html","utf8").replace(/<link[^>]*https:\/\/fonts[^>]*>/g,"");
fs.cpSync("client/dist/assets","public/assets",{recursive:true});
fs.writeFileSync("worker/home.js","export default "+JSON.stringify(html)+";\n");
