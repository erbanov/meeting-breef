import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { handleAnalyze } from './lib/meeting.js';

const assets = {
  '/': ['index.html','text/html; charset=utf-8'],
  '/index.html': ['index.html','text/html; charset=utf-8'],
  '/app.js': ['app.js','text/javascript; charset=utf-8'],
  '/styles.css': ['styles.css','text/css; charset=utf-8'],
  '/favicon.svg': ['favicon.svg','image/svg+xml']
};
const server = http.createServer(async (req,res) => {
  try {
    const url = new URL(req.url,'http://localhost');
    if (url.pathname === '/api/analyze') {
      const request = new Request(url,{
        method:req.method,headers:req.headers,
        ...(['GET','HEAD'].includes(req.method) ? {} : {body:Readable.toWeb(req),duplex:'half'})
      });
      const response = await handleAnalyze(request,process.env);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    const asset = Object.hasOwn(assets,url.pathname) ? assets[url.pathname] : null;
    if (!asset || !['GET','HEAD'].includes(req.method)) {res.writeHead(404);res.end('Not found');return;}
    res.writeHead(200,{'Content-Type':asset[1],'X-Content-Type-Options':'nosniff'});
    res.end(req.method === 'HEAD' ? undefined : await readFile(new URL('./public/'+asset[0],import.meta.url)));
  } catch {
    if (!res.headersSent) res.writeHead(500,{'Content-Type':'application/json'});
    res.end(JSON.stringify({error:{message:'Внутренняя ошибка сервера.'}}));
    console.error(error);
    console.error(error.cause);
  }
});
const port = Number(process.env.PORT || 3000);
server.listen(port,()=>console.log('MeetingBrief: http://localhost:'+port));
