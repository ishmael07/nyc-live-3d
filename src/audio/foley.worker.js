// The long loops take a second to work out, so it happens off the page's thread.
import { babble, rain } from './foley.js';
self.onmessage = ({ data: { kind, rate } }) => { const a = kind === 'talk' ? babble(rate, 16, 9) : [rain(rate, 8)]; self.postMessage({ kind, rate, a }, [a[0].buffer, ...(a[1] ? [a[1].buffer] : [])]); };
