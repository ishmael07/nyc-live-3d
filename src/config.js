export const FEEDS = {
  subway: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2F',
  subwayGroups: ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-g', 'gtfs-jz', 'gtfs-l', 'gtfs-nqrw', 'gtfs-si'],
  subwayAlerts: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts',
  busVehicles: 'https://gtfsrt.prod.obanyc.com/vehiclePositions',
  busTrips: 'https://gtfsrt.prod.obanyc.com/tripUpdates',
};
export const POLL = { subway: 15000, alerts: 120000, bus: 31000, busTrips: 45000 }; // MTA asks for no more than one full bus call per 30 s
