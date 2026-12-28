// What this computer's graphics can do, before the first picture of the walk: guessed from what the browser says, then measured for a few hundredths of a second. Nobody shall begin in a picture that stutters; gfx/govern.js finds the exact one from there.
//   kind 0: graphics built into an older or plain laptop, a plain phone, or none at all; 1: today's laptops and good phones; 2: a card of its own, or as strong as one
// The borders are worked out from what such cards are said to do and from the work of a picture, not from trying them: they only choose the beginning.
const { max, min } = Math;
export const SOFT = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|^soft$/i;
const WEAK = /\b(U?HD) Graphics\b(?!.*7[5-9]0)|Intel.*\b(HD|UHD)\b(?!.*7[5-9]0)|GMA|Mali-(4|T\d|G[35]\d)|Adreno.*\b[2-5]\d\d\b|Adreno.*\b6[01]\d\b|PowerVR|Radeon.*\bR[2-7]\b|GeForce.*\b(8|9|2|3|4|5)\d0M\b|Videocore|Tegra/i;
const STRONG = /RTX|GTX ?(1[06][5-8]\d|9[78]0)|Radeon.*(RX ?(Vega )?[5679][46789]?\d{0,2}|Pro (W|5))|Arc.*[AB][357]\d\d|Apple M\d+ (Pro|Max|Ultra)/i;
export const EDGE = [14e6, 70e6]; // steps of the test shader in a millisecond: below the first is weak, above the second strong
/** speed: from measure(), 0: not known. */
export function kindOf({ name = '', speed = 0, memory = 8, touch = false } = {}) {
  if (SOFT.test(name)) return 0; let k = speed > 0 ? (speed < EDGE[0] ? 0 : speed < EDGE[1] ? 1 : 2) : STRONG.test(name) ? 2 : WEAK.test(name) ? 0 : 1;
  if (WEAK.test(name)) k = min(k, 1); if (STRONG.test(name)) k = max(k, 1) /* a card that was asleep when it was asked seems slow */; if (memory && memory <= 3) k = 0; else if (touch) k = min(k, 1); return k;
}
/** Which of the pictures of ultra.js somebody gets who has not chosen: the light one on phones, on weak graphics, and where the page itself will be slow. */
export const pictureFor = ({ kind, phone = false, cores = 8, memory = 8 }) => (phone || kind < 1 || (cores <= 4 && kind < 2) || cores <= 2 || (memory && memory <= 4) ? 'low' : 'high');
/** Where the picture begins on the rungs of gfx/govern.js, and the finest it may take. was: the rung it had found here last time. */
export function beginning(quality, kind, was = null) { const start = quality === 'low' ? [5, 3, 2][kind] : quality === 'ultra' ? [6, 4, 1][kind] : [8, 5, 2][kind], top = quality === 'high' && kind < 2 ? 2 : 0; return { top, start: max(top, Number.isInteger(was) ? min(was + 1, start + 3) : start) }; }
const FS = `#version 300 es
precision highp float; uniform sampler2D t; uniform float s; out vec4 o; void main(){ vec4 a=vec4(gl_FragCoord.xy*.0039,s,1.); for(int i=0;i<64;i++) a=fract(a*a.yzxw*.5+textureLod(t,a.xy+a.zw*.01,0.)+vec4(.13,.27,.31,.17)*inversesqrt(a.x+1.)); o=a; }`;
/** Steps of the test shader in a millisecond, and the name of the card. Takes 10 to 40 ms; on a picture drawn without a card it gives up after the first look. */
export function measure(doc = document, now = () => performance.now()) {
  const out = { name: '', speed: 0 }; let gl = null; try {
    const c = doc.createElement('canvas'); c.width = c.height = 512; gl = c.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) return { name: 'none', speed: 1 }; const x = gl.getExtension('WEBGL_debug_renderer_info'); out.name = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''); if (SOFT.test(out.name)) return out;
    const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ /*hill:none*/ gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.); }'], [gl.FRAGMENT_SHADER, FS]]) { const q = gl.createShader(k); gl.shaderSource(q, s); gl.compileShader(q); gl.attachShader(p, q); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return out; gl.useProgram(p);
    const d = new Uint8Array(64 * 64 * 4); for (let i = 0; i < d.length; i++) d[i] = (i * 73) & 255; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); const s = gl.getUniformLocation(p, 's'), one = new Uint8Array(4);
    const go = (size, n) => { gl.viewport(0, 0, size, size); const t = now(); for (let i = 0; i < n; i++) { gl.uniform1f(s, i * 0.01); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return now() - t; };
    go(16, 1); let size = 128, n = 1, t = go(size, n); if (t < 6) { size = 512; for (n = 1; n <= 256; n *= 4) { t = go(size, n); if (t >= 6) break; } n = min(n, 256); } out.speed = (size * size * n * 64) / max(t, 0.5);
  } catch { /* then only the name counts */ } finally { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } return out;
}
const KEY = 'card';
/** Once for this page. kept: what was measured here before, by the name of the card and for a month. */
export const power = { kind: 1, name: '', speed: 0, auto: true, start: 3, top: 0, ease: 0, quality: 'high', store: null,
  look({ store = null, touch = false, memory = 8, doc = globalThis.document, at = Date.now() } = {}) {
    let k = null; this.store = store; try { k = JSON.parse(store?.getItem(KEY) || 'null'); } catch { /* not ours */ } if (!(k && k.v === 1 && at - k.at < 2.6e9)) { const m = measure(doc); k = { v: 1, at, name: m.name, speed: Math.round(m.speed) }; try { store?.setItem(KEY, JSON.stringify(k)); } catch { /* only for this visit */ } }
    this.kept = k; this.name = k.name; this.speed = k.speed; this.kind = SOFT.test(k.name) ? 0 : max(0, min(touch ? 1 : 2, kindOf({ ...k, memory, touch }) + (k.more || 0))); this.t0 = this.sure = this.last = 0; return this;
  },
  begin(quality) { this.quality = quality; Object.assign(this, beginning(quality, this.kind, this.kept?.rung?.[quality])); this.ease = max(0, min(3, (this.kept?.ease?.[quality] ?? (this.kind < 2 ? 1 : 0)))); return this; /* begins a little emptier and fills up while there is time for it: the other way round one meets the city stuttering */ },
  /** Remembers what the walk has found out, for the next visit: the rung it settled on, and whether this card can do more or less than it seemed. gov: gfx/govern.js, t: ms. Looks every twenty seconds. */
  watch(gov, t) {
    if (!this.kept || t - this.t0 < 20000) return; const first = !this.t0; this.t0 = t; if (first) return; const s = gov.seen, at = gov.rung, aim = Math.max(gov.turn, 16.4), rungs = gov.rungs; let v = 0;
    if (at === gov.top && gov.gear === 1 && s.gpu > 0 && s.gpu < 0.42 * aim && s.cpu < 0.7 * aim && this.kind < 2) v = 1; else if (at === rungs.length - 1 && gov.gear > 1 && gov.why !== 'page' && this.kind > 0) v = -1;
    this.sure = v && v === this.last ? this.sure + 1 : 0; this.last = v; const k = this.kept, was = JSON.stringify(k); (k.rung ||= {})[this.quality] = at; (k.ease ||= {})[this.quality] = gov.ease || 0; if (this.sure === 2) { k.more = max(-2, min(2, (k.more || 0) + v)); k.rung = {}; k.ease = {}; } if (JSON.stringify(k) !== was) try { this.store?.setItem(KEY, JSON.stringify(k)); } catch { /* only for this visit */ }
  },
};
