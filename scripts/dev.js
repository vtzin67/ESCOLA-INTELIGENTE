'use strict';
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs/promises');
const { handler } = require('../server/school-ai');
const schoolData = require('../api/school-data');
const root = path.resolve(__dirname,'..');
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.css':'text/css; charset=utf-8', '.png':'image/png' };
http.createServer(async (req,res) => {
  const url = new URL(req.url,'http://localhost');
  if (url.pathname === '/api/school-ai') return handler(req,res);
  if (url.pathname === '/api/school-data') return schoolData(req,res);
  const name = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  if (!/^(index\.html|(?:css|js|img)\/[a-zA-Z0-9._-]+)$/.test(name)) { res.writeHead(404); return res.end('Não encontrado'); }
  try { const file = await fs.readFile(path.join(root,name)); res.setHeader('Content-Type',types[path.extname(name)] || 'application/octet-stream'); res.end(file); }
  catch { res.writeHead(404); res.end('Não encontrado'); }
}).listen(Number(process.env.PORT || 3000),'127.0.0.1',() => console.log('Escola Inteligente: http://localhost:' + (process.env.PORT || 3000)));
