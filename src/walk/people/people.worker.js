// Builds the meshes of people away from the main thread.
import { build } from './shape.js';
onmessage = ({ data: { id, look, size } }) => { const m = build(look, size); postMessage({ id, m }, [m.pos.buffer, m.nor.buffer, m.mat.buffer, m.idx.buffer, m.bones.buffer, m.weights.buffer, m.ao.buffer, m.shell.buffer, m.hair.buffer, m.tan.buffer]); };
