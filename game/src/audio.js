// Sunset Ridge Rush — sound, synthesized live, no audio files.
// One file, one job: every noise the game makes comes from the Web Audio API
// (an engine hum that rises with speed, a skid hiss, countdown beeps and a
// little finish fanfare), so the game ships zero audio assets and loads
// nothing over the network.

export function makeAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    started: false,
  };

  // Browsers only let audio start after a user gesture; call from the first
  // key press or click. Safe to call more than once.
  audio.start = function start() {
    if (audio.started) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audio.ctx = new Ctx();
      // Engine: a sawtooth plus a detuned square, low-passed, through a gain.
      audio.engine = audio.ctx.createOscillator();
      audio.engine.type = 'sawtooth';
      audio.engine.frequency.value = 55;
      const engine2 = audio.ctx.createOscillator();
      engine2.type = 'square';
      engine2.frequency.value = 82;
      audio.engineGain = audio.ctx.createGain();
      audio.engineGain.gain.value = 0;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      audio.engine.connect(filter);
      engine2.connect(filter);
      filter.connect(audio.engineGain);
      audio.engineGain.connect(audio.ctx.destination);
      audio.engine.start();
      engine2.start();
      audio.engine2 = engine2;
      // Skid: looped white noise through a band-pass, silent until drifting.
      const len = audio.ctx.sampleRate * 1;
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      audio.skid = audio.ctx.createBufferSource();
      audio.skid.buffer = buffer;
      audio.skid.loop = true;
      const band = audio.ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      audio.skidGain = audio.ctx.createGain();
      audio.skidGain.gain.value = 0;
      audio.skid.connect(band);
      band.connect(audio.skidGain);
      audio.skidGain.connect(audio.ctx.destination);
      audio.skid.start();
      audio.started = true;
    } catch (err) {
      // No audio device, or the browser refused: the game plays on silently.
      audio.started = false;
    }
  };

  // Call every frame with the player's speed (0..1 of top speed) and whether
  // the tyres are sliding.
  audio.update = function update(speedRatio, skidding, racing) {
    if (!audio.started || audio.muted) return;
    const t = audio.ctx.currentTime;
    const target = racing ? 0.05 + speedRatio * 0.075 : 0;
    audio.engineGain.gain.setTargetAtTime(target, t, 0.08);
    audio.engine.frequency.setTargetAtTime(52 + speedRatio * 165, t, 0.09);
    audio.engine2.frequency.setTargetAtTime(78 + speedRatio * 248, t, 0.09);
    audio.skidGain.gain.setTargetAtTime(skidding ? 0.055 : 0, t, 0.06);
  };

  audio.beep = function beep(freq, seconds, when = 0) {
    if (!audio.started || audio.muted) return;
    const t = audio.ctx.currentTime + when;
    const osc = audio.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  };

  audio.countdown = function countdown() {
    audio.beep(440, 0.16, 0);
    audio.beep(440, 0.16, 0.5);
    audio.beep(440, 0.16, 1.0);
    audio.beep(880, 0.5, 1.5);
  };

  audio.fanfare = function fanfare() {
    [523, 659, 784, 1047].forEach((f, i) => audio.beep(f, 0.34, i * 0.14));
  };

  audio.thud = function thud() {
    if (!audio.started || audio.muted) return;
    const t = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.16);
    const gain = audio.ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain);
    gain.connect(audio.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  };

  audio.toggleMute = function toggleMute() {
    audio.muted = !audio.muted;
    if (audio.started) {
      const t = audio.ctx.currentTime;
      audio.engineGain.gain.setTargetAtTime(0, t, 0.02);
      audio.skidGain.gain.setTargetAtTime(0, t, 0.02);
    }
    return audio.muted;
  };

  return audio;
}
