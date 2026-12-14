import http from 'node:http';
import {loadEnvFile} from 'node:process';
import {randomBytes} from 'node:crypto';
import worker from '../dist/worker.js';

try {loadEnvFile(new URL('../.dev.vars',import.meta.url));} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
if (!process.env.LETTER_PASSWORD) {
  console.error('Tạo .dev.vars từ .dev.vars.example và điền LETTER_PASSWORD trước khi chạy.');
  process.exit(1);
}
const env = {
  LETTER_PASSWORD:process.env.LETTER_PASSWORD,
  SESSION_SECRET:process.env.SESSION_SECRET || randomBytes(48).toString('hex'),
};
const port = Number(process.env.PORT || 3000);
const server = http.createServer(async (req,res) => {
  try {
    const parts=[];
    let size=0;
    for await (const part of req) {
      size+=part.length;
      if (size>8192) {res.writeHead(413);res.end('Request too large');return;}
      parts.push(part);
    }
    const bytes=Buffer.concat(parts);
    const request=new Request('http://'+req.headers.host+req.url,{
      method:req.method,
      headers:req.headers,
      ...(bytes.length ? {body:bytes} : {}),
    });
    const result=await worker.fetch(request,env);
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  } catch {res.writeHead(500);res.end('Local server error');}
});
server.listen(port,'127.0.0.1',()=>console.log('Mở http://localhost:'+port+' — dừng bằng Ctrl+C.'));
