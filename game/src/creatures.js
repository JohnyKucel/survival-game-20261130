// Mist-wraiths: the night threat. They rise from the tide after dark,
// drift toward the keeper, and cannot stand firelight. A club swing
// hurts them; a kill leaves an ember shard that mends health.
import { dist, clamp } from './rng.js';

export function makeWraiths() {
  return [];
}

export function spawnWraith(list, x, y, rng) {
  list.push({
    x,
    y,
    r: 14,
    hp: 50,
    speed: 34 + rng() * 14,
    touchCd: 0,
    wobble: rng() * Math.PI * 2,
    flash: 0,
  });
}

export function updateWraiths(list, dt, game, player, world) {
  for (let i = list.length - 1; i >= 0; i--) {
    const w = list[i];
    w.touchCd = Math.max(0, w.touchCd - dt);
    w.flash = Math.max(0, w.flash - dt);
    w.wobble += dt * 2;
    const d = dist(w.x, w.y, player.x, player.y);
    const inLight = game.inSafeLight(w.x, w.y);
    if (inLight) {
      // Firelight burns wraiths and drives them back to the tide.
      w.hp -= dt * 22;
      const cx = (world ? 24 * 32 : 0);
      const away = Math.atan2(w.y - player.y, w.x - player.x);
      w.x += Math.cos(away) * 70 * dt;
      w.y += Math.sin(away) * 70 * dt;
    } else if (d > 4) {
      const nx = (player.x - w.x) / d;
      const ny = (player.y - w.y) / d;
      const wob = Math.sin(w.wobble) * 0.4;
      w.x += (nx + -ny * wob * 0.2) * w.speed * dt;
      w.y += (ny + nx * wob * 0.2) * w.speed * dt;
    }
    if (d < w.r + player.r + 2 && w.touchCd <= 0) {
      w.touchCd = 1.0;
      player.health = clamp(player.health - 8, 0, 100);
      game.toast('A wraith claws you! Get to the firelight');
      game.blip(180);
      game.shake(6);
    }
    if (w.hp <= 0) {
      list.splice(i, 1);
      player.inv.ember += 1;
      player.health = clamp(player.health + 10, 0, 100);
      game.toast('Wraith banished! +1 ember shard, +10 health');
      game.blip(880);
    }
  }
}

// A club swing hits every wraith in front of the player.
export function swingHit(list, player, game) {
  const dmg = player.hasClub ? 34 : 18;
  const reach = player.hasClub ? 62 : 48;
  let hits = 0;
  for (const w of list) {
    const d = dist(w.x, w.y, player.x, player.y);
    if (d > reach + w.r) continue;
    const ang = Math.atan2(w.y - player.y, w.x - player.x);
    let diff = Math.abs(ang - player.face);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.2) continue;
    w.hp -= dmg;
    w.flash = 0.25;
    const kb = 26;
    w.x += Math.cos(ang) * kb;
    w.y += Math.sin(ang) * kb;
    hits++;
  }
  if (hits > 0) {
    game.blip(300);
    game.shake(3);
  }
  return hits;
}
