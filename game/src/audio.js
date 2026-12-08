// Neon Cup — sounds, synthesized with WebAudio so the game needs no audio files.
// A kick is a filtered thump, the whistle is two sine tones, a goal is a burst of
// crowd noise that swells and falls, and a pass is a short click.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      return null;
    }
    return ctx;
  }
  function tone(freq, dur, type, gain, when = 0) {
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + when;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }
  function noise(dur, gain, filterFreq) {
    const c = ensure();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }
  return {
    unlock() { ensure(); },
    kick(power = 1) { tone(140, 0.09, 'sine', 0.25 * power); noise(0.05, 0.12, 900); },
    pass() { tone(520, 0.05, 'triangle', 0.1); },
    bounce() { tone(90, 0.05, 'sine', 0.1); },
    whistle(long = false) {
      tone(2350, 0.16, 'square', 0.06);
      tone(2350, long ? 0.55 : 0.16, 'square', 0.06, 0.2);
      if (long) tone(2350, 0.3, 'square', 0.06, 0.8);
    },
    goalCheer() {
      noise(1.6, 0.5, 1100);
      noise(1.2, 0.3, 2200);
      tone(523, 0.5, 'triangle', 0.08);
      tone(659, 0.5, 'triangle', 0.08, 0.12);
      tone(784, 0.7, 'triangle', 0.1, 0.24);
    },
  };
}
