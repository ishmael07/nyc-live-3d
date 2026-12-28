// Runs one of the page's own workers in a thread of node: `self`, `postMessage` and a fetch that reads from public/.
import { parentPort, workerData } from 'node:worker_threads';
import './hook.mjs';
globalThis.self = globalThis; globalThis.location ??= { href: 'http://x/' }; globalThis.onmessage = null; const { told, alone, url = workerData } = workerData; let turn = 0; globalThis.postMessage = (m, t) => { if (!told) return parentPort.postMessage(m, t); parentPort.postMessage({ m, turn }, t); setImmediate(() => { turn++; }); }; // told: every message says in which breath of the thread it was sent. When it is read tells nothing: whoever is kept from reading gets all of them at once
if (typeof BroadcastChannel !== 'undefined') { const B = BroadcastChannel; globalThis.BroadcastChannel = class extends B { constructor(n) { super(n); this.unref(); } }; }
if (alone) delete globalThis.DecompressionStream; // it then unpacks by itself, and nothing is on its way elsewhere while it answers a ping
await import(url); parentPort.on('message', (m) => { if (m.ping) return void setTimeout(() => parentPort.postMessage({ m: { pong: m.ping, cpu: (process.threadCpuUsage?.() ?? process.cpuUsage()).user / 1000 }, turn })); globalThis.onmessage?.({ data: m }); }); // a ping: is it still at work? and how many milliseconds has it worked in all
