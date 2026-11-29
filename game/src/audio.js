// Synthesised sound effects with WebAudio: no audio files, no network.
// The context is created lazily on the first user gesture; calls before
// that are silent no-ops, so screenshot staging never needs audio.

export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freqStart, freqEnd, duration, type, volume, delay = 0) {
    if (!ensure() || context.state === 'suspended') return;
    const start = context.currentTime + delay;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), start + duration);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function noise(duration, volume, lowpass, delay = 0) {
    if (!ensure() || context.state === 'suspended') return;
    const start = context.currentTime + delay;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(start);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    hit(hard) {
      tone(hard ? 220 : 180, 60, 0.12, 'square', hard ? 0.5 : 0.35);
      noise(0.08, 0.4, 900);
    },
    block() {
      tone(520, 340, 0.08, 'triangle', 0.3);
      noise(0.05, 0.2, 2400);
    },
    whoosh() {
      noise(0.16, 0.25, 1600);
    },
    jump() {
      tone(280, 520, 0.12, 'sine', 0.18);
    },
    special() {
      tone(140, 900, 0.35, 'sawtooth', 0.25);
      noise(0.3, 0.25, 3000);
    },
    ko() {
      tone(90, 28, 0.7, 'sine', 0.7);
      noise(0.5, 0.5, 500);
      tone(440, 110, 0.4, 'square', 0.2, 0.05);
    },
    bell() {
      tone(880, 880, 0.5, 'sine', 0.3);
      tone(1320, 1320, 0.4, 'sine', 0.15, 0.02);
    },
    select() {
      tone(660, 990, 0.08, 'triangle', 0.25);
    },
  };
}
