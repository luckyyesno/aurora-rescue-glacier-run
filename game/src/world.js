// The polar-night world of Aurora Rescue: a glacier fjord, an ice runway,
// three stranded-climber camps, pine forest, cabins and ice spires.
// Everything is deterministic: the same seed always builds the same valley.

export const WORLD = {
  // Ice runway: a flat strip on the frozen fjord, heading north (heading 0).
  runway: { x: 0, z: 0, length: 900, width: 70, heading: 0 },
  // Rescue camps, north of the runway, each with one climber to winch up.
  camps: [
    { name: 'Camp Sleet', x: -650, z: 2600, color: '#ffd166' },
    { name: 'Camp Rime', x: 900, z: 4300, color: '#7bf1a8' },
    { name: 'Camp Hoarfrost', x: -350, z: 6200, color: '#ff8fab' },
  ],
  bounds: 9000,
};

function hash2(x, z) {
  let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function smoothNoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z);
  const xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi);
  const c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function smoothstep(a, b, v) {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

// Terrain height in metres. A flat frozen fjord runs north-south down the
// middle; glacier ridges rise on both sides and close in far to the north.
export function terrainHeight(x, z) {
  const side = Math.abs(x);
  const fjord = smoothstep(500, 2400, side);            // 0 on the ice, 1 on the ridges
  const northWall = smoothstep(7000, 9200, z);          // the valley head
  const southWall = smoothstep(-2600, -4600, z);
  let h = fjord * (260 + 520 * smoothNoise(x / 1400, z / 1400));
  h += fjord * 180 * smoothNoise(x / 420 + 9, z / 420);
  h += northWall * 700 * (0.5 + smoothNoise(x / 900 + 3, 7));
  h += southWall * 500;
  h += 26 * smoothNoise(x / 300, z / 300) * (1 - fjord); // gentle pressure ridges on the ice
  // Flatten a shelf at each rescue camp so a low winch pass is possible.
  for (const camp of WORLD.camps) {
    const d = Math.hypot(x - camp.x, z - camp.z);
    const shelf = 1 - smoothstep(180, 620, d);
    if (shelf > 0) h = h * (1 - shelf) + campShelfHeight(camp) * shelf;
  }
  // The runway and its apron are dead flat.
  const rd = Math.max(Math.abs(x - WORLD.runway.x) - 130, Math.abs(z - WORLD.runway.z) - 620);
  const flat = 1 - smoothstep(0, 420, rd);
  if (flat > 0) h = h * (1 - flat);
  return h;
}

function campShelfHeight(camp) {
  // Fixed shelf heights, chosen so camps sit on visible benches above the fjord.
  if (camp.name === 'Camp Sleet') return 46;
  if (camp.name === 'Camp Rime') return 88;
  return 132;
}

export function campGroundY(camp) { return campShelfHeight(camp); }

// Scattered props, generated once. Trees hug the lower slopes, ice spires
// guard the glacier benches, cabins glow along the fjord shore.
export function buildProps() {
  const trees = [], spires = [], cabins = [];
  let seed = 20261220;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 900; i++) {
    const x = (rand() * 2 - 1) * 5200;
    const z = -1800 + rand() * 9800;
    const h = terrainHeight(x, z);
    if (h < 14 || h > 330) continue;
    if (Math.abs(x) < 260 && Math.abs(z) < 800) continue;
    trees.push({ x, z, h, s: 0.7 + rand() * 0.9 });
  }
  for (let i = 0; i < 130; i++) {
    const x = (rand() * 2 - 1) * 4600;
    const z = 600 + rand() * 7200;
    const h = terrainHeight(x, z);
    if (h < 30) continue;
    let nearCamp = false;
    for (const camp of WORLD.camps) {
      if (Math.hypot(x - camp.x, z - camp.z) < 420) nearCamp = true;
    }
    if (nearCamp) continue;
    spires.push({ x, z, h, tall: 34 + rand() * 66, lean: (rand() - 0.5) * 0.35 });
  }
  const cabinSpots = [
    [-420, -300], [460, 500], [-520, 1300], [560, 2100],
    [-480, 3400], [620, 5200], [-700, 5400], [430, -900],
  ];
  for (const [x, z] of cabinSpots) {
    cabins.push({ x, z, h: terrainHeight(x, z), rot: rand() * Math.PI });
  }
  return { trees, spires, cabins };
}

// Aurora ribbons and stars, fixed in the sky so screenshots are stable.
export function buildSky() {
  const stars = [];
  let seed = 777001;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (let i = 0; i < 260; i++) {
    stars.push({ az: rand() * Math.PI * 2, el: 0.12 + rand() * 1.2, r: 0.6 + rand() * 1.5, tw: rand() * 6.28 });
  }
  return { stars };
}
