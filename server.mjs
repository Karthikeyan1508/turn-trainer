import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rename, rm } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';

const mime = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.png':'image/png', '.woff2':'font/woff2' };
let address = 'http://localhost:4173';
const config = join(process.env.LOCALAPPDATA || process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'Turn Trainer');
const keyFile = join(config, 'mappls-publishable.txt');

// Only the locally served app can read or change the machine's demo configuration.
async function settings(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'text/plain');
  const origin = req.headers.origin;
  if (req.headers.host !== new URL(address).host || req.headers['x-turn-trainer'] !== 'settings'
      || (origin && origin !== address) || (req.method !== 'GET' && origin !== address)) {
    return res.writeHead(403).end();
  }
  if (req.method === 'GET') {
    const key = await readFile(keyFile, 'utf8').catch(error => {
      if (error.code === 'ENOENT') return '';
      throw error;
    });
    return res.end(key);
  }
  if (req.method === 'DELETE') {
    await rm(keyFile, {force: true});
    return res.writeHead(204).end();
  }
  if (req.method !== 'PUT') return res.writeHead(405).end();
  let key = '';
  for await (const chunk of req) {
    key += chunk;
    if (key.length > 512) return res.writeHead(413).end();
  }
  if (!/^mpk_[A-Za-z0-9_-]+$/.test(key)) return res.writeHead(400).end();
  await mkdir(config, { recursive:true, mode:0o700 });
  const temporary = join(config, randomUUID() + '.tmp');
  try {
    await writeFile(temporary, key, {mode:0o600,flag:'wx'});
    await rename(temporary, keyFile);
  } finally {
    await rm(temporary, {force:true});
  }
  res.writeHead(204).end();
}

const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, address).pathname.slice(1) || 'index.html';
    if (path === 'settings/mappls') {
      await settings(req, res);
      return;
    }
    if (!/^(index\.html|style\.css|app\.js|assets\/(?:[\w-]+\/)?[\w.-]+)$/.test(path)) throw new Error();
    const data = await readFile(new URL('./' + path, import.meta.url));
    res.writeHead(200, { 'Content-Type': mime[extname(path)] || 'text/plain', 'X-Content-Type-Options':'nosniff' });
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.on('error', async err => {
  if (err.code === 'EADDRINUSE') {
    const running = await fetch(address, { signal: AbortSignal.timeout(1800), redirect: 'error' })
      .then(response => response.text()).catch(() => '');
    if (running.includes('<title>Turn Trainer · Hebbal Flyover</title>')) {
      if(process.argv.includes('--open'))execFile('explorer.exe', [address]);
      return;
    }
    if(address.endsWith(':4173')){
      address='http://localhost:4174';listen();return;
    }
  }
  console.error(err.code === 'EADDRINUSE' ? 'Ports 4173 and 4174 are both busy.' : err.message);
  process.exitCode = 1;
});
server.on('listening', () => {
  console.log('Turn Trainer is running at ' + address + '. Press Ctrl+C to stop.');
  if (process.argv.includes('--open')) execFile('explorer.exe', [address]);
});


function listen(){server.listen(Number(new URL(address).port),'localhost')}
 // Avoid sharing a localhost origin with a different IPv4-only preview.
 const occupied=await fetch('http://127.0.0.1:4173/',{redirect:'error',signal:AbortSignal.timeout(700)}).then(()=>true,()=>false);
 if(occupied)address='http://localhost:4174';
 listen();
