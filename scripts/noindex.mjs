// Apply noindex to the deployed artifact, including standalone Press editions.
// This is a search-engine instruction, NOT an access control mechanism.
import fs from "node:fs";
import path from "node:path";
function protect(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    const p=path.join(dir,entry.name);
    if(entry.isDirectory()) protect(p);
    else if(entry.isFile() && p.toLowerCase().endsWith(".html")) {
      let html=fs.readFileSync(p,"utf8");
      if(!/<meta\b[^>]*name\s*=\s*["']robots["'][^>]*content\s*=\s*["'][^"']*\bnoindex\b/i.test(html)) {
        if(!/<head(?:\s[^>]*)?>/i.test(html)) throw Error("Missing HTML head: "+p);
        html=html.replace(/<head(?:\s[^>]*)?>/i,m=>m+'<meta name="robots" content="noindex, nofollow">');
        fs.writeFileSync(p,html);
      }
    }
  }
}
protect(process.argv[2]||"public");
