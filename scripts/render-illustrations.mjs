// Renders every SVG in a folder to PNG with headless Chrome (no extra dependencies).
// Usage: node scripts/render-illustrations.mjs <svgFolder> <pngFolder> [scale]
// Example: node scripts/render-illustrations.mjs assets/illustrations/src/produtos assets/illustrations/produtos 2
// The SVG's width/height attributes set the size. azulejo.svg is rendered as a tiled 800x900 background.
// Chrome path: set CHROME_PATH if it is not in the default Windows location.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [src, out, scaleArg = '3'] = process.argv.slice(2);
if (!src || !out) {
 console.error('Usage: node scripts/render-illustrations.mjs <svgFolder> <pngFolder> [scale]');
 process.exit(1);
}
mkdirSync(out, { recursive: true });
const chromePath = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9335;
const chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=' + port,
 '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'firmina-render-')), 'about:blank']);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let ws;
for (let i = 0; i < 40 && !ws; i++) {
 try {
  const page = (await (await fetch('http://127.0.0.1:' + port + '/json')).json()).find(target => target.type === 'page');
  if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
 } catch {}
 await sleep(250);
}
if (!ws) throw new Error('Chrome did not start on port ' + port);
if (ws.readyState !== WebSocket.OPEN) await new Promise(resolve => ws.onopen = resolve);
let id = 0;
const pending = {};
ws.onmessage = event => { const message = JSON.parse(event.data); if (message.id && pending[message.id]) { pending[message.id](message); delete pending[message.id]; } };
const send = (method, params = {}) => new Promise(resolve => { const i = ++id; pending[i] = resolve; ws.send(JSON.stringify({ id: i, method, params })); });
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });

for (const file of readdirSync(src).filter(name => name.endsWith('.svg'))) {
 let svg = readFileSync(join(src, file), 'utf8');
 let width = Number(/<svg[^>]*\bwidth="(\d+)"/.exec(svg)?.[1] ?? 240);
 let height = Number(/<svg[^>]*\bheight="(\d+)"/.exec(svg)?.[1] ?? 240);
 let scale = Number(scaleArg);
 let name = file.replace(/\.svg$/, '.png');
 if (file === 'azulejo.svg') {
  const inner = svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
  [width, height, scale, name] = [800, 900, 2, 'azulejo-fundo.png'];
  svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="900"><defs><pattern id="t" width="56" height="56" patternUnits="userSpaceOnUse"><g transform="scale(0.7)">${inner}</g></pattern></defs><rect width="100%" height="100%" fill="#3D1A4F"/><rect width="100%" height="100%" fill="url(#t)"/></svg>`;
 }
 const html = `<html><body style="margin:0;background:transparent">${svg}</body></html>`;
 await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
 await send('Page.navigate', { url: 'data:text/html;base64,' + Buffer.from(html).toString('base64') });
 await sleep(600);
 const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } });
 writeFileSync(join(out, name), Buffer.from(shot.result.data, 'base64'));
 console.log('ok', name);
}
await send('Browser.close').catch(() => {});
chrome.kill();
process.exit(0);
