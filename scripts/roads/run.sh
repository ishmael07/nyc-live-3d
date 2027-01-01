# Even streets: no roadway of the map jumps from one level to another. Everything of it in one go, about an hour and 2 GB of memory.
#   ROADS_WORK=<empty folder outside the repository, 2 GB free> bash scripts/roads/run.sh      needs python3 with numpy, scipy (1.11 or newer) and pmtiles; writes height.pmtiles, feet.pmtiles and decks.bin in public/data/map
# A street is a line along which the height runs evenly: solve.py asks for the smallest change of all heights with which every street keeps to the slope of its kind and streets that meet do so at one height. synth.py makes ground, walls and decks of it. known.json holds what a measure of the result has taught.
set -e; C=$(cd "$(dirname "$0")/../.." && pwd); R=$C/scripts/roads; M=$C/public/data/map; W=${ROADS_WORK:?a folder}; export ROADS_WORK=$W; mkdir -p $W/was $W/work; cd $W
[ -f was/height.pmtiles ] || cp $M/height.pmtiles $M/feet.pmtiles $M/decks.bin was/
python3 - $R/known.json <<'E'
import json,sys,numpy as np
k=json.load(open(sys.argv[1])); a=lambda n,w: np.array(k[n],float).reshape(-1,w)
np.save('revert.npy',a('keep',2)); np.save('steps.npy',a('steps',2)); np.save('wsteps.npy',a('beside',3)); json.dump(k['drop'],open('drop.json','w')); json.dump(k['lower'],open('caps.json','w')); json.dump(k['asis'],open('asis.json','w')); json.dump(k['heights'],open('heights.json','w')); json.dump(k['bridges'],open('bridgefix.json','w')); json.dump(k['zones'],open('zones.json','w'))
E
export WAS=1; node --max-old-space-size=1800 $R/dump.mjs zones.json road.jsonl; for s in links ename rails ends; do node --max-old-space-size=1800 $R/$s.mjs; done; unset WAS
export PRE=road; [ -f solved.npz ] || { python3 $R/solve.py --first; python3 $R/solve.py; }; rm -f revert_d.npy noover.npy; python3 $R/synth.py road solved.npz work
bash $R/apply.sh
