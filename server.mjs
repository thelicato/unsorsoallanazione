import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { loadVoskBundle } from './scripts/vosk-bundle.mjs';

const files = {
  '/': ['index.html', 'text/html'],
  '/favicon.png': ['favicon.png', 'image/png'],
  '/app.js': ['app.js', 'text/javascript'],
  '/chime.js': ['chime.js', 'text/javascript'],
  '/listening.js': ['listening.js', 'text/javascript'],
  '/audio-worklet.js': ['audio-worklet.js', 'text/javascript'],
  '/rules.js': ['rules.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
  '/vosk.js': [null, 'text/javascript'],
  '/models/italian.tar.gz': ['models/italian.tar.gz', 'application/gzip'],
};

const port = Number(process.env.PORT ?? 3210);
const voskBundle = await loadVoskBundle();

createServer(async (request, response) => {
  const path = request.url.split('?')[0];
  const entry = Object.hasOwn(files, path) && files[path];

  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  if (!entry) {
    response.writeHead(404).end();
    return;
  }

  const [name, type] = entry;
  const file = name && new URL(name, new URL('./public/', import.meta.url));
  let size = voskBundle.length;
  try {
    if (file) size = (await stat(file)).size;
  } catch {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(200, {
    'Content-Type': type,
    'Content-Length': size,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-cache',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-eval'; worker-src 'self' blob:; style-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'",
  });

  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  if (file) {
    createReadStream(file).on('error', () => response.destroy()).pipe(response);
  } else {
    response.end(voskBundle);
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`Un sorso alla nazione è in ascolto su http://127.0.0.1:${port}`);
});
