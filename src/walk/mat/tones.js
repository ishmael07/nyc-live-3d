// The 48 named wall, trim and roof colours, and which of them each New York house type wears.
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return new Float32Array([lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]); };
export function parseTones(raw) { return { ...raw, tones: raw.tones.map((t) => ({ ...t, c: (t.c || []).map((h) => (typeof h === 'string' ? rgb(h) : h)), joint: typeof t.joint === 'string' ? rgb(t.joint) : t.joint })) }; }
