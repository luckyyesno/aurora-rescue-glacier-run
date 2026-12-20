// The lit instrument HUD for Aurora Rescue: compass tape, speed and altitude
// tapes, an attitude ball, throttle/fuel/hull bars, the mission card, a
// valley minimap, warnings, and the title / pause / end screens.

import { WORLD } from './world.js';

const TAU = Math.PI * 2;

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(6,22,34,${alpha})`;
  ctx.strokeStyle = 'rgba(140,220,200,0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function headingDeg(heading) {
  return ((heading * 180 / Math.PI) % 360 + 360) % 360;
}

export function drawHud(ctx, state, w, h) {
  const p = state.plane;
  drawCompassTape(ctx, state, w);
  drawTape(ctx, 26, h * 0.385, 'KT', Math.round(p.speed * 1.94), 10);
  drawTape(ctx, w - 104, h * 0.385, 'FT', Math.round(p.alt * 3.28), 100);
  drawMissionCard(ctx, state, w);
  drawMinimap(ctx, state, w, h);
  drawInstrumentPanel(ctx, state, w, h);
  drawTargetMarker(ctx, state, w, h);
  if (state.message && state.time < state.messageUntil) {
    ctx.font = '700 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(4,18,28,0.55)';
    const tw = ctx.measureText(state.message).width + 44;
    ctx.beginPath(); ctx.roundRect(w / 2 - tw / 2, h * 0.155, tw, 42, 12); ctx.fill();
    ctx.fillStyle = '#ffe9b0';
    ctx.fillText(state.message, w / 2, h * 0.155 + 29);
  }
  const warnings = [];
  if (p.stalled) warnings.push('STALL');
  if (p.terrainWarn) warnings.push('TERRAIN');
  if (p.fuel < 18) warnings.push('LOW FUEL');
  if (warnings.length && state.mode === 'fly') {
    if (Math.floor(state.time * 2.4) % 2 === 0) {
      ctx.font = '800 27px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5147';
      ctx.fillText(warnings.join('   ·   '), w / 2, h * 0.235);
    }
  }
}

function drawCompassTape(ctx, state, w) {
  const cx = w / 2, y = 18, tapeW = Math.min(560, w * 0.5);
  panel(ctx, cx - tapeW / 2, y, tapeW, 44, 0.66);
  const deg = headingDeg(state.plane.heading);
  ctx.save();
  ctx.beginPath(); ctx.rect(cx - tapeW / 2 + 4, y, tapeW - 8, 44); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -70; d <= 70; d += 5) {
    const value = ((Math.round(deg / 5) * 5 + d) % 360 + 360) % 360;
    const x = cx + (d - (deg - Math.round(deg / 5) * 5)) * 3.6;
    const major = value % 30 === 0;
    ctx.strokeStyle = major ? '#cfeee2' : 'rgba(160,210,200,0.5)';
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath();
    ctx.moveTo(x, y + 30);
    ctx.lineTo(x, y + (major ? 18 : 24));
    ctx.stroke();
    if (major) {
      const label = value === 0 ? 'N' : value === 90 ? 'E' : value === 180 ? 'S'
        : value === 270 ? 'W' : String(value / 10).padStart(2, '0');
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.fillStyle = value === 0 ? '#ffd166' : '#dff3ec';
      ctx.fillText(label, x, y + 15);
    }
  }
  ctx.restore();
  // Lubber line and numeric heading.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(cx - 7, y + 44); ctx.lineTo(cx + 7, y + 44); ctx.lineTo(cx, y + 34);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(Math.round(deg)).padStart(3, '0') + '°', cx, y + 63);
  // Target bug on the tape.
  if (state.target) {
    const rel = ((state.target.bearingDeg - deg + 540) % 360) - 180;
    if (Math.abs(rel) < 72) {
      const x = cx + rel * 3.6;
      ctx.fillStyle = '#7bf1a8';
      ctx.beginPath();
      ctx.moveTo(x, y + 6); ctx.lineTo(x - 6, y - 4); ctx.lineTo(x + 6, y - 4);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawTape(ctx, x, y, unit, value, step) {
  const tapeH = 196;
  panel(ctx, x, y, 78, tapeH, 0.62);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 3, y + 4, 72, tapeH - 8); ctx.clip();
  ctx.textAlign = 'right';
  const base = Math.round(value / step) * step;
  for (let i = -5; i <= 5; i++) {
    const v = base + i * step;
    if (v < 0) continue;
    const yy = y + tapeH / 2 - (v - value) * (step === 10 ? 2.1 : 0.21);
    ctx.strokeStyle = 'rgba(170,220,205,0.65)';
    ctx.beginPath(); ctx.moveTo(x + 56, yy); ctx.lineTo(x + 70, yy); ctx.stroke();
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillStyle = '#cfeee2';
    ctx.fillText(String(v), x + 52, yy + 5);
  }
  ctx.restore();
  // Current value box.
  ctx.fillStyle = '#0d3a2e';
  ctx.strokeStyle = '#7bf1a8';
  ctx.beginPath(); ctx.roundRect(x + 6, y + tapeH / 2 - 19, 66, 38, 7); ctx.fill(); ctx.stroke();
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(value), x + 39, y + tapeH / 2 + 2);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#9fe8c8';
  ctx.fillText(unit, x + 39, y + tapeH / 2 + 15);
}

function drawMissionCard(ctx, state, w) {
  const x = 26, y = 84, cardW = 252;
  panel(ctx, x, y, cardW, 118, 0.70);
  ctx.textAlign = 'left';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillStyle = '#7bf1a8';
  ctx.fillText('RESCUE MISSION', x + 14, y + 24);
  ctx.font = '600 15px system-ui, sans-serif';
  WORLD.camps.forEach((camp, i) => {
    const yy = y + 48 + i * 22;
    ctx.fillStyle = state.rescued[i] ? '#7bf1a8' : '#e8f4f0';
    ctx.fillText((state.rescued[i] ? '✓ ' : '○ ') + camp.name, x + 14, yy);
    ctx.fillStyle = camp.color;
    ctx.beginPath(); ctx.arc(x + cardW - 20, yy - 5, 5, 0, TAU); ctx.fill();
  });
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#b9d9d2';
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  ctx.fillText(
    `Score ${state.score}   ·   ${mins}:${String(secs).padStart(2, '0')}`,
    x + 14, y + 48 + 3 * 22 + 2,
  );
  void w;
}

function drawMinimap(ctx, state, w, h) {
  const size = 150;
  const x = w - size - 26, y = 84;
  panel(ctx, x, y, size, size + 24, 0.70);
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#7bf1a8';
  ctx.fillText('GLACIER VALLEY', x + 12, y + 19);
  const mapX = (wx) => x + size / 2 + wx / 62;
  const mapY = (wz) => y + 24 + size - (wz + 1400) / 62;
  // Fjord channel.
  ctx.fillStyle = 'rgba(120,190,220,0.35)';
  ctx.fillRect(mapX(-520), y + 26, 1040 / 62, size - 4);
  // Runway.
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(mapX(-35), mapY(450), 70 / 62 + 2, 900 / 62);
  // Camps.
  WORLD.camps.forEach((camp, i) => {
    ctx.fillStyle = state.rescued[i] ? '#4c7a68' : camp.color;
    ctx.beginPath();
    ctx.arc(mapX(camp.x), mapY(camp.z), 6, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  });
  // The plane, as a heading arrow.
  const px = mapX(state.plane.x), py = mapY(state.plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#dff3ec';
  ctx.fillText('N', x + size - 20, y + 40);
  void h;
}

function bar(ctx, x, y, w, label, frac, color) {
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#b9d9d2';
  ctx.fillText(label, x, y - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(4, w * Math.max(0, Math.min(1, frac))), 9, 4); ctx.fill();
}

function drawInstrumentPanel(ctx, state, w, h) {
  const p = state.plane;
  const panelW = Math.min(620, w * 0.62);
  const x = w / 2 - panelW / 2;
  const y = h - 118;
  panel(ctx, x, y, panelW, 104, 0.80);

  // Attitude ball.
  const ax = x + 66, ay = y + 52, ar = 40;
  ctx.save();
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, TAU); ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-p.bank);
  const pitchPx = p.pitch * 130;
  ctx.fillStyle = '#2b6ea8';
  ctx.fillRect(-ar - 8, -ar - 30 + pitchPx, (ar + 8) * 2, ar + 30);
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-ar - 8, pitchPx, (ar + 8) * 2, ar + 30);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-ar, pitchPx); ctx.lineTo(ar, pitchPx); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(160,220,205,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ax, ay, ar, 0, TAU); ctx.stroke();
  // Fixed aircraft symbol.
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(ax - 26, ay); ctx.lineTo(ax - 9, ay); ctx.lineTo(ax, ay + 6);
  ctx.lineTo(ax + 9, ay); ctx.lineTo(ax + 26, ay);
  ctx.stroke();
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b9d9d2';
  ctx.fillText('ATTITUDE', ax, y + 99);

  // Bars: throttle, fuel, hull.
  const bx = x + 132, bw = panelW - 330;
  bar(ctx, bx, y + 26, bw, 'THROTTLE  W / S', p.throttle, '#7bf1a8');
  bar(ctx, bx, y + 56, bw, 'FUEL', p.fuel / 100, p.fuel < 18 ? '#ff5147' : '#ffd166');
  bar(ctx, bx, y + 86, bw, 'HULL', p.hull / 100, p.hull < 35 ? '#ff5147' : '#6fd3e7');

  // Vertical speed and ground clearance readouts.
  const rx = x + panelW - 168;
  ctx.textAlign = 'left';
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#b9d9d2';
  ctx.fillText('VERT SPEED', rx, y + 24);
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const vsi = Math.round(p.vspeed * 196.85);
  ctx.fillText((vsi >= 0 ? '+' : '') + vsi + ' fpm', rx, y + 48);
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.fillStyle = '#b9d9d2';
  ctx.fillText('ABOVE SNOW', rx, y + 70);
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillStyle = p.agl < 60 ? '#ffb3ab' : '#ffffff';
  ctx.fillText(Math.max(0, Math.round(p.agl * 3.28)) + ' ft', rx, y + 94);
}

function drawTargetMarker(ctx, state, w, h) {
  if (!state.target || state.mode !== 'fly') return;
  const rel = ((state.target.bearingDeg - headingDeg(state.plane.heading) + 540) % 360) - 180;
  const clamped = Math.max(-62, Math.min(62, rel));
  const x = w / 2 + clamped * (w * 0.0072);
  const y = h * 0.30;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = '#7bf1a8';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(-11, -11, 22, 22);
  ctx.restore();
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dff3ec';
  const dist = state.target.dist > 950
    ? (state.target.dist / 1000).toFixed(1) + ' km'
    : Math.round(state.target.dist) + ' m';
  ctx.fillText(state.target.name + '  ' + dist, x, y + 34);
  if (Math.abs(rel) > 62) {
    ctx.fillStyle = '#7bf1a8';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(rel > 0 ? '›' : '‹', x + (rel > 0 ? 30 : -30), y + 7);
  }
}

export function drawTitle(ctx, state, w, h) {
  ctx.fillStyle = 'rgba(3,14,24,0.38)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(64,255,170,0.65)';
  ctx.shadowBlur = 26;
  ctx.fillText('AURORA RESCUE', w / 2, h * 0.24);
  ctx.shadowBlur = 0;
  ctx.font = '700 25px system-ui, sans-serif';
  ctx.fillStyle = '#9fe8c8';
  ctx.fillText('G L A C I E R   R U N', w / 2, h * 0.24 + 42);
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillStyle = '#e8f4f0';
  ctx.fillText('Three climbers are stranded under the aurora. Fly the ski plane,', w / 2, h * 0.24 + 88);
  ctx.fillText('winch each one off the glacier, then land back on the ice runway.', w / 2, h * 0.24 + 114);

  const boxW = Math.min(660, w * 0.8);
  panel(ctx, w / 2 - boxW / 2, h * 0.52, boxW, 168, 0.78);
  ctx.font = '600 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#dff3ec';
  const lines = [
    'W / S  throttle        ↑ / ↓  climb / descend        ← / →  bank & turn',
    'Mouse hold  steer toward pointer        E  hold to winch (low & slow)',
    'Space  searchlight        C  chase / cockpit        P  pause        M  mute',
    'Winch window: under 190 ft above the snow, slower than 105 kt, near the flare.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.52 + 40 + i * 32));

  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = `rgba(255,209,102,${pulse})`;
  ctx.fillText('Press ENTER to start the rescue', w / 2, h * 0.52 + 216);
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(3,14,24,0.55)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', w / 2, h * 0.44);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = '#dff3ec';
  ctx.fillText('P or Enter to fly on  ·  R to restart the rescue', w / 2, h * 0.44 + 44);
}

export function drawEnd(ctx, state, w, h) {
  const won = state.mode === 'won';
  ctx.fillStyle = won ? 'rgba(4,26,20,0.52)' : 'rgba(30,8,10,0.58)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillStyle = won ? '#7bf1a8' : '#ff8a80';
  ctx.fillText(won ? 'ALL CLIMBERS SAFE' : 'DOWN ON THE ICE', w / 2, h * 0.34);
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillStyle = '#e8f4f0';
  ctx.fillText(state.endReason, w / 2, h * 0.34 + 44);
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(
    `Score ${state.score}   ·   Rescued ${state.rescued.filter(Boolean).length}/3   ·   Time ${mins}:${String(secs).padStart(2, '0')}`,
    w / 2, h * 0.34 + 92,
  );
  const pulse = 0.72 + 0.28 * Math.sin(state.time * 3.4);
  ctx.font = '800 23px system-ui, sans-serif';
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.fillText('Press ENTER to fly again', w / 2, h * 0.34 + 148);
}
