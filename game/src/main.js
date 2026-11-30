// Ember Isle — entry point. Owns the game loop, the day/night clock,
// wraith spawning, the camera, particles, toasts and the scripted
// ?shot= scenes used for honest screenshots of real gameplay states.
import { makeRng, clamp } from './rng.js';
import { makeWorld, TILE, WORLD_W, WORLD_H } from './world.js';
import { makeInput } from './input.js';
import { makePlayer, updatePlayer, healNearFire } from './player.js';
import { makeWraiths, spawnWraith, updateWraiths, swingHit } from './creatures.js';
import { RECIPES, canAfford, costText, makeBuildings, build, nearestBuilding, safeLightAt } from './crafting.js';
import { drawGame } from './render.js';
import { makeAudio } from './audio.js';

const VIEW_W = 1280;
const VIEW_H = 800;
const DAY_LEN = 100; // seconds of daylight
const NIGHT_LEN = 60; // seconds of night
const CYCLE = DAY_LEN + NIGHT_LEN;

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 20261130);

const rng = makeRng(seed);
const world = makeWorld(seed);
const player = makePlayer(world);
const wraiths = makeWraiths();
const buildings = makeBuildings();
const input = makeInput(canvas);
const audio = makeAudio();

const game = {
  world,
  player,
  wraiths,
  buildings,
  camera: { x: 0, y: 0 },
  time: 0,
  day: 1,
  dayFrac: 0.15,
  isNight: false,
  nightAlpha: 0,
  particles: [],
  toastText: '',
  toastUntil: 0,
  buildOpen: false,
  outcome: null,
  outcomeText: '',
  shakeMag: 0,
  wraithsSpawned: 0,
  signalLit: false,
  recipes: { RECIPES, canAfford, costText },
  dayTime: 0,
  toast(msg) {
    this.toastText = msg;
    this.toastUntil = this.time + 3.2;
  },
  blip(freq) {
    audio.blip(freq);
  },
  shake(mag) {
    this.shakeMag = Math.max(this.shakeMag, mag);
  },
  inSafeLight(x, y) {
    return safeLightAt(buildings, player, x, y);
  },
  swingHit(p, w) {
    swingHit(wraiths, p, this);
  },
  nearestThreat(x, y, maxDist) {
    let best = null;
    let bestD = maxDist;
    for (const w of wraiths) {
      const d = Math.hypot(w.x - x, w.y - y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    return best;
  },
  onGather() {
    // Gathering is its own reward; the HUD shows the new count.
  },
};

function updateClock(dt) {
  game.dayTime += dt;
  const t = game.dayTime % CYCLE;
  game.day = 1 + Math.floor(game.dayTime / CYCLE);
  game.isNight = t >= DAY_LEN;
  game.dayFrac = game.isNight ? (t - DAY_LEN) / NIGHT_LEN : t / DAY_LEN;
  // Darkness fades in at dusk and out at dawn.
  const target = game.isNight ? 0.82 : 0;
  const rate = game.isNight ? 0.5 : 0.8;
  game.nightAlpha = clamp(game.nightAlpha + (target - game.nightAlpha) * Math.min(1, dt * rate * 4), 0, 0.85);
  // A new dawn washes fresh driftwood and shells ashore.
  if (game.dayTime > 0 && Math.floor(game.dayTime / CYCLE) !== Math.floor((game.dayTime - dt) / CYCLE)) {
    world.washUp(rng);
    game.toast(`Dawn of day ${game.day} — fresh driftwood washed ashore`);
  }
}

function updateSpawns(dt) {
  if (!game.isNight) return;
  // Wraiths rise from the tide: a few per night, more as days pass.
  const want = Math.min(2 + game.day, 6);
  if (game.wraithsSpawned < want && Math.random() < dt * 0.55) {
    const edge = Math.floor(Math.random() * 4);
    let x;
    let y;
    if (edge === 0) {
      x = Math.random() * WORLD_W * TILE;
      y = TILE * 2;
    } else if (edge === 1) {
      x = Math.random() * WORLD_W * TILE;
      y = (WORLD_H - 2) * TILE;
    } else if (edge === 2) {
      x = TILE * 2;
      y = Math.random() * WORLD_H * TILE;
    } else {
      x = (WORLD_W - 2) * TILE;
      y = Math.random() * WORLD_H * TILE;
    }
    spawnWraith(wraiths, x, y, rng);
    game.wraithsSpawned++;
  }
}

function updateParticles(dt) {
  // Rain drifts in on some days; mist hangs at night; fires shed embers.
  if (!game.isNight && Math.random() < dt * 0.12 && game.particles.filter((p) => p.kind === 'rain').length < 60) {
    game.particles.push({ kind: 'rain', x: game.camera.x + Math.random() * VIEW_W, y: game.camera.y - 10, vx: -30, vy: 320, life: 3 });
  }
  if (game.isNight && Math.random() < dt * 0.5 && game.particles.filter((p) => p.kind === 'mist').length < 14) {
    game.particles.push({ kind: 'mist', x: game.camera.x + Math.random() * VIEW_W, y: game.camera.y + Math.random() * VIEW_H, vx: 8, vy: 0, life: 6 });
  }
  for (const b of buildings) {
    if ((b.id === 'campfire' || b.id === 'signal') && b.lit && Math.random() < dt * 8) {
      game.particles.push({ kind: 'ember', x: b.x + (Math.random() - 0.5) * 14, y: b.y - 8, vx: (Math.random() - 0.5) * 10, vy: -34, life: 1.2 });
    }
  }
  for (let i = game.particles.length - 1; i >= 0; i--) {
    const p = game.particles[i];
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    p.life -= dt * (p.kind === 'ember' ? 1 : 0.25);
    if (p.life <= 0 || p.y > game.camera.y + VIEW_H + 20) game.particles.splice(i, 1);
  }
  // Crabs wander the beach.
  for (const c of world.crabs) {
    c.dir += (Math.random() - 0.5) * dt * 2;
    c.x += Math.cos(c.dir) * c.speed * dt;
    c.y += Math.sin(c.dir) * c.speed * dt;
    if (world.groundAt(c.x, c.y) !== 1) c.dir += Math.PI * 0.7;
  }
}

function updateCamera(dt) {
  const tx = clamp(player.x - VIEW_W / 2, 0, WORLD_W * TILE - VIEW_W);
  const ty = clamp(player.y - VIEW_H / 2, 0, WORLD_H * TILE - VIEW_H);
  game.camera.x += (tx - game.camera.x) * Math.min(1, dt * 5);
  game.camera.y += (ty - game.camera.y) * Math.min(1, dt * 5);
  if (game.shakeMag > 0.2) {
    game.camera.x += (Math.random() - 0.5) * game.shakeMag;
    game.camera.y += (Math.random() - 0.5) * game.shakeMag;
    game.shakeMag *= Math.pow(0.02, dt);
  } else {
    game.shakeMag = 0;
  }
  input.mouse.worldX = game.camera.x + input.mouse.x;
  input.mouse.worldY = game.camera.y + input.mouse.y;
}

function checkOutcome() {
  if (game.outcome) return;
  if (player.health <= 0) {
    game.outcome = 'lost';
    game.outcomeText = `The keeper fell on day ${game.day}. The isle keeps its embers.`;
    return;
  }
  // Win: the signal fire is lit and dawn breaks.
  if (game.signalLit && !game.isNight && game.dayTime > CYCLE) {
    game.outcome = 'won';
    game.outcomeText = `The signal fire burned all night — a passing boat saw it on day ${game.day}.`;
  }
}

function updateObjective() {
  const signal = buildings.find((b) => b.id === 'signal');
  if (game.outcome === 'won') {
    game.objective = 'Rescued!';
    game.objectiveHint = 'The boat is coming';
  } else if (signal && !signal.lit) {
    game.objective = 'Light the signal fire';
    game.objectiveHint = 'Stand by it, press F';
  } else if (signal && signal.lit) {
    game.objective = 'Survive till dawn';
    game.objectiveHint = 'Stay in the firelight';
  } else if (buildings.some((b) => b.id === 'campfire')) {
    game.objective = 'Build a signal fire';
    game.objectiveHint = 'B: 8 wood, 4 stone, 2 shell';
  } else {
    game.objective = 'Gather & build a campfire';
    game.objectiveHint = 'B: 3 wood, 2 stone';
  }
}

function handleKeys() {
  if (input.wasPressed('KeyB')) game.buildOpen = !game.buildOpen;
  if (input.wasPressed('KeyM')) {
    const m = audio.toggleMute();
    game.toast(m ? 'Sound muted' : 'Sound on');
  }
  if (game.buildOpen) {
    for (const r of RECIPES) {
      if (input.wasPressed('Digit' + r.key) || input.wasPressed('Numpad' + r.key)) {
        game.toast(build(r, player, buildings, game));
        game.buildOpen = false;
      }
    }
    if (input.wasPressed('Escape')) game.buildOpen = false;
  }
  if (input.wasPressed('KeyF')) {
    const sig = nearestBuilding(buildings, player.x, player.y, 70, 'signal');
    if (sig && !sig.lit) {
      sig.lit = true;
      game.signalLit = true;
      game.toast('Signal fire lit! Survive the night — dawn brings rescue');
      audio.blip(880);
    } else if (sig && sig.lit) {
      game.toast('The signal fire already burns');
    } else {
      game.toast('No signal fire nearby — build one first (B, then 3)');
    }
  }
  if (input.wasPressed('KeyR') && game.outcome) {
    window.location.reload();
  }
}

// Scripted scenes for screenshots: real gameplay states, set up with the
// seeded world so each shot shows the game at its most complete.
function applyShot() {
  if (!shot) return;
  if (shot === 'day') {
    // Morning of day 1, keeper by driftwood and shells, some gathered.
    game.dayTime = 12;
    player.inv.wood = 2;
    player.inv.shell = 2;
    player.inv.berry = 1;
    player.x = world.nodes.find((n) => n.kind === 'driftwood')?.x || player.x;
    player.y = (world.nodes.find((n) => n.kind === 'driftwood')?.y || player.y) + 30;
    game.toast('Gather driftwood and shells — build a campfire before dark');
  } else if (shot === 'build') {
    game.dayTime = 45;
    player.inv.wood = 4;
    player.inv.stone = 3;
    player.inv.shell = 1;
    player.inv.berry = 2;
    const camp = { id: 'campfire', x: player.x + 60, y: player.y - 20, lit: true, builtAt: 0 };
    const shelter = { id: 'shelter', x: player.x - 80, y: player.y + 40, lit: false, builtAt: 0 };
    const signal = { id: 'signal', x: player.x + 110, y: player.y + 70, lit: false, builtAt: 0 };
    buildings.push(camp, shelter, signal);
    player.hasTorch = true;
    game.toast('Campfire and shelter built — signal fire next');
  } else if (shot === 'night') {
    game.dayTime = DAY_LEN + 18;
    player.inv.wood = 1;
    player.inv.stone = 1;
    player.inv.berry = 2;
    player.inv.ember = 1;
    player.health = 72;
    player.hunger = 41;
    player.hasTorch = true;
    player.hasClub = true;
    buildings.push({ id: 'campfire', x: player.x + 50, y: player.y - 10, lit: true, builtAt: 0 });
    spawnWraith(wraiths, player.x - 260, player.y - 90, rng);
    spawnWraith(wraiths, player.x + 200, player.y + 120, rng);
    spawnWraith(wraiths, player.x - 120, player.y + 200, rng);
    spawnWraith(wraiths, player.x + 300, player.y - 160, rng);
    game.toast('Wraiths close in — hold the firelight and swing when they near');
  } else if (shot === 'dawn') {
    game.dayTime = CYCLE + 6;
    player.inv.ember = 3;
    player.health = 88;
    player.hunger = 55;
    player.hasTorch = true;
    player.hasClub = true;
    buildings.push({ id: 'campfire', x: player.x + 60, y: player.y - 20, lit: true, builtAt: 0 });
    buildings.push({ id: 'signal', x: player.x + 120, y: player.y + 150, lit: true, builtAt: 0 });
    buildings.push({ id: 'shelter', x: player.x - 90, y: player.y + 50, lit: false, builtAt: 0 });
    game.signalLit = true;
    game.outcome = 'won';
    game.outcomeText = 'The signal fire burned all night — a passing boat saw it on day 2.';
    game.toast('Dawn breaks — the signal fire did its work');
  }
  updateClock(0);
}

applyShot();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  // Audio may only start after a user gesture; create it then, not before.
  if (input.keys.size > 0 || input.mouse.down) audio.ensure();
  if (!game.outcome) {
    updateClock(dt);
    handleKeys();
    updatePlayer(player, dt, input, world, game);
    updateSpawns(dt);
    updateWraiths(wraiths, dt, game, player, world);
    healNearFire(player, dt, game);
    updateParticles(dt);
    checkOutcome();
  } else if (input.wasPressed('KeyR')) {
    window.location.reload();
  }
  updateObjective();
  updateCamera(dt);
  drawGame(ctx, game);
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Expose a tiny handle for automated play-testing.
window.__emberIsle = { game, player, wraiths, buildings, world };
