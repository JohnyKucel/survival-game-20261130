// World: a tidal ember-isle. Tiles of grass, sand and water, scattered
// trees, rocks, driftwood, shells, berry bushes and one fresh spring.
// Everything the player can gather lives here as a node with a position,
// a kind and an amount left.
import { makeRng, range, rangeInt, clamp } from './rng.js';

export const TILE = 32;
export const WORLD_W = 48;
export const WORLD_H = 36;

export const NODE_KINDS = {
  tree: { label: 'Palm', gives: 'wood', amount: 2, color: '#2f7d3a' },
  driftwood: { label: 'Driftwood', gives: 'wood', amount: 2, color: '#8a6a42' },
  rock: { label: 'Rock', gives: 'stone', amount: 2, color: '#8d8d94' },
  shell: { label: 'Shell', gives: 'shell', amount: 1, color: '#f2c9d8' },
  berry: { label: 'Berry bush', gives: 'berry', amount: 3, color: '#b83a5e' },
  spring: { label: 'Spring', gives: 'water', amount: 99, color: '#6fd3e7' },
};

export function makeWorld(seed) {
  const rng = makeRng(seed);
  // 0 water, 1 sand, 2 grass — an island that bulges in the middle.
  const tiles = [];
  const cx = WORLD_W / 2;
  const cy = WORLD_H / 2;
  for (let y = 0; y < WORLD_H; y++) {
    const row = [];
    for (let x = 0; x < WORLD_W; x++) {
      const dx = (x - cx) / (WORLD_W / 2);
      const dy = (y - cy) / (WORLD_H / 2);
      const d = Math.sqrt(dx * dx + dy * dy);
      const wobble = Math.sin(x * 0.9 + seed) * 0.08 + Math.cos(y * 0.7) * 0.08;
      let t = 0;
      if (d + wobble < 0.62) t = 2;
      else if (d + wobble < 0.82) t = 1;
      row.push(t);
    }
    tiles.push(row);
  }

  const nodes = [];
  const addNode = (kind, x, y) => {
    nodes.push({ kind, x, y, amount: NODE_KINDS[kind].amount, id: nodes.length, bob: rng() * Math.PI * 2 });
  };
  const groundAt = (x, y) => {
    const tx = clamp(Math.floor(x / TILE), 0, WORLD_W - 1);
    const ty = clamp(Math.floor(y / TILE), 0, WORLD_H - 1);
    return tiles[ty][tx];
  };
  const randomLand = (wantSand) => {
    for (let tries = 0; tries < 200; tries++) {
      const x = range(rng, 2 * TILE, (WORLD_W - 2) * TILE);
      const y = range(rng, 2 * TILE, (WORLD_H - 2) * TILE);
      const g = groundAt(x, y);
      if (wantSand ? g === 1 : g === 2) return { x, y };
    }
    return { x: cx * TILE, y: cy * TILE };
  };

  // Spring pond near the middle of the grass.
  const springPos = randomLand(false);
  addNode('spring', springPos.x, springPos.y);

  for (let i = 0; i < 26; i++) {
    const p = randomLand(false);
    addNode('tree', p.x, p.y);
  }
  for (let i = 0; i < 14; i++) {
    const p = randomLand(true);
    addNode('driftwood', p.x, p.y);
  }
  for (let i = 0; i < 16; i++) {
    const p = randomLand(true);
    addNode('shell', p.x, p.y);
  }
  for (let i = 0; i < 12; i++) {
    const p = randomLand(false);
    addNode('rock', p.x, p.y);
  }
  for (let i = 0; i < 10; i++) {
    const p = randomLand(false);
    addNode('berry', p.x, p.y);
  }

  // A few crabs wandering the beach for life.
  const crabs = [];
  for (let i = 0; i < 5; i++) {
    const p = randomLand(true);
    crabs.push({ x: p.x, y: p.y, dir: rng() * Math.PI * 2, speed: range(rng, 8, 16), phase: rng() * 6 });
  }

  return {
    seed,
    tiles,
    nodes,
    crabs,
    groundAt,
    // Fresh driftwood washes up on the beach each dawn.
    washUp(rng2) {
      for (let i = 0; i < 4; i++) {
        const p = randomLand(true);
        addNode('driftwood', p.x, p.y);
      }
      for (let i = 0; i < 3; i++) {
        const p = randomLand(true);
        addNode('shell', p.x, p.y);
      }
    },
  };
}

export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}
