import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

export async function serve(directory = 'dist', port = 0) {
  const root = resolve(directory), cache = new Map();
  const types = { '.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp' };
  types['.jpg']='image/jpeg';
  const server = createServer(async (request,response) => {
    try {
      const path = resolve(root,`.${decodeURIComponent(new URL(request.url,'http://localhost').pathname)}`);
      const file = path === root ? resolve(root,'index.html') : path;
      if (!file.startsWith(root+sep)) { response.writeHead(403).end();return; }
      if (!cache.has(file)) {
        const bytes = await readFile(file);
        cache.set(file,{bytes,gzip:gzipSync(bytes)});
      }
      const {bytes,gzip} = cache.get(file);
      const compressed = request.headers['accept-encoding']?.includes('gzip');
      const body = compressed ? gzip : bytes;
      response.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':body.length,'Vary':'Accept-Encoding',...(compressed?{'Content-Encoding':'gzip'}:{})}).end(body);
    } catch { response.writeHead(404).end('Not found'); }
  });
  await new Promise(resolveListening => server.listen(port,'127.0.0.1',resolveListening));
  return { url:`http://127.0.0.1:${server.address().port}`, close:()=>new Promise(resolveClose=>server.close(resolveClose)) };
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const server=await serve('dist',Number(process.env.PORT || 8080));
  console.log(`Bangkok Rail Atlas: ${server.url}`);
}
