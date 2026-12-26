// Forty places of the city for the checker, eight groups of five: [group, lng, lat, what may go wrong there].
export const PLACES = {
  tsq: [1, -73.98565, 40.75795, 'crowds, seven streets that meet askew'], herald: [1, -73.9878, 40.7497, 'Broadway crosses 6 Av'], gct: [1, -73.9780, 40.7522, 'the ramps round Grand Central'], rock: [1, -73.9787, 40.7580, 'tourists'], columbus: [1, -73.9819, 40.7681, 'a circle'],
  wall: [2, -74.0108, 40.7069, 'streets without cars'], wtc: [2, -74.0112, 40.7118, 'West St'], canal: [2, -74.0010, 40.7185, 'jams of trucks'], cityhall: [2, -74.0046, 40.7125, 'the ramp of Brooklyn Bridge'], ferry: [2, -74.0135, 40.7020, 'the FDR goes under'],
  washsq: [3, -73.9973, 40.7308, 'a park in the middle'], bleecker: [3, -74.0032, 40.7320, 'crooked streets'], union: [3, -73.9904, 40.7359, 'a square'], highline: [3, -74.0040, 40.7475, 'narrow streets'], tompkins: [3, -73.9818, 40.7265, 'a park, quiet streets'],
  harlem: [4, -73.9465, 40.8080, '125 St and Lenox'], wahi: [4, -73.9372, 40.8505, 'steep streets, the bridge'], viaduct: [4, -73.9595, 40.8180, 'Riverside Drive on stilts'], museum: [4, -73.9632, 40.7794, '5 Av at the Met'], ues: [4, -73.9555, 40.7790, '86 St'],
  dumbo: [5, -73.9885, 40.7033, 'under two bridges'], borough: [5, -73.9900, 40.6925, 'Court St'], bedstuy: [5, -73.9440, 40.6830, 'brownstones'], slope: [5, -73.9775, 40.6715, '7 Av'], coney: [5, -73.9800, 40.5755, 'the shore'],
  queensplaza: [6, -73.9372, 40.7489, 'ramps of the bridge under the el'], jackson: [6, -73.8913, 40.7466, 'Roosevelt Av under the el'], flushing: [6, -73.8302, 40.7595, 'buses'], astoria: [6, -73.9120, 40.7750, 'Ditmars'], lic: [6, -73.9570, 40.7450, 'the water'],
  stadium: [7, -73.9262, 40.8280, '161 St'], fordham: [7, -73.8970, 40.8620, 'Fordham Rd'], riverdale: [7, -73.9080, 40.8850, 'winding streets'], stgeorge: [7, -74.0760, 40.6420, 'the ferry'], todt: [7, -74.1060, 40.6010, 'streets without sidewalks'],
  bqe: [8, -73.9985, 40.6970, 'the cantilever'], fdr: [8, -73.9705, 40.7485, 'the FDR at 42 St'], holland: [8, -74.0065, 40.7245, 'the mouth of the Holland Tunnel'], qmt: [8, -73.9715, 40.7455, 'the mouth of the Queens Midtown Tunnel'], verrazzano: [8, -74.0310, 40.6130, 'the approach'],
};
/** Eight of them, one of every kind, for the quick look. */
export const QUICK = ['tsq', 'canal', 'cityhall', 'jackson', 'queensplaza', 'bedstuy', 'dumbo', 'fdr'];
