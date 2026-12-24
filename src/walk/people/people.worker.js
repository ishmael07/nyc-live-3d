// Builds the meshes of people away from the main thread.
import { parts, mesh, shadeIn, strands } from './shape.js';
onmessage = ({ data: { id, look, size } }) => { const list = parts(look), m = mesh(list, size); m.ao = shadeIn(list, m); strands(m, size.hair || 0, 0.0065); postMessage({ id, m }, [m.pos.buffer, m.nor.buffer, m.mat.buffer, m.idx.buffer, m.bones.buffer, m.weights.buffer, m.ao.buffer, m.shell.buffer]); };
