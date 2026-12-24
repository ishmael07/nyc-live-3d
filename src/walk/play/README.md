# The game in the city: contract between the parts (src/walk/play)

Read first: index.js (what a part is, the events), store.js (money in cents, bag, health, flags, stats; saved in the browser), ui.js (everything on the screen), cast.js (people with a part to play), the hooks in ../index.js (search "play."), ../controls.js (keys, `ctl.take` for a press, `ctl.held` for holding, `ctl.st.grab`, `inp.gas/brake`), ../traffic.js (`extra`, `mine`, `make`, `take` near the end).
Every part exports createX(play) and calls the others only through the functions below, always guarded: `play.law.crime?.("car", at)`, so that each works without the others.

play.vehicle      what the player sits on or in: { kind: 'car'|'bike'|'moped'|'scooter'|'boat'|'cab' (as a guest), x, y, z, h (heading, radians), v (m/s, negative = backwards), len, w }. Whoever sets it clears it.
me                the player: x, y, z, heading, yaw (where the camera looks), pitch, first (first person), mode, seat, speed. While somebody rides, his part keeps me.x/y/z/heading on the vehicle, so that street, map and camera follow.
play.group        three.js group for everything seen in the street; play.walk.view.scene for what is seen inside too. Materials go through shade() of src/walk/shade.js or kitMaterial/Kit of src/walk/kit.js, or they will not take the light of the city.

drive   .car (the car one drives, or null)   .spawn(type, x, y, h, { col, owned, locked }) -> car   .enter(car) .leave()   .near(r) -> nearest car one could take
        .road(x, y) -> { x, y, h, edge } the nearest place on a lane, h = direction of traffic   .path(from, to) -> Promise<{ pts: [x, y, ...], len, time } | null> by car over the whole city, one-way streets obeyed
        .guide(to | null) directions for the car on the small map and on top of it (GTA's coloured line); turns itself off on arrival and emits 'there' {to}
        .bot(car, plan) -> { stop() } lets a car of traffic.extra drive by itself: plan = { path } or { to } or { chase: thing } with { v, siren, ram, calm: obeys lights, done() }
wheels  .bike (what one rides, or null)   .spawn(kind, x, y, h) kinds 'citibike', 'ebike', 'moped', 'scooter'   .mount(b) .off()   .near(r)
rooms   .room (null or { kind: 'shop'|'lobby'|'roof'|'home'|'office', trade, name, x, y })   .enter(door) .leave()   .near(r) -> nearest door that opens   .home (your own flat, { x, y, name } or null)
folk    .talk(person)   .struck(person, { vx, vy, by }) somebody is hit by something that moves: falls, may lie a moment, gets up or is seen to; never blood   .scare(x, y, r, how) how: 'horn'|'crash'|'car'|'fight'|'siren'   .line(kind, person) -> a sentence somebody would say   .fall(vx, vy, why) the player himself goes down and gets up
law     .level 0..5   .crime(kind, at) kinds 'car' (taking somebody's car), 'crash', 'hit', 'shove', 'fight', 'fare', 'speed', 'police' (touching one of theirs)   .calm() forgets everything
goods   .ITEMS { id: { name, price (cents), icon (svg), kind: 'food'|'drink'|'thing'|'wear', heal, ... } }   .menu(trade, seed) -> items for ui.shop   .counter({ title, sub, trade, seed }) opens the counter and does the buying   .use(id)   .hold(id | null) in the player's hand   .drop(id, x, y, z) lies in the street until somebody takes it
jobs    .now (the running one, or null)   .list   .start(id) .quit()
sounds  play.sound(name, at, gain) from anywhere. Names: door-car, door-shop, bell, cash, pickup, eat, drink, gulp, shove, punch, fall, crash, scrape, glass, horn, siren, engine-start, skid, splash, paper, ding (elevator), lock, unlock, card-ok, message, won, lost, camera. Whoever needs another one uses a clear new name; without a sound for it nothing breaks.

Keys on foot: WASD, Shift run, Space jump, E or F = the offer that is nearest, Q talk, X shove, H hail a cab, B bag, J jobs, G drop, V camera, P phone, M map, N sound, C look behind. In a vehicle: W/S gas and brake or back, A/D steer, Space hand brake, H horn, L lights, R radio, C look behind, V camera, E or F get out. On touch: ui.pads for the vehicle, the usual round buttons on foot. Tell in ui (small key hint for some seconds) what is new when it is first needed.
Units: metres, seconds, miles per hour on the screen, dollars.
Tone: New York as it is: dry, quick, warm under the shell, funny without mocking anybody; every kind of New Yorker as a person, no accents spelled out, no slurs, nothing sexual, no drugs to buy or sell, no guns, no blood. Real shops stay friendly places: nobody robs them.
