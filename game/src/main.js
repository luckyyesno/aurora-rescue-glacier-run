// Aurora Rescue: Glacier Run — a polar-night ski-plane rescue game.
// Take off from the ice runway, winch three stranded climbers off the
// glacier benches, and land back on the ice before fuel or hull runs out.

import { WORLD, terrainHeight, campGroundY, buildProps, buildSky } from './world.js';
import { drawSky, drawTerrain, drawPlane, makeCamera } from './render.js';
import { drawHud, drawTitle, drawPause, drawEnd } from './hud.js';
import { RescueAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const audio = new RescueAudio();

let W = 1280, H = 760;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function freshPlane() {
  return {
    x: 0, z: -330, alt: 2.2, heading: 0, bank: 0, pitch: 0,
    speed: 0, throttle: 0, vspeed: 0, agl: 2.2,
    fuel: 100, hull: 100, stalled: false, terrainWarn: false,
    airborne: false, grounded: true, airTime: 0,
  };
}

const state = {
  mode: 'title',           // title | fly | paused | won | crashed
  time: 0,
  elapsed: 0,
  plane: freshPlane(),
  rescued: [false, false, false],
  score: 0,
  camera: 'chase',
  searchlight: true,
  winch: { active: false, progress: 0, campIndex: -1 },
  target: null,
  message: '',
  messageUntil: 0,
  endReason: '',
  props: buildProps(),
  sky: buildSky(),
  shake: 0,
};

function say(text, seconds = 3.4) {
  state.message = text;
  state.messageUntil = state.time + seconds;
  statusEl.textContent = text;
}

function resetRun() {
  state.demoWinch = false;
  state.plane = freshPlane();
  state.rescued = [false, false, false];
  state.score = 0;
  state.elapsed = 0;
  state.winch = { active: false, progress: 0, campIndex: -1 };
  state.endReason = '';
  state.shake = 0;
}

function startRun() {
  resetRun();
  state.mode = 'fly';
  audio.start();
  say('Full throttle with W — rotate at 55 kt, follow the green diamond', 5);
}

// ---- input ---------------------------------------------------------------
const keys = new Set();
const mouse = { down: false, x: 0, y: 0 };

window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  audio.start();
  if (k === 'enter') {
    if (state.mode === 'title' || state.mode === 'won' || state.mode === 'crashed') startRun();
    else if (state.mode === 'paused') state.mode = 'fly';
  } else if (k === 'p' || k === 'escape') {
    if (state.mode === 'fly') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'fly';
  } else if (k === 'r' && state.mode !== 'title') {
    startRun();
  } else if (k === 'c') {
    state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
    say(state.camera === 'chase' ? 'Chase view' : 'Cockpit view', 1.6);
  } else if (k === ' ') {
    state.searchlight = !state.searchlight;
  } else if (k === 'm') {
    say(audio.toggleMute() ? 'Sound off' : 'Sound on', 1.4);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener('pointerdown', (e) => {
  mouse.down = true; mouse.x = e.clientX; mouse.y = e.clientY;
  audio.start();
  if (state.mode === 'title' || state.mode === 'won' || state.mode === 'crashed') startRun();
});
window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });
window.addEventListener('pointerup', () => { mouse.down = false; });

// ---- flight model ---------------------------------------------------------
function updatePlane(dt) {
  const p = state.plane;
  if (keys.has('w')) p.throttle = Math.min(1, p.throttle + dt * 0.55);
  if (keys.has('s')) p.throttle = Math.max(0, p.throttle - dt * 0.7);

  let bankTarget = 0;
  if (keys.has('arrowleft') || keys.has('a')) bankTarget = -0.72;
  if (keys.has('arrowright') || keys.has('d')) bankTarget = 0.72;
  let pitchTarget = 0;
  if (keys.has('arrowup')) pitchTarget = 0.30;
  if (keys.has('arrowdown')) pitchTarget = -0.34;
  if (mouse.down && state.mode === 'fly') {
    bankTarget = Math.max(-0.8, Math.min(0.8, (mouse.x / W - 0.5) * 2.2));
    pitchTarget = Math.max(-0.36, Math.min(0.32, (0.52 - mouse.y / H) * 1.1));
  }
  const ease = Math.min(1, dt * 3.2);
  p.bank += (bankTarget - p.bank) * ease;
  p.pitch += (pitchTarget - p.pitch) * Math.min(1, dt * 2.6);

  const groundY = terrainHeight(p.x, p.z);
  p.agl = p.alt - groundY;

  if (p.grounded) {
    // Rolling on skis: accelerate with throttle, drag with the snow.
    const accel = p.throttle * 17 - p.speed * 0.16 - 1.1;
    p.speed = Math.max(0, p.speed + accel * dt);
    p.alt = groundY + 2.2;
    p.vspeed = 0;
    p.heading += p.bank * dt * Math.min(0.5, p.speed / 60);
    if (p.speed > 29 && p.pitch > 0.10) {
      p.grounded = false;
      p.airborne = true;
      p.airTime = 0;
      p.vspeed = 2.4;
      p.alt = groundY + 3.4;
      say('Airborne — climb away, Camp Sleet is north-west', 3.6);
    }
  } else {
    p.airTime += dt;
    const targetSpeed = 16 + p.throttle * 62;
    p.speed += (targetSpeed - p.speed) * dt * 0.35;
    p.speed -= p.pitch * 26 * dt;                    // climbing bleeds speed
    p.stalled = p.speed < 25 && p.agl > 12;
    if (p.stalled) {
      p.pitch = Math.max(-0.42, p.pitch - dt * 0.9);
      if (Math.random() < dt * 2) audio.warning();
    }
    const lift = Math.max(0, (p.speed - 20) / 46);
    p.vspeed = p.pitch * p.speed * 0.62 * lift - (p.stalled ? 9 : 0);
    p.alt += p.vspeed * dt;
    p.heading += Math.tan(p.bank) * dt * (p.speed / 150) * 1.55;
  }

  p.x += Math.sin(p.heading) * p.speed * dt;
  p.z += Math.cos(p.heading) * p.speed * dt;
  p.x = Math.max(-WORLD.bounds, Math.min(WORLD.bounds, p.x));
  p.z = Math.max(-WORLD.bounds, Math.min(WORLD.bounds, p.z));
  p.heading = ((p.heading % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

  p.fuel = Math.max(0, p.fuel - dt * (0.22 + p.throttle * 0.85));
  if (p.fuel <= 0) {
    p.throttle = 0;
    if (!p.grounded && p.agl > 4) say('Fuel exhausted — glide for the ice!', 4);
  }
  p.terrainWarn = !p.grounded && p.agl < 42 && p.vspeed < 2;

  checkGroundContact(groundY);
  checkSpires();
}

function onRunway(p) {
  const r = WORLD.runway;
  return Math.abs(p.x - r.x) < r.width / 2 + 16 && Math.abs(p.z - r.z) < r.length / 2 + 30;
}

function checkGroundContact(groundY) {
  const p = state.plane;
  if (p.grounded) return;
  if (p.alt > groundY + 2.2) return;
  if (p.airTime < 1.4 && p.vspeed >= 0) return;   // just lifted off
  const gentle = p.vspeed > -9;
  const slowEnough = p.speed < 52;
  const aligned = Math.abs(((p.heading * 180 / Math.PI + 540) % 360) - 180) > 150
    || headingNear(p.heading, 0) || headingNear(p.heading, Math.PI);
  if (onRunway(p) && gentle && slowEnough && Math.abs(p.bank) < 0.3) {
    p.grounded = true;
    p.alt = groundY + 2.2;
    p.vspeed = 0;
    state.shake = 0.25;
    audio.thud();
    if (state.rescued.every(Boolean)) {
      finishRun(true, 'Touchdown on the ice with all three climbers aboard.');
    } else if (state.elapsed > 20) {
      say('Back on the ice — throttle up and go again, or rescue first', 3.6);
      p.hull = Math.min(100, p.hull + 12);
      p.fuel = Math.min(100, p.fuel + 25);
    }
    return;
  }
  if (!onRunway(p) && gentle && p.speed < 34 && Math.abs(p.bank) < 0.25 && groundY < 90) {
    // A rough ski landing on flat snow: survivable, costly.
    p.grounded = true;
    p.alt = groundY + 2.2;
    p.vspeed = 0;
    p.hull -= 18;
    state.shake = 0.6;
    audio.thud();
    say('Rough snow landing — hull damaged, throttle up to take off again', 4);
    if (p.hull <= 0) finishRun(false, 'The airframe gave up on the snowfield.');
    return;
  }
  void aligned;
  finishRun(false, onRunway(p)
    ? 'Came in too hot and cartwheeled on the ice runway.'
    : 'Flew into the glacier. The aurora keeps the watch.');
}

function headingNear(heading, target) {
  let d = Math.abs(heading - target) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d < 0.42;
}

function checkSpires() {
  const p = state.plane;
  if (p.grounded) return;
  for (const spire of state.props.spires) {
    const d = Math.hypot(p.x - spire.x, p.z - spire.z);
    if (d < 20 && p.alt < spire.h + spire.tall) {
      p.hull -= 34;
      state.shake = 0.9;
      audio.thud();
      say('Clipped an ice spire!', 2.6);
      p.x += Math.sin(p.heading + Math.PI / 2) * 46;
      p.z += Math.cos(p.heading + Math.PI / 2) * 46;
      if (p.hull <= 0) finishRun(false, 'An ice spire tore the wing off.');
      break;
    }
  }
}

// ---- rescue winch ---------------------------------------------------------
function updateWinch(dt) {
  const p = state.plane;
  const idx = state.rescued.findIndex((r) => !r);
  if (idx === -1) {
    state.target = {
      name: 'Ice runway', x: 0, z: 0,
      dist: Math.hypot(p.x, p.z),
      bearingDeg: bearingTo(0, 0),
    };
    state.winch.active = false;
    return;
  }
  const camp = WORLD.camps[idx];
  const dist = Math.hypot(p.x - camp.x, p.z - camp.z);
  state.target = { name: camp.name, x: camp.x, z: camp.z, dist, bearingDeg: bearingTo(camp.x, camp.z) };

  const aglCamp = p.alt - campGroundY(camp);
  const inWindow = !p.grounded && dist < 240 && aglCamp > 14 && aglCamp < 58 && p.speed < 54;
  if (inWindow && (keys.has('e') || state.demoWinch)) {
    if (!state.winch.active) {
      state.winch = { active: true, progress: 0, campIndex: idx };
      say('Winch running — hold her steady…', 2.4);
    }
    state.winch.progress += dt / 3.2;
    if (state.winch.progress >= 1) {
      state.rescued[idx] = true;
      state.winch.active = false;
      state.winch.progress = 0;
      const bonus = Math.max(120, 420 - Math.floor(state.elapsed / 2));
      state.score += bonus;
      audio.rescueChime();
      say(idx === 2
        ? 'Last climber aboard! Head south and land on the ice runway'
        : `${camp.name} climber aboard! +${bonus} — next beacon lit`, 4.4);
    }
  } else if (state.winch.active) {
    state.winch.active = false;
    state.winch.progress = 0;
    say('Winch slipped — get low, slow and close, hold E', 3.2);
  } else if (dist < 420 && !p.grounded) {
    say(`Over ${camp.name}: below 190 ft, under 105 kt, hold E to winch`, 1.2);
  }
}

function bearingTo(x, z) {
  const p = state.plane;
  return ((Math.atan2(x - p.x, z - p.z) * 180 / Math.PI) + 360) % 360;
}

function finishRun(won, reason) {
  if (state.mode !== 'fly') return;
  state.mode = won ? 'won' : 'crashed';
  state.endReason = reason;
  if (won) {
    state.score += Math.round(state.plane.fuel * 4 + state.plane.hull * 3);
    audio.rescueChime();
  } else {
    audio.thud();
    state.shake = 1.2;
  }
  statusEl.textContent = reason;
}

// ---- screenshot scenes -----------------------------------------------------
// ?shot=title|aurora|winch|landing stages a real moment of the game so the
// entry screenshots are honest renders of this code.
function stageShot(name) {
  resetRun();
  const p = state.plane;
  if (name === 'title') {
    state.mode = 'title';
    Object.assign(p, { x: -140, z: -620, alt: 120, heading: 0.12, speed: 52, throttle: 0.72, pitch: 0.06, bank: -0.18, grounded: false, airborne: true });
  } else if (name === 'aurora') {
    state.mode = 'fly';
    state.elapsed = 96;
    Object.assign(p, { x: -250, z: 1880, alt: 205, heading: -0.42, speed: 47, throttle: 0.72, pitch: 0.05, bank: -0.30, grounded: false, airborne: true, fuel: 86 });
  } else if (name === 'winch') {
    state.mode = 'fly';
    state.elapsed = 210;
    state.rescued = [true, false, false];
    state.score = 390;
    const camp = WORLD.camps[1];
    Object.assign(p, {
      x: camp.x - 150, z: camp.z - 175, alt: campGroundY(camp) + 40,
      heading: 0.71, speed: 37, throttle: 0.44, pitch: 0.02, bank: 0.14,
      grounded: false, airborne: true, fuel: 71,
    });
    state.winch = { active: true, progress: 0.30, campIndex: 1 };
    state.demoWinch = true;
  } else if (name === 'landing') {
    state.mode = 'fly';
    state.elapsed = 420;
    state.rescued = [true, true, true];
    state.score = 1180;
    Object.assign(p, { x: 14, z: -1150, alt: 96, heading: 0.015, speed: 41, throttle: 0.34, pitch: -0.10, bank: 0.03, grounded: false, airborne: true, fuel: 44, airTime: 400 });
  }
  state.time = 14.25;
  updateTargetOnly();
}

function updateTargetOnly() {
  const idx = state.rescued.findIndex((r) => !r);
  if (idx === -1) {
    state.target = { name: 'Ice runway', x: 0, z: 0, dist: Math.hypot(state.plane.x, state.plane.z), bearingDeg: bearingTo(0, 0) };
  } else {
    const camp = WORLD.camps[idx];
    state.target = {
      name: camp.name, x: camp.x, z: camp.z,
      dist: Math.hypot(state.plane.x - camp.x, state.plane.z - camp.z),
      bearingDeg: bearingTo(camp.x, camp.z),
    };
  }
  const p = state.plane;
  p.agl = p.alt - terrainHeight(p.x, p.z);
}

const shotParam = new URLSearchParams(location.search).get('shot');
if (shotParam) stageShot(shotParam);
else {
  // Title backdrop: the plane already flying the valley.
  stageShot('title');
}

// ---- main loop --------------------------------------------------------------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;

  if (state.mode === 'fly') {
    state.elapsed += dt;
    updatePlane(dt);
    updateWinch(dt);
    if (state.plane.fuel <= 0 && state.plane.grounded && state.plane.speed < 2) {
      finishRun(false, 'Out of fuel on the ice, short of home.');
    }
  } else if (state.mode === 'title') {
    // Gentle autopilot for the title backdrop.
    const p = state.plane;
    p.heading = 0.12 + Math.sin(state.time * 0.16) * 0.22;
    p.bank = Math.cos(state.time * 0.16) * -0.24;
    p.x += Math.sin(p.heading) * p.speed * dt;
    p.z += Math.cos(p.heading) * p.speed * dt;
    if (p.z > 3400) { p.z = -700; p.x = -140; }
    p.alt = Math.max(terrainHeight(p.x, p.z) + 85, 150 + Math.sin(state.time * 0.3) * 22);
    p.agl = p.alt - terrainHeight(p.x, p.z);
    updateTargetOnly();
  }
  state.shake = Math.max(0, state.shake - dt * 1.8);
  audio.update(state.plane.throttle, state.plane.speed, state.mode === 'fly');

  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 10);
  }
  drawSky(ctx, state, W, H);
  const cam = makeCamera(state, W, H);
  drawTerrain(ctx, state, cam, W, H);
  drawPlane(ctx, state, W, H);
  ctx.restore();

  if (state.mode === 'title') drawTitle(ctx, state, W, H);
  else {
    drawHud(ctx, state, W, H);
    if (state.mode === 'paused') drawPause(ctx, W, H);
    if (state.mode === 'won' || state.mode === 'crashed') drawEnd(ctx, state, W, H);
  }
}
requestAnimationFrame(frame);

// Exposed for automated play-testing of the real input paths.
window.__auroraRescue = { state, startRun, stageShot };
