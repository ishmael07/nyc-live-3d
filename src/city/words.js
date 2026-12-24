// Names on the shop signs: one small picture with 32 made-up neighbourhood shops, eight times as wide as high each.
import * as THREE from 'three';
const NAMES = ['DELI & GROCERY', 'PIZZA', 'Pharmacy', 'NAILS & SPA', 'Laundromat', 'BAGELS', 'Hardware', 'LIQUORS', 'Coffee', 'BARBER SHOP', 'Dry Cleaners', 'SMOKE SHOP', 'Flowers', 'TACOS', 'Bakery', 'SUSHI', 'Books', 'OPTICAL', 'Shoe Repair', 'GOURMET DELI', 'Noodle House', 'JEWELRY', 'Cafe Luna', 'WINES & SPIRITS', 'Diner', 'PET SUPPLY', 'Tailor', 'HALAL GRILL', 'Ice Cream', 'PHONE REPAIR', 'Fish Market', 'GIFTS'];
const FONTS = ['800 47px "Helvetica Neue",Helvetica,Arial,sans-serif', '700 46px Georgia,"Times New Roman",serif', '700 48px "Arial Narrow","Helvetica Neue",Arial,sans-serif', 'italic 700 46px Georgia,"Times New Roman",serif'];
export function wordTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  NAMES.forEach((n, i) => { g.font = FONTS[(i * 7 + (i >> 2)) % 4]; g.fillText(n, (i % 2) * 512 + 256, (i >> 1) * 64 + 34, 486); });
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 4; return t;
}
