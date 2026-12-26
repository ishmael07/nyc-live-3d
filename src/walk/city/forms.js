// The kind of a house within its type, as the record names it (block `form`, scripts/solids/pack.py): a CAPE and a RANCH are both small brick houses to the grammar, but not to anybody who walks past them.
// grammar.js and walls.js ask here for the measures of a house. This file must not import them: the measures of the type come in as A.
/** Numbers of the forms in the record. 0 = nobody has said. */
export const FORM = { CAPE: 1, BUNG: 2, RANCH: 3, SIT: 4, NEWV: 5, FED: 6, TUD: 7, PWB: 8, PWD: 9, BOW: 10, SUN: 11, ENG: 12, FRR: 13, FSQ: 14, GAB: 15, COL: 16, TEN: 20, CARR: 21, BANK: 22, STAGE: 23, MANS: 24, NAVE: 30, SPIRE: 31 };
/** The `bits` of the record: a garage, it lies under the house, the top storey is half a storey, a church with a tower, a street with wooden poles. */
export const BITS = { garage: 1, under: 2, half: 4, tower: 8, poles: 16 };
/** Measures of one house. b: the record (or what layout() is told about a wall): form, kin, bits, year ...; A: the measures of its type (DIM). Asked once for a house, so that near and far walls, storeys and windows all go by the same ones. Give back A itself where nothing is different, else a copy of it with other numbers, one and the same copy for equal houses. */
export const shapeOf = (b, A) => A;
