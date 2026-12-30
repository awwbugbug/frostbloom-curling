// Stone physics: drag, curl that bites late, frostbloom patches,
// sweeping, and elastic stone-on-stone collisions. Pure functions over
// plain stone objects so the same code drives play, AI aim and the
// trajectory preview.

function makeStone(team, x, y) {
  return {
    team, x, y, vx: 0, vy: 0, spin: 1, angle: 0,
    moving: false, live: true, touched: false, swept: 0,
  };
}

function stoneSpeed(s) {
  return Math.hypot(s.vx, s.vy);
}

function frostAt(frosts, x, y) {
  for (const f of frosts) {
    if (f.radius > 6 && Math.hypot(x - f.x, y - f.y) < f.radius) return f;
  }
  return null;
}

// Advance every moving stone by dt seconds. `sweeping` is true while the
// player (or AI) brushes ahead of the delivered stone; `events` collects
// collisions so the caller can play sounds and spawn sparks.
function stepStones(stones, frosts, delivered, sweeping, dt, events) {
  const sub = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / sub;
  for (let i = 0; i < sub; i++) {
    for (const s of stones) {
      if (!s.live || !s.moving) continue;
      const speed = stoneSpeed(s);
      if (speed < PHYSICS.stopSpeed) {
        s.vx = 0; s.vy = 0; s.moving = false;
        continue;
      }
      const ux = s.vx / speed;
      const uy = s.vy / speed;
      const onFrost = frostAt(frosts, s.x, s.y);
      const brushed = sweeping && s === delivered;
      let drag = PHYSICS.friction;
      if (onFrost) drag *= PHYSICS.frostFriction;
      if (brushed) drag *= PHYSICS.sweepFriction;
      // Curl: a rotating stone drifts sideways, hardest as it slows.
      let curl = Math.min(PHYSICS.curlCap, PHYSICS.curlGain / (speed + 90));
      if (onFrost) curl *= PHYSICS.frostCurl;
      if (brushed) curl *= PHYSICS.sweepCurl;
      const px = -uy * s.spin;
      const py = ux * s.spin;
      s.vx += (px * curl - ux * drag) * h;
      s.vy += (py * curl - uy * drag) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * (0.6 + speed / 220);
      if (brushed) s.swept += h;
      // Sweeping melts the frostbloom it crosses.
      if (brushed && onFrost) onFrost.radius = Math.max(0, onFrost.radius - 26 * h);
    }
    collideStones(stones, events);
  }
}

function collideStones(stones, events) {
  const minDist = SHEET.stoneRadius * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist === 0 || dist >= minDist) continue;
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = (minDist - dist) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel >= 0) continue;
      const impulse = -(1 + PHYSICS.restitution) * rel / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.touched = true; b.touched = true;
      if (stoneSpeed(a) > PHYSICS.stopSpeed) a.moving = true;
      if (stoneSpeed(b) > PHYSICS.stopSpeed) b.moving = true;
      if (events) events.push({ type: "clack", x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, power: Math.abs(rel) });
    }
  }
}

function anyMoving(stones) {
  return stones.some((s) => s.live && s.moving);
}

// Rules cleanup once everything rests: stones out of the sheet are gone,
// and a delivered stone that never crossed the far hog line (and hit
// nothing) is burned.
function settleStones(stones, delivered) {
  const removed = [];
  for (const s of stones) {
    if (!s.live) continue;
    const outSide = s.y < SHEET.top + 6 || s.y > SHEET.bottom - 6;
    const outBack = s.x - SHEET.stoneRadius > SHEET.backX;
    const outFront = s.x + SHEET.stoneRadius < SHEET.left;
    if (outSide || outBack || outFront) {
      s.live = false; removed.push(s);
    }
  }
  if (delivered && delivered.live && !delivered.touched &&
      delivered.x + SHEET.stoneRadius < SHEET.farHogX) {
    delivered.live = false; removed.push(delivered);
  }
  return removed;
}

function distanceToTee(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y - SHEET.centreY);
}

function inHouse(s) {
  return s.live && distanceToTee(s) <= SHEET.houseRings[0] + SHEET.stoneRadius;
}

// Real curling scoring: the team with the closest stone counts every
// stone nearer the tee than the opponent's best.
function scoreEnd(stones) {
  const counting = stones.filter(inHouse).sort((a, b) => distanceToTee(a) - distanceToTee(b));
  if (!counting.length) return { team: -1, points: 0, counting: [] };
  const winner = counting[0].team;
  const bestOther = counting.find((s) => s.team !== winner);
  const limit = bestOther ? distanceToTee(bestOther) : Infinity;
  const scored = counting.filter((s) => s.team === winner && distanceToTee(s) < limit);
  return { team: winner, points: scored.length, counting: scored };
}

// Simulate a delivery on copies, for the aim preview and AI shot search.
function simulateShot(stones, frosts, shot) {
  const copies = stones.map((s) => ({ ...s }));
  const frostCopies = frosts.map((f) => ({ ...f }));
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.moving = true;
  copies.push(stone);
  const path = [{ x: stone.x, y: stone.y }];
  let t = 0;
  while (anyMoving(copies) && t < 30) {
    stepStones(copies, frostCopies, stone, shot.sweep === true, 1 / 60, null);
    t += 1 / 60;
    if (path.length < 240 && Math.round(t * 60) % 4 === 0) path.push({ x: stone.x, y: stone.y });
  }
  settleStones(copies, stone);
  return { stones: copies, delivered: stone, path, result: scoreEnd(copies) };
}

if (typeof module !== "undefined") {
  module.exports = { makeStone, stoneSpeed, stepStones, settleStones, scoreEnd, simulateShot, inHouse, distanceToTee, anyMoving };
}
