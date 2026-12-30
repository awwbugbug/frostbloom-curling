// Frostbloom Curling — sheet geometry and tuning constants.
const SHEET = {
  width: 1280,
  height: 720,
  left: 64,
  right: 1216,
  top: 168,
  bottom: 636,
  hackX: 158,
  nearHogX: 348,
  farHogX: 852,
  teeX: 1032,
  centreY: 402,
  backX: 1176,
  stoneRadius: 15,
  houseRings: [112, 76, 42, 15],
};

const PHYSICS = {
  friction: 47,          // px/s^2 of ice drag on clean ice
  curlGain: 520,         // lateral accel grows as the stone slows
  curlCap: 7,            // px/s^2 ceiling on curl acceleration
  restitution: 0.92,     // stone-on-stone bounciness
  stopSpeed: 4,          // below this a stone is at rest
  sweepFriction: 0.42,   // sweeping multiplies drag by this
  sweepCurl: 0.3,        // sweeping straightens the line
  frostFriction: 1.9,    // frostbloom patches grab the stone
  frostCurl: 1.8,        // ... and make it curl harder
};

const TEAMS = [
  { id: "garnet", name: "Garnet", handle: "#b33951", dark: "#7e2438", light: "#e58aa0" },
  { id: "cobalt", name: "Cobalt", handle: "#2c5f9e", dark: "#1d4069", light: "#8fb8dd" },
];

const WEIGHTS = [
  { id: "guard", label: "Guard", reach: 0.72 },
  { id: "draw", label: "Draw", reach: 1.0 },
  { id: "takeout", label: "Takeout", reach: 1.34 },
];

// Speed that coasts to rest after travelling `distance` px on clean ice.
function speedForReach(distance) {
  return Math.sqrt(2 * PHYSICS.friction * Math.max(0, distance));
}

if (typeof module !== "undefined") module.exports = { SHEET, PHYSICS, TEAMS, WEIGHTS, speedForReach };
