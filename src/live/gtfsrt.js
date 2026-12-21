// Minimal GTFS-realtime reader (including the NYCT subway extension, field 1001). Only the fields the app uses.
import { PbfReader as Pbf } from 'pbf';

const msg = (pbf, fn, init) => pbf.readMessage(fn, init);
const time = (t, o, p) => { if (t === 2) o.time = p.readVarint(true); else if (t === 1) o.delay = p.readVarint(true); };
const trip = (t, o, p) => {
  if (t === 1) o.tripId = p.readString();
  else if (t === 2) o.startTime = p.readString();
  else if (t === 3) o.startDate = p.readString();
  else if (t === 4) o.rel = p.readVarint();
  else if (t === 5) o.routeId = p.readString();
  else if (t === 6) o.dirId = p.readVarint();
  else if (t === 1001) msg(p, (t2, _, q) => {
    if (t2 === 1) o.trainId = q.readString();
    else if (t2 === 2) o.assigned = q.readBoolean();
    else if (t2 === 3) o.dir = q.readVarint();
  }, null);
};
const stu = (t, o, p) => {
  if (t === 1) o.seq = p.readVarint();
  else if (t === 2) o.arr = msg(p, time, {}).time;
  else if (t === 3) o.dep = msg(p, time, {}).time;
  else if (t === 4) o.stop = p.readString();
  else if (t === 5) o.rel = p.readVarint();
  else if (t === 1001) msg(p, (t2, _, q) => {
    if (t2 === 1) o.track = q.readString();
    else if (t2 === 2) o.actualTrack = q.readString();
  }, null);
};
const veh = (t, o, p) => { if (t === 1) o.vehicleId = p.readString(); else if (t === 2) o.label = p.readString(); };
const pos = (t, o, p) => {
  if (t === 1) o.lat = p.readFloat(); else if (t === 2) o.lng = p.readFloat();
  else if (t === 3) o.bearing = p.readFloat(); else if (t === 5) o.speed = p.readFloat();
};
const tripUpdate = (t, o, p) => {
  if (t === 1) o.trip = msg(p, trip, {});
  else if (t === 2) o.stops.push(msg(p, stu, {}));
  else if (t === 3) msg(p, veh, o);
  else if (t === 4) o.ts = p.readVarint(true);
};
const vehicle = (t, o, p) => {
  if (t === 1) o.trip = msg(p, trip, {});
  else if (t === 2) msg(p, pos, o);
  else if (t === 3) o.seq = p.readVarint();
  else if (t === 4) o.status = p.readVarint(); // 0 incoming, 1 stopped, 2 in transit
  else if (t === 5) o.ts = p.readVarint(true);
  else if (t === 7) o.stop = p.readString();
  else if (t === 8) msg(p, veh, o);
  else if (t === 9) o.occupancy = p.readVarint();
};
const text = (p) => {
  const all = [];
  msg(p, (t, _, q) => { if (t === 1) all.push(msg(q, (t2, o, r) => { if (t2 === 1) o.text = r.readString(); else if (t2 === 2) o.lang = r.readString(); }, {})); }, null);
  return (all.find((x) => x.lang === 'en') || all[0] || {}).text || '';
};
const alert = (t, o, p) => {
  if (t === 1) o.periods.push(msg(p, (t2, a, q) => { if (t2 === 1) a[0] = q.readVarint(true); else if (t2 === 2) a[1] = q.readVarint(true); }, [0, 0]));
  else if (t === 5) o.informed.push(msg(p, (t2, a, q) => {
    if (t2 === 2) a.route = q.readString(); else if (t2 === 5) a.stop = q.readString();
    else if (t2 === 4) { const x = msg(q, trip, {}); a.route ||= x.routeId; }
  }, {}));
  else if (t === 10) o.header = text(p);
  else if (t === 11) o.description = text(p);
  else if (t === 1001) msg(p, (t2, _, q) => { if (t2 === 3) o.type = q.readString(); else if (t2 === 2) o.updated = q.readVarint(true); }, null);
};

export function decodeFeed(buf) {
  const out = { ts: 0, trips: [], vehicles: [], alerts: [] };
  new Pbf(new Uint8Array(buf)).readFields((t, _, p) => {
    if (t === 1) msg(p, (t2, _o, q) => { if (t2 === 3) out.ts = q.readVarint(true); }, null);
    else if (t === 2) msg(p, (t2, _o, q) => {
      if (t2 === 1) _o.id = q.readString();
      else if (t2 === 3) out.trips.push(Object.assign(msg(q, tripUpdate, { stops: [] }), { id: _o.id }));
      else if (t2 === 4) out.vehicles.push(Object.assign(msg(q, vehicle, {}), { id: _o.id }));
      else if (t2 === 5) out.alerts.push(Object.assign(msg(q, alert, { periods: [], informed: [] }), { id: _o.id }));
    }, {});
  }, null);
  return out;
}
