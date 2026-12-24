// Builds the meshes of people and paints the sheet of cloth away from the main thread.
import { build } from './shape.js';
import { sheet } from './cloth.js';
onmessage = ({ data: { id, look, size, cloth } }) => { if (cloth) { const m = sheet(cloth); return postMessage({ id, m }, [m.buffer]); } const m = build(look, size); postMessage({ id, m }, [m.pos.buffer, m.nor.buffer, m.mat.buffer, m.idx.buffer, m.bones.buffer, m.weights.buffer, m.ao.buffer, m.shell.buffer, m.hair.buffer, m.tan.buffer]); };
