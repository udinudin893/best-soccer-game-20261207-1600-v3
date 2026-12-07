// All sound is synthesized with WebAudio: boot clicks, kicks, wall
// thuds, the referee's whistle and a burst of crowd noise for goals.
// No audio files, so the game loads nothing over the network.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.crowdGain = null;
    this.unlocked = false;
  }

  // Browsers only allow audio after a user gesture; the match calls
  // this on the first key press or click.
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startCrowdBed();
    } catch (err) {
      this.ctx = null;
    }
  }

  // A very quiet looping bed of filtered noise, like a distant crowd
  // murmuring under the match.
  startCrowdBed() {
    if (!this.ctx) return;
    const seconds = 2;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * seconds, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    this.crowdGain = this.ctx.createGain();
    this.crowdGain.gain.value = 0.05;
    source.connect(filter).connect(this.crowdGain).connect(this.master);
    source.start();
  }

  blip(freqFrom, freqTo, duration, type, volume) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noiseBurst(duration, volume, filterFreq) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const frames = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    }
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
  }

  kick(power) {
    this.noiseBurst(0.08, 0.25 + power * 0.4, 900);
    this.blip(160, 60, 0.09, 'sine', 0.25);
  }

  bounce() {
    this.blip(220, 90, 0.06, 'triangle', 0.12);
  }

  tackle() {
    this.noiseBurst(0.12, 0.3, 500);
  }

  whistle(times) {
    if (!this.ctx) return;
    for (let i = 0; i < times; i++) {
      const start = this.ctx.currentTime + i * 0.28;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = 2350;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.02);
      gain.gain.setValueAtTime(0.08, start + 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + 0.26);
    }
  }

  // The crowd bed swells and a cheer bursts when the ball crosses the
  // line; it dips again once the celebration is over.
  goalCheer() {
    this.noiseBurst(1.4, 0.5, 1600);
    if (this.ctx && this.crowdGain) {
      const now = this.ctx.currentTime;
      this.crowdGain.gain.cancelScheduledValues(now);
      this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, now);
      this.crowdGain.gain.linearRampToValueAtTime(0.16, now + 0.15);
      this.crowdGain.gain.linearRampToValueAtTime(0.05, now + 2.2);
    }
  }
}
