// Crafting and building: recipes, placement, and what each structure
// does. Every build spends one resource to buy safety from another
// threat — wood for firelight, shells for a torch, stone for a hearth.
export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', cost: { wood: 3, stone: 2 }, desc: 'Firelight keeps wraiths away and mends you' },
  { key: '2', id: 'shelter', name: 'Shelter', cost: { wood: 6, shell: 2 }, desc: 'Rest inside to recover health faster' },
  { key: '3', id: 'signal', name: 'Signal fire', cost: { wood: 8, stone: 4, shell: 2 }, desc: 'Light it (F) and survive till dawn to be rescued' },
  { key: '4', id: 'torch', name: 'Torch', cost: { wood: 1, shell: 1 }, desc: 'Carry light with you at night' },
  { key: '5', id: 'club', name: 'Driftwood club', cost: { wood: 2 }, desc: 'Stronger swings, longer reach' },
];

export function makeBuildings() {
  return [];
}

export function canAfford(inv, cost) {
  for (const k of Object.keys(cost)) {
    if ((inv[k] || 0) < cost[k]) return false;
  }
  return true;
}

export function payCost(inv, cost) {
  for (const k of Object.keys(cost)) inv[k] -= cost[k];
}

export function costText(cost) {
  return Object.keys(cost)
    .map((k) => `${cost[k]} ${k}`)
    .join(' + ');
}

// Place a building in front of the player. Returns a message for the HUD.
export function build(recipe, player, buildings, game) {
  if (recipe.id === 'torch') {
    if (player.hasTorch) return 'You already carry a torch';
    if (!canAfford(player.inv, recipe.cost)) return `Need ${costText(recipe.cost)} for a torch`;
    payCost(player.inv, recipe.cost);
    player.hasTorch = true;
    game.blip(740);
    return 'Torch crafted — carry light into the night';
  }
  if (recipe.id === 'club') {
    if (player.hasClub) return 'You already carry a club';
    if (!canAfford(player.inv, recipe.cost)) return `Need ${costText(recipe.cost)} for a club`;
    payCost(player.inv, recipe.cost);
    player.hasClub = true;
    game.blip(740);
    return 'Club crafted — swings hit harder and farther';
  }
  if (!canAfford(player.inv, recipe.cost)) {
    return `Need ${costText(recipe.cost)} for a ${recipe.name.toLowerCase()}`;
  }
  payCost(player.inv, recipe.cost);
  const fx = Math.cos(player.face);
  const fy = Math.sin(player.face);
  buildings.push({
    id: recipe.id,
    x: player.x + fx * 44,
    y: player.y + fy * 44,
    lit: recipe.id === 'campfire',
    builtAt: game.dayTime,
  });
  game.blip(520);
  if (recipe.id === 'signal') return 'Signal fire built! Stand by it and press F to light it';
  if (recipe.id === 'campfire') return 'Campfire built — its light is safe ground';
  return 'Shelter built — rest inside to recover';
}

export function nearestBuilding(buildings, x, y, maxDist, id) {
  let best = null;
  let bestD = maxDist;
  for (const b of buildings) {
    if (id && b.id !== id) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  return best;
}

// Firelight radius of everything that glows: lit campfires, the lit
// signal fire, a carried torch, and shelters at night.
export function safeLightAt(buildings, player, x, y) {
  for (const b of buildings) {
    if (b.id === 'campfire' && b.lit) {
      if (Math.hypot(b.x - x, b.y - y) < 150) return true;
    }
    if (b.id === 'signal' && b.lit) {
      if (Math.hypot(b.x - x, b.y - y) < 170) return true;
    }
    if (b.id === 'shelter') {
      if (Math.hypot(b.x - x, b.y - y) < 70) return true;
    }
  }
  if (player.hasTorch) {
    if (Math.hypot(player.x - x, player.y - y) < 90) return true;
  }
  return false;
}
