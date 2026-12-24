// Ready-to-draw close-up models from the worker's meshes: { geo:[solid, glass], mat:[solid, glass], tris }
import { classUniforms } from './material.js';
import { heroUniforms, heroMaterial } from './hero-material.js';
import { toGeometry } from './models.js';
import { trainLook } from './trains.js';
import { busLook, articJoint } from './buses.js';

export const HERO_ATTR = ['iA', 'iB', 'iC', 'iD', 'iE', 'iF'], HERO_N = 24; // numbers per vehicle
const pack = (m, base, lite) => { const u = heroUniforms(base, m.info); return { geo: m.raw.map(toGeometry), mat: [heroMaterial(u, false, lite), heroMaterial(u, true, lite)], tris: m.tris, shell: m.info.shell }; };
export const heroTrain = (shared, cls, m, lite) => pack(m, classUniforms(shared, trainLook(cls)), lite);
export const heroBus = (shared, id, part, m, lite) => pack(m, classUniforms(shared, { ...busLook(id), xoff: part === 'rear' ? articJoint(id) : 0 }), lite);
