// Fetches the bodies of people and gets them ready for the graphics card away from the picture: unpacks them, works out how the normals turn when a face moves, and rounds the finest bodies.
import { run } from './body.prep.js';
onmessage = async ({ data }) => { try { const [m, own] = await run(data); postMessage({ id: data.id, m }, own); } catch (e) { postMessage({ id: data.id, no: String(e?.message || e) }); } };
