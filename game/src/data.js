// Saltwind Atlas — data.js
// Every name, place, person, parcel and proverb in this file is original to this entry.
// The world is a single hand-placed continent, 4800 x 3600 world units, painted once onto an
// offscreen canvas by world.js and then explored freely: nothing here is procedurally named at
// runtime, so the map a player memorises is the map every player gets (the ?seed= only shuffles
// weather, wildlife, collectible jitter and market prices).

export const WORLD = { w: 4800, h: 3600, name: 'The Saltwind Coast' };
export const START = { x: 620, y: 2980, place: 'port-saffron' };

// --- regions / biomes
// Each region is a soft blob (centre + radius) the painter blends into the base landmass.
// `ground` is the palette the painter speckles; `speed` is how fast feet move there, so the
// marsh really does suck at your boots and the high snow really does slow a cart.
export const REGIONS = [
  { id:'harbour',  name:'Saffron Harbour',      x:620,  y:3050, r:760,  speed:1.00,
    ground:['#e8d29a','#dfc488','#f0dcab','#d9ba7c'], accent:'#b98a4e',
    blurb:'Cranes, gulls and the smell of tarred rope. Every road in the Atlas begins at the quay.' },
  { id:'farmland', name:'The Amber Parishes',   x:1500, y:2850, r:900,  speed:0.96,
    ground:['#d9b95e','#cda94c','#e6c976','#bfa04a'], accent:'#8f7a2e',
    blurb:'Wheat to the horizon, windmills turning slow as clocks, scarecrows in borrowed coats.' },
  { id:'forest',   name:'Pinewhisper Forest',   x:1150, y:1650, r:980,  speed:0.92,
    ground:['#4e7a45','#436b3d','#5a8a4f','#3a5f36'], accent:'#2c4a2a',
    blurb:'Pines so tall the noon sun arrives as green coins scattered on the moss.' },
  { id:'marsh',    name:'The Reedmere',         x:2550, y:3050, r:820,  speed:0.62,
    ground:['#7d9a6a','#6d8a5e','#8fae7c','#5f7d55'], accent:'#48604a',
    blurb:'Boardwalks over black water. Herons stand like punctuation in a long wet sentence.' },
  { id:'desert',   name:'The Gilded Dunes',     x:3600, y:2700, r:980,  speed:0.80,
    ground:['#ecc987','#e2ba72','#f4d79c','#d8ab5e'], accent:'#b98a45',
    blurb:'Sand that sings underfoot at dusk, and caravans that navigate by buried bells.' },
  { id:'steppe',   name:'Kestrel Steppe',       x:2650, y:1750, r:1000, speed:1.02,
    ground:['#b7b06a','#a8a25e','#c6bf7c','#98924f'], accent:'#6f6c38',
    blurb:'Grass seas and kestrels hanging on the wind. The old post road runs straight here.' },
  { id:'canyon',   name:'Ember Canyon',         x:3900, y:1600, r:860,  speed:0.88,
    ground:['#c47a4e','#b56a40','#d48c5c','#a55c36'], accent:'#7c3f22',
    blurb:'Red walls, echoing mules, and a river the colour of strong tea far below.' },
  { id:'highland', name:'The Heather Highlands',x:1500, y:700,  r:950,  speed:0.90,
    ground:['#8a7fae','#7a6f9e','#9a8fbe','#6b5f8e'], accent:'#4e4470',
    blurb:'Heather, standing stones and sheep with strong opinions about strangers.' },
  { id:'snow',     name:'The White Ridge',      x:3300, y:620,  r:1050, speed:0.74,
    ground:['#eef2f5','#e2eaf0','#f7fafc','#d4e0ea'], accent:'#9fb6c8',
    blurb:'A spine of snow where the beacon chain ends and the aurora begins.' },
  { id:'lake',     name:'Mirror Lake',          x:2350, y:950,  r:640,  speed:0.85,
    ground:['#9fc6b8','#8db8a9','#b2d4c6','#7ea894'], accent:'#4e7d6e',
    blurb:'Water so still that ferrymen apologise to their own reflections.' },
];

export const COAST = [
  [300,3400],[180,3050],[260,2650],[420,2250],[300,1850],[380,1400],[300,1000],[420,620],
  [700,380],[1150,300],[1650,340],[2100,260],[2600,320],[3050,240],[3550,300],[4050,260],
  [4450,420],[4620,800],[4550,1250],[4650,1700],[4480,2150],[4580,2600],[4400,3050],
  [4050,3350],[3500,3420],[2900,3360],[2300,3440],[1700,3380],[1150,3440],[700,3400],
];

export const RIVERS = [
  { name:'River Saffron', pts:[[1500,700],[1420,1150],[1300,1650],[1380,2150],[1150,2600],[820,2980],[560,3220]] },
  { name:'River Ember',   pts:[[3350,700],[3550,1100],[3900,1500],[4050,1950],[4300,2400],[4520,2750]] },
  { name:'Reedmere Cut',  pts:[[2350,1150],[2450,1700],[2380,2300],[2550,2850],[2750,3300]] },
];
export const LAKE = { x:2350, y:950, rx:430, ry:300, name:'Mirror Lake' };

// --- landmarks / towns
export const LANDMARKS = [
  { id:'port-saffron', name:'Port Saffron', kind:'port', x:620, y:2980, region:'harbour',
    services:['rest','market','cart','boat','board'],
    blurb:'The courier guild hall, a fish market, and a lighthouse with a very punctual keeper.',
    motto:'“Every letter arrives. Eventually is also a kind of arrive.”' },
  { id:'millbrook', name:'Millbrook', kind:'village', x:1520, y:2820, region:'farmland',
    services:['rest','market','board'],
    blurb:'Three windmills, one miller, and a queue of farmers arguing about whose wheat is driest.',
    motto:'“Grind slow, bake honest.”' },
  { id:'reedmere-stilt', name:'Reedmere Stilt Town', kind:'stilt', x:2560, y:3020, region:'marsh',
    services:['rest','boat','board'],
    blurb:'Houses on stilts above black water, linked by boardwalks and gossip.',
    motto:'“Mind the third plank. It minds you back.”' },
  { id:'dunemarket', name:'Dunemarket', kind:'oasis', x:3620, y:2720, region:'desert',
    services:['rest','market','cart','board'],
    blurb:'A ring of palms around a spring, where caravan bells are tuned like instruments.',
    motto:'“Water first. Prices second. Shade always.”' },
  { id:'pinehollow', name:'Pinehollow', kind:'village', x:1150, y:1680, region:'forest',
    services:['rest','market','board'],
    blurb:'A woodcutters’ village in a clearing, smelling of resin and soup.',
    motto:'“Take a tree, plant two, tell the forest.”' },
  { id:'kestrel-post', name:'Kestrel Post', kind:'post', x:2650, y:1780, region:'steppe',
    services:['rest','cart','board'],
    blurb:'The old imperial post station: fresh ponies, hot tea, and a wall of undelivered letters.',
    motto:'“The road provides, if you knock politely.”' },
  { id:'ember-bridge', name:'Ember Bridge Town', kind:'bridge', x:3920, y:1620, region:'canyon',
    services:['rest','market','board'],
    blurb:'A town strung along both rims of the canyon, joined by a bridge that hums in wind.',
    motto:'“Look down once. Then never again.”' },
  { id:'mirror-ferry', name:'Mirror Ferry', kind:'ferry', x:2350, y:1280, region:'lake',
    services:['boat','rest','board'],
    blurb:'One ferryman, one flat boat, and a lake that doubles every mountain for free.',
    motto:'“Cross quiet. The lake is listening to itself.”' },
  { id:'heather-croft', name:'Heather Croft', kind:'croft', x:1480, y:720, region:'highland',
    services:['rest','board'],
    blurb:'Stone crofts among standing stones; the oldest stone has a postbox carved into it.',
    motto:'“The stones were here first. Post accordingly.”' },
  { id:'white-ridge', name:'White Ridge Beacon', kind:'beacon', x:3320, y:640, region:'snow',
    services:['beacon','rest'],
    blurb:'The last beacon of the chain, above a sea of cloud, where the aurora pours in.',
    motto:'“Light it, and the whole coast knows the way home.”' },
  { id:'saffron-light', name:'Saffron Lighthouse', kind:'lighthouse', x:430, y:3180, region:'harbour',
    services:['beacon'],
    blurb:'First light of the chain. Keeper Wren has not missed a dusk in forty years.',
    motto:'“Dusk is an appointment.”' },
  { id:'standing-stones', name:'The Nine Sisters', kind:'stones', x:1050, y:520, region:'highland',
    services:[],
    blurb:'Nine standing stones in a ring. Count them twice and you get ten. Nobody mentions it.',
    motto:'“—”' },
  { id:'sunken-bell', name:'The Sunken Bell', kind:'ruin', x:3150, y:3050, region:'desert',
    services:[],
    blurb:'A bronze bell half-buried in sand, rung by wind and by couriers who need luck.',
    motto:'“Ring once for weather. Twice for courage.”' },
  { id:'heron-shrine', name:'Heron Shrine', kind:'shrine', x:2250, y:3250, region:'marsh',
    services:[],
    blurb:'A shrine of woven reeds where marsh folk leave fish for the heron spirits.',
    motto:'“Leave a fish. Take a direction.”' },
];

export const ROADS = [
  { a:'port-saffron', b:'millbrook',      via:[[900,3020],[1200,2960]] },
  { a:'millbrook',    b:'reedmere-stilt', via:[[1950,2980],[2280,3050]] },
  { a:'reedmere-stilt',b:'dunemarket',    via:[[3000,2960],[3320,2860]] },
  { a:'port-saffron', b:'pinehollow',     via:[[700,2500],[860,2100]] },
  { a:'pinehollow',   b:'kestrel-post',   via:[[1750,1720],[2200,1800]] },
  { a:'kestrel-post', b:'ember-bridge',   via:[[3200,1700],[3580,1660]] },
  { a:'millbrook',    b:'kestrel-post',   via:[[1850,2450],[2250,2120]] },
  { a:'dunemarket',   b:'ember-bridge',   via:[[3850,2280],[3950,1950]] },
  { a:'pinehollow',   b:'heather-croft',  via:[[1220,1200],[1350,950]] },
  { a:'heather-croft',b:'mirror-ferry',   via:[[1780,980],[1980,1260],[2180,1320]] },
  { a:'mirror-ferry', b:'kestrel-post',   via:[[2500,1520]] },
  { a:'mirror-ferry', b:'white-ridge',    via:[[2780,1240],[3050,940],[3180,760]] },
  { a:'heather-croft',b:'white-ridge',    via:[[2050,560],[2700,520]] },
  { a:'ember-bridge', b:'white-ridge',    via:[[3750,1180],[3550,860]] },
  { a:'port-saffron', b:'saffron-light',  via:[[520,3100]] },
  { a:'heather-croft',b:'standing-stones',via:[[1250,600]] },
  { a:'reedmere-stilt',b:'heron-shrine',  via:[[2420,3160]] },
  { a:'reedmere-stilt',b:'sunken-bell',   via:[[2880,3080]] },
  { a:'sunken-bell',  b:'dunemarket',     via:[[3400,2920]] },
];

// --- people
export const NPCS = [
  { id:'guildmaster', name:'Guildmaster Odile', role:'Courier Guildmaster', place:'port-saffron', dx:40, dy:-30,
    coat:'#7a3b4e', hat:'#f0d9a8', lines:[
      'The Atlas is out of date, courier. Roads move. Rivers sulk. You will walk it true again.',
      'A parcel is a promise with string on it. Never shake a promise.',
      'Light the beacon chain and every ship on this coast owes you a hot meal.'] },
  { id:'wren', name:'Keeper Wren', role:'Lighthouse Keeper', place:'saffron-light', dx:26, dy:20,
    coat:'#31556e', hat:'#e8e2d0', lines:[
      'Forty years of dusks, and not one late. Mind you keep it that way.',
      'The lamp oil smells of oranges. I have stopped asking why.',
      'Ships blink back, you know. Twice for thanks, once for weather.'] },
  { id:'miller', name:'Miller Bram', role:'Miller of Millbrook', place:'millbrook', dx:-50, dy:10,
    coat:'#8a6a35', hat:'#d9c08a', lines:[
      'Flour in my ears, flour in my dreams. The windmills dream it too.',
      'Take this sack to Reedmere and tell them Bram’s wheat fears no marsh.',
      'A millstone turns whether you watch or not. Be more like the millstone.'] },
  { id:'sella', name:'Sella Reed', role:'Boardwalk Warden', place:'reedmere-stilt', dx:30, dy:40,
    coat:'#3f6b57', hat:'#cfe0b8', lines:[
      'Third plank from the shrine sings hollow. Step over, not on.',
      'Herons know every shortcut. They simply refuse to share.',
      'Boots off in the stilt houses. The fish inspect feet, it is tradition.'] },
  { id:'caravan', name:'Yusra of the Bells', role:'Caravan Master', place:'dunemarket', dx:-40, dy:-20,
    coat:'#a3542e', hat:'#f4e3bb', lines:[
      'A caravan is a village that got tired of waiting for the world.',
      'Tune your bells before the dunes tune you.',
      'Sand in the soup is seasoning. Sand in the boots is a sermon.'] },
  { id:'woodcutter', name:'Fenna Pine', role:'Woodcutter', place:'pinehollow', dx:55, dy:15,
    coat:'#4a5d33', hat:'#8a6a45', lines:[
      'The forest lends us trees. We pay interest in seedlings.',
      'Heard the beacon road is washed out past Kestrel. Heard wrong, hopefully.',
      'Soup’s on at the hollow. Resin in everything, even the soup. Especially the soup.'] },
  { id:'postmaster', name:'Postmaster Ilya', role:'Kestrel Postmaster', place:'kestrel-post', dx:0, dy:-45,
    coat:'#5b4a7a', hat:'#e6ddf2', lines:[
      'Four hundred undelivered letters. Each one a small held breath.',
      'Fresh ponies, hot tea, and gossip at courier rates.',
      'The steppe wind delivers what it wants. We deliver the rest.'] },
  { id:'bridgewright', name:'Tomas Ember', role:'Bridgewright', place:'ember-bridge', dx:-60, dy:25,
    coat:'#7c4526', hat:'#e8c9a0', lines:[
      'The bridge hums in a west wind. In an east wind it argues.',
      'I check every bolt by ear. A loose one sings flat.',
      'Mules cross first. Mules have seniority and better judgement.'] },
  { id:'ferryman', name:'Old Corin', role:'Mirror Ferryman', place:'mirror-ferry', dx:20, dy:35,
    coat:'#2e5a66', hat:'#bcd8d2', lines:[
      'Cross quiet. The lake is listening to itself.',
      'I have rowed kings and goats. The goats tipped better.',
      'On still mornings there are two of me, and we both want the day off.'] },
  { id:'croft', name:'Mairi Heather', role:'Crofter & Stone-Keeper', place:'heather-croft', dx:45, dy:-15,
    coat:'#6b4a7a', hat:'#e2d4ec', lines:[
      'The Nine Sisters count themselves. We just keep the path swept.',
      'Sheep first, strangers second, weather whenever it pleases.',
      'Post goes in the tall stone. It has never once complained.'] },
  { id:'beaconkeeper', name:'Sister Ansel', role:'Beacon Keeper of the Ridge', place:'white-ridge', dx:-35, dy:30,
    coat:'#8c3b3b', hat:'#f2e8e0', lines:[
      'Up here the stars are close enough to warm your hands on. Nearly.',
      'The aurora pours in like green milk. You will see.',
      'Light the last beacon and the whole coast answers. I have waited years to see it.'] },
  { id:'fisher', name:'Pell', role:'Fisher of Port Saffron', place:'port-saffron', dx:-90, dy:60,
    coat:'#3a6b7a', hat:'#f0d9a8', lines:[
      'Gulls steal chips. It is the harbour tax. Pay it smiling.',
      'The tide writes letters in the sand and erases them by noon.',
      'Saw a whale once. It saw me back. We agreed to say nothing.'] },
  { id:'herbalist', name:'June Marsh', role:'Herbalist', place:'reedmere-stilt', dx:-70, dy:-35,
    coat:'#55703f', hat:'#e6efc8', lines:[
      'Reedmere mint cures marsh-fever and most forms of grumpiness.',
      'Gather by moonlight, dry by daylight, dose by common sense.',
      'The herons bring me frogs. I bring them respect. Fair trade.'] },
  { id:'bard', name:'The Wandering Lute', role:'Bard (name withheld)', place:'kestrel-post', dx:70, dy:45,
    coat:'#93502e', hat:'#f4d79c', lines:[
      'I am writing the ballad of the courier who relit the coast. Verse one needs a hero.',
      'A song is a parcel you deliver with your throat.',
      'Tip in coin, bread, or interesting weather.'] },
  { id:'smith', name:'Ada Anvil', role:'Smith of Ember Bridge', place:'ember-bridge', dx:65, dy:-30,
    coat:'#4e4e58', hat:'#c9c9d4', lines:[
      'Beacon irons, cart shoes, kettle lids. If it is metal, it is mine to mend.',
      'A good hinge outlives the door. Remember that about people too.',
      'Strike while the iron is hot, and apologise while it cools.'] },
  { id:'child', name:'Little Nox', role:'Aspiring Courier', place:'millbrook', dx:80, dy:55,
    coat:'#b05a7a', hat:'#f6e3ec', lines:[
      'When I grow up I will deliver a parcel to the moon. Postage is one brave face.',
      'I raced a snail to the mill. The snail had a head start and a tailwind.',
      'Your satchel is enormous. Is there a dragon in it? Say maybe.'] },
];

// --- the main quest chain
export const QUESTS = [
  { id:'q1', chapter:'Chapter I — The First Parcel', title:'Flour for the Marsh',
    from:'guildmaster', goto:'millbrook', action:'collect', item:'Bram’s flour sack', reward:18,
    say:'Collect Bram’s flour sack at Millbrook',
    intro:'Guildmaster Odile presses a sealed chit into your hand. “Millbrook first. Bram owes the marsh a sack of flour, and I owe Bram a courier. You are the courier.”',
    done:'Bram heaves the sack onto your shoulder. “Reedmere, mind. And tell Sella the wheat fears no marsh.”' },
  { id:'q2', chapter:'Chapter II — Boardwalks', title:'Flour for the Marsh',
    from:'miller', goto:'reedmere-stilt', action:'deliver', item:'Bram’s flour sack', reward:26,
    say:'Deliver the flour to Sella Reed at Reedmere Stilt Town',
    intro:'The sack is heavier than it looks and smells faintly of summer. East, then: the Amber Parishes, the boardwalks, the black water.',
    done:'Sella weighs the sack in both hands and grins. “Bram’s wheat, still dry. The marsh approves of you, courier.”' },
  { id:'q3', chapter:'Chapter III — Bells in the Sand', title:'A Bell for the Caravan',
    from:'sella', goto:'dunemarket', action:'deliver', item:'A tuned caravan bell', reward:34,
    say:'Carry Sella’s tuned bell to Yusra at Dunemarket',
    intro:'Sella wraps a bronze bell in reed-cloth. “Yusra’s lead camel lost hers to the dunes. A caravan without a bell is just a rumour.”',
    done:'Yusra rings the bell once, and every camel in Dunemarket turns its head. “Perfect pitch. The dunes will behave now.”' },
  { id:'q4', chapter:'Chapter IV — The Long Road North', title:'Letters for Kestrel Post',
    from:'caravan', goto:'kestrel-post', action:'deliver', item:'A bundle of caravan letters', reward:42,
    say:'Take the caravan letters north to Postmaster Ilya at Kestrel Post',
    intro:'“Letters for Ilya,” says Yusra, “and a warning: the beacon chain has gone dark, one light at a time. Someone should walk it true.” She looks at you. The road looks at you.',
    done:'Ilya sorts the letters by touch, eyes closed. “And the warning arrived too, I see. Then it is decided: you will relight the chain.”' },
  { id:'q5', chapter:'Chapter V — First Light', title:'Oil for the Lighthouse',
    from:'postmaster', goto:'saffron-light', action:'beacon', item:'A flask of orange lamp oil', reward:55,
    say:'Carry the lamp oil west to Keeper Wren and light Saffron Lighthouse (E)',
    intro:'Ilya gives you a flask that smells of oranges. “Wren first. The chain is lit from the sea upward, as it was built. Mind the forest road — and take a cart if your feet argue.”',
    done:'The lamp catches. Keeper Wren shades her eyes as the beam sweeps the harbour. “One,” she says. “Now the coast will want the rest.”' },
  { id:'q6', chapter:'Chapter VI — The Canyon Hums', title:'Iron for Ember Bridge',
    from:'wren', goto:'ember-bridge', action:'deliver', item:'Beacon irons, newly forged', reward:70,
    say:'Deliver the beacon irons to Ada Anvil at Ember Bridge Town',
    intro:'“Ada forged the ridge irons years ago and kept them oiled,” Wren says. “East across the steppe, courier. The canyon bridge hums — walk it like you mean it.”',
    done:'Ada unwraps the irons and nods slowly. “Still true. Fit them on the White Ridge and the chain will hold a hundred winters.”' },
  { id:'q7', chapter:'Chapter VII — The White Ridge', title:'Light the Last Beacon',
    from:'smith', goto:'white-ridge', action:'beacon', item:'The fitted beacon irons', reward:120,
    say:'Climb to the White Ridge Beacon and light it (E) — the whole coast will answer',
    intro:'North now, past Mirror Lake or over the heather, into the snow. Sister Ansel is waiting at the top of the world with dry tinder and forty years of patience.',
    done:'The last beacon blooms. Far below, light answers light — lighthouse, harbour, a hundred windows — until the whole coast is a necklace. Sister Ansel laughs like a bell.' },
  { id:'q8', chapter:'Chapter VIII — Homecoming', title:'The Atlas, Redrawn',
    from:'beaconkeeper', goto:'port-saffron', action:'deliver', item:'The redrawn Saltwind Atlas', reward:200,
    say:'Carry the redrawn Atlas home to Guildmaster Odile at Port Saffron',
    intro:'“You walked every road true,” says Sister Ansel, pressing the Atlas into your satchel — heavier now, and honest. “Take it home, courier. The coast knows the way, thanks to you.”',
    done:'Odile turns the pages slowly: every road, every river, every light. “The Atlas is true again,” she says. “And so, I think, are you.”' },
];

export const SIDE_TASKS = [
  { item:'a crate of pickled herring', note:'Do not shake. Do not sniff. Do not ask.' },
  { item:'a wedding cake in a hatbox', note:'The wedding is whenever you arrive. No pressure.' },
  { item:'a sack of lucky horseshoes', note:'Luck not guaranteed. Horseshoes guaranteed.' },
  { item:'a bundle of love letters', note:'Sealed with wax and unreasonable hope.' },
  { item:'a jar of Reedmere mint', note:'Cures marsh-fever and most grumpiness.' },
  { item:'a coil of bridge rope', note:'Tomas checks every bolt by ear. The rope too.' },
  { item:'a box of bees (calm)', note:'The bees have been briefed. Walk gently.' },
  { item:'a sail, neatly folded', note:'It remembers every wind it ever caught.' },
  { item:'a sack of dune dates', note:'Sweet enough to settle arguments.' },
  { item:'a kettle, still warm', note:'Nobody explains the kettle. Deliver the kettle.' },
  { item:'a stack of song sheets', note:'The Wandering Lute’s new ballad. Verse one is about you.' },
  { item:'a bag of pine seedlings', note:'Take a tree, plant two, tell the forest.' },
];

export const RELICS = [
  { id:'r1', name:'Brass Astrolabe', x:980, y:2500, lore:'It points at yesterday’s stars, which is more useful than it sounds.' },
  { id:'r2', name:'Surveyor’s Chain', x:1900, y:2300, lore:'One hundred links, each stamped with a tiny lighthouse.' },
  { id:'r3', name:'Tide Table, Year of Gulls', x:760, y:2750, lore:'Every tide predicted. Every gull unaccounted for.' },
  { id:'r4', name:'Caravan Bell, First Cast', x:3350, y:2950, lore:'The note it rings is the one camels dream in.' },
  { id:'r5', name:'Marsh Lantern', x:2350, y:2900, lore:'It burns green and shows the safe planks. Mostly.' },
  { id:'r6', name:'Pine Resin Compass', x:900, y:1450, lore:'The needle is a splinter that always leans toward soup.' },
  { id:'r7', name:'Steppe Kite', x:2900, y:2050, lore:'Flown by post riders to signal the next station.' },
  { id:'r8', name:'Canyon Echo Horn', x:4100, y:1400, lore:'Blow it once; the canyon answers in harmony.' },
  { id:'r9', name:'Mirror Lake Pearl', x:2150, y:820, lore:'Perfectly round, faintly warm, mildly smug.' },
  { id:'r10', name:'Heather Crown', x:1300, y:560, lore:'Woven for the Stone-Keeper, renewed every spring.' },
  { id:'r11', name:'Aurora Glass', x:3050, y:480, lore:'Hold it to the light and the sky rehearses.' },
  { id:'r12', name:'The Ninth Sister’s Key', x:1050, y:470, lore:'It fits a door nobody has found. Yet.' },
];

export const GOODS = [
  { id:'fish', name:'Smoked Herring', base:6, home:'port-saffron' },
  { id:'flour', name:'Millbrook Flour', base:8, home:'millbrook' },
  { id:'mint', name:'Reedmere Mint', base:11, home:'reedmere-stilt' },
  { id:'dates', name:'Dune Dates', base:9, home:'dunemarket' },
  { id:'resin', name:'Pine Resin', base:7, home:'pinehollow' },
  { id:'iron', name:'Ember Ironwork', base:16, home:'ember-bridge' },
  { id:'wool', name:'Heather Wool', base:10, home:'heather-croft' },
  { id:'pearl', name:'Lake Pearls', base:22, home:'mirror-ferry' },
];

// --- couriers (character select)
export const COURIERS = [
  { id:'mira', name:'Mira the Swift', coat:'#b5443c', scarf:'#f4d79c', skin:'#e8b48c', hair:'#3a2a20',
    speed:1.14, stamina:0.85, carry:6, desc:'Fast feet, light satchel. The road barely notices her passing.' },
  { id:'tobin', name:'Tobin the Steady', coat:'#31556e', scarf:'#e8e2d0', skin:'#c98a5e', hair:'#1e1a16',
    speed:1.0, stamina:1.25, carry:9, desc:'Never hurries, never stops. Carries half the guild on his back.' },
  { id:'sable', name:'Sable the Trader', coat:'#5b4a7a', scarf:'#9fd8c9', skin:'#8a5a3c', hair:'#101014',
    speed:1.05, stamina:1.0, carry:12, priceBonus:0.18, desc:'Knows every market price and most of the market gossip.' },
];
export const DIFFICULTIES = [
  { id:'stroll', name:'Sunday Stroll', energyDrain:0.55, rewardMul:0.9, desc:'Gentle roads, long lunches.' },
  { id:'courier', name:'Guild Courier', energyDrain:1.0, rewardMul:1.0, desc:'The road as the guild intended.' },
  { id:'storm', name:'Storm Season', energyDrain:1.5, rewardMul:1.45, desc:'Harsher weather, richer rewards.' },
];

export const WILDLIFE = [
  { kind:'gull', region:'harbour', n:14, label:'Harbour gulls' },
  { kind:'sheep', region:'farmland', n:16, label:'Amber sheep' },
  { kind:'deer', region:'forest', n:10, label:'Pinewhisper deer' },
  { kind:'heron', region:'marsh', n:10, label:'Reedmere herons' },
  { kind:'camel', region:'desert', n:8, label:'Dune camels' },
  { kind:'kestrel', region:'steppe', n:10, label:'Kestrels' },
  { kind:'mule', region:'canyon', n:8, label:'Canyon mules' },
  { kind:'sheep', region:'highland', n:14, label:'Heather sheep' },
  { kind:'fox', region:'snow', n:8, label:'Snow foxes' },
  { kind:'duck', region:'lake', n:10, label:'Mirror ducks' },
  { kind:'butterfly', region:'farmland', n:12, label:'Parish butterflies' },
  { kind:'firefly', region:'forest', n:16, label:'Forest fireflies' },
];

export const WEATHERS = [
  { id:'clear', name:'Clear skies', icon:'☀', speedMul:1.0 },
  { id:'breeze', name:'Salt breeze', icon:'≋', speedMul:1.03 },
  { id:'rain', name:'Soft rain', icon:'☂', speedMul:0.94 },
  { id:'mist', name:'Marsh mist', icon:'☁', speedMul:0.97 },
  { id:'snowfall', name:'Snowfall', icon:'❄', speedMul:0.92 },
  { id:'aurora', name:'Aurora night', icon:'✦', speedMul:1.0 },
];

export const JOURNAL = {
  'port-saffron':'Port Saffron. Gulls, cranes, tar and oranges. The guild hall clock is five minutes fast on purpose, “to give couriers a head start on fate.”',
  'millbrook':'Millbrook. Three windmills turning slow as clocks. Bram’s flour gets into everything, including this journal.',
  'reedmere-stilt':'Reedmere. Houses on stilts, boardwalks singing underfoot. Third plank from the shrine: step over, not on.',
  'dunemarket':'Dunemarket. Palms, a spring, bells tuned like instruments. Water first, prices second, shade always.',
  'pinehollow':'Pinehollow. Resin and soup. The forest lends trees and charges interest in seedlings.',
  'kestrel-post':'Kestrel Post. Fresh ponies, hot tea, four hundred undelivered letters holding their breath.',
  'ember-bridge':'Ember Bridge Town. The bridge hums in a west wind and argues in an east one. Mules cross first.',
  'mirror-ferry':'Mirror Ferry. The lake doubles every mountain for free. Cross quiet; it is listening to itself.',
  'heather-croft':'Heather Croft. Standing stones, strong-minded sheep, and a postbox carved into the tallest stone.',
  'white-ridge':'White Ridge. Above the cloud sea, where the aurora pours in like green milk.',
  'saffron-light':'Saffron Lighthouse. Keeper Wren, forty years of punctual dusks. Ships blink back: twice for thanks.',
  'standing-stones':'The Nine Sisters. Counted nine. Counted again: ten. Nobody mentions it, so neither shall I.',
  'sunken-bell':'The Sunken Bell. Rung once for weather, twice for courage. I rang it twice.',
  'heron-shrine':'Heron Shrine. Left a fish. Took a direction. Fair trade.',
};

export const TIPS = [
  'Roads are faster than fields, and fields are faster than marsh. Carts love roads most of all.',
  'Press M for the full Atlas. The gold thread is your current route.',
  'Rest at any town (E by the inn sign) to restore energy and save your progress.',
  'Buy goods where they are made, sell them far away. Sable knows the prices by heart.',
  'The sailboat at Port Saffron and Reedmere crosses water far faster than feet cross marsh.',
  'Notice boards in every town offer side deliveries priced by distance.',
  'Twelve relics of the old surveyors are lost across the coast. The journal keeps count.',
  'At night the beacons you have lit shine on the map — and fireflies light the forest.',
  'Sprint with Shift, but watch the stamina ribbon. Tobin barely notices; Mira notices quickly.',
  'Ring the Sunken Bell for luck. It cannot hurt. The herons insist.',
  'Weather turns with the hours. Snowfall on the ridge drains energy; rest before the climb.',
  'Your cart waits where you left it. The minimap remembers, even if you do not.',
];

export const PROVERBS = [
  'A parcel is a promise with string on it.',
  'Eventually is also a kind of arrive.',
  'The road provides, if you knock politely.',
  'Mind the third plank; it minds you back.',
  'Water first. Prices second. Shade always.',
  'Take a tree, plant two, tell the forest.',
  'Cross quiet. The lake is listening to itself.',
  'Dusk is an appointment.',
  'Strike while the iron is hot; apologise while it cools.',
  'A song is a parcel you deliver with your throat.',
  'Boots off in the stilt houses.',
  'The stones were here first. Post accordingly.',
];

export const SIGNPOSTS = [
  { x:1050, y:2990, text:'← Port Saffron · Millbrook → · “Mind the gulls”' },
  { x:2050, y:3000, text:'← Millbrook · Reedmere → · “Third plank sings”' },
  { x:760, y:2350, text:'↓ Port Saffron · Pinehollow ↑ · “Soup at the hollow”' },
  { x:1900, y:1760, text:'← Pinehollow · Kestrel Post → · “Tea at the Post”' },
  { x:3300, y:1690, text:'← Kestrel Post · Ember Bridge → · “Mules first”' },
  { x:1280, y:1050, text:'↓ Pinehollow · Heather Croft ↑ · “Sheep have right of way”' },
  { x:2450, y:1450, text:'↑ Mirror Ferry · Kestrel Post ↓ · “Cross quiet”' },
  { x:2980, y:830, text:'← Mirror Ferry · White Ridge → · “Rest before the snow”' },
  { x:3900, y:2050, text:'↑ Ember Bridge · Dunemarket ↓ · “Tune your bells”' },
  { x:2350, y:560, text:'← Heather Croft · White Ridge → · “The stones were here first”' },
];

export const TOWN_DRESSING = {
  'port-saffron': { inn:'The Punctual Gull', cry:'“Herring! Hot, smoked, honestly weighed!”' },
  'millbrook': { inn:'The Slow Millstone', cry:'“Flour! Dry as a sermon, fine as snow!”' },
  'reedmere-stilt': { inn:'The Third Plank', cry:'“Mint! Cures fever and grumpiness!”' },
  'dunemarket': { inn:'The Shaded Spring', cry:'“Dates! Sweet enough to settle arguments!”' },
  'pinehollow': { inn:'The Resin & Soup', cry:'“Seedlings! Plant two, tell the forest!”' },
  'kestrel-post': { inn:'The Held Breath', cry:'“Tea! Hot enough to restart a courier!”' },
  'ember-bridge': { inn:'The Humming Bridge', cry:'“Ironwork! Hinges that outlive doors!”' },
  'mirror-ferry': { inn:'The Second Ferryman', cry:'“Crossing! Quietly, always quietly!”' },
  'heather-croft': { inn:'The Tall Stone', cry:'“Wool! The sheep insist it is excellent!”' },
  'white-ridge': { inn:'The Aurora Room', cry:'“—” (the wind does the crying here)' },
};

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(x, y, seed) {
  let h = (x * 374761393 + y * 668265263 + (seed | 0) * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export const clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
export const landmarkById = id => LANDMARKS.find(l => l.id === id);
export const npcById = id => NPCS.find(n => n.id === id);
export const regionAt = (x, y) => {
  let best = null, bestScore = -1;
  for (const r of REGIONS) {
    const d = dist(x, y, r.x, r.y);
    const score = 1 - d / (r.r * 1.6);
    if (score > bestScore) { bestScore = score; best = r; }
  }
  return best;
};
