export class ShopAudio {
  private ctx: AudioContext | null = null;
  private rainGain: GainNode | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  enabled = false;

  async setEnabled(on: boolean): Promise<void> {
    this.enabled = on;
    if (!on) {
      this.stopRain();
      return;
    }
    await this.ensure();
    this.startRain();
  }

  async chime(): Promise<void> {
    if (!this.enabled) return;
    await this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(880, now, 0.18, 0.05);
    this.tone(1320, now + 0.08, 0.22, 0.04);
  }

  async purr(): Promise<void> {
    if (!this.enabled) return;
    await this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.tone(140, now, 0.28, 0.035);
    this.tone(168, now + 0.12, 0.32, 0.028);
  }

  private async ensure(): Promise<void> {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === "suspended") await this.ctx.resume();
  }

  private startRain(): void {
    if (!this.ctx || this.rainNode) return;
    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.045;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
    this.rainNode = src;
    this.rainGain = gain;
  }

  private stopRain(): void {
    try {
      this.rainNode?.stop();
    } catch {
      /* already stopped */
    }
    this.rainNode?.disconnect();
    this.rainGain?.disconnect();
    this.rainNode = null;
    this.rainGain = null;
  }

  private tone(freq: number, when: number, dur: number, vol: number): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(vol, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }
}
