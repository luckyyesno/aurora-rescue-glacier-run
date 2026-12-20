// Rendering for Aurora Rescue: a software-3D polar night. Sky, aurora and
// stars, a heightfield glacier fjord projected quad by quad, the ice runway,
// rescue camps with beacon pillars, pine forest, ice spires, the ski plane
// in chase or cockpit view, and a lit instrument HUD.

import { WORLD, terrainHeight, campGroundY } from './world.js';

const TAU = Math.PI * 2;

function makeCamera(state, w, h) {
  const p = state.plane;
  const sinH = Math.sin(p.heading), cosH = Math.cos(p.heading);
  const chase = state.camera === 'chase';
  const back = chase ? 62 : 2;
  const cam = {
    x: p.x - sinH * back,
    z: p.z - cosH * back,
    y: p.alt + (chase ? 15 : 3.2),
    sinH, cosH,
    pitch: -0.07 + p.pitch * 0.35 + (chase ? -0.03 : 0.02),
    cx: w / 2, cy: h * 0.46,
    focal: h * 1.02,
  };
  cam.cosP = Math.cos(cam.pitch);
  cam.sinP = Math.sin(cam.pitch);
  return cam;
}

// Project a world point. Returns screen x/y and scale, or null if behind.
function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const right = dx * cam.cosH - dz * cam.sinH;
  const fwd0 = dx * cam.sinH + dz * cam.cosH;
  const up = dy * cam.cosP - fwd0 * cam.sinP;
  const fwd = dy * cam.sinP + fwd0 * cam.cosP;
  if (fwd < 6) return null;
  const s = cam.focal / fwd;
  return { x: cam.cx + right * s, y: cam.cy - up * s, s, fwd };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  // Same-colour stroke hides hairline seams between terrain quads.
  ctx.strokeStyle = fill;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function parseColor(c) {
  if (c.startsWith('rgb')) return c.match(/\d+/g).slice(0, 3).map(Number);
  return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
}

function mixColor(a, b, t) {
  const pa = parseColor(a);
  const pb = parseColor(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function drawSky(ctx, state, w, h) {
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  grad.addColorStop(0, '#04101f');
  grad.addColorStop(0.45, '#0a2438');
  grad.addColorStop(0.78, '#16405a');
  grad.addColorStop(1, '#2a5a72');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const heading = state.plane.heading;
  // Stars, fixed on the celestial sphere.
  for (const star of state.sky.stars) {
    let rel = ((star.az - heading) % TAU + TAU * 1.5) % TAU - Math.PI;
    if (Math.abs(rel) > 1.15) continue;
    const sx = w / 2 + Math.tan(rel) * h * 1.02;
    const sy = h * 0.46 - Math.tan(star.el - 0.1) * h * 0.9;
    if (sy < 0 || sy > h * 0.62) continue;
    const tw = 0.55 + 0.45 * Math.sin(state.time * 2.2 + star.tw);
    ctx.fillStyle = `rgba(230,244,255,${0.75 * tw})`;
    ctx.beginPath();
    ctx.arc(sx, sy, star.r, 0, TAU);
    ctx.fill();
  }

  drawAurora(ctx, state, w, h);
  drawMoon(ctx, state, w, h);
  drawFarPeaks(ctx, state, w, h);
}

function drawAurora(ctx, state, w, h) {
  const t = state.time;
  const bands = [
    { base: 0.045, amp: 20, color: 'rgba(64,255,170,', width: 120, speed: 0.16 },
    { base: 0.10, amp: 26, color: 'rgba(46,224,196,', width: 88, speed: 0.11 },
    { base: 0.16, amp: 16, color: 'rgba(150,110,255,', width: 44, speed: 0.07 },
  ];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const band of bands) {
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      const yOff = layer * band.width * 0.34;
      for (let x = -40; x <= w + 40; x += 26) {
        const u = x / w;
        const wave = Math.sin(u * 5.2 + t * band.speed + band.base * 40) * band.amp
          + Math.sin(u * 11.7 - t * band.speed * 1.7) * band.amp * 0.42;
        const y = h * band.base + wave + yOff;
        if (x === -40) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      for (let x = w + 40; x >= -40; x -= 26) {
        const u = x / w;
        const wave = Math.sin(u * 5.2 + t * band.speed + band.base * 40) * band.amp
          + Math.sin(u * 11.7 - t * band.speed * 1.7) * band.amp * 0.42;
        // Curtain rays: the lower edge hangs in uneven folds.
        const fold = 26 + 30 * (0.5 + 0.5 * Math.sin(u * 46 + t * 0.5));
        ctx.lineTo(x, h * band.base + wave + yOff + band.width * 0.55 + fold);
      }
      ctx.closePath();
      ctx.fillStyle = band.color + (0.055 - layer * 0.014) + ')';
      ctx.fill();
    }
  }
  // Vertical curtain rays hanging from the brightest band.
  ctx.lineWidth = 2;
  for (let x = 6; x < w; x += 24) {
    const u = x / w;
    const wave = Math.sin(u * 5.2 + t * 0.16 + 1.8) * 20
      + Math.sin(u * 11.7 - t * 0.27) * 8;
    const top = h * 0.045 + wave;
    const len = 70 + 90 * (0.5 + 0.5 * Math.sin(u * 31 + t * 0.7));
    const grad = ctx.createLinearGradient(0, top, 0, top + len);
    grad.addColorStop(0, 'rgba(110,255,190,0.11)');
    grad.addColorStop(1, 'rgba(110,255,190,0)');
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x + Math.sin(u * 20 + t * 0.4) * 9, top + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawMoon(ctx, state, w, h) {
  let rel = ((2.35 - state.plane.heading) % TAU + TAU * 1.5) % TAU - Math.PI;
  if (Math.abs(rel) > 1.1) return;
  const x = w / 2 + Math.tan(rel) * h * 1.02;
  const y = h * 0.16;
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 74);
  glow.addColorStop(0, 'rgba(235,245,255,0.85)');
  glow.addColorStop(0.25, 'rgba(190,220,245,0.28)');
  glow.addColorStop(1, 'rgba(190,220,245,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 74, 0, TAU); ctx.fill();
  ctx.fillStyle = '#eef6fd';
  ctx.beginPath(); ctx.arc(x, y, 21, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(170,195,218,0.55)';
  ctx.beginPath(); ctx.arc(x - 7, y - 4, 4.4, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 6, y + 7, 3.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 9, y - 9, 2.4, 0, TAU); ctx.fill();
}

function drawFarPeaks(ctx, state, w, h) {
  const horizon = h * 0.505 - state.plane.pitch * h * 0.3;
  ctx.beginPath();
  ctx.moveTo(-20, horizon + 30);
  for (let x = -20; x <= w + 20; x += 34) {
    const az = state.plane.heading + Math.atan2(x - w / 2, h * 1.02);
    const ridge = Math.abs(Math.sin(az * 7.3)) * 64 + Math.abs(Math.sin(az * 17.9 + 2)) * 38;
    ctx.lineTo(x, horizon - 18 - ridge);
  }
  ctx.lineTo(w + 20, horizon + 30);
  ctx.closePath();
  ctx.fillStyle = '#0d2a40';
  ctx.fill();
  // Snow caps catching the aurora.
  ctx.strokeStyle = 'rgba(150,230,205,0.28)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function terrainColor(height, slope, dist, shade) {
  // Continuous night-snow ramp: fjord ice, benches, glacier, summit.
  let base;
  if (height < 60) base = mixColor('#7fa8bf', '#a9c8d8', Math.max(0, height) / 60);
  else if (height < 300) base = mixColor('#a9c8d8', '#bfd9e6', (height - 60) / 240);
  else base = mixColor('#bfd9e6', '#8fb0c6', Math.min(1, (height - 300) / 420));
  if (slope > 0.55) base = mixColor(base, '#49657c', Math.min(0.8, (slope - 0.55) * 1.5));
  // Moonlight shading from the height gradient, so ridges read as relief.
  const lit = Math.max(-0.34, Math.min(0.30, shade));
  base = lit >= 0 ? mixColor(base, '#eaf6fc', lit) : mixColor(base, '#33566e', -lit);
  const fog = Math.min(0.80, dist / 5000);
  return mixColor(base, '#16344a', fog);
}

export function drawTerrain(ctx, state, cam, w, h) {
  const p = state.plane;
  const rows = [];
  let d = 40;
  while (d < 4600) {
    rows.push(d);
    d += d < 500 ? 55 : d < 1600 ? 120 : 260;
  }
  // Build the grid in camera space, then paint far rows first.
  const grid = rows.map((dist) => {
    const step = Math.max(58, dist * 0.085);
    const cols = [];
    for (let i = -16; i <= 16; i++) {
      const lat = i * step;
      const x = cam.x + cam.sinH * dist + cam.cosH * lat;
      const z = cam.z + cam.cosH * dist - cam.sinH * lat;
      const y = terrainHeight(x, z);
      cols.push({ x, y, z, pt: project(cam, x, y, z) });
    }
    return { dist, cols };
  });
  for (let r = grid.length - 2; r >= 0; r--) {
    const near = grid[r], far = grid[r + 1];
    for (let c = 0; c < near.cols.length - 1; c++) {
      const a = near.cols[c], b = near.cols[c + 1];
      const e = far.cols[c + 1], f = far.cols[c];
      if (!a.pt || !b.pt || !e.pt || !f.pt) continue;
      const avgH = (a.y + b.y + e.y + f.y) / 4;
      const cell = Math.max(40, near.dist * 0.085);
      const slope = Math.max(Math.abs(b.y - a.y), Math.abs(f.y - a.y)) / cell;
      const shade = ((b.y - a.y) * 0.7 - (f.y - a.y) * 0.45) / cell;
      poly(ctx, [a.pt, b.pt, e.pt, f.pt], terrainColor(avgH, slope, near.dist, shade));
    }
  }
  drawRunway(ctx, state, cam);
  drawProps(ctx, state, cam, w, h);
  void p;
}

function drawRunway(ctx, state, cam) {
  const r = WORLD.runway;
  const corners = [
    [-r.width / 2, -r.length / 2], [r.width / 2, -r.length / 2],
    [r.width / 2, r.length / 2], [-r.width / 2, r.length / 2],
  ].map(([x, z]) => project(cam, r.x + x, 1.2, r.z + z));
  if (corners.some((c) => !c)) return;
  poly(ctx, corners, '#6f93a8');
  // Centreline dashes and threshold bars.
  ctx.fillStyle = 'rgba(245,250,255,0.9)';
  for (let z = -r.length / 2 + 40; z < r.length / 2 - 30; z += 90) {
    const a = project(cam, -3, 1.6, z), b = project(cam, 3, 1.6, z);
    const c = project(cam, 3, 1.6, z + 42), dpt = project(cam, -3, 1.6, z + 42);
    if (a && b && c && dpt) poly(ctx, [a, b, c, dpt], 'rgba(245,250,255,0.85)');
  }
  for (const endZ of [-r.length / 2 + 26, r.length / 2 - 26]) {
    for (let i = -3; i <= 3; i++) {
      const a = project(cam, i * 9 - 2.4, 1.6, endZ - 14);
      const b = project(cam, i * 9 + 2.4, 1.6, endZ - 14);
      const c = project(cam, i * 9 + 2.4, 1.6, endZ + 14);
      const dpt = project(cam, i * 9 - 2.4, 1.6, endZ + 14);
      if (a && b && c && dpt) poly(ctx, [a, b, c, dpt], 'rgba(255,255,255,0.92)');
    }
  }
  // Edge lights, amber, blinking in sequence toward the far threshold.
  for (let z = -r.length / 2; z <= r.length / 2; z += 75) {
    for (const side of [-1, 1]) {
      const pt = project(cam, side * (r.width / 2 + 7), 3, z);
      if (!pt || pt.fwd > 3600) continue;
      const blink = 0.65 + 0.35 * Math.sin(state.time * 4 - z / 90);
      const rad = Math.max(1.4, Math.min(6, pt.s * 2.2));
      ctx.fillStyle = `rgba(255,190,80,${blink})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, rad, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255,190,80,${0.22 * blink})`;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, rad * 2.6, 0, TAU); ctx.fill();
    }
  }
}

function drawProps(ctx, state, cam, w, h) {
  const items = [];
  for (const tree of state.props.trees) items.push({ kind: 'tree', ...tree });
  for (const spire of state.props.spires) items.push({ kind: 'spire', ...spire });
  for (const cabin of state.props.cabins) items.push({ kind: 'cabin', ...cabin });
  for (const item of items) {
    const pt = project(cam, item.x, item.h, item.z);
    item.pt = pt;
    item.dist = pt ? pt.fwd : Infinity;
  }
  items.sort((a, b) => b.dist - a.dist);
  for (const item of items) {
    if (!item.pt || item.dist > 3400 || item.pt.x < -90 || item.pt.x > w + 90 || item.pt.y > h + 60) continue;
    if (item.kind === 'tree') drawPine(ctx, item);
    else if (item.kind === 'spire') drawSpire(ctx, cam, item);
    else drawCabin(ctx, cam, item);
  }
  drawCamps(ctx, state, cam);
}

function drawPine(ctx, tree) {
  const s = tree.pt.s * tree.s;
  const trunkH = 7 * s, crownW = 9 * s, crownH = 30 * s;
  if (crownH < 2) return;
  ctx.fillStyle = '#3a2c22';
  ctx.fillRect(tree.pt.x - 1.1 * s, tree.pt.y - trunkH, 2.2 * s, trunkH);
  const fog = Math.min(0.7, tree.dist / 4200);
  ctx.fillStyle = mixColor('#17473a', '#1d4258', fog);
  for (let tier = 0; tier < 3; tier++) {
    const tw = crownW * (1 - tier * 0.26);
    const ty = tree.pt.y - trunkH - tier * crownH * 0.3;
    ctx.beginPath();
    ctx.moveTo(tree.pt.x - tw, ty);
    ctx.lineTo(tree.pt.x + tw, ty);
    ctx.lineTo(tree.pt.x, ty - crownH * 0.52);
    ctx.closePath();
    ctx.fill();
  }
  // Snow dusting on the crown.
  ctx.fillStyle = 'rgba(235,246,252,0.75)';
  ctx.beginPath();
  ctx.moveTo(tree.pt.x - crownW * 0.34, tree.pt.y - trunkH - crownH * 0.78);
  ctx.lineTo(tree.pt.x + crownW * 0.34, tree.pt.y - trunkH - crownH * 0.78);
  ctx.lineTo(tree.pt.x, tree.pt.y - trunkH - crownH * 1.04);
  ctx.closePath();
  ctx.fill();
}

function drawSpire(ctx, cam, spire) {
  const base = spire.pt;
  const tip = project(cam, spire.x + spire.lean * spire.tall, spire.h + spire.tall, spire.z);
  if (!tip) return;
  const halfW = Math.max(2, base.s * 13);
  const fog = Math.min(0.72, spire.dist / 4200);
  poly(ctx, [
    { x: base.x - halfW, y: base.y }, tip, { x: base.x + halfW * 0.25, y: base.y },
  ], mixColor('#bfe6f4', '#1d4258', fog));
  poly(ctx, [
    { x: base.x + halfW * 0.25, y: base.y }, tip, { x: base.x + halfW, y: base.y },
  ], mixColor('#7fb6cf', '#1d4258', fog));
}

function drawCabin(ctx, cam, cabin) {
  const base = cabin.pt;
  const s = base.s;
  if (s * 26 < 3) return;
  const wHalf = 15 * s, wallH = 11 * s, roofH = 9 * s;
  ctx.fillStyle = '#4a3423';
  ctx.fillRect(base.x - wHalf, base.y - wallH, wHalf * 2, wallH);
  poly(ctx, [
    { x: base.x - wHalf * 1.18, y: base.y - wallH },
    { x: base.x + wHalf * 1.18, y: base.y - wallH },
    { x: base.x, y: base.y - wallH - roofH },
  ], '#e8f2f8');
  // Lit windows: someone is home, watching the aurora.
  ctx.fillStyle = '#ffca7a';
  const win = Math.max(1.2, 3.4 * s);
  ctx.fillRect(base.x - wHalf * 0.62, base.y - wallH * 0.72, win, win * 1.15);
  ctx.fillRect(base.x + wHalf * 0.34, base.y - wallH * 0.72, win, win * 1.15);
  const glow = ctx.createRadialGradient(base.x, base.y - wallH * 0.6, 2, base.x, base.y - wallH * 0.6, 30 * s);
  glow.addColorStop(0, 'rgba(255,190,100,0.30)');
  glow.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(base.x, base.y - wallH * 0.6, 30 * s, 0, TAU); ctx.fill();
  void cam;
}

function drawCamps(ctx, state, cam) {
  WORLD.camps.forEach((camp, i) => {
    const groundY = campGroundY(camp);
    const base = project(cam, camp.x, groundY, camp.z);
    if (!base || base.fwd > 5200) return;
    const rescued = state.rescued[i];
    // Beacon pillar so the camp can be found across the valley.
    if (!rescued) {
      const top = project(cam, camp.x, groundY + 340, camp.z);
      if (top) {
        const pulse = 0.10 + 0.06 * Math.sin(state.time * 3 + i * 2);
        const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
        grad.addColorStop(0, 'rgba(255,209,102,0)');
        grad.addColorStop(1, `rgba(255,209,102,${pulse + 0.10})`);
        ctx.fillStyle = grad;
        const halfW = Math.max(2, base.s * 5);
        ctx.fillRect(base.x - halfW, top.y, halfW * 2, base.y - top.y);
      }
    }
    const s = base.s;
    // Tent.
    poly(ctx, [
      { x: base.x - 17 * s, y: base.y }, { x: base.x + 17 * s, y: base.y },
      { x: base.x, y: base.y - 15 * s },
    ], rescued ? '#5b7d8c' : '#e4572e');
    poly(ctx, [
      { x: base.x - 6 * s, y: base.y }, { x: base.x + 6 * s, y: base.y },
      { x: base.x, y: base.y - 11 * s },
    ], '#7a2d16');
    // Flag pole with the camp colour.
    ctx.strokeStyle = '#dfe9ef';
    ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.beginPath();
    ctx.moveTo(base.x + 24 * s, base.y);
    ctx.lineTo(base.x + 24 * s, base.y - 30 * s);
    ctx.stroke();
    ctx.fillStyle = camp.color;
    ctx.beginPath();
    const wave = Math.sin(state.time * 6 + i) * 2.4 * s;
    ctx.moveTo(base.x + 24 * s, base.y - 30 * s);
    ctx.lineTo(base.x + 40 * s, base.y - 26 * s + wave);
    ctx.lineTo(base.x + 24 * s, base.y - 21 * s);
    ctx.closePath();
    ctx.fill();
    // The climber, waving a flare until rescued.
    if (!rescued && s * 12 > 2.5) {
      const cx = base.x - 30 * s, cy = base.y;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = Math.max(1.4, 3 * s);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 11 * s);
      ctx.moveTo(cx, cy - 8 * s);
      ctx.lineTo(cx + 7 * s, cy - 15 * s + Math.sin(state.time * 7) * 2 * s);
      ctx.moveTo(cx, cy - 8 * s);
      ctx.lineTo(cx - 6 * s, cy - 13 * s - Math.sin(state.time * 7) * 2 * s);
      ctx.stroke();
      ctx.fillStyle = '#ffe9b0';
      ctx.beginPath(); ctx.arc(cx, cy - 13.5 * s, 3 * s, 0, TAU); ctx.fill();
      // Flare glow.
      const flare = ctx.createRadialGradient(cx, cy - 16 * s, 1, cx, cy - 16 * s, 26 * s);
      flare.addColorStop(0, 'rgba(255,120,60,0.75)');
      flare.addColorStop(1, 'rgba(255,120,60,0)');
      ctx.fillStyle = flare;
      ctx.beginPath(); ctx.arc(cx, cy - 16 * s, 26 * s, 0, TAU); ctx.fill();
    }
  });
}

// The ski plane, drawn from behind in chase view: high wing, red fuselage,
// tail feathers, skis, blinking nav lights and a prop blur ahead of the nose.
export function drawPlane(ctx, state, w, h) {
  if (state.camera !== 'chase') { drawCockpit(ctx, state, w, h); return; }
  const p = state.plane;
  const cx = w / 2;
  const title = state.mode === 'title';
  const cy = (title ? h * 0.435 : h * 0.60) - p.pitch * h * 0.10;
  const scale = Math.min(w, h) / (title ? 860 : 620);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank * 0.82);
  ctx.scale(scale, scale);

  // Searchlight cone reaching for the snow.
  if (state.searchlight) {
    const grad = ctx.createLinearGradient(0, 0, 0, 300);
    grad.addColorStop(0, 'rgba(255,244,190,0.34)');
    grad.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-14, 26);
    ctx.lineTo(14, 26);
    ctx.lineTo(150, 320);
    ctx.lineTo(-150, 320);
    ctx.closePath();
    ctx.fill();
  }

  // Main wing.
  const wingGrad = ctx.createLinearGradient(-260, 0, 260, 0);
  wingGrad.addColorStop(0, '#a51f2d');
  wingGrad.addColorStop(0.5, '#e33e4e');
  wingGrad.addColorStop(1, '#a51f2d');
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-262, -34);
  ctx.lineTo(-58, -52);
  ctx.lineTo(58, -52);
  ctx.lineTo(262, -34);
  ctx.lineTo(252, -8);
  ctx.lineTo(52, -22);
  ctx.lineTo(-52, -22);
  ctx.lineTo(-252, -8);
  ctx.closePath();
  ctx.fill();
  // White wing stripes and roundels.
  ctx.fillStyle = '#f4f7f9';
  ctx.fillRect(-238, -36, 34, 22);
  ctx.fillRect(204, -36, 34, 22);
  for (const sx of [-150, 150]) {
    ctx.beginPath(); ctx.arc(sx, -30, 17, 0, TAU); ctx.fillStyle = '#f4f7f9'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx, -30, 11, 0, TAU); ctx.fillStyle = '#1d6fb8'; ctx.fill();
    ctx.beginPath(); ctx.arc(sx, -30, 5.5, 0, TAU); ctx.fillStyle = '#e33e4e'; ctx.fill();
  }
  // Wing struts.
  ctx.strokeStyle = '#7c1622';
  ctx.lineWidth = 6;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 30, 44);
    ctx.lineTo(sx * 128, -26);
    ctx.stroke();
  }
  // Fuselage, tapering to the tail that faces the camera.
  const bodyGrad = ctx.createLinearGradient(-46, 0, 46, 0);
  bodyGrad.addColorStop(0, '#8f1a28');
  bodyGrad.addColorStop(0.5, '#e8505f');
  bodyGrad.addColorStop(1, '#8f1a28');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-40, -58);
  ctx.quadraticCurveTo(0, -76, 40, -58);
  ctx.lineTo(30, 58);
  ctx.quadraticCurveTo(0, 78, -30, 58);
  ctx.closePath();
  ctx.fill();
  // Cabin glass with a warm instrument glow.
  ctx.fillStyle = '#bfe3f2';
  ctx.beginPath();
  ctx.moveTo(-30, -54);
  ctx.quadraticCurveTo(0, -68, 30, -54);
  ctx.lineTo(25, -24);
  ctx.quadraticCurveTo(0, -32, -25, -24);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,190,90,0.55)';
  ctx.fillRect(-22, -34, 44, 7);
  // White cheatline.
  ctx.fillStyle = '#f4f7f9';
  ctx.fillRect(-33, 6, 66, 9);
  // Tailplane and fin.
  ctx.fillStyle = '#c22737';
  ctx.beginPath();
  ctx.moveTo(-104, 66); ctx.lineTo(104, 66); ctx.lineTo(88, 88); ctx.lineTo(-88, 88);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e33e4e';
  ctx.beginPath();
  ctx.moveTo(-7, 30); ctx.lineTo(7, 30); ctx.lineTo(5, 92); ctx.lineTo(-5, 92);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f4f7f9';
  ctx.fillRect(-6, 74, 12, 8);
  // Ski gear.
  ctx.strokeStyle = '#2c3e4a';
  ctx.lineWidth = 6;
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(sx * 22, 44);
    ctx.lineTo(sx * 52, 96);
    ctx.stroke();
    ctx.fillStyle = '#5d7d94';
    ctx.beginPath();
    ctx.moveTo(sx * 52 - 44, 104);
    ctx.lineTo(sx * 52 + 40, 104);
    ctx.quadraticCurveTo(sx * 52 + 56, 100, sx * 52 + 52, 90);
    ctx.lineTo(sx * 52 - 36, 94);
    ctx.closePath();
    ctx.fill();
  }
  // Nav lights: red port, green starboard, white tail strobe.
  const strobe = (state.time % 1.1) < 0.08;
  ctx.fillStyle = '#ff3b30';
  ctx.beginPath(); ctx.arc(-258, -22, 6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2ee66b';
  ctx.beginPath(); ctx.arc(258, -22, 6, 0, TAU); ctx.fill();
  if (strobe) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(0, 92, 7, 0, TAU); ctx.fill();
  }
  ctx.restore();

  drawWinchCable(ctx, state, w, h);
}

function drawWinchCable(ctx, state, w, h) {
  if (!state.winch.active) return;
  const p = state.plane;
  const camp = WORLD.camps[state.winch.campIndex];
  const cam = makeCamera(state, w, h);
  const ground = project(cam, camp.x - 30, campGroundY(camp), camp.z);
  if (!ground) return;
  const planeX = w / 2, planeY = h * 0.60 - p.pitch * h * 0.10 + 40;
  const prog = state.winch.progress;
  const climberX = ground.x + (planeX - ground.x) * prog;
  const climberY = ground.y + (planeY - ground.y) * prog;
  ctx.strokeStyle = 'rgba(240,248,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(planeX, planeY);
  ctx.lineTo(climberX, climberY);
  ctx.stroke();
  // The climber on the hook, legs kicking.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(climberX, climberY);
  ctx.lineTo(climberX, climberY + 20);
  ctx.moveTo(climberX, climberY + 20);
  ctx.lineTo(climberX - 9, climberY + 36 + Math.sin(state.time * 9) * 4);
  ctx.moveTo(climberX, climberY + 20);
  ctx.lineTo(climberX + 9, climberY + 36 - Math.sin(state.time * 9) * 4);
  ctx.stroke();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath(); ctx.arc(climberX, climberY - 6, 6, 0, TAU); ctx.fill();
}

function drawCockpit(ctx, state, w, h) {
  const p = state.plane;
  // Nose and prop arc.
  ctx.fillStyle = '#c22737';
  ctx.beginPath();
  ctx.moveTo(w * 0.40, h);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w * 0.60, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f4f7f9';
  ctx.fillRect(w * 0.485, h * 0.74, w * 0.03, h * 0.2);
  ctx.save();
  ctx.translate(w / 2, h * 0.70);
  ctx.rotate(state.time * (6 + p.throttle * 40));
  ctx.fillStyle = 'rgba(220,235,245,0.20)';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.16, h * 0.035, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
  // Wing roots at the frame edges.
  ctx.fillStyle = '#a51f2d';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.30); ctx.lineTo(w * 0.20, h * 0.40); ctx.lineTo(w * 0.20, h * 0.47); ctx.lineTo(0, h * 0.40);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, h * 0.30); ctx.lineTo(w * 0.80, h * 0.40); ctx.lineTo(w * 0.80, h * 0.47); ctx.lineTo(w, h * 0.40);
  ctx.closePath(); ctx.fill();
  void p;
}

export { makeCamera, project };
