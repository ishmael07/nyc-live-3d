# The hunter for frames that jump: looks for popping, flashes, holes, dots, broken numbers, ties of depth and shimmer in the running walk mode.
#   a job file for a machine with one browser (see lab/job.sh); it needs req, ev, go, load, clock from there:
#     source scripts/hunt/hunt.sh; hunt quick            one job: three places standing, four steps of a way, a turn, a change of scale (for every merge)
#     hunt still 0 5 [low]      places 0 to 4 of places.json: standing camera, with shimmer
#     hunt ways 0 3             a way of 24 m, a run, a turn of 90 degrees
#     hunt jumps 5 6            scale, window, hour, weather, season, view, a leap: is any of them a cut?
#     JOIN=1 hunt still 0 5     only the five places marked "join" (five kinds of place, on the hills)
#     hunt ties 1 2             which two things tie there (slow: some minutes for each)
#     hunt deep                 the pictures under the street, and the work on the main thread
#   HILLS=0 before it: the flat city. $OUT: where the pictures of the findings go. Every finding is one line, worst first; a finding that scripts/hunt/known.txt does not accept makes the last line say NEW.
hunt() {
  local kind=$1 a=${2:-0} b=${3:-20} q=${4:-high} T1=$SECONDS o; OUT=${OUT:-$P}; mkdir -p "$OUT"; [ "$kind" = quick ] && { a=0; b=8; q=${2:-high}; }; HK=$kind; HQ=$q
  local l=day; [ "${HILLS:-1}" = 1 ] && l='day&hills=1'; o="{\"q\":\"high\",\"light\":\"$l\",\"w\":640,\"h\":360}"; [ "$q" = low ] && o="{\"q\":\"low\",\"light\":\"$l\",\"w\":844,\"h\":390,\"dpr\":1,\"touch\":true}"; go "$o"
  node -e 'const P=JSON.parse(require("fs").readFileSync(process.argv[1]));const [k,a,b]=process.argv.slice(2);(process.env.JOIN?P.filter((p)=>p.join):P).slice(+a,+b).forEach((p,i)=>{ if(k==="quick"&&![0,3,6].includes(i)) return; console.log([p.id,...p.at,...p.look,p.hour,p.wx||"-",p.season||"-"].join(" ")); })' "$HERE/places.json" "$kind" "$a" "$b" > /tmp/hunt.$$
  while read -r id x y lx ly hour wx season <&3; do
    [ $((SECONDS-T1)) -gt ${MOST:-640} ] && { echo "left: $id and what follows"; break; }
    ev "w&&(w.step=0); return 0" >/dev/null; load $x $y $lx $ly 0.02; [ "$season" != - ] && ev "for(const u of [...new Set(performance.getEntriesByType('resource').map((r)=>r.name.split('?')[0]).filter((n)=>/\\.js\$/.test(n)&&/\\/dist\\/|year\\.js/.test(n))),'/src/year.js']){ const m=await import(u).catch(()=>null); for(const v of Object.values(m||{})) if(v&&v.jump&&v.plain){ v.jump({season:'$season'}); return ['season',v.day]; } } return 'NO SEASON'"; [ "$wx" = - ] && wx=clear; ev "w.weather.set('$wx'); for(let i=0;i<4;i++) w.weather.update({dt:60,eye:w.view.cam.position,env:app.env},false); return 1"; ev "me.first=true; return 1" >/dev/null; clock $hour 0; frames 3
    T=110 ev "const M=await import('/scripts/hunt/page.js'); globalThis.__h?.end?.(); const H=globalThis.__h=M.hunter(app,{place:'$id',hour:$hour,q:'$q'}); H.arm(7); await H.run(60);  for(const u of [...performance.getEntriesByType('resource').map((r)=>r.name).filter((n)=>/\/env\.js(\?|\$)/.test(n)),'/src/env.js']){ const m=await import(u).catch(()=>null); if(m&&m.env===app.env){ globalThis.__envm=m; break; } } return 'armed'"; step "const o=['still after so many drawings', await H.settle(30)]; if(/ways|quick|deep/.test('$kind')){ o.push(H.aim()); await H.run(4); } /* only now the walls are there */ return o"
    case $kind in
      quick) step "H.alone(true); H.still(); return 1"; step "return await H.rail({way:8})"; step "await H.event('scale',()=>w.view.setScale(.9)); w.view.setScale(1); return 1"; step "H.alone(true); const o=await H.turn(); return [o.jumps, o.light.join(' ')]";;
      still) step "H.alone(true); H.still({shimmer:$([ $id = dumbo ] || [ $id = gwb ] || [ $id = roosevelt-74 ] && echo true || echo false)}); return 1";;
      ways)  step "H.alone(true); return await H.rail({way:12})"; step "const o=await H.rail({way:12,back:-12}); H.alone(false); return o"; step "H.alone(true); const o=(await H.walk(20)).jumps; H.alone(false); return o"; step "return (await H.walk(12)).jumps"; step "H.alone(true); return (await H.turn()).jumps";;
      jumps) step "await H.event('scale down',()=>w.view.setScale(.8)); await H.event('scale up',()=>w.view.setScale(1)); return 1"; step "await H.event('hour',()=>{ __hour(19.5) }); return 1"; step "await H.event('rain',()=>w.weather.set('rain')); return 1"; step "await H.event('leap',()=>me.place(me.x+60,me.y,me.z,me.yaw)); return 1"; step "await H.event('view',()=>{me.first=!me.first}); return 1";;
      ties)  ST=560 step "H.alone(true); return await H.blame(${TIES:-2})";;
      deep)  step "return await H.pace()"; step "return await H.long()";;
    esac
    ev "const H=globalThis.__h; const L=H.end(); globalThis.__shots=H.shots; return L" > /tmp/hunt.l; node -e 'const L=JSON.parse(require("fs").readFileSync("/tmp/hunt.l","utf8")||"[]");const K=require("fs").readFileSync(process.argv[1],"utf8").split("\n").map((l)=>l.replace(/#.*/,"").trim()).filter(Boolean).map((l)=>l.split(/\s+/)); let n=0; for(const l of L){ const w=l.split(/\s+/), ok=K.some(([k,p,...v])=>(k==="*"||k===w[0])&&(p==="*"||p===w[2])&&v.every((x)=>l.includes(x))); if(!ok) n++; console.log((ok?"known ":"")+l); } console.log(n?"NEW: "+n:"nothing new")' "$HERE/known.txt"; ev "return globalThis.__shots" > /tmp/hunt.s
    node -e 'const fs=require("fs");let L=[];try{L=JSON.parse(fs.readFileSync("/tmp/hunt.s","utf8"))}catch{}for(const [n,u] of L){const f=process.argv[1]+"/"+process.argv[2]+"-"+n.replace(/[^\w.-]+/g,"_")+".png";fs.writeFileSync(f,Buffer.from(u.split(",")[1],"base64"));console.log("  ->",f)}' "$OUT" "h-$id-$q"
    echo "[$((SECONDS-T1)) s] $id"
  done 3< /tmp/hunt.$$; rm -f /tmp/hunt.$$; errs
}
step() { T=${ST:-150} ev "const H=globalThis.__h, __hour=(h)=>{ w.relight=()=>{ __envm.updateEnv(new Date(Date.UTC(2026,11,24,5,0)+h*36e5)); w.__rl(); }; w.relight(); }; $1" | cut -c1-700; }   # one thing the page does, with the hunter as H
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
