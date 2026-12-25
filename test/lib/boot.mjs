// Runs one of the page's own workers in a thread of node: `self`, `postMessage` and a fetch that reads from public/.
import { parentPort, workerData } from 'node:worker_threads';
import './hook.mjs';
globalThis.self = globalThis; globalThis.location ??= { href: 'http://x/' }; globalThis.onmessage = null; globalThis.postMessage = (m, t) => parentPort.postMessage(m, t);
if (typeof BroadcastChannel !== 'undefined') { const B = BroadcastChannel; globalThis.BroadcastChannel = class extends B { constructor(n) { super(n); this.unref(); } }; }
await import(workerData); parentPort.on('message', (m) => globalThis.onmessage?.({ data: m }));
