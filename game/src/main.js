// Frostbloom Curling — match flow: alternate deliveries, hammer,
// end scoring, frostbloom patches each end, and the Cobalt AI skip.
const canvas = document.getElementById("rink");
const ctx = canvas.getContext("2d");

const state = {
  phase: "menu",           // menu | aim | sliding | endBreak | over
  end: 1,
  endsTotal: 4,
  stonesPerEnd: 4,
  hammer: 0,
  turn: 1,
  score: [0, 0],
  thrown: [0, 0],
  stones: [],
  frosts: [],
  delivered: null,
  sweeping: false,
  trail: [],
  sparks: [],
  message: "",
  subMessage: "",
  aimAngle: 0,
  weight: 1,               // index into WEIGHTS
  powerTrim: 0,            // -0.18 .. +0.18
  spin: 1,
  difficulty: "skip",
  aiTimer: 0,
  breakTimer: 0,
  lastEndText: "",
  rng: seededRandom(987654321),
};

function newFrosts() {
  const frosts = [];
  const spots = [
    { x: 560, y: 300 }, { x: 700, y: 500 }, { x: 810, y: 330 },
    { x: 640, y: 402 }, { x: 900, y: 470 },
  ];
  for (let i = 0; i < 3; i++) {
    const spot = spots[Math.floor(state.rng() * spots.length)];
    frosts.push({
      x: spot.x + (state.rng() - 0.5) * 90,
      y: spot.y + (state.rng() - 0.5) * 70,
      radius: 42 + state.rng() * 26,
    });
  }
  return frosts;
}

function startMatch() {
  state.score = [0, 0];
  state.end = 1;
  state.hammer = state.rng() < 0.5 ? 0 : 1;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.frosts = newFrosts();
  state.delivered = null;
  state.trail = [];
  state.turn = 1 - state.hammer;   // hammer throws last
  state.phase = "aim";
  state.aimAngle = 0;
  state.powerTrim = 0;
  announceTurn();
}

function announceTurn() {
  const who = TEAMS[state.turn].name;
  const last = state.thrown[0] + state.thrown[1] === state.stonesPerEnd * 2 - 1;
  if (state.turn === 0) {
    state.message = last ? "Last stone — the hammer is yours" : "Your stone, Garnet";
    state.subMessage = "Mouse or ←/→ aim · 1/2/3 weight · Q/E curl · ↑/↓ trim · SPACE deliver";
  } else {
    state.message = last ? "Cobalt holds the hammer…" : "Cobalt is reading the ice…";
    state.subMessage = "Watch the frostblooms — sweeping melts them and straightens the line";
    state.aiTimer = 1.1;
  }
}

function currentShot() {
  const reach = WEIGHTS[state.weight].reach;
  const base = speedForReach((SHEET.teeX - SHEET.hackX) * reach + 30);
  return {
    team: state.turn,
    angle: state.aimAngle,
    speed: base * (1 + state.powerTrim),
    spin: state.spin,
  };
}

function deliver(shot) {
  const stone = makeStone(shot.team, SHEET.hackX, SHEET.centreY);
  stone.vx = Math.cos(shot.angle) * shot.speed;
  stone.vy = Math.sin(shot.angle) * shot.speed;
  stone.spin = shot.spin;
  stone.moving = true;
  state.stones.push(stone);
  state.delivered = stone;
  state.thrown[shot.team]++;
  state.phase = "sliding";
  state.sweeping = shot.sweep === true;
  state.message = shot.kind ? `${TEAMS[shot.team].name} plays the ${shot.kind}` : "Stone away!";
  state.subMessage = state.turn === 0
    ? "Hold SPACE or the mouse to sweep — sweeping carries it farther and straighter"
    : "Cobalt's sweepers are on it";
  RinkAudio.unlock();
}

function finishDelivery() {
  const removed = settleStones(state.stones, state.delivered);
  state.sweeping = false;
  RinkAudio.setRumble(0, false);
  const totalThrown = state.thrown[0] + state.thrown[1];
  if (totalThrown >= state.stonesPerEnd * 2) {
    finishEnd();
    return;
  }
  state.turn = 1 - state.turn;
  state.phase = "aim";
  if (removed.length) {
    state.message = "That one is out of play";
  }
  announceTurn();
  if (removed.length) state.subMessage = "Burned or out the back — " + state.subMessage;
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  state.phase = "endBreak";
  state.breakTimer = 3.4;
  if (result.team === -1) {
    state.lastEndText = `End ${state.end} blanked — hammer stays with ${TEAMS[state.hammer].name}`;
    RinkAudio.chime(false);
  } else {
    state.score[result.team] += result.points;
    state.lastEndText = `${TEAMS[result.team].name} scores ${result.points} in end ${state.end}`;
    state.hammer = 1 - result.team;
    RinkAudio.chime(result.team === 0);
  }
  state.message = state.lastEndText;
  state.subMessage = `Garnet ${state.score[0]} — ${state.score[1]} Cobalt`;
}

function nextEndOrFinish() {
  if (state.end >= state.endsTotal) {
    state.phase = "over";
    const [g, c] = state.score;
    state.message = g === c ? "Honours even — a drawn match"
      : g > c ? "Garnet takes the match!" : "Cobalt takes the match";
    state.subMessage = `Final: Garnet ${g} — ${c} Cobalt · press ENTER for a rematch`;
    RinkAudio.chime(g > c);
  } else {
    state.end++;
    startEnd();
  }
}

function update(dt, time) {
  for (const seg of state.trail) seg.life -= dt * 0.55;
  state.trail = state.trail.filter((s) => s.life > 0);
  for (const spark of state.sparks) {
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.life -= dt * 2.2;
  }
  state.sparks = state.sparks.filter((s) => s.life > 0);

  if (state.phase === "aim" && state.turn === 1) {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      deliver(chooseAiShot(state, 1, state.difficulty, state.rng));
    }
  }

  if (state.phase === "sliding") {
    const events = [];
    stepStones(state.stones, state.frosts, state.delivered, state.sweeping, dt, events);
    for (const e of events) {
      RinkAudio.clack(e.power);
      for (let i = 0; i < 7; i++) {
        state.sparks.push({
          x: e.x, y: e.y,
          vx: (state.rng() - 0.5) * 130, vy: (state.rng() - 0.5) * 130,
          life: 0.5,
        });
      }
    }
    const d = state.delivered;
    if (d && d.moving) {
      RinkAudio.setRumble(stoneSpeed(d), state.sweeping);
      if (state.sweeping) {
        const speed = stoneSpeed(d) || 1;
        const ux = d.vx / speed;
        const uy = d.vy / speed;
        state.trail.push({
          x1: d.x + ux * 30 - uy * 16, y1: d.y + uy * 30 + ux * 16,
          x2: d.x + ux * 30 + uy * 16, y2: d.y + uy * 30 - ux * 16,
          life: 1,
        });
        if (state.trail.length > 90) state.trail.shift();
      }
    }
    if (!anyMoving(state.stones)) finishDelivery();
  }

  if (state.phase === "endBreak") {
    state.breakTimer -= dt;
    if (state.breakTimer <= 0) nextEndOrFinish();
  }
}

function draw(time) {
  drawBoards(ctx);
  drawIce(ctx);
  drawHouse(ctx);
  drawFrostblooms(ctx, state.frosts, time);
  drawBrushTrail(ctx, state.trail);
  if (state.phase === "aim" && state.turn === 0) {
    const preview = simulateShot(state.stones, state.frosts, currentShot());
    drawAimPreview(ctx, preview.path, state.spin);
    const ghost = makeStone(0, SHEET.hackX, SHEET.centreY);
    drawStone(ctx, ghost, true);
  }
  const counting = scoreEnd(state.stones).counting;
  for (const s of state.stones) {
    if (s.live) drawStone(ctx, s, counting.includes(s));
  }
  drawSweepers(ctx, state.delivered, state.sweeping, time);
  ctx.fillStyle = "rgba(255,235,190,0.9)";
  for (const spark of state.sparks) {
    ctx.globalAlpha = Math.max(0, spark.life);
    ctx.beginPath(); ctx.arc(spark.x, spark.y, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawScoreboard(ctx, state);
  if (state.phase === "menu") drawMenu();
  else drawMessage(ctx, state.message, state.subMessage);
  if (state.phase === "aim" && state.turn === 0) drawShotPanel();
}

function drawShotPanel() {
  ctx.fillStyle = "rgba(13,22,31,0.9)";
  roundRect(ctx, 36, 648, 290, 56, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(214,178,128,0.55)";
  ctx.stroke();
  ctx.fillStyle = "#f2ead6";
  ctx.font = "700 16px Georgia, serif";
  const trim = state.powerTrim === 0 ? "" : ` ${state.powerTrim > 0 ? "+" : ""}${Math.round(state.powerTrim * 100)}%`;
  ctx.fillText(`${WEIGHTS[state.weight].label}${trim} · curl ${state.spin > 0 ? "↷" : "↶"}`, 54, 672);
  ctx.font = "13px Georgia, serif";
  ctx.fillStyle = "#a9bcc9";
  ctx.fillText("1 Guard · 2 Draw · 3 Takeout · SPACE throw", 54, 694);
}

function drawMenu() {
  ctx.fillStyle = "rgba(10,18,26,0.72)";
  ctx.fillRect(0, 120, SHEET.width, SHEET.height - 120);
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2ead6";
  ctx.font = "700 54px Georgia, serif";
  ctx.fillText("FROSTBLOOM CURLING", 640, 250);
  ctx.font = "italic 19px Georgia, serif";
  ctx.fillStyle = "#c8d6df";
  ctx.fillText("A club match on ice that blooms: frost patches grab and bend every stone,", 640, 292);
  ctx.fillText("and only your sweepers can melt a clean line through them.", 640, 318);
  ctx.font = "17px Georgia, serif";
  ctx.fillStyle = "#e8dcc4";
  ctx.fillText("Aim with the mouse · choose Guard / Draw / Takeout weight · set the curl", 640, 372);
  ctx.fillText("Deliver with SPACE, then hold SPACE to sweep the stone home", 640, 398);
  ctx.fillText("Closest stone scores, hammer throws last, winner of an end gives it up", 640, 424);
  ctx.font = "700 21px Georgia, serif";
  ctx.fillStyle = "#f0b43c";
  ctx.fillText("ENTER — 4 ends ·  F — full 8 ends  ·  D — difficulty", 640, 486);
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = "#a9bcc9";
  ctx.fillText(`Cobalt skip: ${state.difficulty} · M mute · R restart`, 640, 518);
  ctx.textAlign = "left";
}

let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt, now);
  draw(now);
  requestAnimationFrame(frame);
}

// --- Input ---------------------------------------------------------------
canvas.addEventListener("mousemove", (e) => {
  if (state.phase !== "aim" || state.turn !== 0) return;
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (SHEET.width / rect.width);
  const y = (e.clientY - rect.top) * (SHEET.height / rect.height);
  state.aimAngle = Math.max(-0.22, Math.min(0.22,
    Math.atan2(y - SHEET.centreY, Math.max(60, x - SHEET.hackX))));
});

canvas.addEventListener("mousedown", () => {
  RinkAudio.unlock();
  if (state.phase === "menu") { state.endsTotal = 4; startMatch(); return; }
  if (state.phase === "over") { startMatch(); return; }
  if (state.phase === "aim" && state.turn === 0) deliver(currentShot());
  else if (state.phase === "sliding" && state.turn === 0) state.sweeping = true;
});
window.addEventListener("mouseup", () => {
  if (state.turn === 0) state.sweeping = false;
});

window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (key === "m") { RinkAudio.toggleMute(); return; }
  if (key === "r") { state.phase = "menu"; return; }
  if (state.phase === "menu") {
    if (key === "enter") { state.endsTotal = 4; startMatch(); }
    if (key === "f") { state.endsTotal = 8; startMatch(); }
    if (key === "d") {
      state.difficulty = state.difficulty === "club" ? "skip"
        : state.difficulty === "skip" ? "champion" : "club";
    }
    return;
  }
  if (state.phase === "over" && key === "enter") { startMatch(); return; }
  if (state.phase === "aim" && state.turn === 0) {
    if (key === "arrowleft") state.aimAngle -= 0.004;
    if (key === "arrowright") state.aimAngle += 0.004;
    if (key === "arrowup") state.powerTrim = Math.min(0.18, state.powerTrim + 0.02);
    if (key === "arrowdown") state.powerTrim = Math.max(-0.18, state.powerTrim - 0.02);
    if (key === "1") state.weight = 0;
    if (key === "2") state.weight = 1;
    if (key === "3") state.weight = 2;
    if (key === "q") state.spin = -1;
    if (key === "e") state.spin = 1;
    if (key === " ") { e.preventDefault(); deliver(currentShot()); }
  } else if (state.phase === "sliding" && state.turn === 0 && key === " ") {
    e.preventDefault();
    state.sweeping = true;
  }
});
window.addEventListener("keyup", (e) => {
  if (e.key === " " && state.turn === 0) state.sweeping = false;
});

// --- Screenshot staging (?shot=1..4): real renders of live game states ---
function stageShot(n) {
  state.endsTotal = 4;
  state.score = [3, 2];
  state.end = 3;
  state.hammer = 0;
  state.frosts = [
    { x: 600, y: 305, radius: 54 },
    { x: 745, y: 498, radius: 62 },
    { x: 858, y: 322, radius: 44 },
  ];
  const place = (team, x, y, angle) => {
    const s = makeStone(team, x, y);
    s.angle = angle;
    state.stones.push(s);
    return s;
  };
  if (n === 1) {
    // Mid-delivery: Garnet stone sliding through a frostbloom, sweepers on.
    state.thrown = [3, 3];
    state.turn = 0;
    place(1, 1018, 386, 0.6);
    place(0, 1058, 430, 2.1);
    place(1, 940, 452, 1.2);
    place(0, 905, 352, 2.8);
    place(1, 872, 402, 0.2);
    const moving = place(0, 690, 372, 1.4);
    moving.vx = 205; moving.vy = 18; moving.moving = true; moving.spin = 1;
    state.delivered = moving;
    state.sweeping = true;
    state.phase = "sliding";
    state.message = "Sweep! Melt the frostbloom, hold the line";
    state.subMessage = "Garnet drawing against two Cobalt stones in the house";
    for (let i = 0; i < 26; i++) {
      state.trail.push({
        x1: 690 - i * 7, y1: 356 - i * 1.1, x2: 690 - i * 7, y2: 388 - i * 1.1,
        life: 1 - i / 30,
      });
    }
  } else if (n === 2) {
    // Aiming the hammer stone with the trajectory preview up.
    state.thrown = [3, 4];
    state.turn = 0;
    place(1, 1036, 398, 0.9);
    place(1, 1002, 442, 2.4);
    place(0, 1078, 366, 1.7);
    place(0, 918, 402, 0.4);
    place(1, 884, 348, 2.9);
    place(0, 966, 330, 1.1);
    place(1, 1096, 448, 0.1);
    state.phase = "aim";
    state.weight = 1;
    state.spin = -1;
    state.aimAngle = 0.032;
    state.message = "Last stone — the hammer is yours";
    state.subMessage = "Draw around the guard, curl ↶, and steal the end";
    for (let i = 0; i < 18; i++) {
      state.trail.push({
        x1: 880 - i * 6, y1: 338 - i * 0.6, x2: 880 - i * 6, y2: 366 - i * 0.6,
        life: 0.85 - i / 26,
      });
    }
  } else if (n === 3) {
    // Takeout contact: stones scattering at the house.
    state.thrown = [2, 3];
    state.turn = 0;
    place(1, 1044, 404, 1.9);
    place(0, 1006, 360, 0.5);
    place(1, 1090, 452, 2.6);
    place(0, 952, 470, 1.3);
    const hit = place(0, 1008, 392, 0.8);
    hit.vx = 240; hit.vy = 26; hit.moving = true; hit.spin = 1;
    state.delivered = hit;
    state.sweeping = true;
    state.phase = "sliding";
    state.message = "Takeout weight — clean contact!";
    state.subMessage = "Garnet removing the shot stone to lie two";
    for (let i = 0; i < 22; i++) {
      state.trail.push({
        x1: 1000 - i * 8, y1: 382 - i * 1.4, x2: 1000 - i * 8, y2: 414 - i * 1.4,
        life: 1 - i / 28,
      });
    }
    for (let i = 0; i < 12; i++) {
      state.sparks.push({
        x: 1030 + (i % 4) * 7, y: 392 + Math.floor(i / 4) * 9,
        vx: 0, vy: 0, life: 0.8,
      });
    }
  } else {
    // End scored: counting stones ringed in gold.
    state.thrown = [4, 4];
    state.turn = 1;
    state.score = [5, 2];
    place(0, 1030, 400, 0.7);
    place(0, 1064, 428, 2.2);
    place(1, 990, 452, 1.5);
    place(1, 1102, 372, 0.3);
    place(0, 918, 398, 2.9);
    place(1, 884, 330, 1.0);
    place(0, 968, 322, 0.2);
    place(1, 1128, 446, 2.5);
    state.phase = "endBreak";
    state.breakTimer = 999;
    state.message = "Garnet scores 2 in end 3";
    state.subMessage = "Garnet 5 — 2 Cobalt · hammer passes to Cobalt";
    for (let i = 0; i < 16; i++) {
      state.trail.push({
        x1: 950 - i * 6, y1: 386 - i * 0.8, x2: 950 - i * 6, y2: 414 - i * 0.8,
        life: 0.8 - i / 24,
      });
    }
  }
}

const shotParam = new URLSearchParams(location.search).get("shot");
if (shotParam) stageShot(Number(shotParam));
requestAnimationFrame(frame);
