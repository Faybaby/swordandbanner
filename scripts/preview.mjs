// Serve only the built artifact. Model the exact aliases in _redirects and the host's 404 page.
import {createServer} from 'node:http';
import {createReadStream, readFileSync, statSync} from 'node:fs';
import {resolve, extname, sep} from 'node:path';
const root = resolve("dist");
const redirects = new Map(readFileSync(resolve(root,"_redirects"),"utf8").split(/\r?\n/)
  .filter(line => line.startsWith("/")).map(line => line.trim().split(/\s+/)));
const types = {html:"text/html",css:"text/css",js:"text/javascript",json:"application/json",xml:"application/xml",txt:"text/plain",webp:"image/webp",jpg:"image/jpeg",png:"image/png",ico:"image/x-icon",svg:"image/svg+xml",woff2:"font/woff2",woff:"font/woff"};
createServer((req,res) => {
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { return res.writeHead(400).end(); }
  if (!/^\/(?!\/)[a-zA-Z0-9./_~-]*$/.test(path) || path.includes("..")) return res.writeHead(400).end();
  const redirect = target => res.writeHead(301, {Location:target}).end();
  if (redirects.has(path)) return redirect(redirects.get(path));
  let file = resolve(root, "." + path);
  if (statSync(file,{throwIfNoEntry:false})?.isDirectory()) {
    if (!path.endsWith("/")) return redirect(path + "/");
    file += sep + "index.html";
  } else if (path.endsWith("/index.html") && statSync(file,{throwIfNoEntry:false})?.isFile()) {
    return redirect(path.slice(0,-10));
  }
  let type = types[extname(file).slice(1)];
  if (!type || !statSync(file,{throwIfNoEntry:false})?.isFile()) {
    file = resolve(root,"404.html");
    type = types.html;
    res.statusCode = 404;
  }
  res.setHeader("Content-Type",type+(type.startsWith("text/")?"; charset=utf-8":""));
  res.setHeader("Cache-Control","no-cache");
  if (req.method === "HEAD") return res.end();
  createReadStream(file).on("error",()=>res.end()).pipe(res);
}).listen(3000,"0.0.0.0");
