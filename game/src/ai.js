// The Cobalt skip: searches candidate deliveries with the real physics
// (draws, guards, takeouts, freezes) and plays the one whose resting
// position scores best, with aim error scaled by difficulty.

function evaluatePosition(stones, team) {
  const score = scoreEnd(stones);
  let value = 0;
  if (score.team === team) value += 3 + score.points * 2.2;
  else if (score.team !== -1) value -= 3 + score.points * 2.2;
  for (const s of stones) {
    if (!s.live) continue;
    const d = distanceToTee(s);
    const near = Math.max(0, 1 - d / 260);
    // Stones in front of the house guard whatever sits behind them.
    const guarding = s.x > SHEET.farHogX && s.x < SHEET.teeX - 90 &&
      Math.abs(s.y - SHEET.centreY) < 90;
    const worth = near * near * 1.6 + (guarding ? 0.55 : 0);
    value += s.team === team ? worth : -worth;
  }
  return value;
}

function candidateShots(state, team) {
  const shots = [];
  const teeDist = SHEET.teeX - SHEET.hackX;
  const targets = [
    { x: SHEET.teeX, y: SHEET.centreY, reach: 1.0 },              // draw to the button
    { x: SHEET.teeX - 46, y: SHEET.centreY - 52, reach: 1.0 },    // draw, top side
    { x: SHEET.teeX - 46, y: SHEET.centreY + 52, reach: 1.0 },    // draw, bottom side
    { x: SHEET.teeX + 58, y: SHEET.centreY, reach: 1.0 },         // draw behind
    { x: SHEET.farHogX + 120, y: SHEET.centreY, reach: 0.74 },    // centre guard
    { x: SHEET.farHogX + 96, y: SHEET.centreY - 64, reach: 0.74 },
    { x: SHEET.farHogX + 96, y: SHEET.centreY + 64, reach: 0.74 },
  ];
  for (const t of targets) {
    for (const spin of [1, -1]) {
      // Aim off-line by the curl the stone will pick up on the way.
      const drift = spin * 34;
      shots.push({
        team, spin,
        angle: Math.atan2(t.y - drift - SHEET.centreY, t.x - SHEET.hackX),
        speed: speedForReach((t.x - SHEET.hackX) * t.reach + 40),
        kind: t.reach < 0.9 ? "guard" : "draw",
      });
    }
  }
  // Takeouts and freezes on every opposing stone that matters.
  for (const s of state.stones) {
    if (!s.live || s.team === team) continue;
    if (s.x < SHEET.farHogX) continue;
    for (const spin of [1, -1]) {
      const drift = spin * 16;
      shots.push({
        team, spin,
        angle: Math.atan2(s.y - drift - SHEET.centreY, s.x - SHEET.hackX),
        speed: speedForReach(teeDist) * 1.38,
        kind: "takeout",
      });
      shots.push({
        team, spin,
        angle: Math.atan2(s.y - 30 - drift - SHEET.centreY, s.x - SHEET.hackX),
        speed: speedForReach(s.x - SHEET.hackX - 26),
        kind: "freeze",
      });
    }
  }
  return shots;
}

function chooseAiShot(state, team, difficulty, rng) {
  const error = difficulty === "club" ? 0.016 : difficulty === "skip" ? 0.007 : 0.0035;
  let best = null;
  for (const shot of candidateShots(state, team)) {
    const sim = simulateShot(state.stones, state.frosts, shot);
    let value = evaluatePosition(sim.stones, team);
    if (!sim.delivered.live) value -= 1.4;                 // burned or out
    if (shot.kind === "takeout") value += 0.15;            // skips like the hit
    value += (rng() - 0.5) * 0.08;
    if (!best || value > best.value) best = { shot, value };
  }
  const shot = { ...best.shot };
  shot.angle += (rng() * 2 - 1) * error;
  shot.speed *= 1 + (rng() * 2 - 1) * error * 1.6;
  shot.sweep = rng() < 0.55;
  return shot;
}

if (typeof module !== "undefined") module.exports = { chooseAiShot, evaluatePosition, candidateShots };
