// The length of a line is asked for about ten thousand times in a picture. The browser's own Math.hypot takes any number of sides, guards against numbers no city has, and leaves a small object behind at every call:
// a tenth of all the rubbish a picture made. With two or three sides it is a square root. Loaded first (main.js), before anybody has taken Math.hypot for himself.
const whole = Math.hypot;
export function hypot(a, b, c, d) { const n = arguments.length; return n === 2 ? Math.sqrt(a * a + b * b) : n === 3 ? Math.sqrt(a * a + b * b + c * c) : whole.apply(Math, arguments); }
Math.hypot = hypot;
