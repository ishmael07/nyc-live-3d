// The motor of a phone or a gamepad: short, for things a body feels, never twice within 120 ms, and only where somebody uses that phone or gamepad. Settings, "Vibration", ends it.
import { settings } from '../../settings.js';
import '../feel.js';
/** ms on a phone; ms, strong and weak motor on a gamepad. */
export const KINDS = { land: [20, 90, 0.3, 0.5], fell: [35, 160, 0.6, 0.9], shoulder: [12, 50, 0.3, 0.1], wall: [18, 80, 0.2, 0.5], kick: [10, 45, 0.15, 0.25], curb: [8, 40, 0.1, 0.2] };
let last = -1e9, thumbs = false, since = 0; globalThis.addEventListener?.('pointerdown', (e) => { thumbs = e.pointerType === 'touch'; }, { capture: true, passive: true });
const now = () => globalThis.performance?.now?.() ?? Date.now();
/** what: a name from KINDS, or milliseconds; k: how strong (0 .. 1.5). at: the time in ms (for tests). -> whether it did anything */
export function buzz(what, k = 1, at = now()) {
  const q = typeof what === 'number' ? [what, what, 1, 0.6] : KINDS[what]; if (!q || !(k > 0.05) || at - last < 120 || !settings.get('buzz')) return false; last = at; since++;
  try { if (thumbs) globalThis.navigator?.vibrate?.(typeof what === 'number' ? what : Math.round(q[0] * Math.min(1.5, k))); const g = [...(globalThis.navigator?.getGamepads?.() || [])].find((p) => p?.vibrationActuator); g?.vibrationActuator.playEffect?.('dual-rumble', { duration: q[1], strongMagnitude: Math.min(1, q[2] * k), weakMagnitude: Math.min(1, q[3] * k) })?.catch?.(() => {}); } catch { /* no motor */ } return true;
}
/** How often it was asked and allowed, for tests. */
export const count = () => since;
