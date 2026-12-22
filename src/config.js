// The MTA's subway feeds can be read straight from a web page. Its bus feed answers without a key too, but lacks the
// CORS header browsers insist on, so it goes through a tiny relay (relay/worker.js). Put the relay's address here:
export const BUS_RELAY = 'https://nyc-bus-relay.nyc-live-3d.workers.dev';
const bus = import.meta.env?.DEV ? '/busfeed' : BUS_RELAY.replace(/\/$/, '');
export const FEEDS = {
  busVehicles: bus && `${bus}/vehiclePositions`, busTrips: bus && `${bus}/tripUpdates`,
  subway: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2F',
  subwayGroups: ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-g', 'gtfs-jz', 'gtfs-l', 'gtfs-nqrw', 'gtfs-si'],
  subwayAlerts: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts',
};
export const POLL = { subway: 15000, alerts: 120000, bus: 31000, busTrips: 45000 }; // MTA asks for no more than one full bus call per 30 s
// Google Maps key for "Real city" (photographed 3D city) and Street View. It is visible to anyone who opens the site, as every
// browser key is, so it must be limited to this website in the Google console. Set as the repository variable GOOGLE_MAPS_KEY.
export const GOOGLE_KEY = import.meta.env?.VITE_GOOGLE_MAPS_KEY || '';
