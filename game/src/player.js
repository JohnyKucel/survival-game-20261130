// The keeper: movement, gathering, eating, swinging the club and the
// survival stats (health, hunger). Everything the player does flows
// through here; the world and the wraiths only read the result.
import { clamp, dist } from './rng.js';
import { TILE, WORLD_W, WORLD_H, NODE_KINDS, nearestNode } from './world.js';

export function makePlayer(world) {
  const cx = (WORLD_W / 2) * TILE;
  const cy = (WORLD_H / 2) * TILE;
  return {
    x: cx,
    y: cy + 40,
    r: 13,
    speed: 150,
    face: 0,
    moving: false,
    swing: 0,
    swingCd: 0,
    gatherCd: 0,
    moveTarget: null,
    health: 100,
    hunger: 100,
    inv: { wood: 0, stone: 0, shell: 0, berry: 0, water: 0, ember: 0 },
    hasTorch: false,
    hasClub: false,
    steps: 0,
  };
}

export function updatePlayer(p, dt, input, world, game) {
  // Movement: keys first, click-to-walk second.
  const a = input.axis();
  if (a.x !== 0 || a.y !== 0) {
    p.moveTarget = null;
    p.moving = true;
    p.x += a.x * p.speed * dt;
    p.y += a.y * p.speed * dt;
    p.face = Math.atan2(a.y, a.x);
    p.steps += dt * 6;
  } else if (p.moveTarget) {
    const d = dist(p.x, p.y, p.moveTarget.x, p.moveTarget.y);
    if (d < 8) {
      p.moveTarget = null;
      p.moving = false;
    } else {
      const nx = (p.moveTarget.x - p.x) / d;
      const ny = (p.moveTarget.y - p.y) / d;
      p.x += nx * p.speed * dt;
      p.y += ny * p.speed * dt;
      p.face = Math.atan2(ny, nx);
      p.moving = true;
      p.steps += dt * 6;
    }
  } else {
    p.moving = false;
  }

  // Stay on the island, out of the deep water.
  const maxX = WORLD_W * TILE - TILE;
  const maxY = WORLD_H * TILE - TILE;
  p.x = clamp(p.x, TILE, maxX);
  p.y = clamp(p.y, TILE, maxY);
  if (world.groundAt(p.x, p.y) === 0) {
    // Wading back to shore: push toward the island centre.
    const cx = (WORLD_W / 2) * TILE;
    const cy = (WORLD_H / 2) * TILE;
    const d = Math.max(1, dist(p.x, p.y, cx, cy));
    p.x += ((cx - p.x) / d) * 60 * dt;
    p.y += ((cy - p.y) / d) * 60 * dt;
  }

  p.swingCd = Math.max(0, p.swingCd - dt);
  p.gatherCd = Math.max(0, p.gatherCd - dt);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt * 4);

  // Hunger always falls; faster at night. Starving eats health.
  const night = game.isNight;
  p.hunger = clamp(p.hunger - dt * (night ? 0.55 : 0.4), 0, 100);
  if (p.hunger <= 0) {
    p.health = clamp(p.health - dt * 2.2, 0, 100);
  }

  // Gather with E.
  if (input.wasPressed('KeyE') && p.gatherCd <= 0) {
    gather(p, world, game);
  }
  // Eat a berry with Q.
  if (input.wasPressed('KeyQ')) {
    if (p.inv.berry > 0) {
      p.inv.berry -= 1;
      p.hunger = clamp(p.hunger + 26, 0, 100);
      p.health = clamp(p.health + 5, 0, 100);
      game.toast('Ate a berry. +26 hunger');
      game.blip(660);
    } else {
      game.toast('No berries — gather from a berry bush');
    }
  }
  // Swing with Space: aim at the nearest wraith in reach, else keep facing.
  if (input.wasPressed('Space') && p.swingCd <= 0) {
    p.swing = 1;
    p.swingCd = 0.45;
    const threat = game.nearestThreat ? game.nearestThreat(p.x, p.y, 110) : null;
    if (threat) p.face = Math.atan2(threat.y - p.y, threat.x - p.x);
    game.swingHit(p, world);
  }
  // Click: gather a nearby resource, swing at a threat, or walk there.
  if (input.consumeClick()) {
    const node = nearestNode(world, input.mouse.worldX, input.mouse.worldY, 70);
    const nearNode = node && dist(p.x, p.y, node.x, node.y) < 70;
    if (nearNode && p.gatherCd <= 0) {
      gather(p, world, game);
    } else if (p.swingCd <= 0) {
      p.swing = 1;
      p.swingCd = 0.45;
      p.face = Math.atan2(input.mouse.worldY - p.y, input.mouse.worldX - p.x);
      game.swingHit(p, world);
    }
    if (!nearNode) p.moveTarget = { x: input.mouse.worldX, y: input.mouse.worldY };
  }
}

export function gather(p, world, game) {
  const node = nearestNode(world, p.x, p.y, 64);
  if (!node) {
    game.toast('Nothing to gather here — walk to driftwood, shells, berries, stone or the spring');
    return;
  }
  const kind = NODE_KINDS[node.kind];
  node.amount -= 1;
  p.inv[kind.gives] = (p.inv[kind.gives] || 0) + 1;
  p.gatherCd = 0.35;
  game.blip(520);
  game.toast(`+1 ${kind.gives} (${kind.label})`);
  game.onGather(kind.gives);
  if (node.amount <= 0 && node.kind !== 'spring') {
    game.toast(`${kind.label} gathered out`);
  }
}

export function healNearFire(p, dt, game) {
  // Standing in firelight or shelter slowly mends the keeper.
  if (game.inSafeLight(p.x, p.y)) {
    p.health = clamp(p.health + dt * 2.5, 0, 100);
  }
}
