// Two apps on the phone: Jobs, with everything there is to do, and Messages, from the people of the story.
import { esc } from '../../hud.js';
import { PEOPLE } from './people.js';
import { MAIL } from './story.js';
const G = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ART = { cab: ['#c79200', 'M3 15v-3l2-5a2 2 0 0 1 2-1h10a2 2 0 0 1 2 1l2 5v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Zm0-3h18M10 3h4v3h-4zM6 16v2m12-2v2'], courier: ['#d2553d', 'M6 9h12l-1 11H7zM9 9V7a3 3 0 0 1 6 0v2'], van: ['#7a5cc4', 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8'], dog: ['#8a6238', 'M4 9l3-4 2 2h6l2-2 3 4-2 3v3a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5v-3zM10 12h.1M14 12h.1M12 15v1'], tour: ['#2f7d5b', 'M4 8h4l2-3h4l2 3h4v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'], lost: ['#1f5fbf', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 17h.1'], race: ['#2c8a4a', 'M5 21V4m0 0h13l-3 4 3 4H5'] };
/** A small picture for a job: its trade, or the first letter of whoever it is about. */
export const art = (q) => { const [c, d] = ART[q.id] || ART[q.kind] || [PEOPLE[q.who]?.color || '#ffd23c', '']; return d ? G(d) : `<b style="color:${c}">${(PEOPLE[q.who]?.short || '!')[0]}</b>`; };
const tint = (q) => (ART[q.id] || ART[q.kind] || [PEOPLE[q.who]?.color || '#ffd23c'])[0], face = (k, tag = 'i') => `<${tag} class="pj-face" style="--c:${PEOPLE[k]?.color || '#ccc'}">${(PEOPLE[k]?.short || '?')[0]}</${tag}>`;

export function createMail({ play, D, done, can, by, start, engine, store }) {
  let t = 5, ring = null, ringT = 0; const got = () => MAIL.filter((m) => D.mail[m.id]), fresh = () => got().filter((m) => !D.mail[m.id].read);
  const due = (m) => !D.mail[m.id] && (m.when === '' || done(m.when) || (by(m.when) && !can(by(m.when)) && passed(m.when))), passed = (id) => { const j = by(id); return (j.after || []).every((a) => done(a) || (by(a) && !can(by(a)) && passed(a))); };
  const api = {
    got, fresh, get unread() { return fresh().length; }, read(from) { let n = 0; for (const m of got()) if (m.from === from && !D.mail[m.id].read) { D.mail[m.id].read = 1; n++; } if (n) store(); }, start, open: (m) => m.next && !done(m.next) && can(by(m.next)) && engine.job?.id !== m.next,
    /** Lets what has become due arrive, one after the other. */
    check() { t = Math.min(t, 0.6); },
    update(dt, inside) {
      if (ringT > 0 && (ringT -= dt) <= 0) ring = null; if (engine.job || (t -= dt) > 0 || inside || play.busy) return; const m = MAIL.find(due); if (!m) { t = 20; return; } t = 9; D.mail[m.id] = { at: Date.now() }; store(); play.sound('message'); const touch = !!play.ctl?.st?.touch, q = m.text[0].length > 96 ? `${m.text[0].slice(0, 94).replace(/\s\S*$/, '')} ...` : m.text[0]; ring = m; ringT = 12;
      play.ui.note(q, { title: PEOPLE[m.from].short, icon: face(m.from), ms: 9000 }); if (m.id === 'm0') play.ui.note(touch ? 'Open the phone and tap Jobs to begin.' : 'J opens the list of what there is to do.', { ms: 11000 });
    }, get ring() { return ring; },
  }; return api;
}
const when = (t) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(t);

export function addApps({ play, api, mail, list, start, engine, D, by, mi }) {
  const phone = play.walk.phone, stars = (q) => (q.done ? `<u>${'★'.repeat(q.done.stars)}</u>` : ''), clock = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
  phone.addApp({
    key: 'jobs', name: 'Jobs', svg: phone.tile('#b8860b', 'M12 18h24a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V20a2 2 0 0 1 2-2Zm7 0v-4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v4M10 26h28M24 24.500v3'), badge: () => 0,
    show(scr, { back, close }) {
      const item = (q) => `<button data-j="${q.id}" class="${engine.job?.id === q.id ? 'now' : ''}"><i style="--c:${q.kind === 'story' ? '#2a2f37' : tint(q)}">${art(q)}</i><b>${esc(q.kind === 'story' ? `${q.n}. ${q.title}` : q.title)} ${stars(q)}</b><em>${engine.job?.id === q.id ? 'Running' : q.away > 200 ? mi(q.away) : ''}</em><span>${esc(q.text)}${q.worth ? ` <strong>${esc(q.worth[0].toUpperCase() + q.worth.slice(1))}.</strong>` : ''}${q.done?.best ? ` Best ${clock(q.done.best)}.` : ''}</span></button>`;
      const paint = () => { const L = list().filter((q) => q.id !== engine.job?.id), n = L.filter((q) => q.next), w = L.filter((q) => q.kind === 'work'), r = L.filter((q) => q.kind === 'race'), o = L.filter((q) => q.kind === 'story' && !q.next), run = engine.job || (D.run && by(D.run.id)), y = scr.querySelector('.ph-body')?.scrollTop || 0; scr.innerHTML = `<header>${back}<h2>Jobs</h2></header><div class="ph-body pj-list">${run ? `<h3>${engine.job ? 'Right now' : 'Not finished'}</h3><button data-j="${engine.job ? '-' : run.id}" class="now"><i style="--c:#6b5a12">${art(run)}</i><b>${esc(run.title)}</b><em>${engine.job ? 'Leave it' : 'Go on'}</em><span>${esc(engine.job ? engine.goal() || run.text : 'From the last checkpoint.')}</span></button>` : ''}${n.length ? `<h3>The Upstairs</h3>${n.map(item).join('')}` : ''}<h3>Work</h3>${w.map(item).join('')}${r.length ? `<h3>Races</h3>${r.map(item).join('')}` : ''}${o.length ? `<h3>Again</h3>${o.map(item).join('')}` : ''}</div>`; scr.querySelector('.ph-body').scrollTop = y; };
      paint(); scr.onclick = (e) => { const b = e.target.closest('button[data-j]'); if (!b) return; if (b.dataset.j === '-') { engine.quit(); paint(); } else if (b.dataset.j !== engine.job?.id) { close(); start(b.dataset.j); } }; return { off() { scr.onclick = null; } };
    },
  });
  phone.addApp({
    key: 'messages', name: 'Messages', svg: phone.tile('#2e9e54', 'M13 12h22a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H23l-7 6v-6h-3a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3ZM17 21.500h.1M24 21.500h.1M31 21.500h.1'), badge: () => mail.unread,
    show(scr, { back, close }) {
      let who = mail.ring?.from || ''; const all = () => { const o = new Map(); for (const m of mail.got()) { const q = o.get(m.from) || { k: m.from, n: 0 }; q.last = m; q.at = D.mail[m.id].at; if (!D.mail[m.id].read) q.n++; o.set(m.from, q); } return [...o.values()].sort((a, b) => b.at - a.at); };
      const paint = () => {
        if (!who) { const L = all(); scr.innerHTML = `<header>${back}<h2>Messages</h2></header><div class="ph-body pj-mail">${L.length ? L.map((q) => `<button data-w="${q.k}">${face(q.k)}<b>${esc(PEOPLE[q.k].name)}</b><span>${esc(q.last.text[q.last.text.length - 1])}</span>${q.n ? `<u>${q.n}</u>` : ''}</button>`).join('') : '<p class="dim">Nobody has written yet. Give it a minute.</p>'}</div>`; return; }
        const L = mail.got().filter((m) => m.from === who), open = L.find((m) => mail.open(m)); mail.read(who); scr.innerHTML = `<header><button class="ph-back" data-w="" aria-label="Back"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></button><h2>${esc(PEOPLE[who].name)}</h2></header><div class="ph-body pj-talk">${L.map((m) => `<time>${when(D.mail[m.id].at)}</time>${m.text.map((x) => `<p>${esc(x)}</p>`).join('')}${m.next && D.done[m.next] ? '<p class="me">On my way.</p>' : ''}`).join('')}${open ? `<button class="big wide" data-go="${open.next}">On my way</button>` : ''}</div>`; const B = scr.querySelector('.ph-body'); B.scrollTop = B.scrollHeight;
      };
      paint(); const n0 = { n: mail.got().length }; scr.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.go) { close(); start(b.dataset.go); } else if (b.dataset.w != null) { e.stopPropagation(); who = b.dataset.w; paint(); } }; return { tick() { if (mail.got().length !== n0.n) { n0.n = mail.got().length; paint(); } }, off() { scr.onclick = null; } };
    },
  }); void api;
}
