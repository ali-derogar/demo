#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = join(root, 'public');
const output = join(publicDir, 'demos/pizza/assets/img/pizza-poster.webp');
const attribution = join(publicDir, 'demos/pizza/assets/ATTRIBUTION.json');
const profile = await mkdtemp(join(tmpdir(), 'pizza-poster-'));
const contentTypes = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const server = createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const file = resolve(publicDir, `.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`);
    if (!file.startsWith(`${publicDir}/`)) {
      response.writeHead(403).end();
      return;
    }
    const bytes = await readFile(file);
    response.writeHead(200, { 'Content-Type': contentTypes[extname(file)] ?? 'application/octet-stream' });
    response.end(bytes);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const port = server.address().port;
const chrome = spawn('/usr/bin/google-chrome', [
  '--headless=new',
  '--no-sandbox',
  '--disable-dev-shm-usage',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--remote-debugging-port=0',
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });

let socket;
try {
  const endpoint = await new Promise((done, fail) => {
    let log = '';
    const timer = setTimeout(() => fail(new Error(`Chrome did not expose DevTools: ${log}`)), 15000);
    chrome.stderr.on('data', (chunk) => {
      log += chunk.toString();
      const match = log.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        clearTimeout(timer);
        done(match[1]);
      }
    });
    chrome.once('error', fail);
    chrome.once('exit', (code) => fail(new Error(`Chrome exited early (${code}): ${log}`)));
  });
  const debugPort = new URL(endpoint).port;
  const targets = await (await fetch(`http://127.0.0.1:${debugPort}/json/list`)).json();
  const page = targets.find((target) => target.type === 'page');
  if (!page) throw new Error('No Chrome page target was available');
  socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.addEventListener('open', done, { once: true });
    socket.addEventListener('error', fail, { once: true });
  });
  let sequence = 0;
  const pending = new Map();
  const exceptions = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { done, fail } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) fail(new Error(message.error.message));
      else done(message.result);
    }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((done, fail) => {
    const id = ++sequence;
    pending.set(id, { done, fail });
    socket.send(JSON.stringify({ id, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: 'globalThis.__PIZZA_NO_AUTOBOOT__=true;globalThis.__PIZZA_NO_SCENE__=true;' });
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/demos/pizza/` });
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const result = await send('Runtime.evaluate', { expression: 'document.readyState === "complete" && !!document.querySelector("#pizza-canvas")', returnByValue: true });
    if (result.result.value) break;
    await new Promise((done) => setTimeout(done, 50));
  }
  const rendered = await send('Runtime.evaluate', {
    expression: `(async () => {
      const { mountPizzaScene } = await import('/demos/pizza/assets/pizza-scene.js');
      const { defaultSelection } = await import('/demos/pizza/builder.js');
      const scene = mountPizzaScene({
        container: document.querySelector('#pizza-art'),
        canvas: document.querySelector('#pizza-canvas'),
        selection: defaultSelection(),
        reducedMotion: true,
      });
      await new Promise(requestAnimationFrame);
      const image = scene.renderPoster(1024);
      scene.dispose();
      return image;
    })()`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (rendered.exceptionDetails) throw new Error(rendered.exceptionDetails.text);
  const dataUrl = rendered.result.value;
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/webp;base64,')) throw new Error('The scene did not return a WebGL poster');
  const bytes = Buffer.from(dataUrl.split(',')[1], 'base64');
  const metadata = await sharp(bytes).metadata();
  if (metadata.width !== 1024 || metadata.height !== 1024 || bytes.length < 20000) throw new Error('The rendered poster is empty or has the wrong dimensions');
  if (exceptions.length) throw new Error(exceptions.join('\n'));
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, bytes);
  await writeFile(attribution, JSON.stringify([{
    file: 'img/pizza-poster.webp',
    title: 'پوستر رندرشدهٔ پیتزای سه‌بعدی پیتزاپز',
    artist: 'persianbotyar; three.js authors',
    origin: 'rendered',
    generator: 'scripts/render-pizza-poster.mjs',
    method: 'Procedural Three.js scene rendered in headless Chromium with WebGL',
    derivedFrom: ['scripts/pizza-scene.js', 'public/demos/pizza/builder.js'],
    sources: [
      { path: 'scripts/pizza-scene.js', origin: 'original', generator: 'scripts/pizza-scene.js', artist: 'persianbotyar', license: 'MIT' },
      { path: 'node_modules/three/LICENSE', origin: 'original', artist: 'three.js authors', license: 'MIT', source: 'Three.js, bundled locally' },
    ],
    license: 'MIT',
  }], null, 2) + '\n');
  console.log(`pizza poster: ${metadata.width}×${metadata.height}, ${Math.round(bytes.length / 1024)} KB`);
} finally {
  socket?.close();
  if (chrome.exitCode === null) {
    chrome.kill('SIGTERM');
    await new Promise((done) => {
      const timer = setTimeout(() => {
        if (chrome.exitCode === null) chrome.kill('SIGKILL');
        done();
      }, 3000);
      chrome.once('exit', () => {
        clearTimeout(timer);
        done();
      });
    });
  }
  await new Promise((done) => server.close(done));
  await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }).catch(() => {});
}
