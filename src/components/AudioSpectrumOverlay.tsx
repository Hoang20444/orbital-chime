import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";
import { synthEngine } from "../audio/synthEngine.ts";
import type { MaterialType } from "../engine/types.ts";

export interface AudioSpectrumHandle {
  /** Inject a zero-latency harmonic impulse when a marble strikes a bar or bumper */
  pulseNote: (freqHz: number, velocity01: number, material?: MaterialType) => void;
  /** Advance & draw one frame from the host rAF loop (zero extra rAF loops) */
  tick: (
    dt: number,
    accentHex: string,
    liteMode: boolean,
    reducedMotion: boolean
  ) => void;
}

interface AudioSpectrumOverlayProps {
  enabled: boolean;
  isMobile: boolean;
}

const MIN_FREQ_HZ = 48;
const MAX_FREQ_HZ = 9600;
const LOG_MIN = Math.log(MIN_FREQ_HZ);
const LOG_MAX = Math.log(MAX_FREQ_HZ);
const LOG_SPAN = LOG_MAX - LOG_MIN;

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  } else if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) return [r, g, b];
  }
  return [197, 167, 124]; // Champagne brass fallback (#C5A77C)
}

function freqToNormBand(freqHz: number): number {
  const clamped = Math.max(MIN_FREQ_HZ, Math.min(MAX_FREQ_HZ, freqHz));
  return (Math.log(clamped) - LOG_MIN) / LOG_SPAN;
}

export const AudioSpectrumOverlay = forwardRef<
  AudioSpectrumHandle,
  AudioSpectrumOverlayProps
>(function AudioSpectrumOverlay({ enabled, isMobile }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  // Pre-allocated typed buffers (zero per-frame heap allocations)
  const MAX_BARS = 72;
  const fftBufRef = useRef<Uint8Array<ArrayBuffer>>(
    new Uint8Array(new ArrayBuffer(256))
  );
  const smoothedRef = useRef<Float32Array>(new Float32Array(MAX_BARS));
  const peaksRef = useRef<Float32Array>(new Float32Array(MAX_BARS));
  const peakHoldRef = useRef<Float32Array>(new Float32Array(MAX_BARS));
  const impulseRef = useRef<Float32Array>(new Float32Array(MAX_BARS));
  const hadContentRef = useRef(false);
  const cachedGradientKeyRef = useRef("");
  const cachedBarGradRef = useRef<CanvasGradient | null>(null);
  const cachedAccentRgbRef = useRef<[number, number, number]>([197, 167, 124]);

  useEffect(() => {
    if (!enabled) {
      smoothedRef.current.fill(0);
      peaksRef.current.fill(0);
      peakHoldRef.current.fill(0);
      impulseRef.current.fill(0);
      hadContentRef.current = false;
    }
  }, [enabled]);

  useImperativeHandle(
    ref,
    () => ({
      pulseNote(freqHz: number, velocity01: number, material?: MaterialType) {
        if (!enabledRef.current) return;
        const barCount = isMobileRef.current ? 38 : 64;
        const imp = impulseRef.current;
        const energy = Math.max(0.18, Math.min(1, velocity01));

        // Fundamental + harmonic spread so marble strikes bloom musically across bands
        const addBandImpulse = (hz: number, gain: number, spread: number) => {
          if (hz < MIN_FREQ_HZ * 0.8 || hz > MAX_FREQ_HZ * 1.1) return;
          const center = freqToNormBand(hz) * (barCount - 1);
          const start = Math.max(0, Math.floor(center - spread * 2));
          const end = Math.min(barCount - 1, Math.ceil(center + spread * 2));
          for (let i = start; i <= end; i++) {
            const dist = (i - center) / spread;
            const w = Math.exp(-0.5 * dist * dist);
            const next = Math.min(1, imp[i] + gain * w);
            if (next > imp[i]) imp[i] = next;
          }
        };

        if (material === "bass") {
          addBandImpulse(Math.max(55, freqHz), energy * 0.72, 1.55);
          addBandImpulse(freqHz * 2, energy * 0.42, 1.3);
          addBandImpulse(freqHz * 3, energy * 0.22, 1.2);
        } else if (material === "brass") {
          addBandImpulse(freqHz, energy * 0.65, 1.35);
          addBandImpulse(freqHz * 2, energy * 0.46, 1.3);
          addBandImpulse(freqHz * 3.01, energy * 0.3, 1.25);
        } else if (material === "ceramic") {
          addBandImpulse(freqHz, energy * 0.62, 1.25);
          addBandImpulse(freqHz * 2.756, energy * 0.36, 1.2);
          addBandImpulse(freqHz * 4, energy * 0.22, 1.2);
        } else {
          // Warm acoustic piano / marimba harmonic profile
          addBandImpulse(freqHz, energy * 0.68, 1.35);
          addBandImpulse(freqHz * 2, energy * 0.38, 1.25);
          addBandImpulse(freqHz * 3, energy * 0.2, 1.15);
        }
      },

      tick(
        dt: number,
        accentHex: string,
        liteMode: boolean,
        reducedMotion: boolean
      ) {
        if (!enabledRef.current) return;
        const canvas = canvasRef.current;
        if (!canvas) return;

        const cssW = canvas.clientWidth;
        const cssH = canvas.clientHeight;
        if (cssW < 20 || cssH < 12) return;

        const dpr = liteMode || isMobileRef.current
          ? 1
          : Math.min(window.devicePixelRatio || 1, 1.5);
        const targetW = Math.max(1, Math.round(cssW * dpr));
        const targetH = Math.max(1, Math.round(cssH * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
          cachedGradientKeyRef.current = "";
        }

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const barCount = isMobileRef.current ? 38 : liteMode ? 48 : 64;
        const binCount = synthEngine.getFrequencyBinCount();
        if (fftBufRef.current.length !== binCount) {
          fftBufRef.current = new Uint8Array(new ArrayBuffer(binCount));
        }
        const fft = fftBufRef.current;
        const hasFft = synthEngine.getFrequencyData(fft);
        const sampleRate = synthEngine.getSampleRate();
        const nyquist = sampleRate * 0.5;

        const smoothed = smoothedRef.current;
        const peaks = peaksRef.current;
        const peakHold = peakHoldRef.current;
        const impulses = impulseRef.current;

        const safeDt = Math.min(0.05, Math.max(0.001, dt));
        const attackRate = reducedMotion ? 10 : 28;
        const releaseRate = reducedMotion ? 4.2 : 7.8;
        const impulseDecay = Math.exp(-safeDt * (reducedMotion ? 4.5 : 7.2));

        let maxLevel = 0;
        let rmsSum = 0;

        for (let i = 0; i < barCount; i++) {
          // Decay hit impulse smoothly
          impulses[i] *= impulseDecay;
          if (impulses[i] < 0.003) impulses[i] = 0;

          // Logarithmic musical frequency band integration
          let fftEnergy = 0;
          if (hasFft && binCount > 0) {
            const t0 = i / barCount;
            const t1 = (i + 1) / barCount;
            const f0 = Math.exp(LOG_MIN + t0 * LOG_SPAN);
            const f1 = Math.exp(LOG_MIN + t1 * LOG_SPAN);
            const b0 = Math.max(1, Math.floor((f0 / nyquist) * binCount));
            const b1 = Math.min(
              binCount - 1,
              Math.max(b0, Math.ceil((f1 / nyquist) * binCount))
            );
            let peakBin = 0;
            let avgBin = 0;
            const span = b1 - b0 + 1;
            for (let b = b0; b <= b1; b++) {
              const v = fft[b] / 255;
              if (v > peakBin) peakBin = v;
              avgBin += v;
            }
            avgBin /= span;
            // Gentle high-frequency tilt so chimes/air sparkle without sub-bass overpowering
            const tilt = 0.88 + t0 * 0.42;
            const combinedFft = (peakBin * 0.65 + avgBin * 0.35) * tilt;
            fftEnergy = Math.min(1, Math.pow(Math.max(0, combinedFft), 1.18));
          }

          // Blend live FFT with zero-latency marble-hit harmonic bloom
          const rawTarget = Math.min(
            1,
            Math.max(fftEnergy, fftEnergy * 0.55 + impulses[i] * 0.72)
          );

          const prev = smoothed[i];
          const k =
            rawTarget > prev
              ? 1 - Math.exp(-safeDt * attackRate)
              : 1 - Math.exp(-safeDt * releaseRate);
          let next = prev + (rawTarget - prev) * k;
          if (next < 0.003) next = 0;
          smoothed[i] = next;

          if (next > maxLevel) maxLevel = next;
          rmsSum += next * next;

          // Studio hardware peak-hold cap physics
          if (next >= peaks[i]) {
            peaks[i] = next;
            peakHold[i] = reducedMotion ? 0.14 : 0.22;
          } else if (peakHold[i] > 0) {
            peakHold[i] -= safeDt;
          } else {
            peaks[i] = Math.max(next, peaks[i] - safeDt * 0.55);
            if (peaks[i] < 0.003) peaks[i] = 0;
          }
          if (peaks[i] > maxLevel) maxLevel = peaks[i];
        }

        // Zero-idle-work exit when completely silent
        if (maxLevel < 0.004) {
          if (hadContentRef.current) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, targetW, targetH);
            hadContentRef.current = false;
          }
          return;
        }
        hadContentRef.current = true;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, cssW, cssH);

        // Cache vertical studio bar gradient only when accent or height changes
        const gradKey = `${accentHex}|${cssH}`;
        if (cachedGradientKeyRef.current !== gradKey || !cachedBarGradRef.current) {
          cachedGradientKeyRef.current = gradKey;
          const [ar, ag, ab] = hexToRgb(accentHex);
          cachedAccentRgbRef.current = [ar, ag, ab];
          // Blend active world accent softly with Orbital Chime's warm champagne brass (#C5A77C)
          const midR = Math.round(197 * 0.52 + ar * 0.48);
          const midG = Math.round(167 * 0.52 + ag * 0.48);
          const midB = Math.round(124 * 0.52 + ab * 0.48);
          const grad = ctx.createLinearGradient(0, cssH, 0, 6);
          grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.16)`);
          grad.addColorStop(0.38, `rgba(${midR}, ${midG}, ${midB}, 0.58)`);
          grad.addColorStop(0.8, "rgba(232, 207, 164, 0.84)");
          grad.addColorStop(1, "rgba(250, 244, 232, 0.96)");
          cachedBarGradRef.current = grad;
        }

        const [ar, ag, ab] = cachedAccentRgbRef.current;
        const rms = Math.sqrt(rmsSum / barCount);

        const horizPad = isMobileRef.current ? 10 : 20;
        const usableW = Math.max(40, cssW - horizPad * 2);
        const slotW = usableW / barCount;
        const gap = Math.max(2, Math.min(4.5, slotW * 0.28));
        const barW = Math.max(2, slotW - gap);
        const maxBarH = Math.max(12, cssH - 8);
        const baseY = cssH - 1;
        const radius = Math.min(2.5, barW * 0.45);

        // Whisper-thin reactive horizon baseline
        ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.12 + rms * 0.28).toFixed(3)})`;
        ctx.fillRect(horizPad, baseY, usableW, 1);

        // Draw spectrum bars with subtle edge taper so outer corners breathe cleanly
        ctx.fillStyle = cachedBarGradRef.current;
        for (let i = 0; i < barCount; i++) {
          const val = smoothed[i];
          if (val < 0.005) continue;

          // Subtle cosine edge envelope on outermost 2 bars only
          const edgeFrac = Math.min(i, barCount - 1 - i) / 2.5;
          const edgeMul = edgeFrac >= 1 ? 1 : 0.62 + 0.38 * edgeFrac;
          const h = Math.max(2, val * maxBarH * edgeMul);
          const x = horizPad + i * slotW + gap * 0.5;
          const y = baseY - h;

          if (radius > 0.8 && h > radius * 2) {
            ctx.beginPath();
            ctx.moveTo(x, baseY);
            ctx.lineTo(x, y + radius);
            ctx.quadraticCurveTo(x, y, x + radius, y);
            ctx.lineTo(x + barW - radius, y);
            ctx.quadraticCurveTo(x + barW, y, x + barW, y + radius);
            ctx.lineTo(x + barW, baseY);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(x, y, barW, h);
          }
        }

        // Studio floating peak-hold micro-caps
        if (!liteMode) {
          ctx.fillStyle = "rgba(248, 240, 224, 0.88)";
          for (let i = 0; i < barCount; i++) {
            const pk = peaks[i];
            if (pk < 0.025) continue;
            const edgeFrac = Math.min(i, barCount - 1 - i) / 2.5;
            const edgeMul = edgeFrac >= 1 ? 1 : 0.62 + 0.38 * edgeFrac;
            const pkH = pk * maxBarH * edgeMul;
            const x = horizPad + i * slotW + gap * 0.5;
            const capY = Math.max(2, baseY - pkH - 2.5);
            ctx.fillRect(x, capY, barW, 1.8);
          }
        }
      },
    }),
    []
  );

  if (!enabled) return null;

  return (
    <div
      className={`audio-spectrum-overlay ${isMobile ? "is-mobile" : ""}`}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="audio-spectrum-canvas" />
    </div>
  );
});
