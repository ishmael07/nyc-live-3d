// What a permit for a sign says in its free text: whose sign it is, whether it is lit, whether it stands out from the wall. Pure, so test/shops.test.js runs it.
import { MARK } from '../../src/walk/city/names.js';
export const UP = MARK.up, LIT = MARK.lit, DARK = MARK.dark;
/** Trades beside those of a grocery or a salon that a name can carry in its words. */
export const WORKS = /\b(RESTAURANT|GRILL|KITCHEN|BANK|DENTAL|CLEANERS|LAUNDRY|OPTICAL|FITNESS|GYM|YOGA|TACOS?|SUSHI|RAMEN|TEA|CHICKEN|BURGERS?|NOODLES?|DUMPLINGS?)\b/i;
const NOT = /^(NO|NEW|NON|AN?|THE|LOGO|ONE|TWO|EXISTING|STORE|BUSINESS|SIGN|WALL|INSIDE|IN|PROPERTY|FRONT|REAR|TEMPORARY|TENANT|BUILDING|PARKING|COPY|ATM|RETAIL|OFFICE|HOTEL|CHANNEL|LED|LETTERS?|ILLUMINATED|SEE|PER|AS|EXTERIOR|INTERIOR|STOREFRONT|COMMERCIAL|FACADE|PROPOSED|GROUND|FIRST|1ST|2ND|SECOND|CELLAR)\b/, OFF = /\bREMOV(E|AL|ING)\b(?!.*\b(REPLACE|INSTALL|ERECT|NEW)\b)|\bLEGALIZE REMOV|INTERIOR WINDOW|ROOF SIGN|BILLBOARD|(?<!NON.{0,3})ADVERTISING SIGN/;
/** A name out of the text, or ''. The firms that file permits write it in four ways: in brackets, after a dash, after "for", after "reading". */
export function named(s) {
  const m = s.match(/\(\s*([A-Z0-9][A-Z0-9&'’* .!+\/-]{1,34}?)\s*(?:LOGO)?\)/) || s.match(/SIGN(?:AGE)?S?\s*(?:- IN(?:SIDE)? PROPERTY LINES?\s*)?-\s+([A-Z0-9][A-Z0-9&'’* !+\/-]{1,34}?)\s*(?:\.|,|$)/) || s.match(/(?:WORDING|READING|READS|COPY)\s*:?\s+"?([A-Z0-9][A-Z0-9&'’* !+-]{1,34}?)"?\s*(?:\.|,|;|$| WITH| ON | AT |-)/) || s.match(/SIGN FOR (?:THE )?([A-Z0-9][A-Z0-9&'’* !+-]{1,30}?)\s*(?:\.|,|$| ON | AT |NO CHANGE)/);
  const n = m ? m[1].replace(/\*/g, "'").replace(/\s+/g, ' ').replace(/^(IN|INSIDE) PROPERTY LINES?\s*-?\s*/, '').trim() : ''; return n.length < 2 || NOT.test(n) || /ELEVATION|SQ\.? ?F|DRAWING|JOB|\bFILED|\bSIGN\b|\bWALL\b|AVENUE|STREET|FACADE|FLOOR|LOBBY|PERMIT|DOB|ZONING/.test(n) ? '' : n;
}
/** { name, f } of a permit's description, null where it takes a sign away or is about something else. */
export function permit(text) { const s = (text || '').toUpperCase().replace(/\s+/g, ' ').trim(); if (!s || OFF.test(s)) return null; const dark = /NON.{0,2}ILLUM/.test(s), f = (/PROJECTI|BLADE|DOUBLE.{0,2}(FACE|SIDE)|\bD\/F\b|FLAG SIGN|FLAG.MOUNT/.test(s) && !/GROUND STRUCTURE|WINDOW/.test(s) ? UP : 0) | (dark ? DARK : /ILLUM|\bLED\b|NEON|CHANNEL LETTER/.test(s) ? LIT : 0); return { name: named(s), f }; }
/** The same for a filing of 2013 to 2017, which has a field for everything. */
export function filing(r) { if (!/^(R|P|X|D)$/.test((r.job_status || '').trim()) || !/WALL/.test(r.sign_type || '') || /^ADV/.test((r.sign_advertising || '').trim())) return null; const h = +r.sign_height_curb || 0, name = (r.text_on_sign || '').trim(); if (h > 400) return null; return { name: name.length < 32 && !NOT.test(name) ? name : '', f: (+r.sign_projection >= 24 ? UP : 0) | ((r.sign_illumination_type || '').trim() ? LIT : DARK) }; }
