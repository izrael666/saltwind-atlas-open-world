// Saltwind Atlas — main.js
// An open-world courier adventure across a painted continent: walk, sprint, drive a pony
// cart, sail a little boat; talk to sixteen townsfolk; carry parcels through an eight-
// chapter quest that relights the beacon chain; trade goods between biomes; gather twelve
// lost relics; read the journal; watch day turn to aurora night. Everything is drawn on
// one 1280x800 canvas, all art and music generated in code, no network, no build step.
//
// Controls: WASD/arrows move · Shift sprint · E talk / deliver / light beacon ·
// F enter-leave cart or boat · M Atlas map · J journal · B notice board · G market ·
// R rest at an inn · P/Esc pause · N mute · mouse clicks menus and market rows.
// URL: ?seed=N shuffles weather/wildlife/prices · ?shot=title|world|map|quest renders a
// deterministic scene for screenshots · ?test=1 runs a headless self-test.

import { WORLD, START, REGIONS, LANDMARKS, ROADS, NPCS, QUESTS, SIDE_TASKS, RELICS, GOODS,
         COURIERS, DIFFICULTIES, WILDLIFE, WEATHERS, JOURNAL, TIPS, PROVERBS, SIGNPOSTS,
         TOWN_DRESSING, makeRng, hash2, clamp, lerp, dist, landmarkById, npcById, regionAt }
  from './data.js';
import { buildWorld, isWater, isOnRoad, roadPoints, PAINT_SCALE, drawBoat } from './world.js';
import { audioInit, audioSetMood, audioToggleMute, audioMuted, sfx } from './audio.js';

const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 800;
const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '7', 10) || 7;
const SHOT = params.get('shot');
const TEST = params.get('test') === '1';
const rng = makeRng(SEED * 31 + 7);

const world = buildWorld(SEED);
const statusEl = document.getElementById('status');
function announce(msg) { if (statusEl) statusEl.textContent = msg; }

// --- game state
const S = {
  screen: 'title', // title | howto | play | map | journal | pause | dialogue | market | win
  prevScreen: 'play',
  courierIdx: 0, diffIdx: 1,
  player: { x: START.x, y: START.y, vx: 0, vy: 0, dir: 1, walkPhase: 0, moving: false },
  cam: { x: START.x, y: START.y },
  energy: 100, stamina: 100, coins: 40,
  questIdx: 0, carrying: null, beaconsLit: new Set(),
  sideTask: null, inventory: {}, relicsFound: new Set(), pagesFound: new Set(),
  visited: new Set(['port-saffron']), journalSeen: new Set(),
  vehicle: null,
  cart: { x: 730, y: 3085, ang: 0 },
  boat: { x: 560, y: 3330, ang: 0 },
  hour: 9.2, day: 1, weather: WEATHERS[0], weatherTimer: 70,
  dialogue: null, toast: null, floaters: [], particles: [],
  stats: { distance: 0, deliveries: 0, coinsEarned: 0, rests: 0, talks: 0, startTime: 0 },
  marketSel: 0, marketPlace: null, titleT: 0, tipIdx: 0,
  route: [], routeTarget: null, nearPlace: null, nearNpc: null, prompt: '',
  shake: 0, flash: 0, beaconCelebration: 0, won: false,
};
const courier = () => COURIERS[S.courierIdx];
const difficulty = () => DIFFICULTIES[S.diffIdx];

const pages = [], coins = [];
{
  const r = makeRng(SEED * 101 + 5);
  let guard = 0;
  while (pages.length < 40 && guard++ < 4000) {
    const x = 350 + r() * 4150, y = 300 + r() * 3050;
    if (isWater(x, y)) continue;
    pages.push({ id: 'p' + pages.length, x, y });
  }
  guard = 0;
  while (coins.length < 70 && guard++ < 6000) {
    const x = 350 + r() * 4150, y = 300 + r() * 3050;
    if (isWater(x, y)) continue;
    coins.push({ id: 'c' + coins.length, x, y, taken: false });
  }
}
const critters = [];
{
  const r = makeRng(SEED * 57 + 3);
  for (const spec of WILDLIFE) {
    const region = REGIONS.find(g => g.id === spec.region);
    for (let i = 0; i < spec.n; i++) {
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * region.r * 0.8;
      critters.push({ kind: spec.kind, homeX: region.x + Math.cos(a) * rr,
        homeY: region.y + Math.sin(a) * rr * 0.8, x: 0, y: 0, phase: r() * 9, speed: 0.3 + r() * 0.7 });
    }
  }
  for (const c of critters) { c.x = c.homeX; c.y = c.homeY; }
}
const npcState = NPCS.map(n => {
  const home = landmarkById(n.place);
  return { def: n, x: home.x + n.dx, y: home.y + n.dy, phase: rng() * 9, lineIdx: 0 };
});

// --- routing (Dijkstra over roads)
function computeRoute(fromId, toId) {
  if (!fromId || !toId || fromId === toId) return [toId].filter(Boolean);
  const adj = new Map();
  for (const road of ROADS) {
    const pts = roadPoints(road);
    let len = 0;
    for (let i = 0; i < pts.length - 1; i++) len += dist(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
    if (!adj.has(road.a)) adj.set(road.a, []);
    if (!adj.has(road.b)) adj.set(road.b, []);
    adj.get(road.a).push({ to: road.b, len, pts });
    adj.get(road.b).push({ to: road.a, len, pts: [...pts].reverse() });
  }
  const best = new Map([[fromId, 0]]), prev = new Map(), queue = [fromId];
  while (queue.length) {
    queue.sort((a, b) => (best.get(a) ?? 1e18) - (best.get(b) ?? 1e18));
    const cur = queue.shift();
    if (cur === toId) break;
    for (const edge of adj.get(cur) || []) {
      const nd = (best.get(cur) ?? 1e18) + edge.len;
      if (nd < (best.get(edge.to) ?? 1e18)) { best.set(edge.to, nd); prev.set(edge.to, { from: cur, pts: edge.pts }); queue.push(edge.to); }
    }
  }
  if (!prev.has(toId)) return [toId];
  const ids = [toId]; let cur = toId;
  while (cur !== fromId) { cur = prev.get(cur).from; ids.unshift(cur); }
  return ids;
}
function nearestLandmark(x, y) {
  let best = null, bd = 1e18;
  for (const lm of LANDMARKS) { const d = dist(x, y, lm.x, lm.y); if (d < bd) { bd = d; best = lm; } }
  return { lm: best, d: bd };
}
function refreshRoute() {
  const q = QUESTS[S.questIdx];
  const targetId = S.sideTask && S.sideTask.stage === 'deliver' ? S.sideTask.to : q ? q.goto : null;
  if (!targetId) { S.route = []; S.routeTarget = null; return; }
  const from = nearestLandmark(S.player.x, S.player.y).lm.id;
  S.route = computeRoute(from, targetId);
  S.routeTarget = targetId;
}
function routePolyline() {
  const pts = [[S.player.x, S.player.y]];
  for (let i = 0; i < S.route.length - 1; i++) {
    const road = ROADS.find(r => (r.a === S.route[i] && r.b === S.route[i + 1]) ||
                                 (r.b === S.route[i] && r.a === S.route[i + 1]));
    if (!road) continue;
    let rp = roadPoints(road);
    if (road.a !== S.route[i]) rp = [...rp].reverse();
    for (const p of rp) pts.push(p);
  }
  if (S.routeTarget) { const t = landmarkById(S.routeTarget); pts.push([t.x, t.y]); }
  return pts;
}

// --- input
const keys = new Set();
let mouse = { x: 0, y: 0, clicked: false };
addEventListener('keydown', e => {
  audioInit();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (!e.repeat) handleKey(k);
  keys.add(k);
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
cv.addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * W;
  mouse.y = (e.clientY - r.top) / r.height * H;
});
cv.addEventListener('pointerdown', e => {
  audioInit();
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) / r.width * W;
  mouse.y = (e.clientY - r.top) / r.height * H;
  mouse.clicked = true;
});

function handleKey(k) {
  if (k === 'n') { const m = audioToggleMute(); toast(m ? 'Sound off' : 'Sound on'); return; }
  if (S.screen === 'title') {
    if (k === 'arrowleft' || k === 'a') { S.courierIdx = (S.courierIdx + COURIERS.length - 1) % COURIERS.length; sfx('click'); }
    if (k === 'arrowright' || k === 'd') { S.courierIdx = (S.courierIdx + 1) % COURIERS.length; sfx('click'); }
    if (k === 'arrowup' || k === 'w') { S.diffIdx = (S.diffIdx + DIFFICULTIES.length - 1) % DIFFICULTIES.length; sfx('click'); }
    if (k === 'arrowdown' || k === 's') { S.diffIdx = (S.diffIdx + 1) % DIFFICULTIES.length; sfx('click'); }
    if (k === 'enter' || k === ' ') startGame(false);
    if (k === 'h') { S.screen = 'howto'; sfx('page'); }
    if (k === 'c') startGame(true);
    return;
  }
  if (S.screen === 'howto') { if (['escape', 'enter', 'h', ' '].includes(k)) S.screen = S.prevScreen === 'pause' ? 'pause' : 'title'; return; }
  if (S.screen === 'dialogue') { if (['e', 'enter', ' ', 'escape'].includes(k)) advanceDialogue(); return; }
  if (S.screen === 'win') { if (k === 'enter' || k === ' ') { S.screen = 'play'; } return; }
  if (S.screen === 'map' || S.screen === 'journal') {
    if (['m', 'j', 'escape', 'enter'].includes(k)) { S.screen = 'play'; sfx('page'); }
    return;
  }
  if (S.screen === 'market') {
    if (k === 'escape' || k === 'g') { S.screen = 'play'; return; }
    if (k === 'arrowup' || k === 'w') S.marketSel = (S.marketSel + GOODS.length - 1) % GOODS.length;
    if (k === 'arrowdown' || k === 's') S.marketSel = (S.marketSel + 1) % GOODS.length;
    if (k === 'b') trade('buy');
    if (k === 'v') trade('sell');
    return;
  }
  if (S.screen === 'pause') {
    if (k === 'p' || k === 'escape') S.screen = 'play';
    if (k === 'h') { S.prevScreen = 'pause'; S.screen = 'howto'; }
    if (k === 'q') { saveGame(); S.screen = 'title'; }
    return;
  }
  if (k === 'm') { refreshRoute(); S.screen = 'map'; sfx('page'); }
  else if (k === 'j') { S.screen = 'journal'; sfx('page'); }
  else if (k === 'p' || k === 'escape') S.screen = 'pause';
  else if (k === 'e') interact();
  else if (k === 'f') toggleVehicle();
  else if (k === 'r') rest();
  else if (k === 'b') noticeBoard();
  else if (k === 'g') openMarket();
}

// --- flow
function startGame(continueSave) {
  audioInit();
  if (continueSave && loadGame()) { S.screen = 'play'; toast('Welcome back, courier. The road kept your place.'); }
  else {
    S.screen = 'play';
    S.stats.startTime = performance.now();
    const q = QUESTS[0];
    showDialogue('Guildmaster Odile', q.chapter + ' — ' + q.title, q.intro);
  }
  refreshRoute();
  announce('Saltwind Atlas. ' + (QUESTS[S.questIdx] ? QUESTS[S.questIdx].say : 'Free roam.'));
}
function showDialogue(who, heading, text, after) {
  S.dialogue = { who, heading, text, after: after || null, t: 0 };
  S.screen = 'dialogue';
  sfx('page');
}
function advanceDialogue() {
  const d = S.dialogue;
  S.dialogue = null;
  S.screen = 'play';
  if (d && d.after) d.after();
  refreshRoute();
}
function toast(msg, sub) { S.toast = { msg, sub: sub || '', t: 0 }; announce(msg); }
function floater(x, y, text, color) { S.floaters.push({ x, y, text, color: color || '#ffe9a8', t: 0 }); }
function burst(x, y, color, n) {
  for (let i = 0; i < (n || 18); i++) {
    const a = Math.random() * Math.PI * 2, sp = 30 + Math.random() * 120;
    S.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, t: 0, life: 0.7 + Math.random() * 0.7, color, r: 2 + Math.random() * 3.5 });
  }
}

function questTarget() { return QUESTS[S.questIdx] || null; }
function atQuestTarget() {
  const q = questTarget(); if (!q) return false;
  const t = landmarkById(q.goto);
  return dist(S.player.x, S.player.y, t.x, t.y) < 190;
}
function interact() {
  if (atQuestTarget()) { completeQuest(); return; }
  if (S.sideTask && S.sideTask.stage === 'deliver') {
    const t = landmarkById(S.sideTask.to);
    if (dist(S.player.x, S.player.y, t.x, t.y) < 190) { completeSideTask(); return; }
  }
  if (S.nearNpc) {
    const n = S.nearNpc;
    S.stats.talks++;
    const line = n.def.lines[n.lineIdx % n.def.lines.length];
    n.lineIdx++;
    sfx('talk');
    const dressing = TOWN_DRESSING[n.def.place];
    showDialogue(n.def.name, n.def.role + ' · ' + landmarkById(n.def.place).name,
      '“' + line + '”' + (dressing && Math.random() < 0.4 ? '\n\nNearby, a stallholder cries: ' + dressing.cry : ''));
    return;
  }
  for (const s of SIGNPOSTS) {
    if (dist(S.player.x, S.player.y, s.x, s.y) < 70) {
      showDialogue('Weathered signpost', 'The guild maintains these. Mostly.', s.text + '\n\n' + PROVERBS[(Math.random() * PROVERBS.length) | 0]);
      return;
    }
  }
  const bell = landmarkById('sunken-bell');
  if (dist(S.player.x, S.player.y, bell.x, bell.y) < 130) {
    sfx('bell'); burst(bell.x, bell.y - 60, '#f4d79c', 22);
    S.energy = clamp(S.energy + 12, 0, 100);
    toast('You ring the Sunken Bell', 'Once for weather, twice for courage. +12 energy.');
    return;
  }
  toast('Nothing to do here', TIPS[S.tipIdx++ % TIPS.length]);
}
function completeQuest() {
  const q = questTarget(); if (!q) return;
  const target = landmarkById(q.goto);
  const reward = Math.round(q.reward * difficulty().rewardMul);
  S.coins += reward; S.stats.coinsEarned += reward; S.stats.deliveries++;
  if (q.action === 'beacon') {
    S.beaconsLit.add(q.goto);
    S.beaconCelebration = 4; S.flash = 0.8; S.shake = 3;
    sfx('beacon');
    burst(target.x, target.y - 130, '#ffd98a', 60);
  } else sfx('quest');
  floater(S.player.x, S.player.y - 60, '+' + reward + ' coins', '#ffe9a8');
  const finishedIdx = S.questIdx;
  S.questIdx++;
  S.carrying = QUESTS[S.questIdx] ? QUESTS[S.questIdx].item : null;
  const next = QUESTS[S.questIdx];
  saveGame();
  if (!next) {
    S.won = true;
    showDialogue('Guildmaster Odile', q.chapter + ' — complete', q.done, () => {
      S.screen = 'win'; sfx('win');
    });
  } else {
    showDialogue(npcById(q.from) ? npcById(q.from).name : target.name,
      q.chapter + ' — complete · +' + reward + ' coins',
      q.done + '\n\n' + next.chapter + ': ' + next.intro);
  }
  announce('Quest complete. ' + (next ? next.say : 'The Atlas is redrawn.'));
}
function noticeBoard() {
  const { lm, d } = nearestLandmark(S.player.x, S.player.y);
  if (d > 220 || !lm.services.includes('board')) { toast('No notice board here', 'Boards stand in every town plaza. Press B beside one.'); return; }
  if (S.sideTask) {
    const t = landmarkById(S.sideTask.to);
    toast('Already carrying a side parcel', 'Deliver ' + S.sideTask.item + ' to ' + t.name + ' first.');
    return;
  }
  const towns = LANDMARKS.filter(l => l.services.includes('board') && l.id !== lm.id);
  const dest = towns[(Math.random() * towns.length) | 0];
  const task = SIDE_TASKS[(Math.random() * SIDE_TASKS.length) | 0];
  const distance = dist(lm.x, lm.y, dest.x, dest.y);
  const reward = Math.round((10 + distance / 55) * difficulty().rewardMul);
  S.sideTask = { item: task.item, note: task.note, from: lm.id, to: dest.id, reward, stage: 'deliver' };
  sfx('page');
  showDialogue('Notice board — ' + lm.name, 'Side delivery · ' + reward + ' coins on arrival',
    '“Please carry ' + task.item + ' to ' + dest.name + '. ' + task.note + '”\n\nThe gold thread on your Atlas (M) now leads there. The main quest waits patiently.');
  refreshRoute();
}
function completeSideTask() {
  const t = S.sideTask; S.sideTask = null;
  S.coins += t.reward; S.stats.coinsEarned += t.reward; S.stats.deliveries++;
  sfx('coin'); floater(S.player.x, S.player.y - 60, '+' + t.reward + ' coins');
  toast('Side delivery complete', 'The recipient signs with a flourish. +' + t.reward + ' coins.');
  saveGame(); refreshRoute();
}
function rest() {
  const { lm, d } = nearestLandmark(S.player.x, S.player.y);
  if (d > 230 || !lm.services.includes('rest')) { toast('No inn here', 'Rest (R) at any town with an inn sign.'); return; }
  const cost = 5;
  if (S.coins < cost && S.energy > 30) { toast('The innkeeper shakes her head', 'A bed is ' + cost + ' coins. Deliver something first.'); return; }
  S.coins = Math.max(0, S.coins - cost);
  S.energy = 100; S.stamina = 100; S.stats.rests++;
  if (S.hour > 19 || S.hour < 6) { S.hour = 7.5; S.day++; }
  else S.hour = Math.min(18, S.hour + 1.5);
  sfx('rest');
  const dressing = TOWN_DRESSING[lm.id];
  toast('Rested at ' + (dressing ? dressing.inn : lm.name), 'Energy restored · progress saved · −' + cost + ' coins');
  saveGame();
}
function toggleVehicle() {
  if (S.vehicle) {
    S.vehicle = null;
    S.player.x += 34;
    toast('On foot again', 'Your transport waits where you left it (see minimap).');
    sfx('click');
    return;
  }
  if (dist(S.player.x, S.player.y, S.cart.x, S.cart.y) < 95) {
    S.vehicle = 'cart'; sfx('cart');
    toast('Pony cart', 'Faster on roads, slower in marsh and snow. F to step down.');
    return;
  }
  if (dist(S.player.x, S.player.y, S.boat.x, S.boat.y) < 130) {
    S.vehicle = 'boat'; sfx('splash');
    S.player.x = S.boat.x; S.player.y = S.boat.y;
    toast('Little sailboat', 'Sea, lake and rivers are yours. F near a shore to step off.');
    return;
  }
  toast('No cart or boat beside you', 'Carts wait at Port Saffron, Kestrel Post and Dunemarket; the boat rides at the harbour shore.');
}

// --- market
function priceOf(good, placeId) {
  const home = landmarkById(good.home), here = landmarkById(placeId);
  const distance = dist(home.x, home.y, here.x, here.y);
  const wobble = 0.85 + hash2(good.base * 13, S.day * 7 + placeId.length, SEED) * 0.4;
  const sell = Math.max(2, Math.round(good.base * (0.7 + distance / 900) * wobble));
  const buy = Math.max(1, Math.round(sell * (placeId === good.home ? 0.55 : 0.8)));
  return { buy, sell };
}
function openMarket() {
  const { lm, d } = nearestLandmark(S.player.x, S.player.y);
  if (d > 240 || !lm.services.includes('market')) { toast('No market here', 'Markets trade at Port Saffron, Millbrook, Pinehollow, Dunemarket and Ember Bridge. Press G there.'); return; }
  S.marketPlace = lm.id; S.screen = 'market'; sfx('page');
}
function carryUsed() { return Object.values(S.inventory).reduce((a, b) => a + b, 0); }
function trade(kind) {
  const good = GOODS[S.marketSel];
  const { buy, sell } = priceOf(good, S.marketPlace);
  const bonus = courier().priceBonus || 0;
  if (kind === 'buy') {
    const cost = Math.max(1, Math.round(buy * (1 - bonus)));
    if (S.coins < cost) { sfx('error'); toast('Not enough coins', good.name + ' costs ' + cost + '.'); return; }
    if (carryUsed() >= courier().carry) { sfx('error'); toast('Satchel full', courier().name + ' carries ' + courier().carry + ' goods. Sell something.'); return; }
    S.coins -= cost; S.inventory[good.id] = (S.inventory[good.id] || 0) + 1;
    sfx('coin');
  } else {
    if (!S.inventory[good.id]) { sfx('error'); toast('You carry no ' + good.name, 'Buy where it is made: ' + landmarkById(good.home).name + '.'); return; }
    const gain = Math.round(sell * (1 + bonus));
    S.coins += gain; S.stats.coinsEarned += gain; S.inventory[good.id]--;
    sfx('coin'); floater(S.player.x, S.player.y - 60, '+' + gain + ' coins');
  }
}

// --- save / load
function saveGame() {
  try {
    localStorage.setItem('saltwind-atlas-save', JSON.stringify({
      courierIdx: S.courierIdx, diffIdx: S.diffIdx, x: S.player.x, y: S.player.y,
      coins: S.coins, energy: S.energy, questIdx: S.questIdx, carrying: S.carrying,
      beacons: [...S.beaconsLit], relics: [...S.relicsFound], pages: [...S.pagesFound],
      visited: [...S.visited], inventory: S.inventory, day: S.day, hour: S.hour,
      cart: S.cart, boat: S.boat, stats: S.stats, won: S.won,
    }));
  } catch (e) { /* private mode: the road forgets, the game goes on */ }
}
function loadGame() {
  try {
    const raw = localStorage.getItem('saltwind-atlas-save');
    if (!raw) return false;
    const d = JSON.parse(raw);
    S.courierIdx = d.courierIdx; S.diffIdx = d.diffIdx;
    S.player.x = d.x; S.player.y = d.y; S.coins = d.coins; S.energy = d.energy;
    S.questIdx = d.questIdx; S.carrying = d.carrying;
    S.beaconsLit = new Set(d.beacons); S.relicsFound = new Set(d.relics);
    S.pagesFound = new Set(d.pages); S.visited = new Set(d.visited);
    S.inventory = d.inventory || {}; S.day = d.day; S.hour = d.hour;
    S.cart = d.cart; S.boat = d.boat; S.stats = d.stats; S.won = d.won;
    S.cam.x = S.player.x; S.cam.y = S.player.y;
    return true;
  } catch (e) { return false; }
}
function hasSave() { try { return !!localStorage.getItem('saltwind-atlas-save'); } catch (e) { return false; } }

// --- simulation
let stepTimer = 0, ambientTimer = 4;
function update(dt) {
  S.titleT += dt;
  if (S.toast) { S.toast.t += dt; if (S.toast.t > 4.2) S.toast = null; }
  for (const f of S.floaters) { f.t += dt; f.y -= dt * 42; }
  S.floaters = S.floaters.filter(f => f.t < 1.6);
  for (const p of S.particles) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; }
  S.particles = S.particles.filter(p => p.t < p.life);
  if (S.flash > 0) S.flash -= dt;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 6);
  if (S.beaconCelebration > 0) S.beaconCelebration -= dt;
  if (S.screen !== 'play') return;

  S.hour += dt / 45;
  if (S.hour >= 24) { S.hour -= 24; S.day++; toast('Day ' + S.day + ' on the Saltwind Coast', PROVERBS[S.day % PROVERBS.length]); }
  S.weatherTimer -= dt;
  if (S.weatherTimer <= 0) {
    S.weatherTimer = 70 + Math.random() * 70;
    const region = regionAt(S.player.x, S.player.y);
    const isNight = S.hour < 5.5 || S.hour > 19.5;
    let pool = ['clear', 'clear', 'breeze', 'rain', 'mist'];
    if (region.id === 'snow') pool = ['clear', 'snowfall', 'snowfall', 'breeze'];
    if (region.id === 'marsh') pool = ['mist', 'rain', 'clear', 'mist'];
    if (isNight && region.id === 'snow') pool = ['aurora', 'clear', 'snowfall'];
    const id = pool[(Math.random() * pool.length) | 0];
    S.weather = WEATHERS.find(w => w.id === id);
    if (id === 'rain' && Math.random() < 0.3) sfx('thunder');
    if (id === 'breeze') sfx('wind');
  }
  const region = regionAt(S.player.x, S.player.y);
  audioSetMood(region.id, S.hour < 6 || S.hour > 19);

  let ix = 0, iy = 0;
  if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
  if (keys.has('d') || keys.has('arrowright')) ix += 1;
  if (keys.has('w') || keys.has('arrowup')) iy -= 1;
  if (keys.has('s') || keys.has('arrowdown')) iy += 1;
  const len = Math.hypot(ix, iy) || 1;
  ix /= len; iy /= len;
  const wantSprint = keys.has('shift') && !S.vehicle;
  const sprinting = wantSprint && S.stamina > 1 && (ix || iy);
  if (sprinting) S.stamina = Math.max(0, S.stamina - dt * 26 / courier().stamina);
  else S.stamina = Math.min(100, S.stamina + dt * (S.vehicle ? 14 : 9));

  const onRoad = isOnRoad(S.player.x, S.player.y);
  let speed = 215 * courier().speed;
  if (S.vehicle === 'cart') speed = onRoad ? 430 : 255;
  if (S.vehicle === 'boat') speed = S.weather.id === 'breeze' ? 460 : 390;
  if (!S.vehicle) {
    speed *= region.speed * S.weather.speedMul;
    if (onRoad) speed *= 1.22;
    if (sprinting) speed *= 1.65;
    if (S.energy <= 0) speed *= 0.55;
  } else if (S.vehicle === 'cart') {
    speed *= clamp(region.speed + 0.18, 0.55, 1.05);
  }
  const p = S.player;
  p.moving = !!(ix || iy);
  if (p.moving) {
    const nx = p.x + ix * speed * dt, ny = p.y + iy * speed * dt;
    tryMove(nx, ny);
    if (ix) p.dir = ix > 0 ? 1 : -1;
    p.walkPhase += dt * (sprinting ? 13 : S.vehicle ? 7 : 9.5);
    S.stats.distance += speed * dt;
    const drain = (S.vehicle ? 0.12 : sprinting ? 0.85 : 0.32) * difficulty().energyDrain *
      (region.id === 'snow' && S.weather.id === 'snowfall' ? 1.7 : 1);
    S.energy = clamp(S.energy - drain * dt, 0, 100);
    stepTimer -= dt;
    if (stepTimer <= 0) {
      stepTimer = S.vehicle === 'cart' ? 0.34 : sprinting ? 0.24 : 0.36;
      if (S.vehicle === 'cart') sfx('cart');
      else if (!S.vehicle) sfx(region.id === 'snow' ? 'stepSnow' : region.id === 'marsh' ? 'stepWater' : 'step');
      if (region.id === 'desert' || region.id === 'snow') {
        S.particles.push({ x: p.x, y: p.y + 16, vx: -ix * 24, vy: -14, t: 0, life: 0.55,
          color: region.id === 'snow' ? 'rgba(255,255,255,0.8)' : 'rgba(232,201,140,0.8)', r: 3.5 });
      }
    }
  }
  S.cam.x = lerp(S.cam.x, clamp(p.x, W / 2 - 60, WORLD.w - W / 2 + 60), 1 - Math.pow(0.0015, dt));
  S.cam.y = lerp(S.cam.y, clamp(p.y, H / 2 - 60, WORLD.h - H / 2 + 60), 1 - Math.pow(0.0015, dt));

  const tNow = performance.now() / 1000;
  for (const n of npcState) {
    const home = landmarkById(n.def.place);
    n.x = home.x + n.def.dx + Math.sin(tNow * 0.24 + n.phase) * 46;
    n.y = home.y + n.def.dy + Math.cos(tNow * 0.19 + n.phase * 1.7) * 30;
  }
  S.nearNpc = null;
  for (const n of npcState) if (dist(p.x, p.y, n.x, n.y) < 78) { S.nearNpc = n; break; }
  const near = nearestLandmark(p.x, p.y);
  S.nearPlace = near.d < 260 ? near.lm : null;
  if (near.d < 300 && !S.visited.has(near.lm.id)) {
    S.visited.add(near.lm.id);
    S.journalSeen.add(near.lm.id);
    toast('Discovered: ' + near.lm.name, near.lm.motto);
    sfx('quest'); burst(p.x, p.y - 40, '#9fd8c9', 16);
    saveGame();
  }

  for (const relic of RELICS) {
    if (!S.relicsFound.has(relic.id) && dist(p.x, p.y, relic.x, relic.y) < 52 && !S.vehicle) {
      S.relicsFound.add(relic.id);
      sfx('pickup'); burst(relic.x, relic.y - 20, '#f4d79c', 26);
      showDialogue('Relic found — ' + S.relicsFound.size + ' of 12', relic.name, relic.lore +
        (S.relicsFound.size === 12 ? '\n\nAll twelve. The old surveyors would be proud, and slightly jealous.' : ''));
      saveGame();
    }
  }
  for (const page of pages) {
    if (!S.pagesFound.has(page.id) && dist(p.x, p.y, page.x, page.y) < 44 && !S.vehicle) {
      S.pagesFound.add(page.id);
      sfx('page'); floater(page.x, page.y - 30, 'Atlas page ' + S.pagesFound.size + '/40', '#cfe8ff');
      if (S.pagesFound.size % 10 === 0) { S.coins += 25; toast('The guild pays for recovered pages', '+25 coins for ' + S.pagesFound.size + ' pages.'); }
    }
  }
  for (const coin of coins) {
    if (!coin.taken && dist(p.x, p.y, coin.x, coin.y) < 40) {
      coin.taken = true; S.coins += 3; sfx('coin');
      floater(coin.x, coin.y - 24, '+3', '#ffe9a8');
    }
  }

  for (const c of critters) {
    const t = tNow * c.speed + c.phase;
    c.x = c.homeX + Math.sin(t * 0.7) * 90;
    c.y = c.homeY + Math.cos(t * 0.53) * 60;
  }
  ambientTimer -= dt;
  if (ambientTimer <= 0) {
    ambientTimer = 5 + Math.random() * 7;
    if (region.id === 'harbour') sfx('gull');
    else if (region.id === 'marsh') sfx('heron');
    else if (region.id === 'farmland' || region.id === 'highland') sfx('sheep');
  }

  S.prompt = buildPrompt();
  if (S.energy <= 0 && !S.vehicle) {
    const town = LANDMARKS.filter(l => l.services.includes('rest'))
      .sort((a, b) => dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y))[0];
    p.x = town.x; p.y = town.y + 60; S.cam.x = p.x; S.cam.y = p.y;
    S.energy = 55; S.coins = Math.max(0, S.coins - 8);
    toast('You sat down “for a moment” and woke at ' + town.name, 'Someone carried you in. −8 coins, dignity intact.');
    sfx('rest'); saveGame();
  }
}
function tryMove(nx, ny) {
  const p = S.player;
  const attempt = (x, y) => {
    x = clamp(x, 60, WORLD.w - 60); y = clamp(y, 60, WORLD.h - 60);
    const water = isWater(x, y);
    if (S.vehicle === 'boat') { if (!water) return false; }
    else if (water && !isOnRoad(x, y)) return false;
    if (S.vehicle !== 'boat') {
      for (const col of world.colliders) {
        if (dist(x, y, col.x, col.y) < col.r * 0.72) return false;
      }
    }
    p.x = x; p.y = y;
    if (S.vehicle === 'cart') { S.cart.x = x; S.cart.y = y; S.cart.ang = Math.atan2(y - S.cart.y, x - S.cart.x); }
    if (S.vehicle === 'boat') { S.boat.x = x; S.boat.y = y; }
    return true;
  };
  if (!attempt(nx, ny)) {
    if (!attempt(nx, p.y)) attempt(p.x, ny);
  }
  if (S.vehicle === 'cart') { S.cart.x = p.x; S.cart.y = p.y; }
  if (S.vehicle === 'boat') { S.boat.x = p.x; S.boat.y = p.y; }
}
function buildPrompt() {
  const p = S.player;
  if (atQuestTarget()) {
    const q = questTarget();
    return q.action === 'beacon' ? 'E — Light the beacon' :
      q.action === 'collect' ? 'E — Collect: ' + q.item : 'E — Deliver: ' + q.item;
  }
  if (S.sideTask && dist(p.x, p.y, landmarkById(S.sideTask.to).x, landmarkById(S.sideTask.to).y) < 190)
    return 'E — Deliver the side parcel';
  const bits = [];
  if (S.nearNpc) bits.push('E — Talk to ' + S.nearNpc.def.name);
  if (!S.vehicle && dist(p.x, p.y, S.cart.x, S.cart.y) < 95) bits.push('F — Drive the pony cart');
  if (!S.vehicle && dist(p.x, p.y, S.boat.x, S.boat.y) < 130) bits.push('F — Sail the little boat');
  if (S.vehicle) bits.push('F — Step down');
  if (S.nearPlace) {
    if (S.nearPlace.services.includes('rest')) bits.push('R — Rest');
    if (S.nearPlace.services.includes('market')) bits.push('G — Market');
    if (S.nearPlace.services.includes('board')) bits.push('B — Notice board');
  }
  return bits.join('   ·   ');
}

// --- drawing helpers
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(x, y, w, h, alpha) {
  ctx.fillStyle = 'rgba(16,28,42,' + (alpha ?? 0.82) + ')';
  rr(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(244,215,156,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(244,215,156,0.18)'; ctx.lineWidth = 1;
  rr(x + 5, y + 5, w - 10, h - 10, 10); ctx.stroke();
}
function text(str, x, y, size, color, align, font) {
  ctx.font = (font || '') + ' ' + size + 'px Georgia, serif';
  ctx.fillStyle = color || '#f6ecd2';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}
function wrapText(str, x, y, maxWidth, lineHeight, size, color) {
  ctx.font = size + 'px Georgia, serif'; ctx.fillStyle = color || '#f6ecd2'; ctx.textAlign = 'left';
  let cy = y;
  for (const para of str.split('\n')) {
    if (!para) { cy += lineHeight * 0.6; continue; }
    const words = para.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) { ctx.fillText(line, x, cy); cy += lineHeight; line = word; }
      else line = test;
    }
    if (line) { ctx.fillText(line, x, cy); cy += lineHeight; }
  }
  return cy;
}
const toScreen = (x, y) => [x - S.cam.x + W / 2, y - S.cam.y + H / 2];
function darkness() {
  const h = S.hour;
  if (h > 7 && h < 17.5) return 0;
  if (h >= 17.5 && h <= 20) return (h - 17.5) / 2.5 * 0.62;
  if (h >= 4.5 && h <= 7) return (1 - (h - 4.5) / 2.5) * 0.62;
  return 0.62;
}
function drawPerson(x, y, opts) {
  const { coat, scarf, skin, hair, hat, dir, phase, moving, scale } = opts;
  const s = scale || 1;
  const bob = moving ? Math.abs(Math.sin(phase)) * 3.2 : Math.sin(performance.now() / 600 + x) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(x, y + 20 * s, 17 * s, 6 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#4a3a2c'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  const swing = moving ? Math.sin(phase) * 10 * s : 0;
  ctx.beginPath(); ctx.moveTo(x - 4 * s, y + 4 * s); ctx.lineTo(x - 4 * s + swing, y + 19 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 4 * s, y + 4 * s); ctx.lineTo(x + 4 * s - swing, y + 19 * s); ctx.stroke();
  const cy = y - bob;
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(x - 13 * s, cy + 8 * s); ctx.lineTo(x - 9 * s, cy - 20 * s);
  ctx.lineTo(x + 9 * s, cy - 20 * s); ctx.lineTo(x + 13 * s, cy + 8 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(x - 11 * s, cy - 2 * s, 22 * s, 4 * s);
  ctx.strokeStyle = coat; ctx.lineWidth = 6.5 * s;
  const armSwing = moving ? Math.sin(phase) * 8 * s : 2 * s;
  ctx.beginPath(); ctx.moveTo(x - 9 * s, cy - 16 * s); ctx.lineTo(x - 14 * s, cy - 2 * s + armSwing * 0.4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 9 * s, cy - 16 * s); ctx.lineTo(x + 14 * s, cy - 2 * s - armSwing * 0.4); ctx.stroke();
  if (opts.satchel) {
    ctx.fillStyle = '#8a5a35';
    rr(x + dir * 8 * s - 8 * s, cy - 8 * s, 16 * s, 14 * s, 3 * s); ctx.fill();
    ctx.fillStyle = '#a3743c'; ctx.fillRect(x + dir * 8 * s - 8 * s, cy - 8 * s, 16 * s, 5 * s);
    ctx.fillStyle = '#f4d79c'; ctx.beginPath(); ctx.arc(x + dir * 8 * s, cy - 1 * s, 2.4 * s, 0, 7); ctx.fill();
  }
  ctx.fillStyle = scarf;
  ctx.beginPath(); ctx.ellipse(x, cy - 21 * s, 10 * s, 5 * s, 0, 0, 7); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - dir * 6 * s, cy - 20 * s);
  ctx.quadraticCurveTo(x - dir * 20 * s, cy - 14 * s + Math.sin(performance.now() / 300 + x) * 2.5,
                       x - dir * 24 * s, cy - 6 * s);
  ctx.lineTo(x - dir * 10 * s, cy - 8 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(x, cy - 31 * s, 10.5 * s, 0, 7); ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath(); ctx.arc(x, cy - 34 * s, 10.5 * s, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  if (hat) {
    ctx.fillStyle = hat;
    ctx.beginPath(); ctx.ellipse(x, cy - 38 * s, 15 * s, 4.5 * s, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x, cy - 38 * s, 9 * s, Math.PI, 0); ctx.fill();
  }
  ctx.fillStyle = '#2c2118';
  ctx.beginPath(); ctx.arc(x + dir * 3.5 * s - 3 * s, cy - 30 * s, 1.5 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + dir * 3.5 * s + 3 * s, cy - 30 * s, 1.5 * s, 0, 7); ctx.fill();
}
function drawCart(x, y, dir) {
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(x, y + 24, 62, 13, 0, 0, 7); ctx.fill();
  const px = x + dir * 62, py = y - 6;
  const trot = S.player.moving && S.vehicle === 'cart' ? Math.sin(S.player.walkPhase * 1.4) * 6 : 0;
  ctx.strokeStyle = '#6b4a30'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const [lx, ph] of [[-16, 0], [-8, 3.14], [14, 3.14], [22, 0]]) {
    ctx.beginPath(); ctx.moveTo(px + lx * dir, py + 10);
    ctx.lineTo(px + lx * dir + Math.sin(S.player.walkPhase * 1.4 + ph) * (S.vehicle === 'cart' && S.player.moving ? 7 : 0), py + 30);
    ctx.stroke();
  }
  ctx.fillStyle = '#9a6f4a';
  ctx.beginPath(); ctx.ellipse(px, py, 30, 16, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(px + dir * 30, py - 14, 13, 9, dir * 0.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#5d4028';
  ctx.beginPath(); ctx.ellipse(px + dir * 18, py - 16, 16, 6, dir * 0.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(px - dir * 28, py - 6);
  ctx.quadraticCurveTo(px - dir * 40, py + 8 + trot * 0.4, px - dir * 34, py + 24);
  ctx.lineTo(px - dir * 24, py + 10); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c2118'; ctx.beginPath(); ctx.arc(px + dir * 34, py - 16, 2, 0, 7); ctx.fill();
  ctx.strokeStyle = '#7c5836'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(px - dir * 24, py + 2); ctx.lineTo(x + dir * 26, y + 2); ctx.stroke();
  ctx.fillStyle = '#8a5a35'; rr(x - 40, y - 16, 80, 30, 5); ctx.fill();
  ctx.strokeStyle = 'rgba(70,45,20,0.7)'; ctx.lineWidth = 2.5;
  for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x + k * 26, y - 16); ctx.lineTo(x + k * 26, y + 14); ctx.stroke(); }
  const parcels = [['#c9a86a', -26, -34, 30, 20], ['#b58a4a', 2, -38, 26, 24], ['#d9c49a', -12, -52, 24, 18]];
  for (const [col, dx, dy, w, h] of parcels) {
    ctx.fillStyle = col; rr(x + dx, y + dy, w, h, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(90,60,30,0.75)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + dx + w / 2, y + dy); ctx.lineTo(x + dx + w / 2, y + dy + h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + dx, y + dy + h / 2); ctx.lineTo(x + dx + w, y + dy + h / 2); ctx.stroke();
  }
  for (const wx of [x - 28, x + 28]) {
    ctx.fillStyle = '#5d4028'; ctx.beginPath(); ctx.arc(wx, y + 18, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#c9a86a'; ctx.beginPath(); ctx.arc(wx, y + 18, 5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
    const rot = S.player.walkPhase * 0.8;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath(); ctx.moveTo(wx, y + 18);
      ctx.lineTo(wx + Math.cos(rot + k * 1.57) * 13, y + 18 + Math.sin(rot + k * 1.57) * 13); ctx.stroke();
    }
  }
}
function drawCritter(c, sx, sy) {
  const t = performance.now() / 1000;
  const flap = Math.sin(t * 9 + c.phase) * 5;
  ctx.save(); ctx.translate(sx, sy);
  switch (c.kind) {
    case 'gull': case 'kestrel': {
      ctx.strokeStyle = c.kind === 'gull' ? '#f4f6f8' : '#a3743c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-15, flap * 0.5); ctx.quadraticCurveTo(-5, -6 - flap, 0, 0);
      ctx.quadraticCurveTo(5, -6 - flap, 15, flap * 0.5); ctx.stroke();
      ctx.fillStyle = c.kind === 'gull' ? '#e8edf2' : '#8a5a35';
      ctx.beginPath(); ctx.ellipse(0, 1, 7, 4, 0, 0, 7); ctx.fill();
      break;
    }
    case 'sheep': {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(2, 12, 17, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f2eee4';
      for (const [dx, dy, r] of [[-10, 0, 10], [0, -5, 12], [10, 0, 10], [0, 3, 11]]) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#4a4038'; ctx.beginPath(); ctx.ellipse(16, -2, 6, 5, 0, 0, 7); ctx.fill();
      break;
    }
    case 'deer': {
      ctx.fillStyle = 'rgba(0,0,0,0.15)'; ctx.beginPath(); ctx.ellipse(2, 16, 18, 5, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a5a3c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const lx of [-11, -6, 9, 14]) { ctx.beginPath(); ctx.moveTo(lx, 4); ctx.lineTo(lx, 17); ctx.stroke(); }
      ctx.fillStyle = '#b07a4e'; ctx.beginPath(); ctx.ellipse(0, -2, 19, 11, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(19, -14, 8, 6, 0.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#7c5836'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(17, -19); ctx.lineTo(13, -30); ctx.moveTo(13, -30); ctx.lineTo(8, -34);
      ctx.moveTo(21, -19); ctx.lineTo(24, -31); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (const [dx, dy] of [[-8, -4], [2, -7], [7, 1]]) { ctx.beginPath(); ctx.arc(dx, dy, 2.4, 0, 7); ctx.fill(); }
      break;
    }
    case 'heron': {
      ctx.strokeStyle = '#5a6b72'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-3, 22); ctx.moveTo(4, 6); ctx.lineTo(4, 22); ctx.stroke();
      ctx.fillStyle = '#aebfc6'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 9, -0.15, 0, 7); ctx.fill();
      ctx.strokeStyle = '#aebfc6'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(12, -4); ctx.quadraticCurveTo(22, -16, 18, -26); ctx.stroke();
      ctx.fillStyle = '#e8c95e';
      ctx.beginPath(); ctx.moveTo(18, -28); ctx.lineTo(34, -24); ctx.lineTo(18, -21); ctx.closePath(); ctx.fill();
      break;
    }
    case 'camel': case 'mule': {
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.beginPath(); ctx.ellipse(2, 20, 24, 6, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = c.kind === 'camel' ? '#b58a55' : '#7a6a5a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (const lx of [-16, -9, 12, 19]) { ctx.beginPath(); ctx.moveTo(lx, 6); ctx.lineTo(lx, 21); ctx.stroke(); }
      ctx.fillStyle = c.kind === 'camel' ? '#c9a06a' : '#8d7d6c';
      ctx.beginPath(); ctx.ellipse(0, -4, 26, 14, 0, 0, 7); ctx.fill();
      if (c.kind === 'camel') { ctx.beginPath(); ctx.ellipse(-4, -18, 12, 9, 0, 0, 7); ctx.fill(); }
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(20, -10); ctx.quadraticCurveTo(32, -24, 30, -34); ctx.stroke();
      ctx.fillStyle = c.kind === 'camel' ? '#c9a06a' : '#8d7d6c';
      ctx.beginPath(); ctx.ellipse(33, -36, 9, 6, 0.4, 0, 7); ctx.fill();
      break;
    }
    case 'fox': {
      ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.beginPath(); ctx.ellipse(2, 12, 16, 5, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#d97a3c'; ctx.beginPath(); ctx.ellipse(0, 0, 17, 9, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(17, -7, 8, 6, 0.3, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-15, -2); ctx.quadraticCurveTo(-30, 2, -26, 10);
      ctx.quadraticCurveTo(-16, 8, -13, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff4e6'; ctx.beginPath(); ctx.ellipse(-25, 8, 6, 4, 0.6, 0, 7); ctx.fill();
      break;
    }
    case 'duck': {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(0, 7, 15, 4, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#7a9a5a'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#3f6b4a'; ctx.beginPath(); ctx.arc(11, -7, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8c95e'; ctx.beginPath(); ctx.ellipse(18, -6, 5, 3, 0, 0, 7); ctx.fill();
      break;
    }
    case 'butterfly': {
      const w = Math.abs(Math.sin(t * 11 + c.phase)) * 9 + 2;
      ctx.fillStyle = ['#e88fab', '#f2d06b', '#9fd8c9'][(c.phase * 10 | 0) % 3];
      ctx.beginPath(); ctx.ellipse(-w / 2, -3, w / 2, 6, -0.5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w / 2, -3, w / 2, 6, 0.5, 0, 7); ctx.fill();
      ctx.fillStyle = '#3a2c20'; ctx.beginPath(); ctx.ellipse(0, 0, 2, 6, 0, 0, 7); ctx.fill();
      break;
    }
    case 'firefly': {
      const glow = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.7 + c.phase));
      if (darkness() > 0.15) {
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
        g.addColorStop(0, 'rgba(255,240,160,' + (0.8 * glow) + ')');
        g.addColorStop(1, 'rgba(255,240,160,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 20, 0, 7); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,244,180,' + glow + ')';
      ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, 7); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawWorld() {
  const shakeX = S.shake ? (Math.random() - 0.5) * S.shake * 2 : 0;
  const shakeY = S.shake ? (Math.random() - 0.5) * S.shake * 2 : 0;
  const camX = S.cam.x + shakeX, camY = S.cam.y + shakeY;
  const sx = (camX - W / 2) * PAINT_SCALE, sy = (camY - H / 2) * PAINT_SCALE;
  ctx.fillStyle = '#2e6b8f'; ctx.fillRect(0, 0, W, H);
  ctx.drawImage(world.canvas, sx, sy, W * PAINT_SCALE, H * PAINT_SCALE, 0, 0, W, H);

  const view = (x, y, m) => Math.abs(x - camX) < W / 2 + (m || 90) && Math.abs(y - camY) < H / 2 + (m || 90);
  const t = performance.now() / 1000;

  if (S.routeTarget && S.screen === 'play') {
    const target = landmarkById(S.routeTarget);
    const d = dist(S.player.x, S.player.y, target.x, target.y);
    if (d > 260) {
      ctx.strokeStyle = 'rgba(255,215,120,0.55)'; ctx.lineWidth = 4; ctx.setLineDash([4, 16]); ctx.lineCap = 'round';
      ctx.beginPath();
      const [px, py] = toScreen(S.player.x, S.player.y);
      ctx.moveTo(px, py);
      const ang = Math.atan2(target.y - S.player.y, target.x - S.player.x);
      ctx.lineTo(px + Math.cos(ang) * 150, py + Math.sin(ang) * 150);
      ctx.stroke(); ctx.setLineDash([]);
    }
  }

  for (const coin of coins) {
    if (coin.taken || !view(coin.x, coin.y, 40)) continue;
    const [x, y] = toScreen(coin.x, coin.y + Math.sin(t * 3 + coin.x) * 3);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(x, y + 10, 9, 3.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f2c94e'; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(x - 2, y - 2, 4.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#b5822e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.stroke();
  }
  for (const page of pages) {
    if (S.pagesFound.has(page.id) || !view(page.x, page.y, 40)) continue;
    const [x, y] = toScreen(page.x, page.y + Math.sin(t * 2.4 + page.y) * 4);
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t + page.x) * 0.25);
    ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(2, 13, 13, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#f6ecd2'; rr(-11, -14, 22, 28, 3); ctx.fill();
    ctx.strokeStyle = '#b58a4a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(120,90,50,0.7)'; ctx.lineWidth = 1.6;
    for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.moveTo(-7, -7 + k * 6); ctx.lineTo(7, -7 + k * 6); ctx.stroke(); }
    ctx.restore();
  }
  for (const relic of RELICS) {
    if (S.relicsFound.has(relic.id) || !view(relic.x, relic.y, 70)) continue;
    const [x, y] = toScreen(relic.x, relic.y);
    const pulse = 0.6 + 0.4 * Math.sin(t * 3.2);
    const g = ctx.createRadialGradient(x, y - 18, 2, x, y - 18, 52);
    g.addColorStop(0, 'rgba(255,230,160,' + (0.75 * pulse) + ')');
    g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 18, 52, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9a84e';
    ctx.save(); ctx.translate(x, y - 18 + Math.sin(t * 2.2) * 4); ctx.rotate(t * 0.9);
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, r = k % 2 ? 6 : 15;
      ctx[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  for (const c of critters) {
    if (!view(c.x, c.y, 60)) continue;
    const [x, y] = toScreen(c.x, c.y);
    drawCritter(c, x, y);
  }

  if (view(S.cart.x, S.cart.y, 160)) {
    const [x, y] = toScreen(S.cart.x, S.cart.y);
    drawCart(x, y, S.player.dir);
  }
  if (view(S.boat.x, S.boat.y, 160)) {
    const [x, y] = toScreen(S.boat.x, S.boat.y + Math.sin(t * 1.8) * 3);
    drawBoat(ctx, x, y, 1.15, Math.random);
    if (S.vehicle === 'boat' && S.player.moving) {
      ctx.strokeStyle = 'rgba(235,250,252,0.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y + 22, 58 + Math.sin(t * 6) * 6, 13, 0, 0, 7); ctx.stroke();
    }
  }

  for (const n of npcState) {
    if (!view(n.x, n.y, 80)) continue;
    const [x, y] = toScreen(n.x, n.y);
    const isQuestPerson = questTarget() && npcById(questTarget().from) === n.def && atQuestTarget();
    drawPerson(x, y, { coat: n.def.coat, scarf: n.def.hat, skin: '#e0aa80', hair: '#3a2a20',
      hat: n.def.hat, dir: Math.sin(t * 0.5 + n.phase) > 0 ? 1 : -1,
      phase: t * 6 + n.phase, moving: true, scale: 0.96 });
    if (dist(S.player.x, S.player.y, n.x, n.y) < 300 || isQuestPerson) {
      ctx.font = 'bold 15px Georgia'; ctx.textAlign = 'center';
      const wdt = ctx.measureText(n.def.name).width + 18;
      ctx.fillStyle = 'rgba(16,28,42,0.72)'; rr(x - wdt / 2, y - 78, wdt, 24, 8); ctx.fill();
      text(n.def.name, x, y - 61, 15, '#f6ecd2', 'center', 'bold');
    }
    if (questTarget() && landmarkById(questTarget().goto).id === n.def.place) {
      const bobY = y - 96 + Math.sin(t * 4) * 4;
      ctx.fillStyle = '#f2c94e'; ctx.beginPath(); ctx.arc(x, bobY, 13, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a5f1e'; ctx.lineWidth = 2.5; ctx.stroke();
      text('!', x, bobY + 7, 20, '#5d3d08', 'center', 'bold');
    }
  }

  for (const lm of LANDMARKS) {
    if (!view(lm.x, lm.y, 200)) continue;
    const [x, y] = toScreen(lm.x, lm.y);
    const isTarget = S.routeTarget === lm.id;
    ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center';
    const wdt = ctx.measureText(lm.name).width + 26;
    ctx.fillStyle = isTarget ? 'rgba(122,84,20,0.85)' : 'rgba(16,28,42,0.66)';
    rr(x - wdt / 2, y - 168, wdt, 30, 9); ctx.fill();
    ctx.strokeStyle = isTarget ? '#ffd98a' : 'rgba(244,215,156,0.4)'; ctx.lineWidth = 1.6; ctx.stroke();
    text((isTarget ? '◆ ' : '') + lm.name, x, y - 147, 19, isTarget ? '#ffe9a8' : '#f6ecd2', 'center', 'bold');
  }

  for (const id of ['saffron-light', 'white-ridge']) {
    const lm = landmarkById(id);
    if (!view(lm.x, lm.y, 500)) continue;
    const [x, y] = toScreen(lm.x, lm.y);
    const lit = S.beaconsLit.has(id);
    const fy = y - (id === 'saffron-light' ? 138 : 118);
    if (lit || S.beaconCelebration > 0) {
      const flick = Math.sin(t * 11) * 4;
      const g = ctx.createRadialGradient(x, fy, 2, x, fy, 130);
      g.addColorStop(0, 'rgba(255,225,150,0.95)');
      g.addColorStop(0.35, 'rgba(255,190,90,0.45)');
      g.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, fy, 130, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3cf';
      ctx.beginPath(); ctx.ellipse(x, fy, 11, 17 + flick, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#f29a3c';
      ctx.beginPath(); ctx.ellipse(x, fy + 5, 7, 11 + flick * 0.6, 0, 0, 7); ctx.fill();
      if (darkness() > 0.12) {
        const ang = t * 0.45;
        const grad = ctx.createLinearGradient(x, fy, x + Math.cos(ang) * 620, fy + Math.sin(ang) * 620);
        grad.addColorStop(0, 'rgba(255,235,180,0.34)'); grad.addColorStop(1, 'rgba(255,235,180,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.moveTo(x, fy);
        ctx.lineTo(x + Math.cos(ang - 0.07) * 620, fy + Math.sin(ang - 0.07) * 620);
        ctx.lineTo(x + Math.cos(ang + 0.07) * 620, fy + Math.sin(ang + 0.07) * 620);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  const [px, py] = toScreen(S.player.x, S.player.y);
  if (S.vehicle === 'cart') {
    drawPerson(px - 6, py - 34, { coat: courier().coat, scarf: courier().scarf, skin: courier().skin,
      hair: courier().hair, dir: S.player.dir, phase: 0, moving: false, satchel: true, scale: 0.94 });
  } else if (S.vehicle === 'boat') {
    drawPerson(px, py - 26, { coat: courier().coat, scarf: courier().scarf, skin: courier().skin,
      hair: courier().hair, dir: S.player.dir, phase: 0, moving: false, satchel: true, scale: 0.94 });
  } else {
    drawPerson(px, py, { coat: courier().coat, scarf: courier().scarf, skin: courier().skin,
      hair: courier().hair, dir: S.player.dir, phase: S.player.walkPhase,
      moving: S.player.moving, satchel: true, scale: 1.05 });
  }

  for (const p of S.particles) {
    if (!view(p.x, p.y, 40)) continue;
    const [x, y] = toScreen(p.x, p.y);
    ctx.globalAlpha = 1 - p.t / p.life;
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of S.floaters) {
    const [x, y] = toScreen(f.x, f.y);
    ctx.globalAlpha = 1 - f.t / 1.6;
    text(f.text, x, y, 21, f.color, 'center', 'bold');
  }
  ctx.globalAlpha = 1;

  drawSkyOverlay();
  if (S.flash > 0) { ctx.fillStyle = 'rgba(255,240,200,' + (S.flash * 0.5) + ')'; ctx.fillRect(0, 0, W, H); }
}
function drawSkyOverlay() {
  const dark = darkness();
  const t = performance.now() / 1000;
  if (dark > 0) {
    const dusk = (S.hour > 16.5 && S.hour < 20.5) || (S.hour > 4.5 && S.hour < 7.5);
    ctx.fillStyle = dusk ? 'rgba(214,120,60,' + (dark * 0.35) + ')' : 'rgba(10,18,48,' + dark + ')';
    ctx.fillRect(0, 0, W, H);
    if (!dusk || dark > 0.4) {
      ctx.fillStyle = 'rgba(10,18,48,' + (dark * 0.75) + ')'; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 130; i++) {
        const x = hash2(i, 3, SEED) * W, y = hash2(i, 9, SEED) * H * 0.75;
        ctx.globalAlpha = dark * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + i)));
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, 2.4, 2.4);
      }
      ctx.globalAlpha = 1;
      const mx = W - 170, my = 105;
      const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 80);
      mg.addColorStop(0, 'rgba(240,244,255,0.9)'); mg.addColorStop(0.35, 'rgba(210,222,250,0.35)');
      mg.addColorStop(1, 'rgba(210,222,250,0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 80, 0, 7); ctx.fill();
      ctx.fillStyle = '#eef2fb'; ctx.beginPath(); ctx.arc(mx, my, 27, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(170,185,215,0.55)';
      ctx.beginPath(); ctx.arc(mx - 8, my - 5, 6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 9, my + 8, 4.5, 0, 7); ctx.fill();
      if (S.weather.id === 'aurora' || (regionAt(S.player.x, S.player.y).id === 'snow' && dark > 0.45)) {
        for (let band = 0; band < 3; band++) {
          ctx.beginPath();
          for (let x = 0; x <= W; x += 32) {
            const y = 70 + band * 42 + Math.sin(x / 190 + t * 0.5 + band * 1.8) * 34;
            ctx[x ? 'lineTo' : 'moveTo'](x, y);
          }
          ctx.strokeStyle = ['rgba(110,255,190,0.30)', 'rgba(140,220,255,0.24)', 'rgba(200,150,255,0.20)'][band];
          ctx.lineWidth = 30 - band * 7; ctx.lineCap = 'round'; ctx.stroke();
        }
      }
      const [px, py] = toScreen(S.player.x, S.player.y);
      const lg = ctx.createRadialGradient(px, py - 20, 10, px, py - 20, 240);
      lg.addColorStop(0, 'rgba(255,214,140,' + (dark * 0.4) + ')');
      lg.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(px, py - 20, 240, 0, 7); ctx.fill();
    }
  }
  if (S.weather.id === 'rain') {
    ctx.strokeStyle = 'rgba(190,220,245,0.55)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 130; i++) {
      const x = (hash2(i, 21, SEED) * (W + 200) + t * 260) % (W + 200) - 100;
      const y = (hash2(i, 27, SEED) * H + t * 780) % H;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 24); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(60,90,130,0.13)'; ctx.fillRect(0, 0, W, H);
  }
  if (S.weather.id === 'snowfall') {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 170; i++) {
      const x = (hash2(i, 31, SEED) * W + Math.sin(t * 1.3 + i) * 26 + t * 34) % W;
      const y = (hash2(i, 37, SEED) * H + t * 105) % H;
      ctx.beginPath(); ctx.arc(x, y, 2 + hash2(i, 41, SEED) * 2.6, 0, 7); ctx.fill();
    }
  }
  if (S.weather.id === 'mist') {
    for (let i = 0; i < 9; i++) {
      const y = (i / 9) * H + Math.sin(t * 0.22 + i * 2.1) * 26;
      const g = ctx.createLinearGradient(0, y - 46, 0, y + 46);
      g.addColorStop(0, 'rgba(230,240,238,0)');
      g.addColorStop(0.5, 'rgba(230,240,238,0.20)');
      g.addColorStop(1, 'rgba(230,240,238,0)');
      ctx.fillStyle = g; ctx.fillRect(0, y - 46, W, 92);
    }
  }
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(8,14,24,0.34)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
}

// --- HUD
function clockText() {
  const h = Math.floor(S.hour), m = Math.floor((S.hour - h) * 60);
  return 'Day ' + S.day + ' · ' + String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}
function drawHUD() {
  const region = regionAt(S.player.x, S.player.y);
  panel(18, 16, 308, 118);
  drawPerson(58, 66, { coat: courier().coat, scarf: courier().scarf, skin: courier().skin,
    hair: courier().hair, dir: 1, phase: 0, moving: false, satchel: true, scale: 0.92 });
  text(courier().name, 92, 46, 20, '#f6ecd2', 'left', 'bold');
  text(region.name + ' · ' + S.weather.icon + ' ' + S.weather.name, 92, 68, 15, '#cfe0ea');
  const bar = (x, y, w, frac, col, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.14)'; rr(x, y, w, 13, 6); ctx.fill();
    ctx.fillStyle = col; if (frac > 0.01) { rr(x, y, Math.max(13, w * frac), 13, 6); ctx.fill(); }
    text(label, x + 8, y + 11, 11.5, '#10202f', 'left', 'bold');
  };
  bar(92, 78, 214, S.energy / 100, S.energy < 25 ? '#e06a4e' : '#8fd07a', 'ENERGY ' + Math.round(S.energy));
  bar(92, 97, 214, S.stamina / 100, '#f2c94e', 'STAMINA');
  panel(18, 144, 308, 44);
  text('◉ ' + S.coins + ' coins', 34, 173, 19, '#ffe9a8', 'left', 'bold');
  text('✦ ' + S.relicsFound.size + '/12 relics', 168, 173, 16, '#f6ecd2');
  text('▤ ' + S.pagesFound.size + '/40', 268, 173, 16, '#cfe8ff');

  const q = questTarget();
  panel(372, 16, 536, q || S.sideTask ? 104 : 66);
  if (q) {
    text(q.chapter.toUpperCase(), 640, 42, 14, '#f4d79c', 'center', 'bold');
    text(q.title, 640, 68, 23, '#ffffff', 'center', 'bold');
    const target = landmarkById(q.goto);
    const d = Math.round(dist(S.player.x, S.player.y, target.x, target.y) / 10);
    const sayLine = q.say + '  ·  ' + d + ' paces';
    ctx.font = '16.5px Georgia';
    const saySize = ctx.measureText(sayLine).width > 500 ? 14 : 16.5;
    text(sayLine, 640, 94, saySize, '#d9ecf5', 'center');
    if (S.carrying) text('Satchel: ' + S.carrying, 640, 114, 14.5, '#ffe9a8', 'center', 'italic');
  } else {
    text('THE ATLAS IS TRUE AGAIN', 640, 44, 16, '#f4d79c', 'center', 'bold');
    text('Free roam — side parcels, relics and trade await', 640, 70, 18, '#ffffff', 'center');
  }
  if (S.sideTask) {
    const t = landmarkById(S.sideTask.to);
    text('Side parcel → ' + t.name + ' (' + S.sideTask.reward + ' coins)', 640, q ? 114 : 96, 15, '#9fd8c9', 'center');
  }

  panel(952, 16, 310, 52);
  text(clockText(), 1107, 42, 20, '#f6ecd2', 'center', 'bold');
  text(S.vehicle === 'cart' ? 'Pony cart' : S.vehicle === 'boat' ? 'Sailboat' : 'On foot', 1107, 62, 14.5, '#cfe0ea', 'center');
  drawMinimap(952, 78, 310, 232);
  drawCompass(1107, 342);

  if (S.prompt) {
    ctx.font = 'bold 19px Georgia';
    const wdt = ctx.measureText(S.prompt).width + 44;
    panel(W / 2 - wdt / 2, H - 92, wdt, 42, 0.88);
    text(S.prompt, W / 2, H - 64, 19, '#ffe9a8', 'center', 'bold');
  }
  ctx.fillStyle = 'rgba(10,20,32,0.55)'; rr(18, H - 44, 560, 32, 9); ctx.fill();
  text('WASD move · Shift sprint · E interact · F cart/boat · M Atlas · J journal · P pause · N ' +
       (audioMuted() ? 'unmute' : 'mute'), 32, H - 22, 14.5, '#d9ecf5');
  if (S.toast) {
    const a = clamp(1 - Math.max(0, S.toast.t - 3.4) / 0.8, 0, 1);
    ctx.globalAlpha = a;
    panel(340, H - 168, 600, S.toast.sub ? 62 : 44, 0.9);
    text(S.toast.msg, 640, H - 140, 20, '#ffffff', 'center', 'bold');
    if (S.toast.sub) text(S.toast.sub, 640, H - 116, 15.5, '#d9ecf5', 'center');
    ctx.globalAlpha = 1;
  }
}
function drawMinimap(x, y, w, h) {
  panel(x, y, w, h, 0.9);
  const pad = 12, mw = w - pad * 2, mh = h - pad * 2 - 22;
  ctx.save();
  rr(x + pad, y + pad, mw, mh, 8); ctx.clip();
  ctx.drawImage(world.canvas, x + pad, y + pad, mw, mh);
  if (S.routeTarget) {
    const pts = routePolyline();
    ctx.strokeStyle = 'rgba(255,205,90,0.95)'; ctx.lineWidth = 2.6; ctx.setLineDash([6, 5]);
    ctx.beginPath();
    pts.forEach(([px, py], i) => {
      const mx = x + pad + px / WORLD.w * mw, my = y + pad + py / WORLD.h * mh;
      ctx[i ? 'lineTo' : 'moveTo'](mx, my);
    });
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const mx = x + pad + lm.x / WORLD.w * mw, my = y + pad + lm.y / WORLD.h * mh;
    const isTarget = S.routeTarget === lm.id;
    ctx.fillStyle = isTarget ? '#ffd98a' : S.visited.has(lm.id) ? '#ffffff' : 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.arc(mx, my, isTarget ? 5.5 : 3.4, 0, 7); ctx.fill();
    if (isTarget) { ctx.strokeStyle = '#8a5f1e'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  for (const [vx, vy, glyph] of [[S.cart.x, S.cart.y, '▣'], [S.boat.x, S.boat.y, '⛵']]) {
    text(glyph, x + pad + vx / WORLD.w * mw, y + pad + vy / WORLD.h * mh + 5, 13, '#10202f', 'center', 'bold');
  }
  const px = x + pad + S.player.x / WORLD.w * mw, py = y + pad + S.player.y / WORLD.h * mh;
  const pulse = 1 + Math.sin(performance.now() / 280) * 0.25;
  ctx.fillStyle = '#e04e3c'; ctx.beginPath(); ctx.arc(px, py, 6 * pulse, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
  text('THE SALTWIND ATLAS · M', x + w / 2, y + h - 8, 13.5, '#f4d79c', 'center', 'bold');
}
function drawCompass(cx, cy) {
  panel(cx - 155, cy - 24, 310, 72, 0.85);
  const q = questTarget();
  const target = S.routeTarget ? landmarkById(S.routeTarget) : null;
  text('N', cx, cy - 6, 15, '#f4d79c', 'center', 'bold');
  text('W', cx - 128, cy + 6, 14, '#cfe0ea', 'center');
  text('E', cx + 128, cy + 6, 14, '#cfe0ea', 'center');
  text('S', cx, cy + 18, 14, '#cfe0ea', 'center');
  if (target) {
    const ang = Math.atan2(target.y - S.player.y, target.x - S.player.x);
    ctx.save(); ctx.translate(cx, cy - 2); ctx.rotate(ang);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.moveTo(52, 0); ctx.lineTo(34, -8); ctx.lineTo(38, 0); ctx.lineTo(34, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(target.name, cx, cy + 40, 14, '#ffe9a8', 'center', 'italic');
  }
}

// --- screens
function drawTitle() {
  const panX = 620 + Math.sin(S.titleT * 0.05) * 260;
  const panY = 2900 + Math.cos(S.titleT * 0.037) * 130;
  ctx.drawImage(world.canvas,
    (panX - 760) * PAINT_SCALE, (panY - 475) * PAINT_SCALE, 1520 * PAINT_SCALE, 950 * PAINT_SCALE,
    0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(10,22,38,0.42)');
  grad.addColorStop(0.55, 'rgba(10,22,38,0.18)');
  grad.addColorStop(1, 'rgba(10,22,38,0.78)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);

  text('✦  AN OPEN-WORLD COURIER ADVENTURE  ✦', 640, 74, 17, '#ffe9a8', 'center', 'bold');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 5;
  text('SALTWIND ATLAS', 640, 150, 88, '#fff6dd', 'center', 'bold');
  ctx.restore();
  text('Cross a painted coast on foot, by pony cart and by sail — deliver the parcels,', 640, 192, 21, '#f6ecd2', 'center', 'italic');
  text('light the beacon chain, and redraw the Atlas true.', 640, 220, 21, '#f6ecd2', 'center', 'italic');

  COURIERS.forEach((c, i) => {
    const x = 190 + i * 310, y = 258, w = 280, h = 238;
    const sel = i === S.courierIdx;
    panel(x, y, w, h, sel ? 0.94 : 0.78);
    if (sel) { ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3.5; rr(x, y, w, h, 14); ctx.stroke(); }
    drawPerson(x + w / 2, y + 92, { coat: c.coat, scarf: c.scarf, skin: c.skin, hair: c.hair,
      dir: 1, phase: S.titleT * 7 + i, moving: sel, satchel: true, scale: 1.5 });
    text(c.name, x + w / 2, y + 142, 23, sel ? '#ffe9a8' : '#f6ecd2', 'center', 'bold');
    wrapText(c.desc, x + 24, y + 168, w - 48, 21, 15.5, '#d9ecf5');
    text('Speed ' + '●'.repeat(Math.round(c.speed * 4)) + '   Stamina ' + '●'.repeat(Math.round(c.stamina * 3)) +
         '   Satchel ' + c.carry, x + w / 2, y + h - 16, 14, '#f4d79c', 'center');
    if (mouse.clicked && mouse.x > x && mouse.x < x + w && mouse.y > y && mouse.y < y + h) {
      if (S.courierIdx === i) startGame(false);
      else { S.courierIdx = i; sfx('click'); }
    }
  });
  text('← → choose your courier', 640, 528, 16, '#d9ecf5', 'center');

  const d = difficulty();
  panel(390, 546, 500, 58, 0.88);
  text('↑ ↓  ' + d.name + ' — ' + d.desc, 640, 582, 19, '#f6ecd2', 'center', 'bold');
  const startHover = mouse.x > 490 && mouse.x < 790 && mouse.y > 620 && mouse.y < 684;
  ctx.fillStyle = startHover ? '#c9553e' : '#b5443c';
  rr(490, 620, 300, 64, 16); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2.5; ctx.stroke();
  text('▶  BEGIN THE ROAD', 640, 661, 25, '#fff6dd', 'center', 'bold');
  if (mouse.clicked && startHover) startGame(false);
  text('Enter — begin' + (hasSave() ? '   ·   C — continue your saved road' : '') +
       '   ·   H — how to play   ·   N — sound ' + (audioMuted() ? 'off' : 'on'), 640, 722, 17, '#d9ecf5', 'center');
  text('“' + PROVERBS[Math.floor(S.titleT / 6) % PROVERBS.length] + '”', 640, 758, 17, '#ffe9a8', 'center', 'italic');
}
function drawHowto() {
  drawWorld();
  ctx.fillStyle = 'rgba(8,16,28,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(240, 60, 800, 680, 0.96);
  text('HOW TO PLAY', 640, 122, 40, '#ffe9a8', 'center', 'bold');
  const lines = [
    ['The road', 'You are a guild courier. The Saltwind Atlas is out of date and the beacon chain has gone dark. Walk the coast true: eight chapters of parcels, from Port Saffron to the White Ridge and home again.'],
    ['Move', 'WASD / arrows to walk. Shift to sprint (stamina). Roads are fast, marsh and snow are slow, and energy drains as you travel — rest at inns (R).'],
    ['Vehicles', 'F beside the pony cart to drive it (fast on roads), F beside the sailboat to sail sea, lake and rivers. F again to step down. They wait where you leave them.'],
    ['People & tasks', 'E talks, delivers and lights beacons. Notice boards (B) offer side parcels. Markets (G) buy and sell goods — buy where a thing is made, sell it far away.'],
    ['Explore', 'M opens the full Atlas with your gold route thread. J is your journal. Twelve relics and forty lost Atlas pages hide across six biomes.'],
    ['Day & weather', 'Time passes; beacons shine at night, fireflies light the forest, aurora pours over the snow. Rain, mist and snowfall change how the road feels.'],
  ];
  let y = 168;
  for (const [head, body] of lines) {
    text(head, 300, y, 21, '#f4d79c', 'left', 'bold');
    y = wrapText(body, 470, y, 510, 24, 17.5, '#f6ecd2') + 18;
  }
  text('Esc / Enter — back', 640, 712, 18, '#d9ecf5', 'center');
}
function drawMap() {
  ctx.fillStyle = '#10202f'; ctx.fillRect(0, 0, W, H);
  panel(30, 24, 1220, 752, 0.96);
  text('THE SALTWIND ATLAS', 640, 74, 38, '#ffe9a8', 'center', 'bold');
  text('gold thread = your route · ◆ = objective · white dots = discovered', 640, 102, 16, '#cfe0ea', 'center', 'italic');
  const mx = 70, my = 118, mw = 880, mh = 660;
  ctx.save(); rr(mx, my, mw, mh, 12); ctx.clip();
  ctx.drawImage(world.canvas, mx, my, mw, mh);
  ctx.strokeStyle = 'rgba(90,64,32,0.55)'; ctx.lineWidth = 2;
  for (const road of ROADS) {
    const pts = roadPoints(road);
    ctx.beginPath();
    pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](mx + px / WORLD.w * mw, my + py / WORLD.h * mh));
    ctx.stroke();
  }
  if (S.routeTarget) {
    const pts = routePolyline();
    ctx.strokeStyle = '#ffcf5a'; ctx.lineWidth = 4.5; ctx.setLineDash([12, 9]); ctx.lineCap = 'round';
    ctx.beginPath();
    pts.forEach(([px, py], i) => ctx[i ? 'lineTo' : 'moveTo'](mx + px / WORLD.w * mw, my + py / WORLD.h * mh));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (const lm of LANDMARKS) {
    const x = mx + lm.x / WORLD.w * mw, y = my + lm.y / WORLD.h * mh;
    const isTarget = S.routeTarget === lm.id;
    ctx.fillStyle = isTarget ? '#ffd98a' : S.visited.has(lm.id) ? '#ffffff' : 'rgba(255,255,255,0.4)';
    ctx.beginPath(); ctx.arc(x, y, isTarget ? 8 : 5, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(16,32,47,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    if (S.visited.has(lm.id) || isTarget) {
      ctx.font = (isTarget ? 'bold ' : '') + '16px Georgia';
      const wdt = ctx.measureText(lm.name).width;
      ctx.fillStyle = 'rgba(246,236,210,0.92)';
      rr(x - wdt / 2 - 7, y - 34, wdt + 14, 23, 7); ctx.fill();
      text(lm.name, x, y - 17, 16, '#243447', 'center', isTarget ? 'bold' : '');
    }
  }
  for (const relic of RELICS) {
    if (S.relicsFound.has(relic.id)) continue;
    const x = mx + relic.x / WORLD.w * mw, y = my + relic.y / WORLD.h * mh;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(performance.now() / 500);
    text('✦', x, y + 6, 17, '#ffe9a8', 'center', 'bold');
    ctx.globalAlpha = 1;
  }
  const px = mx + S.player.x / WORLD.w * mw, py = my + S.player.y / WORLD.h * mh;
  ctx.fillStyle = '#e04e3c'; ctx.beginPath(); ctx.arc(px, py, 9, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
  text(courier().name.split(' ')[0], px, py - 16, 16, '#ffffff', 'center', 'bold');
  ctx.restore();
  ctx.strokeStyle = 'rgba(244,215,156,0.6)'; ctx.lineWidth = 2; rr(mx, my, mw, mh, 12); ctx.stroke();
  const lx = 982;
  text('LEGEND', lx, 150, 21, '#f4d79c', 'left', 'bold');
  const legend = [
    ['◆', 'Current objective'], ['●', 'Discovered place'], ['○', 'Not yet visited'],
    ['✦', 'A lost relic glints'], ['▣', 'Your pony cart'], ['⛵', 'Your sailboat'],
    ['🔥', 'Lit beacon: ' + S.beaconsLit.size + ' of 2'],
  ];
  legend.forEach(([g, label], i) => {
    text(g, lx + 4, 188 + i * 34, 19, '#ffe9a8', 'left', 'bold');
    text(label, lx + 40, 188 + i * 34, 16.5, '#f6ecd2');
  });
  const q = questTarget();
  text('CURRENT TASK', lx, 452, 19, '#f4d79c', 'left', 'bold');
  if (q) wrapText(q.say, lx, 482, 228, 24, 16.5, '#f6ecd2');
  else wrapText('The Atlas is true. Roam free: side parcels, relics, trade.', lx, 482, 228, 24, 16.5, '#f6ecd2');
  text('REGIONS', lx, 586, 19, '#f4d79c', 'left', 'bold');
  REGIONS.slice(0, 6).forEach((r, i) => text('· ' + r.name, lx + 4, 614 + i * 24, 15, '#cfe0ea'));
  text('M / Esc — close the Atlas', 640, 762, 17, '#d9ecf5', 'center');
}
function drawJournal() {
  drawWorld();
  ctx.fillStyle = 'rgba(8,16,28,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(190, 46, 900, 708, 0.97);
  text('COURIER’S JOURNAL', 640, 104, 36, '#ffe9a8', 'center', 'bold');
  text('Discovered ' + S.visited.size + ' of ' + LANDMARKS.length + ' places · relics ' +
       S.relicsFound.size + '/12 · pages ' + S.pagesFound.size + '/40 · beacons lit ' + S.beaconsLit.size + '/2',
       640, 134, 16.5, '#cfe0ea', 'center');
  let y = 176;
  for (const lm of LANDMARKS) {
    if (y > 690) break;
    const seen = S.visited.has(lm.id);
    text(seen ? '◆ ' + lm.name : '◇  — undiscovered —', 250, y, 18, seen ? '#f4d79c' : 'rgba(207,224,234,0.5)', 'left', 'bold');
    if (seen) y = wrapText(JOURNAL[lm.id], 250, y + 24, 780, 21, 15.5, '#e9e2cc') + 12;
    else y += 30;
  }
  text('J / Esc — close the journal', 640, 736, 17, '#d9ecf5', 'center');
}
function drawDialogue() {
  drawWorld(); drawHUD();
  const d = S.dialogue; if (!d) return;
  ctx.fillStyle = 'rgba(8,16,28,0.35)'; ctx.fillRect(0, 0, W, H);
  panel(170, 452, 940, 292, 0.97);
  const npc = NPCS.find(n => n.name === d.who);
  ctx.fillStyle = 'rgba(244,215,156,0.16)';
  ctx.beginPath(); ctx.arc(268, 562, 62, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(244,215,156,0.6)'; ctx.lineWidth = 2.5; ctx.stroke();
  if (npc) drawPerson(268, 588, { coat: npc.coat, scarf: npc.hat, skin: '#e0aa80', hair: '#3a2a20',
    hat: npc.hat, dir: 1, phase: 0, moving: false, scale: 1.55 });
  else drawPerson(268, 588, { coat: courier().coat, scarf: courier().scarf, skin: courier().skin,
    hair: courier().hair, dir: 1, phase: 0, moving: false, satchel: true, scale: 1.55 });
  text(d.who, 360, 508, 27, '#ffe9a8', 'left', 'bold');
  text(d.heading, 360, 536, 16.5, '#9fd8c9', 'left', 'italic');
  wrapText(d.text, 360, 574, 700, 27, 19.5, '#f6ecd2');
  const blink = Math.sin(performance.now() / 320) > -0.2;
  if (blink) text('E / Enter — continue ▸', 1060, 716, 17, '#f4d79c', 'right', 'bold');
}
function drawMarket() {
  drawWorld();
  ctx.fillStyle = 'rgba(8,16,28,0.58)'; ctx.fillRect(0, 0, W, H);
  const place = landmarkById(S.marketPlace);
  panel(240, 66, 800, 668, 0.97);
  text('MARKET — ' + place.name.toUpperCase(), 640, 124, 34, '#ffe9a8', 'center', 'bold');
  const dressing = TOWN_DRESSING[place.id];
  text((dressing ? dressing.cry + '   ' : '') + 'Your coins: ' + S.coins +
       ' · satchel ' + carryUsed() + '/' + courier().carry, 640, 154, 16.5, '#cfe0ea', 'center', 'italic');
  text('GOOD', 300, 196, 15, '#f4d79c', 'left', 'bold');
  text('MADE AT', 540, 196, 15, '#f4d79c', 'left', 'bold');
  text('BUY', 760, 196, 15, '#f4d79c', 'center', 'bold');
  text('SELL', 850, 196, 15, '#f4d79c', 'center', 'bold');
  text('HELD', 950, 196, 15, '#f4d79c', 'center', 'bold');
  GOODS.forEach((good, i) => {
    const y = 214 + i * 52;
    const sel = i === S.marketSel;
    if (sel) { ctx.fillStyle = 'rgba(244,215,156,0.16)'; rr(282, y - 30, 716, 46, 10); ctx.fill();
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 2; ctx.stroke(); }
    const { buy, sell } = priceOf(good, S.marketPlace);
    const bonus = courier().priceBonus || 0;
    text((sel ? '▸ ' : '') + good.name, 300, y, 20, sel ? '#ffe9a8' : '#f6ecd2', 'left', sel ? 'bold' : '');
    text(landmarkById(good.home).name, 540, y, 16, '#cfe0ea');
    text(String(Math.max(1, Math.round(buy * (1 - bonus)))), 760, y, 20, '#9fd8c9', 'center', 'bold');
    text(String(Math.round(sell * (1 + bonus))), 850, y, 20, '#f2c94e', 'center', 'bold');
    text(String(S.inventory[good.id] || 0), 950, y, 20, '#ffffff', 'center', 'bold');
    if (mouse.clicked && mouse.x > 282 && mouse.x < 998 && mouse.y > y - 30 && mouse.y < y + 16) S.marketSel = i;
  });
  text('↑ ↓ choose · B buy · V sell · G / Esc leave the market', 640, 676, 18, '#d9ecf5', 'center');
  text('Buy where a thing is made; sell it far away. Prices wobble by the day.', 640, 704, 15.5, '#9fb6c8', 'center', 'italic');
}
function drawPause() {
  drawWorld();
  ctx.fillStyle = 'rgba(8,16,28,0.62)'; ctx.fillRect(0, 0, W, H);
  panel(390, 150, 500, 500, 0.97);
  text('PAUSED', 640, 224, 44, '#ffe9a8', 'center', 'bold');
  text('The road waits, politely.', 640, 258, 18, '#cfe0ea', 'center', 'italic');
  const rows = [
    ['Courier', courier().name], ['Difficulty', difficulty().name],
    ['Chapter', questTarget() ? (S.questIdx + 1) + ' of 8 — ' + questTarget().title : 'Complete'],
    ['Coins', String(S.coins)], ['Relics', S.relicsFound.size + ' / 12'],
    ['Atlas pages', S.pagesFound.size + ' / 40'], ['Places discovered', S.visited.size + ' / ' + LANDMARKS.length],
    ['Distance walked', Math.round(S.stats.distance / 10) + ' paces'],
    ['Deliveries', String(S.stats.deliveries)],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 470, 306 + i * 34, 18, '#9fb6c8');
    text(v, 810, 306 + i * 34, 18, '#f6ecd2', 'right', 'bold');
  });
  text('P / Esc — resume · H — how to play · Q — save & title', 640, 626, 17, '#d9ecf5', 'center');
}
function drawWin() {
  S.hour = 22.4;
  ctx.drawImage(world.canvas,
    (3320 - 760) * PAINT_SCALE, (700 - 475) * PAINT_SCALE, 1520 * PAINT_SCALE, 950 * PAINT_SCALE,
    0, 0, W, H);
  ctx.fillStyle = 'rgba(8,14,36,0.45)'; ctx.fillRect(0, 0, W, H);
  drawSkyOverlay();
  panel(290, 96, 700, 608, 0.94);
  text('✦  THE ATLAS, REDRAWN  ✦', 640, 168, 20, '#f4d79c', 'center', 'bold');
  text('The Coast Knows', 640, 226, 52, '#fff6dd', 'center', 'bold');
  text('the Way Home', 640, 282, 52, '#fff6dd', 'center', 'bold');
  wrapText('Every road walked true, every parcel delivered, both beacons burning. ' +
    'Guildmaster Odile has already framed your Atlas — and, she insists, your portrait beside it.',
    400, 330, 480, 27, 18.5, '#e9e2cc');
  const mins = Math.max(1, Math.round((performance.now() - S.stats.startTime) / 60000));
  const rows = [
    ['Courier', courier().name + ' · ' + difficulty().name],
    ['Days on the road', String(S.day)],
    ['Distance travelled', Math.round(S.stats.distance / 10) + ' paces'],
    ['Deliveries made', String(S.stats.deliveries)],
    ['Coins earned', String(S.stats.coinsEarned)],
    ['Relics recovered', S.relicsFound.size + ' / 12'],
    ['Atlas pages found', S.pagesFound.size + ' / 40'],
    ['Places discovered', S.visited.size + ' / ' + LANDMARKS.length],
    ['Time at the easel', mins + ' minutes'],
  ];
  rows.forEach(([k, v], i) => {
    text(k, 450, 428 + i * 30, 17.5, '#9fb6c8');
    text(v, 830, 428 + i * 30, 17.5, '#ffe9a8', 'right', 'bold');
  });
  text('Enter — keep roaming the coast (relics, trade and side parcels remain)', 640, 676, 16.5, '#d9ecf5', 'center');
}

// --- shot & test modes
function setupShot(name) {
  S.courierIdx = 0; S.diffIdx = 1; S.coins = 128; S.energy = 86; S.stamina = 92;
  S.visited = new Set(['port-saffron', 'millbrook', 'pinehollow', 'kestrel-post']);
  if (name === 'title') { S.screen = 'title'; S.titleT = 3.2; return; }
  if (name === 'world') {
    S.screen = 'play'; S.hour = 10.4; S.weather = WEATHERS[1];
    S.player.x = 1330; S.player.y = 2920; S.player.dir = 1; S.player.moving = true; S.player.walkPhase = 2.2;
    S.cart.x = 1215; S.cart.y = 2965;
    S.questIdx = 1; S.carrying = 'Bram’s flour sack';
    S.relicsFound = new Set(['r1', 'r3']); S.pagesFound = new Set(['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7']);
    S.cam.x = S.player.x; S.cam.y = S.player.y;
    S.prompt = 'E — Talk to Miller Bram   ·   R — Rest   ·   G — Market   ·   B — Notice board';
    refreshRoute();
    return;
  }
  if (name === 'map') {
    S.screen = 'map'; S.hour = 10.4;
    S.player.x = 1330; S.player.y = 2920; S.questIdx = 1; S.carrying = 'Bram’s flour sack';
    S.visited = new Set(['port-saffron', 'millbrook', 'pinehollow', 'kestrel-post', 'reedmere-stilt']);
    S.beaconsLit = new Set(['saffron-light']);
    S.relicsFound = new Set(['r1', 'r3']);
    refreshRoute();
    return;
  }
  if (name === 'quest') {
    S.screen = 'play'; S.hour = 18.6; S.weather = WEATHERS[0];
    const lm = landmarkById('pinehollow');
    S.player.x = lm.x + 40; S.player.y = lm.y + 90; S.player.dir = -1;
    S.cam.x = S.player.x; S.cam.y = S.player.y;
    S.questIdx = 4; S.carrying = 'A flask of orange lamp oil';
    S.beaconsLit = new Set();
    refreshRoute();
    showDialogue('Postmaster Ilya', QUESTS[4].chapter + ' — ' + QUESTS[4].title, QUESTS[4].intro);
    return;
  }
  S.screen = 'title';
}
function runTest() {
  const results = [];
  const check = (name, cond) => results.push({ name, pass: !!cond });
  try {
    S.courierIdx = 1; S.diffIdx = 1;
    startGame(false);
    check('game starts in dialogue', S.screen === 'dialogue');
    advanceDialogue();
    check('dialogue advances to play', S.screen === 'play');
    const x0 = S.player.x;
    keys.add('d');
    for (let i = 0; i < 120; i++) update(1 / 60);
    keys.delete('d');
    check('player walks east', S.player.x > x0 + 80);
    check('distance stat grows', S.stats.distance > 80);
    const route = computeRoute('port-saffron', 'white-ridge');
    check('route port->ridge has waypoints', route.length >= 3 && route[route.length - 1] === 'white-ridge');
    const mill = landmarkById('millbrook');
    S.player.x = mill.x; S.player.y = mill.y;
    check('at quest target', atQuestTarget());
    const coins0 = S.coins;
    interact();
    check('quest 1 completes', S.questIdx === 1);
    check('quest reward paid', S.coins > coins0);
    check('carrying next item', S.carrying === QUESTS[1].item);
    advanceDialogue();
    S.cart.x = S.player.x + 40; S.cart.y = S.player.y;
    toggleVehicle();
    check('enter cart', S.vehicle === 'cart');
    const cx0 = S.player.x;
    keys.add('d');
    for (let i = 0; i < 90; i++) update(1 / 60);
    keys.delete('d');
    check('cart drives', S.player.x > cx0 + 120 && Math.abs(S.cart.x - S.player.x) < 1);
    toggleVehicle();
    check('leave cart', S.vehicle === null);
    S.player.x = S.boat.x + 60; S.player.y = S.boat.y;
    toggleVehicle();
    check('board boat', S.vehicle === 'boat');
    const bx0 = S.player.x;
    keys.add('a');
    for (let i = 0; i < 90; i++) update(1 / 60);
    keys.delete('a');
    check('boat sails on water', S.player.x < bx0 - 60);
    toggleVehicle();
    S.player.x = mill.x; S.player.y = mill.y + 80;
    openMarket();
    check('market opens', S.screen === 'market');
    S.marketSel = GOODS.findIndex(g => g.id === 'flour');
    const c0 = S.coins;
    trade('buy');
    check('buy good', (S.inventory.flour || 0) === 1 && S.coins < c0);
    trade('sell');
    check('sell good', (S.inventory.flour || 0) === 0);
    S.screen = 'play';
    noticeBoard();
    check('side task issued', !!S.sideTask);
    advanceDialogue();
    const dest = landmarkById(S.sideTask.to);
    S.player.x = dest.x; S.player.y = dest.y;
    const c1 = S.coins;
    interact();
    check('side task delivered', S.sideTask === null && S.coins > c1);
    const relic = RELICS[0];
    S.player.x = relic.x; S.player.y = relic.y;
    update(1 / 60);
    check('relic collected', S.relicsFound.has(relic.id));
    if (S.screen === 'dialogue') advanceDialogue();
    S.questIdx = 4;
    const light = landmarkById('saffron-light');
    S.player.x = light.x; S.player.y = light.y + 40;
    interact();
    check('beacon lit', S.beaconsLit.has('saffron-light') && S.questIdx === 5);
    advanceDialogue();
    refreshRoute();
    handleKey('m'); check('map opens', S.screen === 'map');
    handleKey('m'); check('map closes', S.screen === 'play');
    handleKey('j'); check('journal opens', S.screen === 'journal');
    handleKey('escape'); check('journal closes', S.screen === 'play');
    S.hour = 23; check('night darkness', darkness() > 0.5);
    S.hour = 12; check('noon light', darkness() === 0);
    S.player.x = 420; S.player.y = 3200; S.vehicle = null;
    keys.add('a');
    for (let i = 0; i < 240; i++) update(1 / 60);
    keys.delete('a');
    check('sea blocks walking', !isWater(S.player.x, S.player.y) || isOnRoad(S.player.x, S.player.y));
    S.coins = 777; saveGame();
    S.coins = 0;
    check('save/load round-trip', loadGame() && S.coins === 777);
    S.questIdx = 7; S.screen = 'play';
    const port = landmarkById('port-saffron');
    S.player.x = port.x; S.player.y = port.y;
    interact();
    check('final quest completes', S.questIdx === 8 && S.won);
    advanceDialogue();
    check('win screen shows', S.screen === 'win');
  } catch (err) {
    results.push({ name: 'exception: ' + err.message, pass: false });
  }
  const passed = results.filter(r => r.pass).length;
  const summary = 'SALTWIND TEST ' + passed + '/' + results.length + (passed === results.length ? ' PASS' : ' FAIL');
  window.__test = { summary, results };
  document.title = summary;
  document.body.dataset.test = summary + ' :: ' +
    results.map(r => (r.pass ? 'ok ' : 'FAIL ') + r.name).join(' | ');
  announce(document.body.dataset.test);
  console.log(summary);
  for (const r of results) console.log((r.pass ? 'ok' : 'FAIL') + ' - ' + r.name);
  S.screen = 'play'; S.hour = 10.4;
  const mill = landmarkById('millbrook');
  S.player.x = mill.x - 160; S.player.y = mill.y + 90;
  S.cam.x = S.player.x; S.cam.y = S.player.y;
  S.toast = { msg: summary, sub: results.filter(r => !r.pass).map(r => r.name).join(', ') || 'all systems go', t: 0 };
}

// --- main loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  switch (S.screen) {
    case 'title': drawTitle(); break;
    case 'howto': drawHowto(); break;
    case 'map': drawMap(); break;
    case 'journal': drawJournal(); break;
    case 'dialogue': drawDialogue(); break;
    case 'market': drawMarket(); break;
    case 'pause': drawPause(); break;
    case 'win': drawWin(); break;
    default: drawWorld(); drawHUD();
  }
  mouse.clicked = false;
  requestAnimationFrame(frame);
}
if (SHOT) setupShot(SHOT);
else if (TEST) runTest();
else { S.screen = 'title'; }
refreshRoute();
announce('Saltwind Atlas — an open-world courier adventure. Press Enter to begin.');
requestAnimationFrame(frame);
