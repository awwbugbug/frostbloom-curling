// Top-down rendering: pebbled ice, painted house, frostbloom patches,
// granite stones with coloured handles, brush trails and the scoreboard.

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const iceSpeckles = (() => {
  const rng = seededRandom(20261229);
  const dots = [];
  for (let i = 0; i < 900; i++) {
    dots.push({
      x: SHEET.left + rng() * (SHEET.right - SHEET.left),
      y: SHEET.top + rng() * (SHEET.bottom - SHEET.top),
      r: 0.6 + rng() * 1.7,
      a: 0.05 + rng() * 0.13,
    });
  }
  const scratches = [];
  for (let i = 0; i < 46; i++) {
    scratches.push({
      x: SHEET.left + rng() * (SHEET.right - SHEET.left),
      y: SHEET.top + rng() * (SHEET.bottom - SHEET.top),
      len: 30 + rng() * 130,
      tilt: (rng() - 0.5) * 0.16,
    });
  }
  return { dots, scratches };
})();

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBoards(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, SHEET.height);
  grad.addColorStop(0, "#20303e");
  grad.addColorStop(0.5, "#16222d");
  grad.addColorStop(1, "#101a23");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  // Wooden walkway planks around the sheet.
  ctx.strokeStyle = "rgba(214,178,128,0.16)";
  ctx.lineWidth = 1;
  for (let x = 0; x < SHEET.width; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 128); ctx.lineTo(x, SHEET.top - 8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, SHEET.bottom + 8); ctx.lineTo(x, SHEET.height); ctx.stroke();
  }
  ctx.fillStyle = "#8a6b45";
  ctx.fillRect(SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, 8);
  ctx.fillRect(SHEET.left - 14, SHEET.bottom + 6, SHEET.right - SHEET.left + 28, 8);
}

function drawIce(ctx) {
  const grad = ctx.createLinearGradient(SHEET.left, 0, SHEET.right, 0);
  grad.addColorStop(0, "#eef4f6");
  grad.addColorStop(0.55, "#e3edf1");
  grad.addColorStop(1, "#dbe8ee");
  ctx.fillStyle = grad;
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top, 10);
  ctx.clip();
  for (const d of iceSpeckles.dots) {
    ctx.fillStyle = `rgba(120,155,175,${d.a})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 1;
  for (const s of iceSpeckles.scratches) {
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + s.len, s.y + s.len * s.tilt);
    ctx.stroke();
  }
  // Centre line and hog lines.
  ctx.strokeStyle = "rgba(70,110,140,0.4)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.centreY); ctx.lineTo(SHEET.right, SHEET.centreY); ctx.stroke();
  ctx.fillStyle = "rgba(179,57,81,0.75)";
  ctx.fillRect(SHEET.nearHogX - 3, SHEET.top, 6, SHEET.bottom - SHEET.top);
  ctx.fillRect(SHEET.farHogX - 3, SHEET.top, 6, SHEET.bottom - SHEET.top);
  ctx.fillStyle = "rgba(32,48,62,0.55)";
  ctx.font = "600 11px Georgia, serif";
  ctx.fillText("HOG LINE", SHEET.farHogX - 30, SHEET.top + 16);
  // Hack.
  ctx.fillStyle = "#40566a";
  roundRect(ctx, SHEET.hackX - 26, SHEET.centreY - 12, 30, 24, 4);
  ctx.fill();
  ctx.fillStyle = "#dfe9ee";
  ctx.font = "600 10px Georgia, serif";
  ctx.fillText("HACK", SHEET.hackX - 22, SHEET.centreY + 30);
  ctx.restore();
}

function drawHouse(ctx) {
  const rings = [
    { r: SHEET.houseRings[0], fill: "#2c5f9e" },
    { r: SHEET.houseRings[1], fill: "#f4f7f8" },
    { r: SHEET.houseRings[2], fill: "#b33951" },
    { r: SHEET.houseRings[3], fill: "#f4f7f8" },
  ];
  for (const ring of rings) {
    ctx.fillStyle = ring.fill;
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.centreY, ring.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(32,48,62,0.35)";
  ctx.lineWidth = 1.5;
  for (const ring of rings) {
    ctx.beginPath();
    ctx.arc(SHEET.teeX, SHEET.centreY, ring.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Tee and back lines.
  ctx.strokeStyle = "rgba(32,48,62,0.45)";
  ctx.beginPath(); ctx.moveTo(SHEET.teeX, SHEET.top); ctx.lineTo(SHEET.teeX, SHEET.bottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(SHEET.backX, SHEET.top); ctx.lineTo(SHEET.backX, SHEET.bottom); ctx.stroke();
  ctx.fillStyle = "rgba(32,48,62,0.55)";
  ctx.font = "600 11px Georgia, serif";
  ctx.fillText("TEE", SHEET.teeX - 12, SHEET.top + 16);
  ctx.fillText("BACK LINE", SHEET.backX - 34, SHEET.top + 16);
}

function drawFrostblooms(ctx, frosts, time) {
  for (const f of frosts) {
    if (f.radius <= 4) continue;
    const pulse = 1 + Math.sin(time / 700 + f.x) * 0.03;
    const r = f.radius * pulse;
    const grad = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.6, "rgba(196,228,240,0.75)");
    grad.addColorStop(1, "rgba(160,205,230,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, Math.PI * 2); ctx.fill();
    // Crystal spokes.
    ctx.strokeStyle = "rgba(110,170,205,0.65)";
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + f.x * 0.01;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x + Math.cos(a) * r * 0.82, f.y + Math.sin(a) * r * 0.82);
      ctx.stroke();
      const bx = f.x + Math.cos(a) * r * 0.5;
      const by = f.y + Math.sin(a) * r * 0.5;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + 0.7) * r * 0.24, by + Math.sin(a + 0.7) * r * 0.24);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(40,90,125,0.8)";
    ctx.font = "600 10px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("FROSTBLOOM", f.x, f.y + r + 13);
    ctx.textAlign = "left";
  }
}

function drawStone(ctx, s, highlighted) {
  const team = TEAMS[s.team];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.fillStyle = "rgba(30,50,70,0.28)";
  ctx.beginPath(); ctx.ellipse(3, 5, SHEET.stoneRadius, SHEET.stoneRadius * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(-5, -6, 3, 0, 0, SHEET.stoneRadius);
  body.addColorStop(0, "#8d99a4");
  body.addColorStop(0.65, "#5d6a75");
  body.addColorStop(1, "#3d4852");
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0, 0, SHEET.stoneRadius, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(20,30,40,0.55)";
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Granite speckle.
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  for (let i = 0; i < 5; i++) {
    const a = s.angle + i * 1.7;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 9, Math.sin(a) * 9, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Handle: coloured grip rotating with the stone's spin.
  ctx.rotate(s.angle);
  ctx.fillStyle = team.handle;
  roundRect(ctx, -11, -4.5, 22, 9, 4.5);
  ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.light;
  ctx.beginPath(); ctx.arc(8, 0, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (highlighted) {
    ctx.strokeStyle = "rgba(240,180,60,0.95)";
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(s.x, s.y, SHEET.stoneRadius + 5, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawBrushTrail(ctx, trail) {
  if (trail.length < 2) return;
  const centres = trail.map((s) => ({ x: (s.x1 + s.x2) / 2, y: (s.y1 + s.y2) / 2, life: s.life }));
  // A polished lane behind the brush: wide soft band, brighter core.
  for (const [width, style] of [[30, "rgba(255,255,255,0.20)"], [17, "rgba(255,255,255,0.34)"], [6, "rgba(190,225,245,0.5)"]]) {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    centres.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
  }
  // Bristle ticks across the lane.
  ctx.strokeStyle = "rgba(120,175,210,0.45)";
  ctx.lineWidth = 1.6;
  for (const seg of trail) {
    if (seg.life < 0.35) continue;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(seg.x2, seg.y2);
    ctx.stroke();
  }
}

function drawSweepers(ctx, stone, sweeping, time) {
  if (!stone || !stone.moving) return;
  const speed = stoneSpeed(stone);
  if (speed < 8) return;
  const ux = stone.vx / speed;
  const uy = stone.vy / speed;
  const px = -uy;
  const py = ux;
  for (const side of [-1, 1]) {
    const bx = stone.x + ux * 34 + px * side * 20;
    const by = stone.y + uy * 34 + py * side * 20;
    const swing = sweeping ? Math.sin(time / 55 + side) * 9 : 0;
    // Broom head sweeping across the ice ahead of the stone.
    ctx.strokeStyle = "#7a5a38";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(bx - ux * 26 + px * side * 12, by - uy * 26 + py * side * 12);
    ctx.lineTo(bx + px * swing, by + py * swing);
    ctx.stroke();
    ctx.fillStyle = sweeping ? "#d9a441" : "#b98d4f";
    ctx.save();
    ctx.translate(bx + px * swing, by + py * swing);
    ctx.rotate(Math.atan2(uy, ux));
    roundRect(ctx, -5, -15, 10, 30, 3);
    ctx.fill();
    ctx.restore();
    // Sweeper's cap, seen from above.
    ctx.fillStyle = TEAMS[stone.team].handle;
    ctx.beginPath();
    ctx.arc(bx - ux * 30 + px * side * 14, by - uy * 30 + py * side * 14, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    ctx.arc(bx - ux * 30 + px * side * 14, by - uy * 30 + py * side * 14, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAimPreview(ctx, path, spin) {
  ctx.fillStyle = "rgba(32,72,105,0.75)";
  path.forEach((p, i) => {
    if (i % 2) return;
    const fade = 1 - i / path.length;
    ctx.globalAlpha = 0.15 + fade * 0.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  const end = path[path.length - 1];
  if (end) {
    ctx.strokeStyle = "rgba(32,72,105,0.8)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(end.x, end.y, SHEET.stoneRadius, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(32,72,105,0.9)";
    ctx.font = "700 13px Georgia, serif";
    ctx.fillText(spin > 0 ? "curl ↷" : "curl ↶", end.x - 22, end.y - 24);
  }
}

function drawScoreboard(ctx, state) {
  ctx.fillStyle = "rgba(13,22,31,0.92)";
  roundRect(ctx, 36, 18, 1208, 96, 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(214,178,128,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#e8dcc4";
  ctx.font = "700 25px Georgia, serif";
  ctx.fillText("FROSTBLOOM CURLING", 58, 52);
  ctx.font = "italic 13px Georgia, serif";
  ctx.fillStyle = "#a9bcc9";
  ctx.fillText("sweep the frost, bend the line, steal the end", 58, 76);
  // End / hammer / score, always on screen.
  const hammerName = TEAMS[state.hammer].name;
  ctx.font = "700 19px Georgia, serif";
  ctx.fillStyle = "#f2ead6";
  ctx.fillText(`END ${state.end} / ${state.endsTotal}`, 470, 52);
  ctx.fillStyle = TEAMS[state.hammer].light;
  ctx.fillText(`HAMMER: ${hammerName}`, 470, 80);
  TEAMS.forEach((team, i) => {
    const x = 740 + i * 250;
    ctx.fillStyle = team.handle;
    ctx.beginPath(); ctx.arc(x, 44, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#f2ead6";
    ctx.font = "700 19px Georgia, serif";
    ctx.fillText(`${team.name}  ${state.score[i]}`, x + 22, 51);
    // Stones remaining this end.
    for (let k = 0; k < state.stonesPerEnd; k++) {
      const used = state.thrown[i] > k;
      ctx.fillStyle = used ? "rgba(255,255,255,0.18)" : team.light;
      ctx.beginPath();
      ctx.arc(x + 24 + k * 22, 78, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.turn === i && state.phase !== "over" && state.phase !== "endBreak" && state.phase !== "menu") {
      ctx.fillStyle = "#f0b43c";
      ctx.font = "700 13px Georgia, serif";
      ctx.fillText("● TO THROW", x + 130, 51);
    }
  });
}

function drawMessage(ctx, text, sub) {
  ctx.fillStyle = "rgba(13,22,31,0.88)";
  roundRect(ctx, 340, 648, 600, 56, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(214,178,128,0.55)";
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f2ead6";
  ctx.font = "700 19px Georgia, serif";
  ctx.fillText(text, 640, 674);
  if (sub) {
    ctx.font = "14px Georgia, serif";
    ctx.fillStyle = "#a9bcc9";
    ctx.fillText(sub, 640, 694);
  }
  ctx.textAlign = "left";
}
