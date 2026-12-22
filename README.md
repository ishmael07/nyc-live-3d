# NYC Transit Live 3D

Every New York City subway train and bus, moving on a 3D map of the city, in the browser. No account needed.

- **Trains** come from the MTA's GTFS-realtime feeds, refreshed every 15 s. The feed gives arrival times, not GPS, so each train is placed between stations from its predicted times and runs on real track geometry (tunnel, street level or elevated).
- **Buses** are GPS positions from MTA Bus Time, refreshed every 31 s and snapped to their route.
- **Vehicles** are modelled per type: R62, R62A, R142, R142A, R143, R160, R179, R188, R211, R46, R68 and more, and 15 bus models. A bus's model comes from its fleet number. The subway feed does not name the cars, so trains get their line's usual equipment.
- **City**: buildings, streets, parks and water from OpenStreetMap via Overture Maps, lit by the real position of the sun.
- If the live subway feed can't be reached, the app shows the regular timetable and says so.

## Run it

```
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
```

Pushing to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`). `refresh.yml` rebuilds the station, track and route data from the MTA's current files every Monday.

## Live buses on the public site

The MTA's bus feed is open, but it lacks the CORS header browsers require, so a web page can't read it directly. `relay/worker.js` is a very small Cloudflare Worker (the free plan is enough) that passes the two feeds on with that header:

```
cd relay && npx wrangler deploy
```

Put the address it prints into `BUS_RELAY` in `src/config.js` and push. With `npm run dev`, the dev server does this job and no relay is needed.

## Layout

| Path | What |
|---|---|
| `src/live/` | feed decoding, train and bus movement, timetable fallback, elevated structure |
| `src/vehicles/` | car and bus models, fleet tables with sources |
| `src/city/` | map style, buildings, water, landmarks |
| `src/ui/` | panel, search, bullets |
| `relay/` | the bus feed relay |
| `scripts/` | builds everything in `public/data` |

Data: MTA real-time and static feeds; MTA station list from data.ny.gov; © OpenStreetMap contributors; Overture Maps Foundation. Not affiliated with the MTA.
