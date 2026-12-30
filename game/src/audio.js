// Synthesised rink sounds: stone rumble, granite clack, brush swish and
// a soft chime when an end is scored. No audio files, all WebAudio.
const RinkAudio = (() => {
  let ctx = null;
  let muted = false;
  let rumble = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  function clack(power) {
    if (muted || !ensure()) return;
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    const level = Math.min(0.5, 0.08 + power / 900);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1900 + power * 2, t);
    osc.frequency.exponentialRampToValueAtTime(720, t + 0.12);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + 0.16);
  }

  function setRumble(speed, sweeping) {
    if (muted || !ensure()) return;
    if (speed <= 6) {
      if (rumble) { rumble.gain.gain.value = 0; }
      return;
    }
    if (!rumble) {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer(2);
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 420;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start();
      rumble = { gain, filter };
    }
    rumble.gain.gain.value = Math.min(0.16, speed / 2600) + (sweeping ? 0.05 : 0);
    rumble.filter.frequency.value = sweeping ? 1500 : 420;
  }

  function chime(good) {
    if (muted || !ensure()) return;
    const notes = good ? [523, 659, 784] : [392, 330, 262];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t); osc.stop(t + 0.55);
    });
  }

  return {
    clack, setRumble, chime,
    unlock: ensure,
    toggleMute() { muted = !muted; if (muted) setRumble(0, false); return muted; },
    get muted() { return muted; },
  };
})();
