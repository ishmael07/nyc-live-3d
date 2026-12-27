# NYC Transit Live 3D

Every New York City subway train and bus, moving on a 3D map of the city, in the browser. No account needed.

- **Trains** come from the MTA's GTFS-realtime feeds, refreshed every 15 s. The feed gives arrival times, not GPS, so each train is placed between stations from its predicted times and runs on real track geometry (tunnel, street level or elevated).
- **Buses** are GPS positions from MTA Bus Time, refreshed every 31 s and snapped to their route.
- **Vehicles** are modelled per type: R62, R62A, R142, R142A, R143, R160, R179, R188, R211, R46, R68 and more, and 15 bus models. A bus's model comes from its fleet number. The subway feed does not name the cars, so trains get their line's usual equipment.
- **Stations**: about 2,100 street entrances at their real positions (950 stairs with the outline and direction of the city's survey, `scripts/13_entrances.py`: NYC Open Data, OTI, modified) that one walks down step by step, 325 openings in the fronts of houses where the survey shows no stairs (`scripts/14_portals.mjs` finds the wall; frame and width are made up), platform walls in the real style of each system (IND stations in their recorded tile colours; the mosaic colours of most IRT and BMT stations are approximations).
- **City**: buildings, streets, parks and water from OpenStreetMap via Overture Maps, lit by the real position of the sun.
- **Streets on foot**: kerbs, ramps, gratings, lanes, street signs, hydrants, meters, bins, bus shelters and 887,000 trees at their surveyed places, from NYC Open Data (OTI, DOT, DEP, DSNY, NYC Parks, DOB), modified. `scripts/6_city_data.py` downloads the lists into `.cache/nyc`, `scripts/7_streets.py` bakes them into `public/data/map/streets.pmtiles`. Sign lettering: Overpass (SIL OFL 1.1).
- **Houses on foot**: every building near the player is built from its official record: outline, height, storeys, year, kind, materials, shops, fire escapes and roof shape. Sources: NYC Open Data (OTI, DCP, LPC, DOB, DOHMH, DOF, HPD), modified; roof shapes from the 2017 NYC topobathymetric lidar (City of New York, NOAA Digital Coast), modified. Where the records say nothing (window patterns, colours of single houses, goods in the windows) the rules in `scripts/solids` and `src/walk/city` make a likely guess for that kind and year. `scripts/8_solids.py` bakes them; `.github/workflows/buildings.yml` does it on GitHub.
- **Surfaces on foot**: brick, stone, asphalt and the rest are made from CC0 scans by Poly Haven and ambientCG (`scripts/9_materials.py`; the list is in `scripts/materials/scans.json`). The upscaling of the picture is based on Snapdragon GSR 2 by Qualcomm (BSD-3; the notice is in `src/walk/gfx/upscale.js`; the published site carries all notices in `licences.txt`, written by `scripts/licences.mjs` at build time).
- **Cars**: made from the vehicle models of the CARLA simulator (`scripts/cars`): CARLA vehicle models © CARLA Team, Computer Vision Center, UAB, [carla.org](https://carla.org), [github.com/carla-simulator/carla](https://github.com/carla-simulator/carla), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); changed: levels of detail, badges removed, repainted. The people at their wheels are Microsoft Rocketbox avatars (MIT), seated and simplified.
- **People on foot**: modelled characters with a skeleton, 28 shapes of the face and recorded movements, made from Microsoft Rocketbox (MIT License, (c) 2020 Microsoft, https://github.com/microsoft/Microsoft-Rocketbox), partly in winter clothes of our own. `python3 scripts/people/all.py <raw> <library> <dressed> <out> --pack` bakes them from the library into `public/data/walk/people` and writes the list `src/walk/people/looks.js`. Who goes where at which hour is a guess; nobody is a real person, and no uniform shows a real service.
- **Shops**: 86,600 shops, restaurants and bars stand behind their own fronts with their real names as plain lettering, from Overture Maps Places (CDLA Permissive 2.0; it includes places from Foursquare, Apache 2.0, AllThePlaces, CC0, and Microsoft), NYC Open Data (storefront register, restaurant inspections, licensed premises), New York State (food stores, liquor licences), modified. The register also says how many fronts of a house are empty. A front that no list knows gets a made-up name that fits the street; practices and agents show their trade, not a name. The interiors, the words on the panes and the goods on the sidewalk are made up. `python3 scripts/shops/fetch.py && node scripts/11_shops.mjs` makes the 2 MB file.
- **Bike share**: 873 stations at their crossings from NYC Open Data (DOT, bike share inspections until March 2020, `scripts/12_docks.py`); where the operator's open feed (GBFS) answers, today's stations and their number of bikes take over. No connection with the operator.
- **Walk mode** (the walking figure, or the phone's own controls on a touch screen): explore the streets on foot, go down into stations, and board the live trains and buses. It has a minimap, walking and subway directions, and a phone with maps, train times, cabs, camera, weather, time of day and settings. Pedestrians, street traffic and the Times Square adverts are made up; trains and buses are the live ones.
- **Close to the ground** the map shows the same city as walk mode, with its houses, cars, light and weather; pressing Walk flies down into it. Not on the low picture setting, with little memory, in data-saving mode or where it turns out too slow. `?near=0` switches it off.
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
| `src/near/` | the map close to the ground: the world of the walk under the map's camera |
| `relay/` | the bus feed relay |
| `scripts/` | builds everything in `public/data` |

Data: MTA real-time and static feeds; MTA station list and street entrances from data.ny.gov; platform layouts, track counts and column and tile colours read from the station articles of the English Wikipedia (CC BY-SA 4.0); IND wall colours after the list "IND Station Tile Colors" on nycsubway.org; © OpenStreetMap contributors; Overture Maps Foundation. Not affiliated with the MTA.

## Real city and Street View (optional Google key)

"Real city" swaps the drawn city for Google's Photorealistic 3D Tiles, with the live trains, buses and stations on top. It appears once the site has a key:

1. In the Google Cloud console, enable **Map Tiles API** and **Maps Embed API** and create an API key.
2. Limit the key to the website `https://ishmael07.github.io/*` and to those two APIs. Browser keys are visible to visitors, so this step matters.
3. Under Map Tiles API > Quotas, lower the daily 3D root tile requests (about 30 a day stays inside 1,000 a month).
4. In this repository: Settings > Secrets and variables > Actions > Variables, add `GOOGLE_MAPS_KEY`, then run the "Deploy site" workflow.

Without a key, "Street View here" opens Google Maps in a new tab.

Sound: every train, bus and station sound is synthesized in the browser (`src/audio/dsp.js`) from the vehicle's live speed; motor pitches and door chimes are approximations, not recordings. Announcements are generic text-to-speech voices ([Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), Apache 2.0, built with `scripts/build_voice.py`), not the MTA's announcers. Waiting riders and parked cars are scenery, and where no source gives a station's colours the palette is a guess (`guess` in `public/data/stations.json`).
