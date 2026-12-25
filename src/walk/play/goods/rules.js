// The small rules behind it all, without a picture: breath and coffee, what a ride costs, what a scratch ticket is worth, what is a trophy. Runs without a browser.
const { max, min } = Math, clamp = (x, a, b) => max(a, min(b, x));

/** Breath, coffee and a heavy lunch. A long sprint ends in a jog, never in a stop; everything comes back by itself. */
export function createEnergy(S = {}) {
  const e = { wind: 1, awake: S.awake || 0 /* seconds of coffee left */, heavy: S.heavy || 0 /* how much rich food lies in the stomach */, blown: false, idle: 0, nap: 0, lid: 0, t: 0, jog: 1, heal: 0 };
  return Object.assign(e, {
    /** One frame. s: { run: running now, moving, seated, still } -> e.jog: how much of the run is left, e.heal: health for this frame, e.lid: 0..1 how far the eyes fall shut */
    step(dt, s) {
      const cup = e.awake > 0, long = 24 * (cup ? 2.1 : 1) * (1 - 0.3 * clamp(e.heavy - 2, 0, 1)); e.t += dt; e.awake = max(0, e.awake - dt); e.heavy = max(0, e.heavy - dt / 150);
      if (s.run) e.wind = max(0, e.wind - dt / long); else e.wind = min(1, e.wind + dt / (s.moving ? 13 : 7)); if (e.wind <= 0) e.blown = true; else if (e.wind > 0.3) e.blown = false;
      e.jog += ((e.blown ? 0.62 : 1) - e.jog) * min(1, dt * 2.5); e.idle = s.moving ? 0 : e.idle + dt; e.heal = s.seated ? dt * 1.4 : e.idle > 6 ? dt * 0.45 : 0;
      const due = e.heavy > 3 && !cup && !s.run; e.nap = due ? e.nap + dt : 0; const k = due ? max(0, Math.sin(((e.nap % 9) / 9) * Math.PI) - 0.72) / 0.28 : 0; e.lid += (k * 0.8 - e.lid) * min(1, dt * 3); if (e.lid < 0.004) e.lid = 0; return e; // now and then the eyes want to close
    },
    /** All eaten or drunk up. */ ate(q) { if (q.caf) e.awake = min(600, e.awake + q.caf * 170); e.heavy = min(6, e.heavy + (q.rich || 0) + (q.tipsy ? 0.8 : 0)); if (q.caf >= 0.8) { e.heavy = max(0, e.heavy - 1); e.wind = 1; e.blown = false; } },
    get jitter() { return clamp((e.awake - 380) / 200, 0, 1); }, save: () => ({ awake: Math.round(e.awake), heavy: +e.heavy.toFixed(2) }),
  });
}

export const FARE = 300, CAP = 12, MOST = 3500, WEEK = 7 * 86400e3, CHANGE = 2 * 3600e3;
/** What this ride costs, by the rule of the city: $3, a bus within two hours of a train is a transfer, and nobody pays more than $35 in seven days: the twelfth ride costs two dollars, the next ones nothing. rides: [time, cents, 'bus' | 'train'] newest last. */
export function ride(rides, now, kind = 'train') { const w = rides.filter((r) => now - r[0] < WEEK && r[1] > 0), left = MOST - w.reduce((a, r) => a + r[1], 0), last = rides.at(-1); if (last && last[1] > 0 && last[2] !== kind && now - last[0] < CHANGE) return { cents: 0, n: w.length, why: 'transfer' }; if (left <= 0) return { cents: 0, n: w.length, why: 'cap' }; return { cents: Math.min(FARE, left), n: w.length + 1, why: '' }; }

const LUCK = [[0.0004, 50000], [0.003, 5000], [0.01, 2000], [0.02, 1000], [0.05, 500], [0.1, 200]]; // chance, cents
/** A two dollar ticket gives back a little more than half, like the real ones. r: 0..1 */
export const scratch = (r) => { for (const [p, c] of LUCK) { if (r < p) return c; r -= p; } return 0; };

/** What one is praised for: [id, name, what for, item for the picture, stat (or several, added up), how many]. The last lines count what the other parts of the game write down in the store. */
export const AWARDS = [
  ['first', 'First bite', 'Eat something in the street', 'slice', 'eaten', 1], ['regular', 'The usual', 'Twenty things eaten or drunk', 'bec', 'eaten', 20], ['wide', 'Citywide menu', 'Try twenty-five different things', 'platter', 'tasted', 25], ['folded', 'You folded it', 'Eat a slice while walking', 'slice', 'folded', 1],
  ['caffeine', 'Regular, two sugars', 'Five cups of coffee', 'coffee', 'coffees', 5], ['cartfan', 'Curbside dining', 'Buy at five different carts', 'hotdog', 'cartsSeen', 5], ['reader', 'Well informed', 'Read four different papers', 'post', 'read', 4], ['tidy', 'A good example', 'Ten things into a litter basket', 'cup', 'binned', 10], ['tidy2', 'Employee of the block', 'Fifty things into a litter basket', 'bottle', 'binned', 50],
  ['pigeon', 'Bird person', 'Feed the pigeons', 'birdseed', 'fed', 1], ['honest', 'Honest to a fault', 'Give back something lost', 'wallet', 'returned+honest', 1], ['honest5', 'The city trusts you', 'Give back five lost things', 'keys', 'returned+honest', 5], ['pairup', 'Left meets right', 'Find both red gloves', 'pair', 'pairs', 1], ['dimes', 'It adds up', 'Pick up five dollars in coins', 'scratch', 'coinCents', 500],
  ['dry', 'Prepared', 'Open an umbrella in the rain', 'umbrella', 'dry', 1], ['flipped', 'Five dollars well spent', 'Lose an umbrella to the wind', 'umbrella', 'flipped', 1], ['dressed', 'Dressed for it', 'Hat, glasses, scarf, coat and bag at once', 'fedora', 'fullset', 1], ['statue', 'Give me your tired', 'Wear the foam crown', 'crown', 'crowned', 1],
  ['straphanger', 'Free from here', 'Twelve rides in seven days', 'metrocard', 'capped', 1], ['lucky', 'Scratch that', 'Win on a scratch ticket', 'scratch', 'scratched', 1], ['busker', 'Carnegie Sidewalk', 'Earn a dollar with the harmonica', 'harmonica', 'busked', 100], ['giver', 'Neighbor', 'Give five things away', 'rose', 'given', 5], ['foursome', 'All five boroughs', 'Find a token in each borough', 'subwaymap', 'boroughs', 5], ['tourist', 'Say it with a card', 'Mail a postcard', 'postcard', 'mailed', 1], ['dog', 'Good with animals', 'Give a dog a biscuit', 'dogbiscuit', 'dogs', 1],
  ['cab', 'Where to?', 'Take a yellow cab, and pay for it', 'toycab', 'cabs', 1], ['shift', 'On the books', 'Finish your first job', 'hammer', 'jobs', 1], ['union', 'Union card', 'Finish ten jobs', 'wrench', 'jobs', 10], ['favors', 'I know a guy', 'Do three favors for strangers', 'cannoli', 'favours', 3], ['local', 'Ask a local', 'Show somebody the right way', 'mapcoat', 'ways', 1],
  ['patron', 'Patron of the arts', 'Tip five street musicians', 'record', 'tips', 5], ['talk', 'Small talk', 'Talk to ten New Yorkers', 'gum', 'talks', 10], ['sights', 'Every tourist does it', 'Photograph five sights with the phone', 'camera', 'sights', 5], ['inside', 'Just looking', 'Walk into ten places', 'tote', 'rooms', 10], ['roof', 'Fresh air, sort of', 'Stand on three roofs', 'tanks', 'roofs', 3],
  ['home', 'Four walls and a window', 'Sleep in a bed of your own', 'keycopy', 'sleeps', 1], ['swim', 'East River regular', 'Go for a swim. Keep your mouth shut', 'sunscreen', 'swims', 1], ['air', 'Both wheels up', 'Leave the ground ten times on a bike', 'bell', 'hops', 10], ['away', 'Nobody saw anything', 'Lose the police', 'shades', 'away', 1], ['excuse', 'A long story, officer', 'Talk your way out of a ticket', 'donut', 'excused', 1],
].map(([id, name, text, item, stat, n]) => ({ id, name, text, item, stat, n }));
export const tally = (stats, a) => { let n = 0; for (const k of a.stat.split('+')) n += stats[k] || 0; return n; };
/** Those that are due now and not given yet. */
export const due = (stats, given) => AWARDS.filter((a) => !given[a.id] && tally(stats, a) >= a.n);

/** Coins on the ground: what lies there, by chance. r: 0..1 */
export const COINS = [['penny', 1, 'a penny'], ['nickel', 5, 'a nickel'], ['dime', 10, 'a dime'], ['quarter', 25, 'a quarter'], ['bill', 100, 'a dollar bill'], ['five', 500, 'five dollars']];
export const coin = (r) => COINS[r < 0.3 ? 0 : r < 0.46 ? 1 : r < 0.68 ? 2 : r < 0.93 ? 3 : r < 0.985 ? 4 : 5];
