import { getBackgroundTheme, type BackgroundThemeConfig, type BackgroundThemeId } from "../backgroundThemes.ts";

function paintSkyGradient(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: BackgroundThemeConfig
): void {
  const grad = g.createLinearGradient(
    w * theme.gradient.x0,
    h * theme.gradient.y0,
    w * theme.gradient.x1,
    h * theme.gradient.y1
  );
  for (const s of theme.gradient.stops) {
    grad.addColorStop(s.offset, s.color);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
}

/**
 * Rich, world-specific static artwork + landmarks painted onto 2D stage & gallery thumbnail canvases.
 */
export function paintWorldBackdrop2D(
  canvas: HTMLCanvasElement,
  id: BackgroundThemeId,
  options: { isThumbnail?: boolean } = {}
): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  const w = canvas.width;
  const h = canvas.height;
  const theme = getBackgroundTheme(id);
  const isThumb = Boolean(options.isThumbnail);

  g.clearRect(0, 0, w, h);
  paintSkyGradient(g, w, h, theme);

  switch (id) {
    case "sakura_sanctuary": {
      const morningSun = g.createRadialGradient(w * 0.78, h * 0.22, 0, w * 0.78, h * 0.22, w * 0.45);
      morningSun.addColorStop(0, "rgba(255, 245, 240, 0.55)");
      morningSun.addColorStop(0.55, "rgba(248, 224, 232, 0.2)");
      morningSun.addColorStop(1, "rgba(248, 224, 232, 0)");
      g.fillStyle = morningSun;
      g.fillRect(0, 0, w, h);

      g.fillStyle = "rgba(154, 182, 168, 0.36)";
      g.beginPath();
      g.moveTo(0, h * 0.7);
      g.quadraticCurveTo(w * 0.22, h * 0.54, w * 0.48, h * 0.68);
      g.quadraticCurveTo(w * 0.78, h * 0.5, w, h * 0.65);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      const pond = g.createLinearGradient(0, h * 0.74, 0, h);
      pond.addColorStop(0, "#B4CBC0");
      pond.addColorStop(0.55, "#94B1A3");
      pond.addColorStop(1, "#799789");
      g.fillStyle = pond;
      g.beginPath();
      g.moveTo(0, h * 0.74);
      g.quadraticCurveTo(w * 0.26, h * 0.7, w * 0.52, h * 0.75);
      g.quadraticCurveTo(w * 0.8, h * 0.79, w, h * 0.73);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      for (const [sx, sy, rx, ry] of [
        [w * 0.14, h * 0.75, w * 0.08, h * 0.036],
        [w * 0.24, h * 0.77, w * 0.055, h * 0.024],
        [w * 0.86, h * 0.74, w * 0.09, h * 0.038],
      ]) {
        g.fillStyle = "#6F7878";
        g.beginPath();
        g.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(116, 154, 126, 0.78)";
        g.beginPath();
        g.ellipse(sx - rx * 0.08, sy - ry * 0.25, rx * 0.72, ry * 0.55, 0, 0, Math.PI * 2);
        g.fill();
      }

      const lx = w * 0.14;
      const ly = h * 0.73;
      const s = isThumb ? 0.52 : 0.88;
      const lGlow = g.createRadialGradient(lx, ly - 39 * s, 2 * s, lx, ly - 39 * s, 44 * s);
      lGlow.addColorStop(0, "rgba(255, 214, 146, 0.45)");
      lGlow.addColorStop(1, "rgba(255, 214, 146, 0)");
      g.fillStyle = lGlow;
      g.beginPath();
      g.arc(lx, ly - 39 * s, 44 * s, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = "#727B7B";
      g.fillRect(lx - 11 * s, ly - 7 * s, 22 * s, 7 * s);
      g.fillRect(lx - 5.5 * s, ly - 31 * s, 11 * s, 24 * s);
      g.fillRect(lx - 13 * s, ly - 35 * s, 26 * s, 5 * s);
      g.fillStyle = "#FFD79A";
      g.fillRect(lx - 7.5 * s, ly - 49 * s, 15 * s, 14 * s);
      g.fillStyle = "#5F6868";
      g.beginPath();
      g.moveTo(lx - 21 * s, ly - 49 * s);
      g.quadraticCurveTo(lx, ly - 63 * s, lx + 21 * s, ly - 49 * s);
      g.closePath();
      g.fill();

      const drawBoughBranch = (x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, width: number) => {
        g.strokeStyle = "#51383D";
        g.lineWidth = width;
        g.lineCap = "round";
        g.beginPath();
        g.moveTo(x0, y0);
        g.quadraticCurveTo(x1, y1, x2, y2);
        g.stroke();
      };
      drawBoughBranch(-12, h * 0.05, w * 0.14, h * 0.15, w * 0.31, h * 0.08, isThumb ? 3.5 : 6.5);
      drawBoughBranch(w + 12, h * 0.09, w * 0.86, h * 0.18, w * 0.72, h * 0.14, isThumb ? 3.2 : 6);

      const paintBlossomPuff = (cx: number, cy: number, rad: number, rgb: string) => {
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + cx * 0.03;
          const ox = cx + Math.cos(ang) * rad * 0.36;
          const oy = cy + Math.sin(ang) * rad * 0.28;
          const rPart = rad * (0.48 + (k % 2) * 0.12);
          const gr = g.createRadialGradient(ox, oy, 0, ox, oy, rPart);
          gr.addColorStop(0, `rgba(${rgb}, 0.88)`);
          gr.addColorStop(0.65, `rgba(${rgb}, 0.56)`);
          gr.addColorStop(1, `rgba(${rgb}, 0)`);
          g.fillStyle = gr;
          g.beginPath();
          g.arc(ox, oy, rPart, 0, Math.PI * 2);
          g.fill();
        }
      };
      paintBlossomPuff(w * 0.06, h * 0.1, h * 0.11, "245, 196, 214");
      paintBlossomPuff(w * 0.18, h * 0.13, h * 0.09, "240, 166, 192");
      paintBlossomPuff(w * 0.91, h * 0.14, h * 0.11, "245, 196, 214");
      paintBlossomPuff(w * 0.78, h * 0.16, h * 0.085, "250, 218, 229");
      break;
    }

    case "vinyl_memories": {
      const slats = isThumb ? 18 : 34;
      const slatW = w / slats;
      for (let i = 0; i < slats; i++) {
        g.fillStyle = i % 2 === 0 ? "rgba(77, 43, 27, 0.45)" : "rgba(38, 20, 12, 0.45)";
        g.fillRect(i * slatW, 0, slatW * 0.72, h);
      }
      const lamp = g.createRadialGradient(w * 0.56, h * 0.36, 0, w * 0.56, h * 0.45, w * 0.55);
      lamp.addColorStop(0, "rgba(245, 166, 86, 0.22)");
      lamp.addColorStop(0.55, "rgba(188, 102, 46, 0.08)");
      lamp.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lamp;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(204, 150, 78, 0.48)";
      g.fillRect(0, h * 0.82, w, isThumb ? 2 : 3);

      if (isThumb) {
        const vx = w * 0.72;
        const vy = h * 0.48;
        const vr = h * 0.33;
        g.fillStyle = "#0F0D0E";
        g.beginPath();
        g.arc(vx, vy, vr, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = "rgba(232, 168, 92, 0.4)";
        g.beginPath();
        g.arc(vx, vy, vr * 0.68, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "#B43E2F";
        g.beginPath();
        g.arc(vx, vy, vr * 0.32, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#24140D";
        g.fillRect(w * 0.1, h * 0.56, w * 0.28, h * 0.2);
        g.fillStyle = "#F5B35C";
        g.fillRect(w * 0.125, h * 0.59, w * 0.1, h * 0.13);
        g.fillRect(w * 0.255, h * 0.59, w * 0.1, h * 0.13);
      }
      break;
    }

    case "abyssal_bloom": {
      g.save();
      g.globalCompositeOperation = "screen";
      for (let i = 0; i < 4; i++) {
        const xTop = w * (0.2 + i * 0.19);
        const beam = g.createLinearGradient(xTop, 0, xTop - w * 0.12, h * 0.9);
        beam.addColorStop(0, "rgba(72, 224, 240, 0.18)");
        beam.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(xTop - w * 0.05, 0);
        g.lineTo(xTop + w * 0.07, 0);
        g.lineTo(xTop - w * 0.04, h);
        g.lineTo(xTop - w * 0.2, h);
        g.closePath();
        g.fill();
      }
      g.restore();

      g.fillStyle = "#04101D";
      g.beginPath();
      g.moveTo(0, h * 0.84);
      g.quadraticCurveTo(w * 0.25, h * 0.76, w * 0.5, h * 0.88);
      g.quadraticCurveTo(w * 0.78, h * 0.76, w, h * 0.82);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      const drawCoral = (cx: number, cy: number, col: string) => {
        g.strokeStyle = col;
        g.lineWidth = isThumb ? 2.2 : 4;
        g.lineCap = "round";
        for (const dx of [-16, 0, 16]) {
          g.beginPath();
          g.moveTo(cx, cy);
          g.quadraticCurveTo(cx + dx * 0.7, cy - h * 0.08, cx + dx * 1.4, cy - h * 0.16);
          g.stroke();
        }
      };
      drawCoral(w * 0.14, h * 0.84, "rgba(44, 230, 210, 0.65)");
      drawCoral(w * 0.86, h * 0.82, "rgba(255, 110, 168, 0.62)");

      if (isThumb) {
        const jx = w * 0.72;
        const jy = h * 0.36;
        g.fillStyle = "rgba(56, 240, 220, 0.52)";
        g.beginPath();
        g.arc(jx, jy, h * 0.12, Math.PI, 0);
        g.closePath();
        g.fill();
      }
      break;
    }

    case "solstice_desert": {
      const sun = g.createRadialGradient(w * 0.64, h * 0.34, h * 0.06, w * 0.64, h * 0.34, h * 0.34);
      sun.addColorStop(0, "#FFF1B6");
      sun.addColorStop(0.28, "#F2B65A");
      sun.addColorStop(0.55, "rgba(232, 122, 56, 0.34)");
      sun.addColorStop(1, "rgba(232, 122, 56, 0)");
      g.fillStyle = sun;
      g.fillRect(0, 0, w, h);

      // Sweeping dunes
      const dunes: Array<[string, number, number, number]> = [
        ["#A85532", 0.62, 0.54, 0.68],
        ["#C7713B", 0.72, 0.82, 0.65],
        ["#DF954E", 0.82, 0.42, 0.74],
        ["#7C3B22", 0.89, 0.75, 0.84],
      ];
      for (const [col, yBase, peakX, peakY] of dunes) {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h * yBase);
        g.quadraticCurveTo(w * peakX * 0.5, h * peakY, w * peakX, h * peakY);
        g.quadraticCurveTo(w * (0.5 + peakX * 0.5), h * (yBase + 0.08), w, h * yBase);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.closePath();
        g.fill();
      }
      // Sandstone arch left
      g.strokeStyle = "#8C4226";
      g.lineWidth = isThumb ? 5 : 10;
      g.beginPath();
      g.arc(w * 0.16, h * 0.76, h * 0.11, Math.PI, 0);
      g.stroke();
      break;
    }

    case "winter_letter": {
      const moon = g.createRadialGradient(w * 0.76, h * 0.22, 2, w * 0.76, h * 0.22, h * 0.18);
      moon.addColorStop(0, "rgba(238, 246, 255, 0.9)");
      moon.addColorStop(0.25, "rgba(182, 208, 242, 0.28)");
      moon.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = moon;
      g.fillRect(0, 0, w, h);

      g.fillStyle = "#5F7B9A";
      g.beginPath();
      g.moveTo(0, h * 0.74);
      g.quadraticCurveTo(w * 0.35, h * 0.62, w * 0.7, h * 0.75);
      g.lineTo(w, h * 0.68);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      g.fillStyle = "#DCE7F4";
      g.beginPath();
      g.moveTo(0, h * 0.8);
      g.quadraticCurveTo(w * 0.45, h * 0.72, w, h * 0.82);
      g.lineTo(w, h);
      g.lineTo(0, h);
      g.closePath();
      g.fill();

      // Pine silhouettes & warm cabin glow left
      for (const px of [0.08, 0.13, 0.84, 0.91]) {
        g.fillStyle = "#1D2A40";
        g.beginPath();
        g.moveTo(w * px, h * 0.62);
        g.lineTo(w * px - h * 0.055, h * 0.82);
        g.lineTo(w * px + h * 0.055, h * 0.82);
        g.closePath();
        g.fill();
      }
      const cx = w * 0.22;
      const cy = h * 0.77;
      g.fillStyle = "#3B2822";
      g.fillRect(cx - w * 0.04, cy - h * 0.05, w * 0.08, h * 0.06);
      g.fillStyle = "#FFB458";
      g.fillRect(cx - w * 0.015, cy - h * 0.035, w * 0.03, h * 0.03);
      break;
    }

    case "glass_cathedral": {
      const rx = w * 0.54;
      const ry = h * 0.34;
      const rr = h * 0.19;
      g.save();
      g.globalCompositeOperation = "screen";
      const colors = ["rgba(224,86,123,0.18)", "rgba(74,168,232,0.18)", "rgba(242,190,72,0.16)"];
      colors.forEach((col, i) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(rx + (i - 1) * 20, ry);
        g.lineTo(rx - w * 0.16 + i * w * 0.14, h);
        g.lineTo(rx - w * 0.05 + i * w * 0.16, h);
        g.closePath();
        g.fill();
      });
      g.restore();

      g.fillStyle = "#120E1D";
      for (const px of [0.06, 0.94]) {
        g.fillRect(w * px - w * 0.04, 0, w * 0.08, h);
      }
      const roseCols = ["#E0567B", "#4AA8E8", "#F2BE48", "#8B5AE0"];
      for (let i = 0; i < 12; i++) {
        g.fillStyle = roseCols[i % roseCols.length];
        g.beginPath();
        g.moveTo(rx, ry);
        g.arc(rx, ry, rr, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
        g.closePath();
        g.fill();
      }
      g.strokeStyle = "#141020";
      g.lineWidth = isThumb ? 2 : 3.5;
      g.beginPath();
      g.arc(rx, ry, rr, 0, Math.PI * 2);
      g.stroke();
      break;
    }

    case "cloud_kingdom": {
      const drawCloudBank = (cx: number, cy: number, r: number, col: string) => {
        g.fillStyle = col;
        for (const [ox, oy, sr] of [
          [0, 0, r],
          [-r * 0.8, r * 0.25, r * 0.72],
          [r * 0.8, r * 0.22, r * 0.76],
        ]) {
          g.beginPath();
          g.arc(cx + ox, cy + oy, sr, 0, Math.PI * 2);
          g.fill();
        }
      };
      drawCloudBank(w * 0.18, h * 0.24, h * 0.08, "rgba(255,255,255,0.88)");
      drawCloudBank(w * 0.82, h * 0.26, h * 0.09, "rgba(255,248,252,0.9)");
      drawCloudBank(w * 0.22, h * 0.82, h * 0.12, "rgba(255,255,255,0.92)");
      drawCloudBank(w * 0.78, h * 0.84, h * 0.13, "rgba(252,235,242,0.9)");
      g.fillStyle = "#E6B86E";
      g.beginPath();
      g.moveTo(w * 0.82, h * 0.07);
      g.lineTo(w * 0.79, h * 0.19);
      g.lineTo(w * 0.85, h * 0.19);
      g.closePath();
      g.fill();
      break;
    }

    case "pixel_paradise": {
      g.save();
      g.imageSmoothingEnabled = false;
      const blk = isThumb ? 6 : 12;
      const quantStep = (v: number) => Math.floor(v / blk) * blk;
      const drawIsland = (ix: number, iy: number, iw: number) => {
        g.fillStyle = "#00E436";
        g.fillRect(quantStep(ix), quantStep(iy), quantStep(iw), blk * 1.5);
        g.fillStyle = "#AB5236";
        g.fillRect(quantStep(ix + blk), quantStep(iy + blk * 1.5), quantStep(iw - blk * 2), blk * 2);
      };
      drawIsland(w * 0.08, h * 0.72, w * 0.26);
      drawIsland(w * 0.66, h * 0.68, w * 0.26);
      g.fillStyle = "#29ADFF";
      g.fillRect(quantStep(w * 0.76), quantStep(h * 0.7), blk * 1.5, h * 0.3);
      g.fillStyle = "#FFEC27";
      g.fillRect(quantStep(w * 0.64), quantStep(h * 0.14), blk * 3, blk * 3);
      g.fillStyle = "#FFF1E8";
      g.fillRect(quantStep(w * 0.12), quantStep(h * 0.16), blk * 6, blk * 2);
      g.fillRect(quantStep(w * 0.15), quantStep(h * 0.12), blk * 4, blk);
      g.restore();
      break;
    }

    case "amber_forest": {
      g.save();
      g.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const beam = g.createLinearGradient(w * (0.28 + i * 0.2), 0, w * (0.1 + i * 0.22), h);
        beam.addColorStop(0, "rgba(242, 186, 82, 0.2)");
        beam.addColorStop(1, "rgba(242, 186, 82, 0)");
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(w * (0.25 + i * 0.2), 0);
        g.lineTo(w * (0.35 + i * 0.2), 0);
        g.lineTo(w * (0.2 + i * 0.22), h);
        g.lineTo(w * (0.04 + i * 0.22), h);
        g.closePath();
        g.fill();
      }
      g.restore();
      g.fillStyle = "#26140A";
      for (const tx of [0.06, 0.14, 0.86, 0.94]) {
        g.fillRect(w * tx - w * 0.018, 0, w * 0.036, h);
      }
      break;
    }

    case "celestial_observatory": {
      const cx = w * 0.72;
      const cy = h * 0.5;
      const cr = Math.min(w, h) * 0.26;
      g.strokeStyle = "rgba(214, 175, 100, 0.75)";
      g.lineWidth = isThumb ? 1.5 : 2.5;
      for (const rx of [1, 0.68, 0.35]) {
        g.beginPath();
        g.ellipse(cx, cy, cr, cr * rx, 0.4, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = "#FFE6AA";
      g.beginPath();
      g.arc(cx, cy, cr * 0.12, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = "rgba(182, 206, 248, 0.3)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(w * 0.14, h * 0.25);
      g.lineTo(w * 0.26, h * 0.32);
      g.lineTo(w * 0.34, h * 0.2);
      g.stroke();
      break;
    }

    case "paper_dreams": {
      const paperHills: Array<[string, number, number]> = [
        ["#DDD0BD", 0.62, 0.25],
        ["#D1BFA7", 0.72, 0.68],
        ["#C2AE95", 0.82, 0.4],
        ["#527C88", 0.89, 0.76],
      ];
      for (const [col, yBase, apexX] of paperHills) {
        g.fillStyle = "rgba(92, 68, 48, 0.14)";
        g.beginPath();
        g.moveTo(0, h * yBase + 4);
        g.quadraticCurveTo(w * apexX, h * (yBase - 0.14) + 4, w, h * yBase + 4);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.closePath();
        g.fill();

        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h * yBase);
        g.quadraticCurveTo(w * apexX, h * (yBase - 0.14), w, h * yBase);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.closePath();
        g.fill();
      }
      g.fillStyle = "#DF7A58";
      g.beginPath();
      g.arc(w * 0.82, h * 0.25, h * 0.085, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "#8C7662";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(w * 0.82, 0);
      g.lineTo(w * 0.82, h * 0.165);
      g.stroke();
      break;
    }

    case "golden_reverie": {
      const cx = w * 0.5;
      const cy = h * 0.46;
      g.strokeStyle = "rgba(223, 190, 116, 0.34)";
      g.lineWidth = isThumb ? 1.1 : 1.8;
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        g.beginPath();
        g.moveTo(cx + Math.cos(ang) * h * 0.12, cy + Math.sin(ang) * h * 0.12);
        g.lineTo(cx + Math.cos(ang) * w * 0.52, cy + Math.sin(ang) * w * 0.52);
        g.stroke();
      }
      g.strokeStyle = "rgba(223, 190, 116, 0.56)";
      g.beginPath();
      g.arc(cx, cy, h * 0.22, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, h * 0.34, 0, Math.PI * 2);
      g.stroke();
      break;
    }

    case "upside_down_city": {
      g.fillStyle = "#1D283A";
      const towers = [
        [0.06, 0.07, 0.28],
        [0.14, 0.06, 0.22],
        [0.21, 0.08, 0.34],
        [0.72, 0.07, 0.3],
        [0.81, 0.06, 0.24],
        [0.89, 0.08, 0.32],
      ];
      for (const [tx, tw, th] of towers) {
        g.fillRect(w * tx, 0, w * tw, h * th);
        g.fillStyle = "rgba(232, 178, 120, 0.45)";
        g.fillRect(w * tx + w * tw * 0.22, h * 0.04, w * tw * 0.56, h * th * 0.6);
        g.fillStyle = "#1D283A";
      }
      break;
    }

    case "liquid_world": {
      const blobs: Array<[number, number, number, string]> = [
        [w * 0.24, h * 0.36, h * 0.26, "rgba(90, 228, 223, 0.26)"],
        [w * 0.72, h * 0.48, h * 0.3, "rgba(246, 156, 216, 0.24)"],
        [w * 0.5, h * 0.76, h * 0.28, "rgba(122, 164, 255, 0.26)"],
      ];
      for (const [bx, by, br, col] of blobs) {
        const bg = g.createRadialGradient(bx, by, br * 0.1, bx, by, br);
        bg.addColorStop(0, col);
        bg.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = bg;
        g.beginPath();
        g.arc(bx, by, br, 0, Math.PI * 2);
        g.fill();
      }
      break;
    }

    case "mushroom_valley": {
      const drawToadstool = (mx: number, my: number, mw: number, col: string) => {
        g.fillStyle = "#3B355C";
        g.fillRect(mx - mw * 0.12, my, mw * 0.24, h - my);
        g.fillStyle = col;
        g.beginPath();
        g.arc(mx, my, mw * 0.65, Math.PI, 0);
        g.closePath();
        g.fill();
      };
      drawToadstool(w * 0.14, h * 0.68, w * 0.14, "#4EF0C8");
      drawToadstool(w * 0.26, h * 0.78, w * 0.09, "#C87DFF");
      drawToadstool(w * 0.84, h * 0.7, w * 0.13, "#FF7EC0");
      break;
    }

    case "ink_horizon": {
      const mtn = (yBase: number, peakX: number, peakH: number, col: string) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(0, h * yBase);
        g.quadraticCurveTo(w * peakX * 0.6, h * (yBase - peakH), w * peakX, h * (yBase - peakH));
        g.quadraticCurveTo(w * (0.5 + peakX * 0.5), h * (yBase - peakH * 0.3), w, h * yBase);
        g.lineTo(w, h);
        g.lineTo(0, h);
        g.closePath();
        g.fill();
      };
      mtn(0.66, 0.28, 0.16, "rgba(165, 160, 152, 0.48)");
      mtn(0.75, 0.72, 0.18, "rgba(128, 124, 118, 0.58)");
      mtn(0.84, 0.42, 0.12, "rgba(80, 78, 74, 0.74)");
      // Red hanko seal top right (tucked below top-right HUD pills in live view)
      const sealSize = isThumb ? 10 : 18;
      g.fillStyle = "#C03A2E";
      g.fillRect(w * 0.88, isThumb ? h * 0.14 : h * 0.19, sealSize, sealSize);
      break;
    }
  }

  if (isThumb) {
    const vg = g.createRadialGradient(w * 0.5, h * 0.48, w * 0.2, w * 0.5, h * 0.5, w * 0.74);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(0.68, theme.vignette.midRgba);
    vg.addColorStop(1, theme.vignette.edgeRgba);
    g.fillStyle = vg;
    g.fillRect(0, 0, w, h);
  }
}

/**
 * Lightweight animated 2D layer for 2D Canvas mode & Background Gallery Hero Preview.
 */
export function drawWorldAnimated2D(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  id: BackgroundThemeId,
  nowMs: number,
  isLowQuality = false
): void {
  const t = nowMs * 0.001;
  ctx.save();
  const qScale = isLowQuality ? 0.5 : 1;

  if (id === "sakura_sanctuary" || id === "amber_forest") {
    const count = Math.round(30 * qScale);
    const isAutumn = id === "amber_forest";
    for (let i = 0; i < count; i++) {
      const omega = 1.3 + (i % 5) * 0.35;
      const angle = i * 0.9 + t * omega;
      const fall = ((t * (26 + (i % 4) * 8) + i * 47) % (h + 40)) - 20;
      const drift = (((i * 97 + t * 16 - Math.cos(angle) * 22) % (w + 40)) + w + 40) % (w + 40) - 20;
      ctx.save();
      ctx.translate(drift, fall);
      ctx.rotate(Math.sin(angle) * 0.55);
      ctx.scale(Math.max(0.25, Math.abs(Math.cos(angle))), 1);
      ctx.fillStyle = isAutumn
        ? i % 2 === 0
          ? "rgba(232, 108, 36, 0.85)"
          : "rgba(242, 178, 56, 0.82)"
        : i % 3 === 0
          ? "rgba(247, 206, 222, 0.85)"
          : "rgba(242, 166, 192, 0.78)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (id === "vinyl_memories") {
    const rx = w * 0.78;
    const ry = h * 0.48;
    const r = Math.min(w, h) * 0.25;
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(-t * 0.65);
    ctx.fillStyle = "#100D0E";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(232, 168, 92, 0.24)";
    for (let k = 0.45; k < 0.95; k += 0.14) {
      ctx.beginPath();
      ctx.arc(0, 0, r * k, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#B43E2F";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.31, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#E8C37A";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (id === "abyssal_bloom") {
    const jSpecs: Array<[number, number, number, string]> = [
      [0.16, 0.34, 24, "44, 230, 210"],
      [0.82, 0.28, 28, "255, 110, 168"],
      [0.72, 0.64, 19, "96, 216, 255"],
    ];
    jSpecs.forEach(([nx, ny, jr, rgb], idx) => {
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(t * 1.5 + idx * 1.8), 1.5);
      ctx.save();
      ctx.translate(w * nx + Math.sin(t * 0.45 + idx) * 14, h * ny + Math.sin(t * 1.2 + idx * 1.8) * 14);
      ctx.scale(1 + pulse * 0.16, 1 - pulse * 0.18);
      ctx.fillStyle = `rgba(${rgb}, 0.36)`;
      ctx.beginPath();
      ctx.arc(0, 0, jr, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  } else if (id === "winter_letter") {
    const count = Math.round(44 * qScale);
    ctx.fillStyle = "rgba(242, 248, 255, 0.65)";
    for (let i = 0; i < count; i++) {
      const sx = (i * 89 + Math.sin(t + i) * 14) % w;
      const sy = (t * (28 + (i % 4) * 10) + i * 37) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "pixel_paradise") {
    ctx.imageSmoothingEnabled = false;
    const count = Math.round(16 * qScale);
    ctx.fillStyle = "rgba(255, 240, 110, 0.8)";
    for (let i = 0; i < count; i++) {
      const tw = Math.sin(t * 3 + i) > 0 ? 4 : 2;
      const px = Math.floor(((i * 97) % w) / 6) * 6;
      const py = Math.floor(((i * 53) % (h * 0.65)) / 6) * 6;
      ctx.fillRect(px, py, tw, tw);
    }
  } else if (id === "celestial_observatory") {
    const count = Math.round(32 * qScale);
    for (let i = 0; i < count; i++) {
      const tw = 0.35 + 0.65 * Math.sin(t * 2 + i * 1.3);
      ctx.fillStyle = `rgba(242, 232, 198, ${(tw * 0.68).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc((i * 113) % w, (i * 67) % h, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "mushroom_valley") {
    const count = Math.round(28 * qScale);
    for (let i = 0; i < count; i++) {
      const pulse = 0.45 + 0.55 * Math.sin(t * 2 + i);
      const sx = ((i * 97 + Math.sin(t * 0.6 + i) * 20) % w + w) % w;
      const sy = (h - ((t * 18 + i * 47) % h) + h) % h;
      ctx.fillStyle = `rgba(86, 240, 200, ${(pulse * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Gentle world-matched drifting motes across remaining themes
    const theme = getBackgroundTheme(id);
    const count = Math.round(18 * qScale);
    ctx.fillStyle =
      theme.readability.luminance === "bright"
        ? "rgba(64, 62, 58, 0.16)"
        : `${theme.accentHex}55`;
    for (let i = 0; i < count; i++) {
      const mx = ((i * 107 + t * 14) % w + w) % w;
      const my = ((h - ((t * 11 + i * 61) % h)) + h) % h;
      ctx.beginPath();
      ctx.arc(mx, my, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
