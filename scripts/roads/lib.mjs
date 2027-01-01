// The hills, the raised roads and the map, for the scripts of this folder. WAS=1: as they were before (ROADS_WORK/was).
export const G=new URL('../../',import.meta.url).pathname; await import(G+'test/lib/hook.mjs');
import fs from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { createRequire } from 'node:module'; const { PMTiles }=await import(createRequire(G+'package.json').resolve('pmtiles').replace(/dist\/cjs\/index\.cjs/,'dist/esm/index.js'));
globalThis.document ??= { createElement:()=>({getContext:()=>null,style:{}}), createElementNS:()=>({}) };
export const I=(f)=>import(G+'src/'+f);
export const { hills,CELL,CELLS,OFFSET,readTile }=await I('height.js'); const { toLocal }=await I('geo.js'), { readSurvey }=await I('walk/survey.js'); export const { decodeTile }=await I('walk/tile.js'), { tileField,sampler,isStreet }=await I('walk/build.js'); const { join }=await I('walk/climb/earth.js'); export const { parse,whole,createNet,link,GROUND,CUT,PIERS }=await I('walk/levels/net.js'); const { decks }=await I('city/spans.js'), { central }=await I('walk/levels/central.js'), { give }=await I('walk/levels/true.js'), { truly }=await I('walk/levels/index.js');
export const MAP=G+'public/data/map/', { hypot,abs,max,min,floor,round,ceil }=Math, SIZE=CELL*CELLS, N=32768;
export const disk=(f)=>{ const d=fs.openSync(f,'r'); return new PMTiles({ getKey:()=>f, getBytes:async(o,l)=>{ const b=Buffer.alloc(l),k=fs.readSync(d,b,0,l,o); return { data:b.buffer.slice(b.byteOffset,b.byteOffset+k) }; } }); }, unzip=(u)=>u[0]===31&&u[1]===139?new Uint8Array(gunzipSync(u)):u;
export const DIR=process.env.WAS?(process.env.ROADS_WORK||'.')+'/was/':(process.env.DIR||MAP);
hills.start({ on:true, files:{ 'height.pmtiles':disk(process.env.H||DIR+'height.pmtiles') }, far:fs.readFileSync(MAP+'height-far.bin') }); join(); export const D=give(unzip(new Uint8Array(fs.readFileSync(process.env.D||DIR+'decks.bin'))));
export const E=await truly(whole(await parse(unzip(new Uint8Array(fs.readFileSync(G+'public/data/walk/levels.bin')))),decks(),central())); await link(E); export const net=await createNet(E);
export const maps=disk(MAP+'basemap.pmtiles'), survey=disk(MAP+'streets.pmtiles');
export const load=async(tx,ty)=>{ const m=await maps.getZxy(15,tx,ty); if(!m) return null; for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) await hills.load(tx+i,ty+j); if(!hills.square(tx,N-1-ty)) return null; const s=await survey.getZxy(15,tx,ty); const T=decodeTile(new Uint8Array(m.data),tx,ty); return { T, s, x0:tx*SIZE-OFFSET[0], y0:(N-1-ty)*SIZE-OFFSET[1], field(){ if(!s) return null; const F=tileField(T,readSurvey(new Uint8Array(s.data))); return { road:sampler(F.road), wet:sampler(F.wet) }; } }; };
export const tileOf=(x,y)=>[floor((x+OFFSET[0])/SIZE),N-1-floor((y+OFFSET[1])/SIZE)];
export const deckAt=(X,Y,m=1)=>{ let on=0; net.all(X,Y,m,(e,k,Z)=>{ if(!e.ghost&&(e.f[k]&7)!==GROUND&&abs(Z)>0.04) on=1; }); return on; };
