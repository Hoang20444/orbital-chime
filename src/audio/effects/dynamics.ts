export class MasterProcessor {
  public readonly input: GainNode;
  private readonly subHighPass: BiquadFilterNode;
  private readonly lowShelf: BiquadFilterNode;
  private readonly midDip: BiquadFilterNode;
  private readonly presenceTame: BiquadFilterNode;
  private readonly highShelf: BiquadFilterNode;
  private readonly glueCompressor: DynamicsCompressorNode;
  private readonly makeupGain: GainNode;
  private readonly limiter: DynamicsCompressorNode;
  public readonly outputNode: GainNode;
  private readonly masterGain: GainNode;
  private muted = false;
  private volume = 0.92;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.input = ctx.createGain();
    this.input.gain.value = 1;

    // 1. Clean sub-rumble below 34Hz for mobile & headphone headroom
    this.subHighPass = ctx.createBiquadFilter();
    this.subHighPass.type = "highpass";
    this.subHighPass.frequency.value = 34;
    this.subHighPass.Q.value = 0.7;

    // 2. Warm Acoustic ASMR Mastering EQ (~75% bass+lowMid wood/piano body, silky non-fatiguing highs)
    this.lowShelf = ctx.createBiquadFilter();
    this.lowShelf.type = "lowshelf";
    this.lowShelf.frequency.value = 145;
    this.lowShelf.gain.value = 2.4;

    this.midDip = ctx.createBiquadFilter();
    this.midDip.type = "peaking";
    this.midDip.frequency.value = 310;
    this.midDip.Q.value = 0.85;
    this.midDip.gain.value = 1.8;

    this.presenceTame = ctx.createBiquadFilter();
    this.presenceTame.type = "peaking";
    this.presenceTame.frequency.value = 4800;
    this.presenceTame.Q.value = 0.9;
    this.presenceTame.gain.value = -1.6;

    this.highShelf = ctx.createBiquadFilter();
    this.highShelf.type = "highshelf";
    this.highShelf.frequency.value = 8800;
    this.highShelf.gain.value = -2.2;

    // 3. Musical Studio Glue Compressor + Makeup Gain (~ -17 dBFS RMS mobile/Shorts target)
    this.glueCompressor = ctx.createDynamicsCompressor();
    this.glueCompressor.threshold.setValueAtTime(-15.5, ctx.currentTime);
    this.glueCompressor.knee.setValueAtTime(15, ctx.currentTime);
    this.glueCompressor.ratio.setValueAtTime(3.6, ctx.currentTime);
    this.glueCompressor.attack.setValueAtTime(0.008, ctx.currentTime);
    this.glueCompressor.release.setValueAtTime(0.18, ctx.currentTime);

    this.makeupGain = ctx.createGain();
    this.makeupGain.gain.value = 1.92;

    // 4. Transparent Brickwall Limiter preventing digital clipping above -1.0 dBFS
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.setValueAtTime(-1.0, ctx.currentTime);
    this.limiter.knee.setValueAtTime(0, ctx.currentTime);
    this.limiter.ratio.setValueAtTime(20, ctx.currentTime);
    this.limiter.attack.setValueAtTime(0.001, ctx.currentTime);
    this.limiter.release.setValueAtTime(0.065, ctx.currentTime);

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0.0001 : this.volume;
    this.outputNode = this.masterGain;

    this.input
      .connect(this.subHighPass)
      .connect(this.lowShelf)
      .connect(this.midDip)
      .connect(this.presenceTame)
      .connect(this.highShelf)
      .connect(this.glueCompressor)
      .connect(this.makeupGain)
      .connect(this.limiter)
      .connect(this.masterGain)
      .connect(destination);
  }

  public setMuted(muted: boolean, now: number): void {
    this.muted = muted;
    this.masterGain.gain.setTargetAtTime(
      muted ? 0.0001 : this.volume,
      now,
      0.018
    );
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setVolume(vol: number, now: number): void {
    this.volume = Math.max(0.0001, Math.min(1, vol));
    if (!this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, now, 0.02);
    }
  }
}
