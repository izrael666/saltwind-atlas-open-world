// Saltwind Atlas — world.js
// Paints the whole continent once onto a half-scale offscreen canvas (2400x1800 for a
// 4800x3600 world) with layered, hand-tuned canvas brushwork: sea with wave flecks, a
// smoothed coastline with beaches, biome blobs blended and speckled, field patchwork,
// dune arcs, thousands of pines, rivers, a road network with wheel ruts, bridges, and a
// little painted cluster for every town. The game then blits the visible window each
// frame, so the world can be rich without costing frame time. Collision data (trees,
// houses, water) is exported alongside the painting.

import { WORLD, COAST, RIVERS, LAKE, REGIONS, LANDMARKS, ROADS, SIGNPOSTS, RELICS,
         makeRng, hash2, clamp, dist, landmarkById } from './data.js';

export const PAINT_SCALE = 0.5;

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}
export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = clamp(t, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}
export function roadPoints(road) {
  const a = landmarkById(road.a), b = landmarkById(road.b);
  return [[a.x, a.y], ...road.via, [b.x, b.y]];
}
function smoothPath(ctx, pts, close) {
  const n = pts.length;
  ctx.beginPath();
  if (close) {
    let mx = (pts[0][0] + pts[n - 1][0]) / 2, my = (pts[0][1] + pts[n - 1][1]) / 2;
    ctx.moveTo(mx, my);
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    }
    ctx.closePath();
  } else {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    ctx.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
}

export const HARBOUR_BAY = { x: 600, y: 3340, rx: 400, ry: 190 };
export function isWater(x, y) {
  const bx = (x - HARBOUR_BAY.x) / HARBOUR_BAY.rx, by = (y - HARBOUR_BAY.y) / HARBOUR_BAY.ry;
  if (bx * bx + by * by < 1 && y > 3180) return true;
  if (!pointInPolygon(x, y, COAST)) return true;
  const ex = (x - LAKE.x) / LAKE.rx, ey = (y - LAKE.y) / LAKE.ry;
  if (ex * ex + ey * ey < 1) return true;
  for (const river of RIVERS) {
    for (let i = 0; i < river.pts.length - 1; i++) {
      const [ax, ay] = river.pts[i], [bx, by] = river.pts[i + 1];
      if (distToSegment(x, y, ax, ay, bx, by) < 26) return true;
    }
  }
  return false;
}
export function isOnRoad(x, y) {
  for (const road of ROADS) {
    const pts = roadPoints(road);
    for (let i = 0; i < pts.length - 1; i++) {
      if (distToSegment(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < 34) return true;
    }
  }
  return false;
}
export function isBridge(x, y) { return isOnRoad(x, y); }

export function buildWorld(seed) {
  const rng = makeRng(seed * 7919 + 13);
  const W = WORLD.w * PAINT_SCALE, H = WORLD.h * PAINT_SCALE;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  c.scale(PAINT_SCALE, PAINT_SCALE);
  const colliders = [];
  const trees = [];


  const sea = c.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  sea.addColorStop(0, '#2e6b8f'); sea.addColorStop(0.5, '#35799e'); sea.addColorStop(1, '#275e80');
  c.fillStyle = sea; c.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 260; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h, r = 90 + rng() * 260;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rng() < 0.5 ? 'rgba(20,70,100,0.20)' : 'rgba(120,190,215,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(220,242,250,0.35)'; c.lineWidth = 3; c.lineCap = 'round';
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (pointInPolygon(x, y, COAST)) continue;
    const w = 14 + rng() * 30;
    c.beginPath(); c.moveTo(x - w / 2, y);
    c.quadraticCurveTo(x, y - 5 - rng() * 5, x + w / 2, y); c.stroke();
  }
  for (const [ix, iy, ir] of [[240, 3350, 90], [4550, 3350, 120], [4650, 500, 80], [200, 700, 70], [2500, 3550, 100]]) {
    c.fillStyle = '#e8d29a'; c.beginPath(); c.ellipse(ix, iy, ir, ir * 0.55, 0.3, 0, 7); c.fill();
    c.fillStyle = '#5a8a4f'; c.beginPath(); c.ellipse(ix, iy - 8, ir * 0.6, ir * 0.34, 0.3, 0, 7); c.fill();
    drawPalm(c, ix - 10, iy - 6, 1.1, rng); drawPalm(c, ix + 26, iy + 4, 0.85, rng);
  }


  smoothPath(c, COAST, true);
  c.fillStyle = '#ecd9a4'; c.fill();
  c.save();
  smoothPath(c, COAST, true); c.clip();
  c.fillStyle = '#9db36a'; c.fillRect(0, 0, WORLD.w, WORLD.h);
  for (const region of REGIONS) {
    for (let k = 0; k < 46; k++) {
      const ang = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * region.r;
      const x = region.x + Math.cos(ang) * rr, y = region.y + Math.sin(ang) * rr * 0.82;
      const r = 130 + rng() * 300;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      const col = region.ground[(rng() * region.ground.length) | 0];
      g.addColorStop(0, col + 'dd'); g.addColorStop(1, col + '00');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    }
  }
  for (let i = 0; i < 15000; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (!pointInPolygon(x, y, COAST)) continue;
    const region = nearestRegion(x, y);
    c.fillStyle = region.ground[(rng() * region.ground.length) | 0];
    c.globalAlpha = 0.25 + rng() * 0.4;
    c.beginPath(); c.ellipse(x, y, 4 + rng() * 15, 3 + rng() * 8, rng() * 3, 0, 7); c.fill();
  }
  c.globalAlpha = 1;

  paintFarmland(c, rng);
  paintDunes(c, rng);
  paintMarsh(c, rng);
  paintHighland(c, rng);
  paintSnow(c, rng);
  paintCanyon(c, rng);


  paintWater(c, rng);


  for (const road of ROADS) {
    const pts = roadPoints(road);
    c.lineCap = 'round'; c.lineJoin = 'round';
    smoothPath(c, pts, false); c.strokeStyle = 'rgba(122,96,58,0.55)'; c.lineWidth = 52; c.stroke();
    smoothPath(c, pts, false); c.strokeStyle = '#e3cd9c'; c.lineWidth = 42; c.stroke();
    smoothPath(c, pts, false); c.strokeStyle = '#ecd9ab'; c.lineWidth = 30; c.stroke();
    c.setLineDash([26, 34]);
    smoothPath(c, pts, false); c.strokeStyle = 'rgba(160,128,78,0.5)'; c.lineWidth = 4; c.stroke();
    c.setLineDash([]);
  }
  paintBridges(c);


  scatterNature(c, rng, colliders, trees);


  for (const lm of LANDMARKS) paintLandmark(c, lm, rng, colliders);

  for (const s of SIGNPOSTS) drawSignpost(c, s.x, s.y);
  for (const r of RELICS) {
    c.fillStyle = 'rgba(90,80,60,0.35)';
    c.beginPath(); c.ellipse(r.x, r.y + 8, 30, 12, 0, 0, 7); c.fill();
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      c.fillStyle = '#8d8574';
      c.beginPath(); c.ellipse(r.x + Math.cos(a) * 30, r.y + Math.sin(a) * 13, 7, 5, a, 0, 7); c.fill();
    }
  }
  c.restore();

  smoothPath(c, COAST, true);
  c.strokeStyle = 'rgba(255,250,235,0.75)'; c.lineWidth = 7; c.stroke();
  smoothPath(c, COAST, true);
  c.strokeStyle = 'rgba(70,90,80,0.35)'; c.lineWidth = 3; c.stroke();

  return { canvas, colliders, trees };
}

function nearestRegion(x, y) {
  let best = REGIONS[0], bd = 1e18;
  for (const r of REGIONS) { const d = dist(x, y, r.x, r.y) / r.r; if (d < bd) { bd = d; best = r; } }
  return best;
}

// --- biome painters
function paintFarmland(c, rng) {
  const crops = ['#d9b95e', '#c9a94e', '#a8b45e', '#8fae54', '#e0c06a', '#b58a4a'];
  for (let i = 0; i < 90; i++) {
    const x = 850 + rng() * 1450, y = 2350 + rng() * 1000;
    if (isWater(x, y) || isOnRoad(x, y)) continue;
    const w = 120 + rng() * 220, h = 80 + rng() * 150, rot = (rng() - 0.5) * 0.5;
    c.save(); c.translate(x, y); c.rotate(rot);
    c.fillStyle = crops[(rng() * crops.length) | 0];
    c.globalAlpha = 0.75; c.fillRect(-w / 2, -h / 2, w, h); c.globalAlpha = 1;
    c.strokeStyle = 'rgba(90,80,40,0.35)'; c.lineWidth = 2;
    for (let ry = -h / 2 + 8; ry < h / 2; ry += 13) {
      c.beginPath(); c.moveTo(-w / 2 + 4, ry); c.lineTo(w / 2 - 4, ry); c.stroke();
    }
    c.strokeStyle = 'rgba(70,95,45,0.8)'; c.lineWidth = 5; c.strokeRect(-w / 2, -h / 2, w, h);
    c.restore();
  }
  for (let i = 0; i < 40; i++) {
    const x = 900 + rng() * 1300, y = 2400 + rng() * 900;
    if (isWater(x, y)) continue;
    c.fillStyle = 'rgba(0,0,0,0.15)'; c.beginPath(); c.ellipse(x + 6, y + 10, 26, 9, 0, 0, 7); c.fill();
    c.fillStyle = '#e6c976'; c.beginPath(); c.moveTo(x - 24, y + 12); c.quadraticCurveTo(x, y - 34, x + 24, y + 12); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(160,125,55,0.6)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(x - 14, y + 6); c.quadraticCurveTo(x, y - 20, x + 14, y + 6); c.stroke();
  }
}
function paintDunes(c, rng) {
  for (let i = 0; i < 130; i++) {
    const x = 2850 + rng() * 1600, y = 2100 + rng() * 1250;
    if (isWater(x, y)) continue;
    const w = 130 + rng() * 320;
    c.strokeStyle = 'rgba(190,145,80,0.55)'; c.lineWidth = 5 + rng() * 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - w / 2, y);
    c.quadraticCurveTo(x, y - 26 - rng() * 30, x + w / 2, y); c.stroke();
    c.strokeStyle = 'rgba(250,230,180,0.7)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(x - w / 2, y - 7);
    c.quadraticCurveTo(x, y - 33 - rng() * 30, x + w / 2, y - 7); c.stroke();
  }
  for (let i = 0; i < 70; i++) {
    const x = 2950 + rng() * 1450, y = 2200 + rng() * 1100;
    if (isWater(x, y) || isOnRoad(x, y)) continue;
    c.strokeStyle = '#5a7d4a'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 30 - rng() * 22); c.stroke();
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(x, y - 18); c.quadraticCurveTo(x - 16, y - 20, x - 15, y - 34); c.stroke();
    c.beginPath(); c.moveTo(x, y - 24); c.quadraticCurveTo(x + 16, y - 26, x + 15, y - 40); c.stroke();
  }
}
function paintMarsh(c, rng) {
  for (let i = 0; i < 80; i++) {
    const x = 1950 + rng() * 1250, y = 2600 + rng() * 800;
    if (isOnRoad(x, y)) continue;
    const rx = 50 + rng() * 150, ry = rx * (0.35 + rng() * 0.3);
    c.fillStyle = 'rgba(38,66,66,0.75)';
    c.beginPath(); c.ellipse(x, y, rx, ry, rng() * 3, 0, 7); c.fill();
    c.fillStyle = 'rgba(140,190,185,0.35)';
    c.beginPath(); c.ellipse(x - rx * 0.25, y - ry * 0.3, rx * 0.45, ry * 0.4, 0, 0, 7); c.fill();
    c.strokeStyle = '#6d8a5e'; c.lineWidth = 3; c.lineCap = 'round';
    for (let k = 0; k < 14; k++) {
      const a = rng() * Math.PI * 2;
      const rxp = x + Math.cos(a) * rx, ryp = y + Math.sin(a) * ry;
      c.beginPath(); c.moveTo(rxp, ryp); c.quadraticCurveTo(rxp + 3, ryp - 16, rxp + (rng() - 0.5) * 10, ryp - 26 - rng() * 14); c.stroke();
    }
  }
  for (let i = 0; i < 120; i++) {
    const x = 2000 + rng() * 1150, y = 2650 + rng() * 720;
    c.fillStyle = '#5f8a5a'; c.beginPath(); c.arc(x, y, 6 + rng() * 9, 0.4, 5.6); c.lineTo(x, y); c.fill();
    if (rng() < 0.25) { c.fillStyle = '#f2c9d8'; c.beginPath(); c.arc(x, y - 3, 4, 0, 7); c.fill(); }
  }
}
function paintHighland(c, rng) {
  for (let i = 0; i < 2600; i++) {
    const x = 650 + rng() * 1750, y = 280 + rng() * 950;
    if (isWater(x, y)) continue;
    c.fillStyle = ['#9a7fb8', '#b08fc4', '#7a6f9e', '#c4a8d4'][(rng() * 4) | 0];
    c.globalAlpha = 0.5 + rng() * 0.5;
    c.beginPath(); c.ellipse(x, y, 5 + rng() * 12, 4 + rng() * 7, rng() * 3, 0, 7); c.fill();
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 90; i++) {
    const x = 700 + rng() * 1700, y = 320 + rng() * 900;
    if (isWater(x, y) || isOnRoad(x, y)) continue;
    const r = 10 + rng() * 26;
    c.fillStyle = 'rgba(0,0,0,0.16)'; c.beginPath(); c.ellipse(x + 5, y + r * 0.5, r, r * 0.4, 0, 0, 7); c.fill();
    c.fillStyle = '#8d8a96'; c.beginPath();
    c.moveTo(x - r, y + r * 0.5); c.lineTo(x - r * 0.4, y - r * 0.7); c.lineTo(x + r * 0.5, y - r * 0.5);
    c.lineTo(x + r, y + r * 0.5); c.closePath(); c.fill();
    c.fillStyle = '#a8a5b2'; c.beginPath();
    c.moveTo(x - r * 0.4, y - r * 0.7); c.lineTo(x + r * 0.5, y - r * 0.5); c.lineTo(x + r * 0.1, y + r * 0.2);
    c.closePath(); c.fill();
  }
}
function paintSnow(c, rng) {
  const peaks = [[2750, 420, 190], [3100, 340, 230], [3450, 400, 210], [3800, 340, 180], [4100, 460, 150], [2950, 640, 140], [3650, 660, 150]];
  for (const [x, y, r] of peaks) {
    c.fillStyle = 'rgba(120,150,175,0.35)';
    c.beginPath(); c.ellipse(x + 14, y + r * 0.55, r * 1.05, r * 0.4, 0, 0, 7); c.fill();
    c.fillStyle = '#dfe9f2';
    c.beginPath(); c.moveTo(x - r, y + r * 0.6); c.lineTo(x, y - r); c.lineTo(x + r, y + r * 0.6); c.closePath(); c.fill();
    c.fillStyle = '#b9cddd';
    c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y + r * 0.6); c.lineTo(x + r * 0.15, y + r * 0.6); c.closePath(); c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath(); c.moveTo(x - r * 0.28, y - r * 0.55); c.lineTo(x, y - r); c.lineTo(x + r * 0.28, y - r * 0.55);
    c.lineTo(x + r * 0.1, y - r * 0.42); c.lineTo(x - r * 0.08, y - r * 0.5); c.closePath(); c.fill();
  }
  for (let i = 0; i < 700; i++) {
    const x = 2450 + rng() * 2000, y = 240 + rng() * 950;
    if (isWater(x, y)) continue;
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.fillRect(x, y, 3, 3);
  }
}
function paintCanyon(c, rng) {
  for (let i = 0; i < 90; i++) {
    const x = 3300 + rng() * 1250, y = 1050 + rng() * 1150;
    if (isWater(x, y) || isOnRoad(x, y)) continue;
    const w = 90 + rng() * 240;
    const cols = ['rgba(150,80,45,0.5)', 'rgba(190,110,65,0.5)', 'rgba(120,60,35,0.45)'];
    for (let k = 0; k < 3; k++) {
      c.strokeStyle = cols[k]; c.lineWidth = 6 - k * 1.5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - w / 2, y + k * 12);
      c.quadraticCurveTo(x, y - 20 - rng() * 24 + k * 12, x + w / 2, y + k * 12); c.stroke();
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = 3350 + rng() * 1150, y = 1100 + rng() * 1050;
    if (isWater(x, y)) continue;
    c.fillStyle = ['#a55c36', '#c47a4e', '#8a4c2c'][(rng() * 3) | 0];
    c.beginPath(); c.ellipse(x, y, 5 + rng() * 14, 4 + rng() * 8, rng() * 3, 0, 7); c.fill();
  }
}
function paintWater(c, rng) {
  const bg = c.createRadialGradient(520, 3280, 40, HARBOUR_BAY.x, HARBOUR_BAY.y, HARBOUR_BAY.rx);
  bg.addColorStop(0, '#6fb0c8'); bg.addColorStop(0.7, '#3f84a6'); bg.addColorStop(1, '#2e6b8f');
  c.fillStyle = bg;
  c.beginPath(); c.ellipse(HARBOUR_BAY.x, HARBOUR_BAY.y, HARBOUR_BAY.rx, HARBOUR_BAY.ry, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,250,235,0.75)'; c.lineWidth = 6;
  c.beginPath(); c.ellipse(HARBOUR_BAY.x, HARBOUR_BAY.y, HARBOUR_BAY.rx, HARBOUR_BAY.ry, 0, Math.PI * 1.02, Math.PI * 1.98); c.stroke();
  c.strokeStyle = 'rgba(230,248,252,0.5)'; c.lineWidth = 3;
  for (let i = 0; i < 42; i++) {
    const x = 280 + rng() * 660, y = 3220 + rng() * 240;
    if (!isWater(x, y)) continue;
    const w = 16 + rng() * 34;
    c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x, y - 4, x + w / 2, y); c.stroke();
  }
  for (const [bx, by] of [[380, 3310], [700, 3380], [860, 3300]]) {
    c.fillStyle = '#b5443c'; c.beginPath(); c.arc(bx, by, 9, 0, 7); c.fill();
    c.fillStyle = '#f6ecd2'; c.fillRect(bx - 9, by - 3, 18, 6);
  }
  const lg = c.createRadialGradient(LAKE.x - 120, LAKE.y - 90, 60, LAKE.x, LAKE.y, LAKE.rx);
  lg.addColorStop(0, '#7fb8cc'); lg.addColorStop(0.7, '#4e8fae'); lg.addColorStop(1, '#3a7594');
  c.fillStyle = lg;
  c.beginPath(); c.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 7); c.fill();
  c.strokeStyle = 'rgba(255,250,235,0.8)'; c.lineWidth = 6;
  c.beginPath(); c.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, 7); c.stroke();
  c.strokeStyle = 'rgba(230,248,252,0.5)'; c.lineWidth = 3;
  for (let i = 0; i < 60; i++) {
    const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * 0.85;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * rr, y = LAKE.y + Math.sin(a) * LAKE.ry * rr;
    const w = 16 + rng() * 36;
    c.beginPath(); c.moveTo(x - w / 2, y); c.quadraticCurveTo(x, y - 4, x + w / 2, y); c.stroke();
  }
  for (const river of RIVERS) {
    c.lineCap = 'round'; c.lineJoin = 'round';
    smoothPath(c, river.pts, false); c.strokeStyle = '#e8d8ac'; c.lineWidth = 74; c.stroke();
    smoothPath(c, river.pts, false); c.strokeStyle = '#4e8fae'; c.lineWidth = 54; c.stroke();
    smoothPath(c, river.pts, false); c.strokeStyle = '#6fb0c8'; c.lineWidth = 34; c.stroke();
    c.setLineDash([30, 46]);
    smoothPath(c, river.pts, false); c.strokeStyle = 'rgba(235,250,252,0.65)'; c.lineWidth = 5; c.stroke();
    c.setLineDash([]);
  }
}
function paintBridges(c) {
  for (const road of ROADS) {
    const pts = roadPoints(road);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const steps = Math.ceil(dist(ax, ay, bx, by) / 22);
      for (let s = 0; s <= steps; s++) {
        const x = ax + (bx - ax) * s / steps, y = ay + (by - ay) * s / steps;
        if (!isWater(x, y)) continue;
        const ang = Math.atan2(by - ay, bx - ax);
        c.save(); c.translate(x, y); c.rotate(ang);
        c.fillStyle = '#9a6f45'; c.fillRect(-13, -30, 26, 60);
        c.fillStyle = '#b08254'; c.fillRect(-13, -30, 26, 8);
        c.strokeStyle = 'rgba(80,55,30,0.7)'; c.lineWidth = 2;
        c.strokeRect(-13, -30, 26, 60);
        c.fillStyle = '#7c5836'; c.fillRect(-13, -34, 26, 5); c.fillRect(-13, 29, 26, 5);
        c.restore();
      }
    }
  }
}

// --- nature scatter
function drawPine(c, x, y, s, rng) {
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath(); c.ellipse(x + 8 * s, y + 4 * s, 20 * s, 7 * s, 0, 0, 7); c.fill();
  c.fillStyle = '#6b4a30'; c.fillRect(x - 3 * s, y - 12 * s, 6 * s, 14 * s);
  const greens = ['#2c4a2a', '#35592f', '#3f6b3a', '#4a7d44'];
  for (let tier = 0; tier < 4; tier++) {
    const w = (30 - tier * 6) * s, ty = y - (10 + tier * 17) * s;
    c.fillStyle = greens[tier];
    c.beginPath();
    c.moveTo(x - w, ty); c.quadraticCurveTo(x, ty - 30 * s, x + w, ty);
    c.quadraticCurveTo(x, ty + 8 * s, x - w, ty);
    c.fill();
  }
  c.fillStyle = 'rgba(255,255,255,0.10)';
  c.beginPath(); c.ellipse(x - 8 * s, y - 52 * s, 9 * s, 20 * s, 0.4, 0, 7); c.fill();
}
function drawRoundTree(c, x, y, s, rng, blossom) {
  c.fillStyle = 'rgba(0,0,0,0.16)';
  c.beginPath(); c.ellipse(x + 9 * s, y + 5 * s, 24 * s, 8 * s, 0, 0, 7); c.fill();
  c.strokeStyle = '#6b4a30'; c.lineWidth = 7 * s; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3 * s, y - 22 * s, x - 2 * s, y - 38 * s); c.stroke();
  const cols = blossom ? ['#e8a8c0', '#f2c4d4', '#dd8fab'] : ['#4e7d3a', '#5d9046', '#6fa354', '#446e33'];
  for (let i = 0; i < 7; i++) {
    const a = rng() * Math.PI * 2, r = rng() * 20 * s;
    c.fillStyle = cols[(rng() * cols.length) | 0];
    c.beginPath(); c.arc(x + Math.cos(a) * r, y - 52 * s + Math.sin(a) * r * 0.7, (16 + rng() * 13) * s, 0, 7); c.fill();
  }
  c.fillStyle = 'rgba(255,255,220,0.16)';
  c.beginPath(); c.arc(x - 12 * s, y - 66 * s, 15 * s, 0, 7); c.fill();
}
function drawPalm(c, x, y, s, rng) {
  c.strokeStyle = '#8a6a45'; c.lineWidth = 6 * s; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10 * s, y - 34 * s, x + 22 * s, y - 58 * s); c.stroke();
  c.strokeStyle = '#4e8a4a'; c.lineWidth = 5 * s;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI * 0.95 + i * 0.32;
    const tx = x + 22 * s, ty = y - 58 * s;
    c.beginPath(); c.moveTo(tx, ty);
    c.quadraticCurveTo(tx + Math.cos(a) * 34 * s, ty + Math.sin(a) * 26 * s - 12 * s,
                       tx + Math.cos(a) * 52 * s, ty + Math.sin(a) * 40 * s + 12 * s);
    c.stroke();
  }
  c.fillStyle = '#a3743c';
  c.beginPath(); c.arc(x + 18 * s, y - 52 * s, 5 * s, 0, 7); c.fill();
  c.beginPath(); c.arc(x + 27 * s, y - 50 * s, 5 * s, 0, 7); c.fill();
}
function scatterNature(c, rng, colliders, trees) {
  const nearTown = (x, y, r) => LANDMARKS.some(l => dist(x, y, l.x, l.y) < r);
  for (let i = 0; i < 1500; i++) {
    const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * 950;
    const x = 1150 + Math.cos(a) * rr, y = 1650 + Math.sin(a) * rr * 0.85;
    if (isWater(x, y) || isOnRoad(x, y) || nearTown(x, y, 150)) continue;
    const s = 0.8 + rng() * 0.9;
    drawPine(c, x, y, s, rng);
    trees.push({ x, y, s, kind: 'pine' });
    if (s > 1.05) colliders.push({ x, y, r: 12 });
  }
  for (let i = 0; i < 650; i++) {
    const x = 600 + rng() * 3800, y = 260 + rng() * 850;
    if (isWater(x, y) || isOnRoad(x, y) || nearTown(x, y, 140)) continue;
    const s = 0.7 + rng() * 0.8;
    drawPine(c, x, y, s, rng);
    if (x > 2400) { c.fillStyle = 'rgba(255,255,255,0.55)';
      c.beginPath(); c.ellipse(x, y - 58 * s, 12 * s, 7 * s, 0, 0, 7); c.fill(); }
    trees.push({ x, y, s, kind: 'pine' });
  }
  for (let i = 0; i < 520; i++) {
    const x = 420 + rng() * 3300, y = 1500 + rng() * 1950;
    if (isWater(x, y) || isOnRoad(x, y) || nearTown(x, y, 130)) continue;
    const region = nearestRegion(x, y);
    if (region.id === 'desert' || region.id === 'snow' || region.id === 'canyon') continue;
    const s = 0.75 + rng() * 0.85;
    drawRoundTree(c, x, y, s, rng, rng() < 0.16);
    trees.push({ x, y, s, kind: 'round' });
    if (s > 1.1) colliders.push({ x, y, r: 11 });
  }
  for (let i = 0; i < 90; i++) {
    const oasis = rng() < 0.6;
    const x = oasis ? 3300 + rng() * 650 : 330 + rng() * 520;
    const y = oasis ? 2450 + rng() * 550 : 2820 + rng() * 420;
    if (isWater(x, y) || isOnRoad(x, y) || nearTown(x, y, 110)) continue;
    drawPalm(c, x, y, 0.8 + rng() * 0.6, rng);
    trees.push({ x, y, s: 1, kind: 'palm' });
  }
  for (let i = 0; i < 2400; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h;
    if (isWater(x, y)) continue;
    const region = nearestRegion(x, y);
    if (region.id === 'desert' || region.id === 'snow') continue;
    c.strokeStyle = 'rgba(70,110,55,0.7)'; c.lineWidth = 2.5; c.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      c.beginPath(); c.moveTo(x + k * 4, y);
      c.quadraticCurveTo(x + k * 6, y - 9, x + k * 9, y - 14 - rng() * 8); c.stroke();
    }
    if (rng() < 0.3) {
      c.fillStyle = ['#f2d06b', '#e88fab', '#ffffff', '#b08fc4'][(rng() * 4) | 0];
      c.beginPath(); c.arc(x, y - 13, 3.6, 0, 7); c.fill();
    }
  }
  for (let i = 0; i < 130; i++) {
    const a = rng() * Math.PI * 2, rr = Math.sqrt(rng()) * 850;
    const x = 1150 + Math.cos(a) * rr, y = 1650 + Math.sin(a) * rr * 0.85;
    if (isWater(x, y)) continue;
    c.fillStyle = '#e8e0cc'; c.fillRect(x - 2.5, y - 7, 5, 8);
    c.fillStyle = rng() < 0.6 ? '#b5443c' : '#c98a4a';
    c.beginPath(); c.arc(x, y - 7, 8, Math.PI, 0); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.85)';
    c.beginPath(); c.arc(x - 3, y - 11, 1.8, 0, 7); c.fill();
    c.beginPath(); c.arc(x + 3.5, y - 9, 1.4, 0, 7); c.fill();
  }
}

// --- buildings & towns
function drawHouse(c, x, y, s, wall, roof, rng) {
  const w = 64 * s, h = 46 * s;
  c.fillStyle = 'rgba(0,0,0,0.18)';
  c.beginPath(); c.ellipse(x + 8 * s, y + h * 0.55, w * 0.62, 11 * s, 0, 0, 7); c.fill();
  c.fillStyle = wall; c.fillRect(x - w / 2, y - h / 2, w, h);
  c.fillStyle = 'rgba(0,0,0,0.08)'; c.fillRect(x - w / 2, y + h * 0.18, w, h * 0.32);
  c.strokeStyle = 'rgba(100,70,40,0.55)'; c.lineWidth = 3 * s;
  c.strokeRect(x - w / 2, y - h / 2, w, h);
  c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x + w / 2, y); c.stroke();
  c.fillStyle = roof;
  c.beginPath();
  c.moveTo(x - w * 0.62, y - h / 2 + 4 * s);
  c.lineTo(x, y - h / 2 - 34 * s);
  c.lineTo(x + w * 0.62, y - h / 2 + 4 * s);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.22)'; c.lineWidth = 2 * s;
  for (let k = 1; k <= 3; k++) {
    const t = k / 4;
    c.beginPath();
    c.moveTo(x - w * 0.62 * (1 - t), y - h / 2 + 4 * s - 34 * s * t);
    c.lineTo(x + w * 0.62 * (1 - t), y - h / 2 + 4 * s - 34 * s * t);
    c.stroke();
  }
  c.fillStyle = '#5d4028';
  c.beginPath(); c.arc(x, y + h * 0.16, 9 * s, Math.PI, 0); c.rect(x - 9 * s, y + h * 0.16, 18 * s, h * 0.34); c.fill();
  c.fillStyle = '#ffd98a';
  c.fillRect(x - w * 0.36, y - h * 0.18, 12 * s, 14 * s);
  c.fillRect(x + w * 0.24, y - h * 0.18, 12 * s, 14 * s);
  c.strokeStyle = 'rgba(90,60,30,0.8)'; c.lineWidth = 2 * s;
  c.strokeRect(x - w * 0.36, y - h * 0.18, 12 * s, 14 * s);
  c.strokeRect(x + w * 0.24, y - h * 0.18, 12 * s, 14 * s);
  c.fillStyle = '#8d8574'; c.fillRect(x + w * 0.24, y - h / 2 - 30 * s, 11 * s, 24 * s);
}
function drawSignpost(c, x, y) {
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.beginPath(); c.ellipse(x + 4, y + 16, 16, 5, 0, 0, 7); c.fill();
  c.fillStyle = '#6b4a30'; c.fillRect(x - 3, y - 34, 6, 50);
  c.fillStyle = '#a3743c';
  c.save(); c.translate(x, y - 30); c.rotate(-0.06); c.fillRect(-4, -6, 44, 12);
  c.beginPath(); c.moveTo(40, -6); c.lineTo(50, 0); c.lineTo(40, 6); c.closePath(); c.fill(); c.restore();
  c.save(); c.translate(x, y - 16); c.rotate(0.05); c.fillRect(-40, -6, 40, 12);
  c.beginPath(); c.moveTo(-40, -6); c.lineTo(-50, 0); c.lineTo(-40, 6); c.closePath(); c.fill(); c.restore();
}
const TOWN_STYLE = {
  port:     { wall:'#f2e4c4', roof:'#b5443c', n:11, spread:210 },
  village:  { wall:'#f0e0bc', roof:'#8a5a35', n:8,  spread:175 },
  stilt:    { wall:'#d9c49a', roof:'#5d7d5a', n:8,  spread:180 },
  oasis:    { wall:'#f6e8c8', roof:'#c97a3c', n:8,  spread:175 },
  post:     { wall:'#e8dcc0', roof:'#5b4a7a', n:6,  spread:150 },
  bridge:   { wall:'#eed9b8', roof:'#7c4526', n:9,  spread:190 },
  ferry:    { wall:'#e2e8d8', roof:'#2e5a66', n:5,  spread:130 },
  croft:    { wall:'#d8d2c4', roof:'#6b5f4a', n:6,  spread:155 },
  beacon:   { wall:'#e8e2d4', roof:'#8c3b3b', n:2,  spread:90 },
  lighthouse:{ wall:'#f4efe2', roof:'#b5443c', n:1, spread:40 },
  stones:   { wall:'#9a958c', roof:'#8d8574', n:0,  spread:0 },
  ruin:     { wall:'#c9b48a', roof:'#a3743c', n:0,  spread:0 },
  shrine:   { wall:'#a8b890', roof:'#5d7d5a', n:0,  spread:0 },
};
function paintLandmark(c, lm, rng, colliders) {
  const style = TOWN_STYLE[lm.kind] || TOWN_STYLE.village;
  if (style.n > 0) {
    const g = c.createRadialGradient(lm.x, lm.y, 20, lm.x, lm.y, style.spread * 1.25);
    g.addColorStop(0, 'rgba(226,204,158,0.85)');
    g.addColorStop(0.75, 'rgba(226,204,158,0.45)');
    g.addColorStop(1, 'rgba(226,204,158,0)');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(lm.x, lm.y, style.spread * 1.25, style.spread, 0, 0, 7); c.fill();
  }
  const houses = [];
  for (let i = 0; i < style.n; i++) {
    const a = (i / Math.max(1, style.n)) * Math.PI * 2 + rng() * 0.5;
    const rr = style.spread * (0.45 + rng() * 0.55);
    const x = lm.x + Math.cos(a) * rr, y = lm.y + Math.sin(a) * rr * 0.78;
    if (isWater(x, y) && lm.kind !== 'stilt') continue;
    houses.push({ x, y, s: 0.85 + rng() * 0.5 });
  }
  houses.sort((p, q) => p.y - q.y);
  for (const h of houses) {
    if (lm.kind === 'stilt') { // stilts into the marsh water
      c.strokeStyle = '#6b4a30'; c.lineWidth = 5;
      for (const dx of [-24, 24]) { c.beginPath(); c.moveTo(h.x + dx, h.y + 16); c.lineTo(h.x + dx, h.y + 52); c.stroke(); }
    }
    const walls = [style.wall, '#f6ecd2', '#ecd9b8', '#e8e0cc'];
    const roofs = [style.roof, '#a3542e', '#7a4a3a', '#5d6b7a'];
    drawHouse(c, h.x, h.y, h.s, walls[(rng() * walls.length) | 0], roofs[(rng() * roofs.length) | 0], rng);
    colliders.push({ x: h.x, y: h.y + 6, r: 34 * h.s });
  }
  if (lm.services.includes('market')) {
    for (let i = 0; i < 4; i++) {
      const x = lm.x - 90 + i * 60 + rng() * 18, y = lm.y + 78 + rng() * 26;
      if (isWater(x, y)) continue;
      c.fillStyle = '#8a6a45'; c.fillRect(x - 24, y, 48, 16);
      for (let k = 0; k < 6; k++) {
        c.fillStyle = k % 2 ? '#f2e4c4' : ['#b5443c', '#31556e', '#5d7d5a', '#c97a3c'][i % 4];
        c.beginPath();
        c.moveTo(x - 28 + k * 9.4, y - 4); c.lineTo(x - 23 + k * 9.4, y - 24); c.lineTo(x - 14 + k * 9.4, y - 4);
        c.closePath(); c.fill();
      }
      c.fillStyle = ['#e88fab', '#f2d06b', '#9fd8c9', '#e8a86b'][i % 4];
      for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x - 16 + k * 8, y + 5, 4.4, 0, 7); c.fill(); }
    }
  }
  paintSpecial(c, lm, rng, colliders);
}
function paintSpecial(c, lm, rng, colliders) {
  const { x, y } = lm;
  if (lm.id === 'port-saffron') {
    c.fillStyle = '#9a7a55'; c.fillRect(x - 330, y + 150, 560, 44);
    c.strokeStyle = 'rgba(80,60,35,0.6)'; c.lineWidth = 3;
    for (let px = x - 330; px < x + 230; px += 46) { c.beginPath(); c.moveTo(px, y + 150); c.lineTo(px, y + 194); c.stroke(); }
    for (const bx of [x - 260, x - 90, x + 90]) drawBoat(c, bx, y + 245 + rng() * 30, 1, rng);
    drawHouse(c, x, y - 120, 1.7, '#f6ecd2', '#7a3b4e', rng);
    colliders.push({ x, y: y - 112, r: 58 });
    c.fillStyle = '#7a3b4e'; c.fillRect(x - 4, y - 238, 8, 60);
    c.fillStyle = '#f4d79c';
    c.beginPath(); c.moveTo(x + 4, y - 238); c.lineTo(x + 58, y - 224); c.lineTo(x + 4, y - 208); c.closePath(); c.fill();
    c.fillStyle = '#7a3b4e'; c.font = 'bold 17px Georgia'; c.fillText('✉', x + 16, y - 216);
    c.strokeStyle = '#6b4a30'; c.lineWidth = 9; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x + 190, y + 150); c.lineTo(x + 190, y + 10); c.lineTo(x + 300, y + 44); c.stroke();
    c.lineWidth = 3; c.beginPath(); c.moveTo(x + 292, y + 42); c.lineTo(x + 292, y + 110); c.stroke();
    c.fillStyle = '#b58a4a'; c.fillRect(x + 268, y + 110, 48, 38);
  }
  if (lm.id === 'millbrook') { // three windmills, sails painted still (main.js animates a ghost? no—static charm)
    for (const [mx, my, s] of [[x - 190, y - 130, 1.15], [x + 200, y - 90, 1], [x + 40, y - 210, 0.9]]) {
      c.fillStyle = 'rgba(0,0,0,0.16)';
      c.beginPath(); c.ellipse(mx + 10, my + 66 * s, 44 * s, 12 * s, 0, 0, 7); c.fill();
      c.fillStyle = '#e8dcc0';
      c.beginPath(); c.moveTo(mx - 30 * s, my + 64 * s); c.lineTo(mx - 17 * s, my - 52 * s);
      c.lineTo(mx + 17 * s, my - 52 * s); c.lineTo(mx + 30 * s, my + 64 * s); c.closePath(); c.fill();
      c.fillStyle = '#8a5a35';
      c.beginPath(); c.moveTo(mx - 24 * s, my - 50 * s); c.lineTo(mx, my - 84 * s); c.lineTo(mx + 24 * s, my - 50 * s); c.closePath(); c.fill();
      c.strokeStyle = '#6b4a30'; c.lineWidth = 5 * s; c.lineCap = 'round';
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.5;
        c.beginPath(); c.moveTo(mx, my - 46 * s);
        c.lineTo(mx + Math.cos(a) * 66 * s, my - 46 * s + Math.sin(a) * 66 * s); c.stroke();
        c.fillStyle = 'rgba(246,236,210,0.92)';
        const tx = mx + Math.cos(a) * 66 * s, ty = my - 46 * s + Math.sin(a) * 66 * s;
        c.beginPath(); c.moveTo(mx + Math.cos(a) * 26 * s, my - 46 * s + Math.sin(a) * 26 * s);
        c.lineTo(tx, ty); c.lineTo(tx + Math.cos(a + 1.57) * 20 * s, ty + Math.sin(a + 1.57) * 20 * s);
        c.closePath(); c.fill();
      }
      colliders.push({ x: mx, y: my + 30, r: 34 * s });
    }
  }
  if (lm.id === 'saffron-light' || lm.kind === 'beacon') {
    const s = lm.id === 'saffron-light' ? 1.25 : 1.05;
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(x + 12, y + 58 * s, 44 * s, 13 * s, 0, 0, 7); c.fill();
    for (let band = 0; band < 5; band++) {
      const by = y + 54 * s - band * 30 * s;
      const wTop = (26 - band * 2.4) * s, wBot = (28.4 - band * 2.4) * s;
      c.fillStyle = band % 2 ? '#b5443c' : '#f4efe2';
      c.beginPath();
      c.moveTo(x - wBot, by); c.lineTo(x - wTop, by - 30 * s);
      c.lineTo(x + wTop, by - 30 * s); c.lineTo(x + wBot, by);
      c.closePath(); c.fill();
    }
    c.fillStyle = '#3a3f4a'; c.fillRect(x - 20 * s, y - 122 * s, 40 * s, 26 * s);
    c.fillStyle = '#2c3038';
    c.beginPath(); c.moveTo(x - 26 * s, y - 120 * s); c.lineTo(x, y - 152 * s); c.lineTo(x + 26 * s, y - 120 * s); c.closePath(); c.fill();
    c.fillStyle = '#5d4028'; c.fillRect(x - 9 * s, y + 22 * s, 18 * s, 32 * s);
    colliders.push({ x, y: y + 30, r: 34 * s });
  }
  if (lm.id === 'standing-stones') {
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      const sx = x + Math.cos(a) * 120, sy = y + Math.sin(a) * 84;
      const h = 64 + hash2(i, 7, 3) * 40;
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.beginPath(); c.ellipse(sx + 8, sy + 8, 26, 9, 0, 0, 7); c.fill();
      c.fillStyle = '#8d8a96';
      c.beginPath();
      c.moveTo(sx - 17, sy + 8); c.lineTo(sx - 12, sy - h); c.quadraticCurveTo(sx, sy - h - 12, sx + 12, sy - h);
      c.lineTo(sx + 17, sy + 8); c.closePath(); c.fill();
      c.fillStyle = '#a8a5b2';
      c.beginPath(); c.moveTo(sx - 12, sy - h); c.quadraticCurveTo(sx, sy - h - 12, sx + 2, sy - h + 6);
      c.lineTo(sx - 2, sy + 8); c.lineTo(sx - 17, sy + 8); c.closePath(); c.fill();
      c.fillStyle = 'rgba(120,150,90,0.6)';
      c.beginPath(); c.ellipse(sx - 6, sy - h * 0.4, 7, 14, 0.3, 0, 7); c.fill();
      colliders.push({ x: sx, y: sy, r: 20 });
    }
  }
  if (lm.id === 'sunken-bell') {
    c.fillStyle = 'rgba(0,0,0,0.18)';
    c.beginPath(); c.ellipse(x + 10, y + 26, 62, 17, 0, 0, 7); c.fill();
    const g = c.createLinearGradient(x - 50, y - 70, x + 50, y + 30);
    g.addColorStop(0, '#d9a84e'); g.addColorStop(0.55, '#b5822e'); g.addColorStop(1, '#8a5f1e');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - 52, y + 28);
    c.quadraticCurveTo(x - 46, y - 40, x - 16, y - 62);
    c.quadraticCurveTo(x, y - 78, x + 16, y - 62);
    c.quadraticCurveTo(x + 46, y - 40, x + 52, y + 28);
    c.quadraticCurveTo(x, y + 40, x - 52, y + 28);
    c.fill();
    c.strokeStyle = 'rgba(90,60,15,0.65)'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(x - 50, y + 8); c.quadraticCurveTo(x, y + 20, x + 50, y + 8); c.stroke();
    c.beginPath(); c.moveTo(x - 40, y - 26); c.quadraticCurveTo(x, y - 14, x + 40, y - 26); c.stroke();
    c.fillStyle = '#6b4a12'; c.beginPath(); c.arc(x, y - 72, 10, 0, 7); c.fill();
    colliders.push({ x, y: y + 6, r: 46 });
  }
  if (lm.id === 'heron-shrine') {
    c.strokeStyle = '#8a7a4a'; c.lineWidth = 6; c.lineCap = 'round';
    for (const dx of [-44, 44]) { c.beginPath(); c.moveTo(x + dx, y + 40); c.lineTo(x + dx * 0.7, y - 52); c.stroke(); }
    c.fillStyle = '#a8905a';
    c.beginPath(); c.moveTo(x - 66, y - 48); c.lineTo(x, y - 92); c.lineTo(x + 66, y - 48);
    c.lineTo(x + 50, y - 38); c.lineTo(x, y - 74); c.lineTo(x - 50, y - 38); c.closePath(); c.fill();
    c.fillStyle = '#d9c49a'; c.fillRect(x - 30, y - 6, 60, 34);
    c.fillStyle = '#8a5a35';
    c.beginPath(); c.ellipse(x, y + 12, 16, 7, 0, 0, 7); c.fill();
    c.beginPath(); c.moveTo(x + 14, y + 12); c.lineTo(x + 26, y + 4); c.lineTo(x + 26, y + 20); c.closePath(); c.fill();
    colliders.push({ x, y: y + 12, r: 34 });
  }
  if (lm.id === 'dunemarket') { // spring pool + palms
    const g = c.createRadialGradient(x - 20, y + 96, 8, x, y + 110, 95);
    g.addColorStop(0, '#8fd0dc'); g.addColorStop(1, '#4e8fae');
    c.fillStyle = g;
    c.beginPath(); c.ellipse(x, y + 112, 96, 42, 0, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,250,235,0.8)'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(x, y + 112, 96, 42, 0, 0, 7); c.stroke();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2;
      drawPalm(c, x + Math.cos(a) * 150, y + 110 + Math.sin(a) * 66, 0.95, rng);
    }
  }
  if (lm.id === 'mirror-ferry') { // jetty into the lake
    c.fillStyle = '#9a7a55'; c.fillRect(x - 16, y - 150, 32, 150);
    c.strokeStyle = 'rgba(80,60,35,0.6)'; c.lineWidth = 3;
    for (let py = y - 150; py < y; py += 30) { c.beginPath(); c.moveTo(x - 16, py); c.lineTo(x + 16, py); c.stroke(); }
    drawBoat(c, x + 64, y - 120, 0.95, rng);
  }
  if (lm.id === 'ember-bridge') { // the great humming bridge hinted south of town
    c.strokeStyle = '#7c5836'; c.lineWidth = 16; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - 130, y + 190); c.quadraticCurveTo(x, y + 140, x + 130, y + 190); c.stroke();
    c.strokeStyle = '#9a6f45'; c.lineWidth = 9;
    c.beginPath(); c.moveTo(x - 130, y + 182); c.quadraticCurveTo(x, y + 132, x + 130, y + 182); c.stroke();
  }
  if (lm.id === 'kestrel-post') { // pony paddock
    c.strokeStyle = '#8a6a45'; c.lineWidth = 5;
    c.strokeRect(x + 120, y + 40, 190, 110);
    for (let px = x + 120; px <= x + 310; px += 38) { c.beginPath(); c.moveTo(px, y + 40); c.lineTo(px, y + 150); c.stroke(); }
  }
}
export function drawBoat(c, x, y, s, rng) {
  c.fillStyle = 'rgba(0,0,0,0.15)';
  c.beginPath(); c.ellipse(x + 6 * s, y + 16 * s, 52 * s, 12 * s, 0, 0, 7); c.fill();
  c.fillStyle = '#8a5a35';
  c.beginPath();
  c.moveTo(x - 52 * s, y - 6 * s); c.quadraticCurveTo(x, y + 30 * s, x + 52 * s, y - 6 * s);
  c.lineTo(x + 40 * s, y - 16 * s); c.lineTo(x - 40 * s, y - 16 * s); c.closePath(); c.fill();
  c.fillStyle = '#a3743c'; c.fillRect(x - 40 * s, y - 18 * s, 80 * s, 6 * s);
  c.strokeStyle = '#6b4a30'; c.lineWidth = 5 * s; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, y - 14 * s); c.lineTo(x, y - 92 * s); c.stroke();
  c.fillStyle = '#f6ecd2';
  c.beginPath(); c.moveTo(x + 3 * s, y - 90 * s); c.lineTo(x + 3 * s, y - 22 * s);
  c.quadraticCurveTo(x + 44 * s, y - 44 * s, x + 3 * s, y - 90 * s); c.fill();
  c.fillStyle = '#b5443c';
  c.beginPath(); c.moveTo(x - 3 * s, y - 92 * s); c.lineTo(x - 30 * s, y - 84 * s); c.lineTo(x - 3 * s, y - 76 * s); c.closePath(); c.fill();
}
