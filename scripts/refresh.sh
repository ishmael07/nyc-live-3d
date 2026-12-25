#!/usr/bin/env bash
# Download the MTA's current static files and rebuild everything in public/data except the city map tiles.
set -euo pipefail
cd "$(dirname "$0")/.."; G=.cache/gtfs; mkdir -p $G/sub $G/bus
get() { curl -fsS --retry 4 -o "$G/$1.zip" "https://rrgtfsfeeds.s3.amazonaws.com/$1.zip"; mkdir -p "$2"; unzip -qo "$G/$1.zip" -d "$2"; }
get gtfs_subway $G/sub
for f in m bx b q si busco; do get gtfs_$f $G/bus/$f; done
curl -fsS --retry 4 -o .cache/stations.json 'https://data.ny.gov/resource/39hk-dx4f.json?$limit=1000'
[ -f .cache/rail.parquet ] || python3 scripts/fetch_rail.py
python3 scripts/build_subway.py
node scripts/build_tracks.mjs
python3 scripts/build_stations.py
python3 scripts/build_bus.py
