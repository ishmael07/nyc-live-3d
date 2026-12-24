// People who say something aloud: with the voices the device has, one for each person, pitch and pace their own, softer from further away; and with the worked-out throat (throat.js) where it has none, or when somebody else is speaking already.
const FEMALE = /female|woman|samantha|victoria|allison|ava\b|susan|zoe|karen|moira|tessa|kate|serena|fiona|zira|jenny|aria|michelle|\bana\b|emma|sonia|libby|natasha|clara|hazel|heera|catherine|linda|joanna|kendra|salli|nicky|veena|martha|google us english|google uk english female/i, MALE = /\bmale|\bman\b|alex|daniel|\btom\b|aaron|nathan|david|mark|guy|ryan|eric|brian|christopher|arthur|gordon|rishi|oliver|james|george|evan|reed|roger|steffan|andrew|joey|matthew|william|liam|google uk english male/i, TOYS = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|deranged|hysterical|pipe|ralph|fred\b|junior|kathy|princess|grandma|grandpa|rocko|shelley|sandy|flo\b|eddy|novelty|espeak/i;
/** The voices of the device that will do, women and men apart, the best first. */
export function sortVoices(list) { const en = (list || []).filter((v) => /^en([-_]|$)/i.test(v.lang) && !TOYS.test(v.name)), score = (v) => (/^en[-_]US/i.test(v.lang) ? 4 : 0) + (/natural|premium|enhanced|neural|siri/i.test(v.name) ? 3 : 0) + (v.localService !== false ? 1 : 0), L = en.slice().sort((a, b) => score(b) - score(a)); return { all: L, women: L.filter((v) => FEMALE.test(v.name)), men: L.filter((v) => MALE.test(v.name) && !/female/i.test(v.name)) }; }
/** Which of them speaks for somebody, how high and how fast: always the same for the same person. r: their own number, 0..1. */
export function voiceFor(S, { female = false, r = 0.5, old = 0 } = {}) { const L = female ? S.women : S.men, any = !L.length, l = any ? S.all : L, u = (r * 9.73) % 1, w = (r * 5.19) % 1, top = l.slice(0, 5); if (!top.length) return null; const voice = top[Math.floor(u * top.length) % top.length], base = any ? (female ? 1.28 : 0.78) : 1; return { voice, pitch: Math.max(0.5, Math.min(1.7, base * (0.88 + 0.24 * w) - old * 0.1)), rate: 1.02 + 0.2 * ((r * 3.31) % 1) - old * 0.12 }; }
/** Long texts in pieces a device can swallow; numbers and signs the way one says them. */
export function sentences(text, max = 180) { const out = []; let s = ''; for (const w of String(text).replace(/\s+/g, ' ').trim().split(/(?<=[.!?;:])\s+/)) { if (s && s.length + w.length > max) { out.push(s); s = ''; } s = s ? `${s} ${w}` : w; } if (s) out.push(s); return out; }

/** o: { murmur(text, who, volume, at): the own throat, enabled(): voices wanted? } */
export function createSpeech({ murmur, enabled = () => true, synth = globalThis.speechSynthesis }) {
  let S = null, now = null, n = 0, tried = 0; const load = () => { try { const l = synth?.getVoices?.() || []; if (l.length) S = sortVoices(l); } catch { S = null; } }; load(); try { synth?.addEventListener?.('voiceschanged', load); } catch { /* old browsers have none */ }
  const stop = () => { if (!now) return; const q = now; now = null; try { synth.cancel(); } catch { /* nothing to stop */ } q.end?.(false); };
  return {
    get able() { return !!S?.all.length && tried < 3; }, get busy() { return !!now; }, stop,
    /** o: { who: { female, r, old }, volume 0..1, at, prio, rate, pitch, start(), end(whole) } -> true when a real voice speaks it. */
    say(text, o = {}) {
      if (!enabled() || !text) return false; const V = S && tried < 3 ? voiceFor(S, o.who) : null, vol = Math.max(0, Math.min(1, o.volume ?? 1)); if (now && (o.prio || 0) < now.prio) { if (!o.only) murmur?.(text, o.who, vol, o.at); return false; } if (!V || vol < 0.05) { if (!o.only) murmur?.(text, o.who, vol, o.at); else o.end?.(false); return false; }
      stop(); const L = sentences(text), id = ++n, me = (now = { prio: o.prio || 0, end: o.end, id }); let i = 0, heard = false; o.start?.();
      const next = () => { if (now !== me) return; if (i >= L.length) { now = null; tried = 0; o.end?.(true); return; } const u = new SpeechSynthesisUtterance(L[i++]); u.voice = V.voice; u.lang = V.voice.lang; u.pitch = o.pitch ?? V.pitch; u.rate = o.rate ?? V.rate; u.volume = vol; u.onstart = () => { heard = true; }; u.onend = () => next(); u.onerror = (e) => { if (now !== me) return; if (!/interrupted|canceled/.test(e.error || '')) tried++; now = null; o.end?.(false); }; me.u = u; /* kept: browsers forget utterances nobody holds */ try { synth.speak(u); } catch { tried++; now = null; o.end?.(false); } };
      next(); setTimeout(() => { if (now === me && !heard) { tried++; stop(); if (!o.only) murmur?.(text, o.who, vol, o.at); } }, 2500); return true;
    },
  };
}
