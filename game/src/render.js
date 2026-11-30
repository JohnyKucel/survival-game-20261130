// Rendering: the island, the keeper, the wraiths, firelight, weather,
// and the HUD — all drawn on one canvas in the same hand-drawn art
// so the HUD reads as part of the world.
import { TILE, WORLD_W, WORLD_H, NODE_KINDS } from './world.js';
import { clamp } from './rng.js';

const VIEW_W = 1280;
const VIEW_H = 800;

const TILE_COLORS = ['#1d6f8e', '#e8d39a', '#5da24a'];
const TILE_DARK = ['#123f57', '#8f7f57', '#2c5a2c'];

let lightCanvas = null;

function nodeColor(kind) {
  return NODE_KINDS[kind].color;
}

export function drawGame(ctx, game) {
  const { world, player, camera } = game;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // Tiles.
  const x0 = Math.max(0, Math.floor(camera.x / TILE));
  const y0 = Math.max(0, Math.floor(camera.y / TILE));
  const x1 = Math.min(WORLD_W - 1, Math.ceil((camera.x + VIEW_W) / TILE));
  const y1 = Math.min(WORLD_H - 1, Math.ceil((camera.y + VIEW_H) / TILE));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = world.tiles[y][x];
      ctx.fillStyle = game.isNight ? TILE_DARK[t] : TILE_COLORS[t];
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      if (t === 0) {
        // Water shimmer.
        const s = Math.sin(game.time * 1.4 + x * 1.7 + y * 2.3) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(255,255,255,${0.05 + s * 0.08})`;
        ctx.fillRect(x * TILE + 4, y * TILE + 10 + s * 6, 18, 2);
      } else if (t === 2) {
        // Grass tufts.
        ctx.strokeStyle = game.isNight ? '#1e4a22' : '#3f7d33';
        ctx.lineWidth = 2;
        const gx = x * TILE + ((x * 7 + y * 13) % 20) + 6;
        const gy = y * TILE + ((x * 11 + y * 5) % 18) + 8;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 3, gy - 7);
        ctx.moveTo(gx + 6, gy);
        ctx.lineTo(gx + 8, gy - 6);
        ctx.stroke();
      }
    }
  }

  // Gather nodes.
  for (const n of world.nodes) {
    if (n.amount <= 0) continue;
    if (n.x < camera.x - 60 || n.x > camera.x + VIEW_W + 60) continue;
    if (n.y < camera.y - 60 || n.y > camera.y + VIEW_H + 60) continue;
    drawNode(ctx, n, game);
  }

  // Crabs on the beach.
  for (const c of world.crabs) {
    ctx.fillStyle = '#e07840';
    ctx.beginPath();
    ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c25a28';
    ctx.fillRect(c.x - 11, c.y - 3, 5, 3);
    ctx.fillRect(c.x + 6, c.y - 3, 5, 3);
  }

  // Buildings.
  for (const b of game.buildings) drawBuilding(ctx, b, game);

  // Wraiths.
  for (const w of game.wraiths) drawWraith(ctx, w, game);

  // The keeper.
  drawPlayer(ctx, player, game);

  // Particles: embers, rain, mist.
  drawParticles(ctx, game);

  ctx.restore();

  // Night darkness with holes of firelight.
  drawLighting(ctx, game);

  // HUD in screen space.
  drawHUD(ctx, game);
}

function drawNode(ctx, n, game) {
  const bob = Math.sin(game.time * 2 + n.bob) * 2;
  ctx.save();
  ctx.translate(n.x, n.y + bob * 0.3);
  if (n.kind === 'tree') {
    ctx.fillStyle = '#6b4a2a';
    ctx.fillRect(-4, -6, 8, 16);
    ctx.fillStyle = game.isNight ? '#1d5c2e' : '#2f7d3a';
    ctx.beginPath();
    ctx.arc(0, -14, 15, 0, Math.PI * 2);
    ctx.arc(-11, -6, 9, 0, Math.PI * 2);
    ctx.arc(11, -6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7ed957';
    ctx.beginPath();
    ctx.arc(-4, -18, 3, 0, Math.PI * 2);
    ctx.arc(6, -12, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (n.kind === 'driftwood') {
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 4);
    ctx.quadraticCurveTo(0, -8, 14, 2);
    ctx.stroke();
    ctx.strokeStyle = '#a8845a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(-2, -8);
    ctx.stroke();
  } else if (n.kind === 'rock') {
    ctx.fillStyle = '#8d8d94';
    ctx.beginPath();
    ctx.moveTo(-12, 6);
    ctx.lineTo(-8, -8);
    ctx.lineTo(6, -10);
    ctx.lineTo(13, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#b9b9c0';
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.lineTo(6, -10);
    ctx.lineTo(2, -2);
    ctx.closePath();
    ctx.fill();
  } else if (n.kind === 'shell') {
    ctx.fillStyle = nodeColor('shell');
    ctx.beginPath();
    ctx.arc(0, 0, 9, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d18ba8';
    ctx.lineWidth = 1.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 3, -1);
      ctx.lineTo(i * 4, -8);
      ctx.stroke();
    }
  } else if (n.kind === 'berry') {
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b83a5e';
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + n.bob;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 7, Math.sin(a) * 7 - 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (n.kind === 'spring') {
    ctx.fillStyle = '#4fb8d8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8fdcf0';
    ctx.beginPath();
    ctx.ellipse(-3, -2, 11, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('~ spring ~', 0, -20);
  }
  // A node nearly gathered out shows its last pip.
  if (n.kind !== 'spring' && n.amount === 1) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('x' + n.amount, 0, -24);
  }
  ctx.restore();
}

function drawBuilding(ctx, b, game) {
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.id === 'campfire' || b.id === 'signal') {
    const big = b.id === 'signal';
    // Stone ring.
    ctx.fillStyle = '#8d8d94';
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * (big ? 20 : 15), Math.sin(a) * (big ? 20 : 15), 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(10, -6);
    ctx.moveTo(10, 6);
    ctx.lineTo(-10, -6);
    ctx.stroke();
    if (b.lit) {
      const fl = 1 + Math.sin(game.time * 9 + b.x) * 0.15;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(0, -26 * fl - (big ? 10 : 0));
      ctx.quadraticCurveTo(12, -8, 6, 4);
      ctx.quadraticCurveTo(0, 10, -6, 4);
      ctx.quadraticCurveTo(-12, -8, 0, -26 * fl - (big ? 10 : 0));
      ctx.fill();
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(0, -16 * fl);
      ctx.quadraticCurveTo(7, -4, 3, 4);
      ctx.quadraticCurveTo(-3, 4, 0, -16 * fl);
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('unlit — press F', 0, -30);
    }
    if (big) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SIGNAL FIRE', 0, -44);
    }
  } else if (b.id === 'shelter') {
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(-26, 10);
    ctx.lineTo(0, -24);
    ctx.lineTo(26, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#5d4326';
    ctx.beginPath();
    ctx.moveTo(-26, 10);
    ctx.lineTo(0, -24);
    ctx.lineTo(0, 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2b1d0e';
    ctx.beginPath();
    ctx.arc(0, 10, 8, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
}

function drawWraith(ctx, w, game) {
  ctx.save();
  ctx.translate(w.x, w.y + Math.sin(game.time * 3 + w.wobble) * 3);
  const body = w.flash > 0 ? '#ffffff' : 'rgba(190,210,255,0.92)';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(14, -14, 12, 2);
  ctx.quadraticCurveTo(8, 10, 4, 14);
  ctx.quadraticCurveTo(0, 8, -4, 14);
  ctx.quadraticCurveTo(-8, 10, -12, 2);
  ctx.quadraticCurveTo(-14, -14, 0, -18);
  ctx.fill();
  // Hollow eyes.
  ctx.fillStyle = '#1a1033';
  ctx.beginPath();
  ctx.arc(-5, -8, 2.6, 0, Math.PI * 2);
  ctx.arc(5, -8, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff5a6e';
  ctx.beginPath();
  ctx.arc(-5, -8, 1.1, 0, Math.PI * 2);
  ctx.arc(5, -8, 1.1, 0, Math.PI * 2);
  ctx.fill();
  // Health bar.
  if (w.hp < 50) {
    ctx.fillStyle = '#00000088';
    ctx.fillRect(-14, -26, 28, 4);
    ctx.fillStyle = '#ff5a6e';
    ctx.fillRect(-14, -26, 28 * (w.hp / 50), 4);
  }
  ctx.restore();
}

function drawPlayer(ctx, p, game) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const bob = p.moving ? Math.sin(p.steps * 2) * 2 : Math.sin(game.time * 2) * 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak body.
  ctx.fillStyle = '#c96a2e';
  ctx.beginPath();
  ctx.moveTo(0, -16 + bob * 0.3);
  ctx.quadraticCurveTo(11, -8, 10, 10);
  ctx.lineTo(-10, 10);
  ctx.quadraticCurveTo(-11, -8, 0, -16 + bob * 0.3);
  ctx.fill();
  // Head + hood.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(0, -18 + bob * 0.3, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a4a1a';
  ctx.beginPath();
  ctx.arc(0, -20 + bob * 0.3, 8.5, Math.PI, 0);
  ctx.fill();
  // Facing eyes.
  const ex = Math.cos(p.face) * 3;
  const ey = Math.sin(p.face) * 2;
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(-3 + ex, -18 + ey + bob * 0.3, 1.4, 0, Math.PI * 2);
  ctx.arc(3 + ex, -18 + ey + bob * 0.3, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Torch in hand.
  if (p.hasTorch) {
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(16, -10);
    ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(16, -13, 4 + Math.sin(game.time * 9) * 1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Club swing arc.
  if (p.swing > 0) {
    ctx.strokeStyle = `rgba(255,220,150,${p.swing})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 44, p.face - 1.1, p.face + 1.1 - p.swing * 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticles(ctx, game) {
  for (const pt of game.particles) {
    if (pt.kind === 'rain') {
      ctx.strokeStyle = 'rgba(180,210,255,0.5)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - 3, pt.y + 12);
      ctx.stroke();
    } else if (pt.kind === 'ember') {
      ctx.fillStyle = `rgba(255,${140 + Math.floor(pt.life * 60)},40,${clamp(pt.life, 0, 1)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (pt.kind === 'mist') {
      ctx.fillStyle = `rgba(200,215,255,${0.05 + pt.life * 0.05})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 26, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLighting(ctx, game) {
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = VIEW_W;
    lightCanvas.height = VIEW_H;
  }
  const lctx = lightCanvas.getContext('2d');
  const nightA = game.nightAlpha;
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (nightA <= 0.01) return;
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(8,12,44,${nightA})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Punch holes of warm light.
  lctx.globalCompositeOperation = 'destination-out';
  const holes = [];
  for (const b of game.buildings) {
    if (b.id === 'campfire' && b.lit) holes.push({ x: b.x - game.camera.x, y: b.y - game.camera.y, r: 170 });
    if (b.id === 'signal' && b.lit) holes.push({ x: b.x - game.camera.x, y: b.y - game.camera.y, r: 200 });
  }
  if (game.player.hasTorch) holes.push({ x: game.player.x - game.camera.x, y: game.player.y - game.camera.y, r: 110 });
  holes.push({ x: game.player.x - game.camera.x, y: game.player.y - game.camera.y, r: 70 });
  for (const h of holes) {
    const g = lctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
    lctx.fill();
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function bar(ctx, x, y, w, h, frac, fill, border) {
  ctx.fillStyle = '#00000088';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function drawHUD(ctx, game) {
  const p = game.player;
  ctx.save();
  // Top-left panel: health hearts + hunger.
  ctx.fillStyle = 'rgba(20,26,20,0.72)';
  ctx.fillRect(12, 12, 250, 86);
  ctx.strokeStyle = '#e8d39a';
  ctx.lineWidth = 2;
  ctx.strokeRect(12, 12, 250, 86);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('EMBER ISLE', 24, 34);
  // Hearts.
  for (let i = 0; i < 5; i++) {
    const hx = 24 + i * 26;
    const hy = 52;
    const full = p.health > i * 20 + 10;
    const half = !full && p.health > i * 20;
    ctx.fillStyle = full ? '#ff5a6e' : half ? '#c96a5a' : '#4a2a30';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 4);
    ctx.bezierCurveTo(hx - 8, hy - 4, hx - 5, hy - 12, hx, hy - 5);
    ctx.bezierCurveTo(hx + 5, hy - 12, hx + 8, hy - 4, hx, hy + 4);
    ctx.fill();
  }
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Hunger', 24, 82);
  bar(ctx, 84, 70, 160, 14, p.hunger / 100, p.hunger < 25 ? '#ff5a3c' : '#ffb347', '#e8d39a');

  // Top-centre: day + sun/moon dial.
  ctx.fillStyle = 'rgba(20,26,20,0.72)';
  ctx.fillRect(530, 12, 220, 56);
  ctx.strokeStyle = '#e8d39a';
  ctx.strokeRect(530, 12, 220, 56);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${game.day} — ${game.isNight ? 'Night' : 'Day'}`, 640, 34);
  const dialX = 640;
  const dialY = 54;
  ctx.strokeStyle = '#e8d39a';
  ctx.beginPath();
  ctx.arc(dialX, dialY, 9, 0, Math.PI * 2);
  ctx.stroke();
  const ang = Math.PI * (1 - game.dayFrac);
  const sx = dialX + Math.cos(ang) * 0;
  const sunX = dialX - 70 + game.dayFrac * 140;
  ctx.fillStyle = game.isNight ? '#dfe6ff' : '#ffd94a';
  ctx.beginPath();
  ctx.arc(sunX, dialY, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('dawn', 540, 58);
  ctx.textAlign = 'right';
  ctx.fillText('dusk', 740, 58);

  // Top-right: objective.
  ctx.fillStyle = 'rgba(20,26,20,0.72)';
  ctx.fillRect(1018, 12, 250, 56);
  ctx.strokeStyle = '#e8d39a';
  ctx.strokeRect(1018, 12, 250, 56);
  ctx.fillStyle = '#ffe08a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(game.objective, 1030, 32);
  ctx.fillStyle = '#fff';
  ctx.font = '12px sans-serif';
  ctx.fillText(game.objectiveHint, 1030, 52);

  // Bottom: inventory.
  const items = [
    { k: 'wood', label: 'Wood', color: '#8a6a42' },
    { k: 'stone', label: 'Stone', color: '#9a9aa2' },
    { k: 'shell', label: 'Shell', color: '#f2c9d8' },
    { k: 'berry', label: 'Berry', color: '#b83a5e' },
    { k: 'water', label: 'Water', color: '#6fd3e7' },
    { k: 'ember', label: 'Ember', color: '#ff9d2e' },
  ];
  const invW = items.length * 86 + 16;
  const invX = (VIEW_W - invW) / 2;
  const invY = VIEW_H - 64;
  ctx.fillStyle = 'rgba(20,26,20,0.78)';
  ctx.fillRect(invX, invY, invW, 52);
  ctx.strokeStyle = '#e8d39a';
  ctx.strokeRect(invX, invY, invW, 52);
  items.forEach((it, i) => {
    const x = invX + 8 + i * 86;
    ctx.fillStyle = it.color;
    ctx.fillRect(x + 6, invY + 10, 16, 16);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('x' + (p.inv[it.k] || 0), x + 28, invY + 24);
    ctx.fillStyle = '#ddd';
    ctx.font = '11px sans-serif';
    ctx.fillText(it.label, x + 2, invY + 42);
  });
  // Torch / club badges.
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'right';
  let badgeY = invY + 18;
  if (p.hasTorch) {
    ctx.fillText('TORCH lit', VIEW_W - 16, badgeY);
    badgeY += 16;
  }
  if (p.hasClub) ctx.fillText('CLUB ready', VIEW_W - 16, badgeY);

  // Controls hint, bottom-left.
  ctx.fillStyle = 'rgba(20,26,20,0.6)';
  ctx.fillRect(12, VIEW_H - 64, 300, 52);
  ctx.fillStyle = '#ddd';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · E gather · Q eat berry', 22, VIEW_H - 44);
  ctx.fillText('Space/click attack · B build · F light signal', 22, VIEW_H - 26);

  // Toast.
  if (game.toastText && game.toastUntil > game.time) {
    ctx.font = 'bold 16px sans-serif';
    const w = ctx.measureText(game.toastText).width + 28;
    ctx.fillStyle = 'rgba(20,26,20,0.8)';
    ctx.fillRect((VIEW_W - w) / 2, 84, w, 34);
    ctx.strokeStyle = '#e8d39a';
    ctx.strokeRect((VIEW_W - w) / 2, 84, w, 34);
    ctx.fillStyle = '#ffe08a';
    ctx.textAlign = 'center';
    ctx.fillText(game.toastText, VIEW_W / 2, 107);
  }

  // Build menu.
  if (game.buildOpen) {
    ctx.fillStyle = 'rgba(10,14,10,0.88)';
    ctx.fillRect(390, 180, 500, 300);
    ctx.strokeStyle = '#e8d39a';
    ctx.lineWidth = 2;
    ctx.strokeRect(390, 180, 500, 300);
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Build — press 1-5 (B to close)', 414, 214);
    const { RECIPES, canAfford, costText } = game.recipes;
    RECIPES.forEach((r, i) => {
      const y = 246 + i * 44;
      const afford = canAfford(p.inv, r.cost);
      ctx.fillStyle = afford ? '#fff' : '#888';
      ctx.font = 'bold 15px sans-serif';
      ctx.fillText(`${r.key}  ${r.name}`, 414, y);
      ctx.font = '13px sans-serif';
      ctx.fillStyle = afford ? '#ffd94a' : '#777';
      ctx.fillText(costText(r.cost), 560, y);
      ctx.fillStyle = '#bbb';
      ctx.font = '12px sans-serif';
      ctx.fillText(r.desc, 414, y + 16);
    });
  }

  // Outcome banner.
  if (game.outcome) {
    ctx.fillStyle = 'rgba(8,10,8,0.82)';
    ctx.fillRect(0, 300, VIEW_W, 160);
    ctx.fillStyle = game.outcome === 'won' ? '#ffe08a' : '#ff8a7a';
    ctx.font = 'bold 40px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.outcome === 'won' ? 'RESCUED AT DAWN' : 'THE TIDE TOOK YOU', VIEW_W / 2, 360);
    ctx.fillStyle = '#fff';
    ctx.font = '18px sans-serif';
    ctx.fillText(game.outcomeText, VIEW_W / 2, 398);
    ctx.font = '14px sans-serif';
    ctx.fillStyle = '#ddd';
    ctx.fillText('Press R to play again', VIEW_W / 2, 428);
  }

  // Night warning.
  if (game.isNight && !game.outcome) {
    ctx.fillStyle = '#cfe0ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Night — mist-wraiths rise from the tide. Stay in the firelight!', VIEW_W / 2, 140);
  }
  ctx.restore();
}
