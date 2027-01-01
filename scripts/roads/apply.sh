# work/ -> the files of the map: the ground, ends of walls, the raised roads on the ground as it is now, the new decks, the ground for feet (run.sh)
set -e; S=${ROADS_WORK:?}; C=$(cd "$(dirname "$0")/../.." && pwd); R=$C/scripts/roads; M=$C/public/data/map; W=$S/work; cd $C; N="nice -n 10"
cp $S/was/height.pmtiles $M/height.pmtiles; $N python3 scripts/17_height.py --work $W level | tail -1
$N node --import ./test/lib/hook.mjs scripts/17_height_ends.mjs $W/walls.json $M/height.pmtiles
cp $S/was/height.pmtiles $M/height.pmtiles; $N python3 scripts/17_height.py --work $W level | tail -1
cp $S/was/decks.bin $M/decks.bin; $N node --import ./test/lib/hook.mjs scripts/18_decks_ground.mjs $S/was/height.pmtiles
cp $M/decks.bin $W/decks.mid; cd $S; $N node $R/decks.mjs $W/decks.mid $W/decks.json $M/decks.bin
$N node $R/slim.mjs $W/decks.json; $N node $R/decks.mjs $W/decks.mid $W/decks.json $M/decks.bin | tail -1
[ -n "$NOFEET" ] || { cd $C; cp $S/was/feet.pmtiles $M/feet.pmtiles; $N python3 scripts/17_height.py --work $W feet_ | tail -4; }
echo FULL
