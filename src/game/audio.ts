import type { SoundPackId } from './types';

const CRAB_RAVE_MP3_URL = '/assets/aistudio/Noisestorm_-_Crab_rave__mp3.pm__40cb74bb.mp3';
const CRAB_RAVE_BPM = 125;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private clickBuffer: AudioBuffer | null = null;
  private clackBuffer: AudioBuffer | null = null;
  private muted = false;
  private musicEnabled = false;
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private soundPack: SoundPackId = 'creamy';
  private lastKeyTime = 0;
  private stepParity = 0;
  private crabRaveAudio: HTMLAudioElement | null = null;
  private crabRaveActive = false;

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopMusicLoop();
      this.pauseCrabRaveAudio();
    } else if (this.crabRaveActive) {
      this.stopMusicLoop();
      this.playCrabRaveAudio();
    } else if (this.musicEnabled) {
      this.startMusicLoop();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSoundPack(pack: SoundPackId) {
    this.soundPack = pack;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (enabled && !this.muted && !this.crabRaveActive) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  private ensureCrabRaveAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.crabRaveAudio) {
      const audio = new Audio(CRAB_RAVE_MP3_URL);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0.62;
      this.crabRaveAudio = audio;
    }
    return this.crabRaveAudio;
  }

  private playCrabRaveAudio() {
    if (this.muted) return;
    const audio = this.ensureCrabRaveAudio();
    if (!audio) return;
    if (audio.paused) {
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // Browser blocked autoplay; unlock() retries on the next user gesture.
        });
      }
    }
  }

  private pauseCrabRaveAudio(reset = false) {
    if (!this.crabRaveAudio) return;
    try {
      this.crabRaveAudio.pause();
      if (reset) {
        this.crabRaveAudio.currentTime = 0;
      }
    } catch {
      // Ignore media pause edge cases during teardown.
    }
  }

  public setCrabRaveActive(active: boolean) {
    if (active === this.crabRaveActive) {
      if (active && !this.muted && this.crabRaveAudio && this.crabRaveAudio.paused) {
        this.playCrabRaveAudio();
      }
      return;
    }
    this.crabRaveActive = active;
    if (active) {
      this.stopMusicLoop();
      const audio = this.ensureCrabRaveAudio();
      if (audio) {
        try {
          audio.currentTime = 0;
        } catch {
          // Ignore seek errors before metadata loads.
        }
      }
      if (!this.muted) {
        this.playCrabRaveAudio();
      }
    } else {
      this.pauseCrabRaveAudio(true);
      if (this.musicEnabled && !this.muted) {
        this.startMusicLoop();
      }
    }
  }

  public getCrabRaveBeatPhase(fallbackElapsed: number): number {
    const beatsPerSec = CRAB_RAVE_BPM / 60;
    if (this.crabRaveAudio && !this.crabRaveAudio.paused && Number.isFinite(this.crabRaveAudio.currentTime)) {
      return this.crabRaveAudio.currentTime * beatsPerSec;
    }
    return fallbackElapsed * beatsPerSec;
  }

  public unlock() {
    if (this.muted) return;
    this.getCtx();
    if (this.crabRaveActive) {
      this.playCrabRaveAudio();
    }
  }

  private ensureAudioGraph(ctx: AudioContext) {
    if (!this.compressor || !this.masterGain) {
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      this.compressor.knee.setValueAtTime(14, ctx.currentTime);
      this.compressor.ratio.setValueAtTime(4.5, ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      this.compressor.release.setValueAtTime(0.08, ctx.currentTime);

      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.95, ctx.currentTime);

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(ctx.destination);
    }

    if (!this.clickBuffer) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.016));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.exp(-i / (len * 0.19));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      this.clickBuffer = buf;
    }

    if (!this.clackBuffer) {
      const len = Math.max(1, Math.floor(ctx.sampleRate * 0.044));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, 2.15) * Math.exp(-i / (len * 0.34));
        data[i] = (Math.random() * 2 - 1) * env;
      }
      this.clackBuffer = buf;
    }
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    this.ensureAudioGraph(ctx);
    return this.compressor ?? ctx.destination;
  }

  private getCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.ensureAudioGraph(this.ctx);
    }
    return this.ctx;
  }

  private startMusicLoop() {
    if (this.crabRaveActive || this.musicTimerId !== null || typeof window === 'undefined') return;
    const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880.0, 783.99];
    this.musicTimerId = window.setInterval(() => {
      if (this.muted || !this.musicEnabled || this.crabRaveActive) return;
      const ctx = this.getCtx();
      if (!ctx) return;
      const t = ctx.currentTime;
      const freq = melody[this.musicStep % melody.length];
      this.musicStep += 1;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.028, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.34);
      osc.connect(gain);
      gain.connect(this.getOutputNode(ctx));
      osc.start(t);
      osc.stop(t + 0.36);
    }, 380);
  }

  private stopMusicLoop() {
    if (this.musicTimerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
  }

  public playSoundPackPreview(pack: SoundPackId) {
    const prev = this.soundPack;
    this.soundPack = pack;
    this.lastKeyTime = 0;
    this.playLaptopKey('PREVIEW', false, 0.2);
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        const current = this.soundPack;
        this.soundPack = pack;
        this.lastKeyTime = 0;
        this.playLaptopKey('CLACK', true, 0.72);
        this.soundPack = current;
      }, 115);
    }
    this.soundPack = prev;
  }

  public playLaptopKey(keyLabel: string, isLanding = false, speedNormalized = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;

    const s = Math.max(0, Math.min(1, Number.isFinite(speedNormalized) ? speedNormalized : 0));
    const minIntervalMs = 66 - s * 28; // faster rapid-fire cadence as player speed climbs
    const nowMs = performance.now();
    if (!isLanding && nowMs - this.lastKeyTime < minIntervalMs) return;
    this.lastKeyTime = nowMs;

    const t = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const hash = keyLabel.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const parityOffset = (this.stepParity % 2 === 0 ? -0.025 : 0.028);
    this.stepParity += 1;

    // Speed-based pitch scaling + organic micro-detune so steps never sound robotic
    const microJitter = (Math.random() - 0.5) * 0.07;
    const speedPitch = (0.84 + s * 0.62) * (1 + parityOffset + microJitter);
    const envTighten = 1 - s * 0.34;
    const isSpacebar = keyLabel === 'SPACE' || keyLabel === 'ENTER' || keyLabel === 'SHIFT';

    // Shape distinct acoustic signatures for all 13 mechanical keycap sound packs
    let filterFreq = isLanding ? 1600 : 2150;
    let bodyFreq = isLanding ? 170 : 285 + (hash % 5) * 24;
    let oscType: OscillatorType = 'triangle';
    let clickFreq = 3400;
    let decay = 0.068;
    let clickLevel = 0.13;
    let clackLevel = 0.11;
    let hasMetallicPing = false;

    switch (this.soundPack) {
      case 'creamy':
        filterFreq = 1350;
        bodyFreq = 175 + (hash % 4) * 18;
        oscType = 'sine';
        clickFreq = 2250;
        decay = 0.082;
        clickLevel = 0.11;
        clackLevel = 0.15;
        break;
      case 'chocolate':
        filterFreq = 980;
        bodyFreq = 142 + (hash % 4) * 14;
        oscType = 'triangle';
        clickFreq = 1650;
        decay = 0.09;
        clickLevel = 0.1;
        clackLevel = 0.16;
        break;
      case 'candy':
        filterFreq = 3250;
        bodyFreq = 450 + (hash % 6) * 32;
        oscType = 'sine';
        clickFreq = 4300;
        decay = 0.068;
        clickLevel = 0.14;
        clackLevel = 0.1;
        break;
      case 'clicky':
        filterFreq = 4450;
        bodyFreq = 335 + (hash % 5) * 26;
        oscType = 'square';
        clickFreq = 5250;
        decay = 0.05;
        clickLevel = 0.16;
        clackLevel = 0.095;
        hasMetallicPing = true;
        break;
      case 'premium':
        filterFreq = 2480;
        bodyFreq = 225 + (hash % 6) * 22;
        oscType = 'triangle';
        clickFreq = 3700;
        decay = 0.082;
        clickLevel = 0.13;
        clackLevel = 0.14;
        hasMetallicPing = true;
        break;
      case 'water':
        filterFreq = 1950;
        bodyFreq = 420 + (hash % 6) * 38;
        oscType = 'sine';
        clickFreq = 2700;
        decay = 0.105;
        clickLevel = 0.1;
        clackLevel = 0.13;
        break;
      case 'bubble':
        filterFreq = 2820;
        bodyFreq = 520 + (hash % 5) * 44;
        oscType = 'sine';
        clickFreq = 3950;
        decay = 0.09;
        clickLevel = 0.12;
        clackLevel = 0.11;
        break;
      case 'typewriter':
        filterFreq = 4850;
        bodyFreq = 265 + (hash % 4) * 28;
        oscType = 'sawtooth';
        clickFreq = 5850;
        decay = 0.052;
        clickLevel = 0.17;
        clackLevel = 0.11;
        hasMetallicPing = true;
        break;
      case 'model_m':
        filterFreq = 3900;
        bodyFreq = 305 + (hash % 5) * 22;
        oscType = 'square';
        clickFreq = 4950;
        decay = 0.068;
        clickLevel = 0.16;
        clackLevel = 0.13;
        hasMetallicPing = true;
        break;
      case 'lava':
        filterFreq = 820;
        bodyFreq = 112 + (hash % 4) * 14;
        oscType = 'sawtooth';
        clickFreq = 1200;
        decay = 0.11;
        clickLevel = 0.1;
        clackLevel = 0.15;
        break;
      case 'honey':
        filterFreq = 1180;
        bodyFreq = 212 + (hash % 4) * 20;
        oscType = 'sine';
        clickFreq = 1750;
        decay = 0.095;
        clickLevel = 0.095;
        clackLevel = 0.14;
        break;
      case 'snow':
        filterFreq = 5200;
        bodyFreq = 650 + (hash % 5) * 36;
        oscType = 'triangle';
        clickFreq = 6350;
        decay = 0.072;
        clickLevel = 0.13;
        clackLevel = 0.08;
        break;
      case 'slime':
        filterFreq = 1700;
        bodyFreq = 250 + (hash % 5) * 30;
        oscType = 'sine';
        clickFreq = 2250;
        decay = 0.105;
        clickLevel = 0.1;
        clackLevel = 0.13;
        break;
    }

    const spacebarScale = isSpacebar ? 0.78 : 1;
    const finalBodyFreq = Math.max(65, (bodyFreq + (isLanding ? -28 : 0)) * speedPitch * spacebarScale);
    const finalFilterFreq = Math.min(8800, (filterFreq + (hash % 6) * 95) * speedPitch);
    const finalClickFreq = Math.min(9600, clickFreq * speedPitch);
    const finalDecay = Math.max(0.028, decay * envTighten * (isLanding ? 1.18 : 1));

    // LAYER 1: Crisp mechanical switch downstroke CLICK snap
    if (this.clickBuffer) {
      const clickSrc = ctx.createBufferSource();
      clickSrc.buffer = this.clickBuffer;
      clickSrc.playbackRate.setValueAtTime(0.85 + s * 0.52 + microJitter * 0.5, t);

      const clickFilter = ctx.createBiquadFilter();
      clickFilter.type = 'bandpass';
      clickFilter.frequency.setValueAtTime(finalClickFreq, t);
      clickFilter.Q.value = hasMetallicPing ? 2.8 : 1.7;

      const clickGain = ctx.createGain();
      clickGain.gain.setValueAtTime((isLanding ? clickLevel * 1.32 : clickLevel) * (0.95 + s * 0.18), t);
      clickGain.gain.exponentialRampToValueAtTime(0.001, t + Math.max(0.014, 0.022 * envTighten));

      clickSrc.connect(clickFilter);
      clickFilter.connect(clickGain);
      clickGain.connect(out);
      clickSrc.start(t);
    }

    // LAYER 2: Keycap housing bottom-out CLACK / thock (delayed ~8ms for true 2-part feel)
    const clackDelay = isLanding ? 0.003 : 0.008 * envTighten;
    const clackTime = t + clackDelay;
    if (this.clackBuffer) {
      const clackSrc = ctx.createBufferSource();
      clackSrc.buffer = this.clackBuffer;
      clackSrc.playbackRate.setValueAtTime(Math.max(0.65, speedPitch * spacebarScale), clackTime);

      const clackFilter = ctx.createBiquadFilter();
      clackFilter.type = 'bandpass';
      clackFilter.frequency.setValueAtTime(finalFilterFreq * (isLanding ? 0.82 : 1), clackTime);
      clackFilter.Q.value = this.soundPack === 'bubble' || this.soundPack === 'water' ? 3.2 : 1.4;

      const clackGain = ctx.createGain();
      clackGain.gain.setValueAtTime(isLanding ? clackLevel * 1.45 : clackLevel, clackTime);
      clackGain.gain.exponentialRampToValueAtTime(0.001, clackTime + finalDecay * 0.78);

      clackSrc.connect(clackFilter);
      clackFilter.connect(clackGain);
      clackGain.connect(out);
      clackSrc.start(clackTime);
    }

    // Keycap switch body resonance oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = oscType;
    if (this.soundPack === 'bubble' || this.soundPack === 'water' || this.soundPack === 'slime') {
      osc.frequency.setValueAtTime(finalBodyFreq * 0.72, clackTime);
      osc.frequency.exponentialRampToValueAtTime(finalBodyFreq * 1.48, clackTime + finalDecay);
    } else {
      osc.frequency.setValueAtTime(finalBodyFreq * 1.15, clackTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(45, finalBodyFreq * 0.4), clackTime + finalDecay);
    }
    oscGain.gain.setValueAtTime(isLanding ? 0.145 : 0.095, clackTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, clackTime + finalDecay + 0.01);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(clackTime);
    osc.stop(clackTime + finalDecay + 0.015);

    // Optional crisp leaf-spring metallic tick for clicky/tactile switch packs
    if (hasMetallicPing) {
      const ping = ctx.createOscillator();
      const pingGain = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(finalClickFreq, t);
      ping.frequency.exponentialRampToValueAtTime(finalClickFreq * 0.75, t + 0.02);
      pingGain.gain.setValueAtTime(isLanding ? 0.055 : 0.042, t);
      pingGain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      ping.connect(pingGain);
      pingGain.connect(out);
      ping.start(t);
      ping.stop(t + 0.026);
    }

    // LAYER 3: Subtle keycap upstroke return tick (audible at normal/moderate speeds)
    if (this.clickBuffer && !isLanding && s < 0.72) {
      const upTime = t + 0.044 * envTighten;
      const upSrc = ctx.createBufferSource();
      upSrc.buffer = this.clickBuffer;
      upSrc.playbackRate.setValueAtTime(1.18 + s * 0.35, upTime);

      const upFilter = ctx.createBiquadFilter();
      upFilter.type = 'highpass';
      upFilter.frequency.setValueAtTime(Math.min(7200, finalFilterFreq * 1.35), upTime);

      const upGain = ctx.createGain();
      upGain.gain.setValueAtTime(0.032 * (1 - s * 0.7), upTime);
      upGain.gain.exponentialRampToValueAtTime(0.001, upTime + 0.016);

      upSrc.connect(upFilter);
      upFilter.connect(upGain);
      upGain.connect(out);
      upSrc.start(upTime);
    }
  }

  public playJump(isDouble = false, speedNormalized = 0) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const s = Math.max(0, Math.min(1, Number.isFinite(speedNormalized) ? speedNormalized : 0));
    const pitchLift = 0.94 + s * 0.28;

    // Subtle spacebar bottom-out thock
    const thock = ctx.createOscillator();
    const thockGain = ctx.createGain();
    thock.type = 'triangle';
    thock.frequency.setValueAtTime((isDouble ? 210 : 155) * pitchLift, t);
    thock.frequency.exponentialRampToValueAtTime(58, t + 0.06);
    thockGain.gain.setValueAtTime(0.075, t);
    thockGain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
    thock.connect(thockGain);
    thockGain.connect(out);
    thock.start(t);
    thock.stop(t + 0.07);

    // Jump lift tone
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((isDouble ? 360 : 250) * pitchLift, t);
    osc.frequency.exponentialRampToValueAtTime((isDouble ? 690 : 490) * pitchLift, t + 0.14);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.17);
  }

  public playCollectOrb() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      gain.gain.setValueAtTime(0.11, t + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.16);
    });
  }

  public playPurchase() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.05);
      gain.gain.setValueAtTime(0.1, t + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.05 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.05);
      osc.stop(t + idx * 0.05 + 0.15);
    });
  }

  public playVictory() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.09);
      gain.gain.setValueAtTime(0.14, t + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.09 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.09);
      osc.stop(t + idx * 0.09 + 0.35);
    });
  }

  public playHazardHit() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.25);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.27);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public playRewardClaim() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [659.25, 783.99, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.055);
      gain.gain.setValueAtTime(0.11, t + idx * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.055 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.055);
      osc.stop(t + idx * 0.055 + 0.24);
    });
  }

  public playRebirth() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      gain.gain.setValueAtTime(0.09, t + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.48);
    });
  }

  public playAdminBroadcast(isGlobal: boolean) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = isGlobal ? [440, 554.37, 659.25, 880, 1108.73] : [440, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + idx * 0.075);
      gain.gain.setValueAtTime(0.14, t + idx * 0.075);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.075 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.075);
      osc.stop(t + idx * 0.075 + 0.38);
    });
  }

  public playTacoJingleNote(stepIndex: number) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const melody = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33];
    const freq = melody[stepIndex % melody.length];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  public playTacoCollect() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      gain.gain.setValueAtTime(0.11, t + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.18);
    });
  }

  public playEggCrack() {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.09);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playEggHatch(highRarity = false) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const notes = highRarity ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 587.33, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = highRarity ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.06);
      gain.gain.setValueAtTime(0.12, t + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t + idx * 0.06);
      osc.stop(t + idx * 0.06 + 0.25);
    });
  }
}

export const soundEngine = new SoundEngine();
