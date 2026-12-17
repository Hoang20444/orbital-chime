import {
  getBackgroundTheme,
  type BackgroundThemeConfig,
  type BackgroundThemeId,
} from "../backgroundThemes.ts";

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

function drawSmoothRidge2D(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  yBase: number,
  peaks: Array<[number, number]>,
  fill: string
): void {
  g.fillStyle = fill;
  g.beginPath();
  g.moveTo(0, h * yBase);
  for (let i = 0; i < peaks.length; i++) {
    const [px, py] = peaks[i];
    const [prevX, prevY] = i === 0 ? [0, yBase] : peaks[i - 1];
    const cx = ((prevX + px) * 0.5) * w;
    const cy = Math.min(prevY, py) * h;
    g.quadraticCurveTo(cx, cy, px * w, py * h);
  }
  g.quadraticCurveTo(w * 0.92, h * (yBase - 0.03), w, h * yBase);
  g.lineTo(w, h);
  g.lineTo(0, h);
  g.closePath();
  g.fill();
}

function drawArchFrame2D(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  fill: string,
  style: "minimal" | "semicircular" | "gothic" | "ogee" = "minimal"
): void {
  g.save();
  g.fillStyle = fill;
  g.beginPath();
  g.rect(0, 0, w, h);

  const mx = w * 0.12;
  const topY = h * 0.14;
  const springY = style === "minimal" ? h * 0.22 : h * 0.36;

  g.moveTo(mx, h);
  g.lineTo(mx, springY);
  if (style === "gothic") {
    g.quadraticCurveTo(mx, h * 0.18, w * 0.5, topY * 0.85);
    g.quadraticCurveTo(w - mx, h * 0.18, w - mx, springY);
  } else if (style === "ogee") {
    g.bezierCurveTo(mx, h * 0.24, w * 0.38, topY * 1.15, w * 0.5, topY * 0.85);
    g.bezierCurveTo(w * 0.62, topY * 1.15, w - mx, h * 0.24, w - mx, springY);
  } else if (style === "semicircular") {
    g.quadraticCurveTo(mx, topY, w * 0.5, topY);
    g.quadraticCurveTo(w - mx, topY, w - mx, springY);
  } else {
    g.quadraticCurveTo(mx, topY, mx + w * 0.05, topY);
    g.lineTo(w - mx - w * 0.05, topY);
    g.quadraticCurveTo(w - mx, topY, w - mx, springY);
  }
  g.lineTo(w - mx, h);
  g.closePath();
  g.fill("evenodd");
  g.restore();
}

function drawHorizonReflect2D(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  yStart: number,
  topRgba: string,
  bottomRgba: string
): void {
  const grad = g.createLinearGradient(0, h * yStart, 0, h);
  grad.addColorStop(0, "rgba(0,0,0,0)");
  grad.addColorStop(0.28, topRgba);
  grad.addColorStop(1, bottomRgba);
  g.fillStyle = grad;
  g.fillRect(0, h * yStart, w, h * (1 - yStart));
}

function drawPrecisionRings2D(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radii: number[],
  stroke: string,
  lineWidth: number
): void {
  g.save();
  g.strokeStyle = stroke;
  g.lineWidth = lineWidth;
  for (const r of radii) {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}

/**
 * Refined architectural & atmospheric 2D backdrop painter for 2D stage mode & World Gallery thumbnails.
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
      // Misty blush-pink dawn sun glow
      const dawnGlow = g.createRadialGradient(w * 0.66, h * 0.42, 0, w * 0.66, h * 0.42, w * 0.52);
      dawnGlow.addColorStop(0, "rgba(255, 236, 232, 0.76)");
      dawnGlow.addColorStop(0.45, "rgba(244, 198, 212, 0.34)");
      dawnGlow.addColorStop(1, "rgba(244, 198, 212, 0)");
      g.fillStyle = dawnGlow;
      g.fillRect(0, 0, w, h);

      // Layered hazy pastel hills
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.72,
        [
          [0.24, 0.57],
          [0.54, 0.65],
          [0.82, 0.56],
        ],
        "rgba(202, 181, 196, 0.66)"
      );
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.78,
        [
          [0.18, 0.68],
          [0.72, 0.66],
        ],
        "rgba(180, 158, 176, 0.52)"
      );

      // Soft luminous reflecting pond
      drawHorizonReflect2D(g, w, h, 0.72, "rgba(232, 200, 214, 0.62)", "rgba(205, 168, 186, 0.86)");

      // Slender weeping cherry blossom boughs framing upper corners (open center)
      g.save();
      g.strokeStyle = "rgba(104, 78, 92, 0.72)";
      g.lineWidth = isThumb ? 2.2 : 4.2;
      g.lineCap = "round";
      // Left bough
      g.beginPath();
      g.moveTo(0, h * 0.14);
      g.quadraticCurveTo(w * 0.16, h * 0.12, w * 0.31, h * 0.25);
      g.stroke();
      g.lineWidth = isThumb ? 1.3 : 2.4;
      g.beginPath();
      g.moveTo(w * 0.14, h * 0.14);
      g.quadraticCurveTo(w * 0.22, h * 0.18, w * 0.26, h * 0.29);
      g.stroke();
      // Right bough
      g.lineWidth = isThumb ? 2.2 : 4.2;
      g.beginPath();
      g.moveTo(w, h * 0.16);
      g.quadraticCurveTo(w * 0.84, h * 0.12, w * 0.70, h * 0.23);
      g.stroke();

      // Airy blush blossom clusters along both corners
      const blossomPts: Array<[number, number, number, string]> = [
        [0.06, 0.12, 0.036, "rgba(248, 198, 216, 0.84)"],
        [0.13, 0.15, 0.042, "rgba(255, 224, 234, 0.86)"],
        [0.20, 0.18, 0.034, "rgba(240, 174, 196, 0.80)"],
        [0.27, 0.23, 0.030, "rgba(252, 214, 226, 0.84)"],
        [0.17, 0.24, 0.026, "rgba(245, 188, 208, 0.76)"],
        [0.93, 0.14, 0.038, "rgba(248, 198, 216, 0.84)"],
        [0.86, 0.13, 0.042, "rgba(255, 226, 236, 0.86)"],
        [0.79, 0.17, 0.032, "rgba(240, 174, 196, 0.78)"],
        [0.73, 0.22, 0.028, "rgba(252, 214, 226, 0.84)"],
        [0.84, 0.22, 0.024, "rgba(245, 188, 208, 0.74)"],
      ];
      for (const [bx, by, br, col] of blossomPts) {
        g.fillStyle = col;
        g.beginPath();
        g.arc(w * bx, h * by, Math.min(w, h) * br, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      break;
    }

    case "vinyl_memories": {
      // Fluted walnut outer acoustic bays + recessed spinning LP
      const bayW = w * 0.18;
      const slats = isThumb ? 6 : 10;
      const slatW = bayW / slats;
      for (let i = 0; i < slats; i++) {
        g.fillStyle = i % 2 === 0 ? "rgba(62, 34, 22, 0.75)" : "rgba(28, 15, 10, 0.78)";
        g.fillRect(i * slatW, 0, slatW * 0.68, h);
        g.fillRect(w - bayW + i * slatW, 0, slatW * 0.68, h);
      }
      const lamp = g.createRadialGradient(w * 0.54, h * 0.38, 0, w * 0.54, h * 0.44, w * 0.48);
      lamp.addColorStop(0, "rgba(212, 140, 70, 0.22)");
      lamp.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = lamp;
      g.fillRect(0, 0, w, h);

      const vx = w * 0.72;
      const vy = h * 0.48;
      const vr = Math.min(w, h) * 0.28;
      g.fillStyle = "#110E0F";
      g.beginPath();
      g.arc(vx, vy, vr, 0, Math.PI * 2);
      g.fill();
      drawPrecisionRings2D(g, vx, vy, [vr * 0.78, vr * 0.58], "rgba(214, 156, 92, 0.24)", 1);
      g.fillStyle = "#7D2C22";
      g.beginPath();
      g.arc(vx, vy, vr * 0.30, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = "rgba(192, 144, 82, 0.48)";
      g.fillRect(0, h * 0.84, w, isThumb ? 1.5 : 2.5);
      break;
    }

    case "abyssal_bloom": {
      g.save();
      g.globalCompositeOperation = "screen";
      for (let i = 0; i < 4; i++) {
        const xTop = w * (0.24 + i * 0.16);
        const beam = g.createLinearGradient(xTop, 0, xTop - w * 0.1, h * 0.88);
        beam.addColorStop(0, "rgba(76, 198, 196, 0.14)");
        beam.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(xTop - w * 0.04, 0);
        g.lineTo(xTop + w * 0.05, 0);
        g.lineTo(xTop - w * 0.04, h);
        g.lineTo(xTop - w * 0.16, h);
        g.closePath();
        g.fill();
      }
      g.restore();

      drawSmoothRidge2D(
        g,
        w,
        h,
        0.84,
        [
          [0.22, 0.74],
          [0.54, 0.82],
          [0.82, 0.74],
        ],
        "rgba(7, 21, 36, 0.88)"
      );
      drawArchFrame2D(g, w, h, "rgba(8, 22, 36, 0.78)", "semicircular");
      break;
    }

    case "solstice_desert": {
      const sun = g.createRadialGradient(w * 0.66, h * 0.38, 0, w * 0.66, h * 0.38, h * 0.38);
      sun.addColorStop(0, "rgba(255, 232, 190, 0.86)");
      sun.addColorStop(0.38, "rgba(224, 146, 98, 0.38)");
      sun.addColorStop(1, "rgba(224, 146, 98, 0)");
      g.fillStyle = sun;
      g.fillRect(0, 0, w, h);

      drawSmoothRidge2D(
        g,
        w,
        h,
        0.74,
        [
          [0.24, 0.62],
          [0.54, 0.70],
          [0.80, 0.60],
        ],
        "#94563D"
      );
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.84,
        [
          [0.32, 0.72],
          [0.68, 0.78],
        ],
        "#6E3C2B"
      );
      drawArchFrame2D(g, w, h, "rgba(96, 54, 42, 0.68)", "semicircular");
      break;
    }

    case "winter_letter": {
      // Soft frosty alpine sky + pale winter sun shimmer + crisp snow ridges
      const mist = g.createRadialGradient(w * 0.52, h * 0.32, 0, w * 0.52, h * 0.32, w * 0.52);
      mist.addColorStop(0, "rgba(248, 252, 255, 0.55)");
      mist.addColorStop(1, "rgba(248, 252, 255, 0)");
      g.fillStyle = mist;
      g.fillRect(0, 0, w, h);

      drawSmoothRidge2D(
        g,
        w,
        h,
        0.72,
        [
          [0.24, 0.56],
          [0.52, 0.66],
          [0.80, 0.54],
        ],
        "#9EB2C8"
      );
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.82,
        [
          [0.30, 0.70],
          [0.72, 0.74],
        ],
        "#869CB6"
      );
      drawArchFrame2D(g, w, h, "rgba(116, 134, 158, 0.56)", "minimal");
      g.fillStyle = "rgba(182, 136, 94, 0.55)";
      g.fillRect(w * 0.12, h * 0.88, w * 0.76, isThumb ? 1.5 : 2.5);
      break;
    }

    case "glass_cathedral": {
      const rx = w * 0.5;
      const ry = h * 0.36;
      const rr = Math.min(w, h) * 0.21;
      const roseCols = [
        "rgba(158, 62, 92, 0.72)",
        "rgba(62, 108, 164, 0.72)",
        "rgba(168, 132, 66, 0.72)",
        "rgba(108, 72, 148, 0.72)",
      ];
      for (let i = 0; i < 12; i++) {
        g.fillStyle = roseCols[i % roseCols.length];
        g.beginPath();
        g.moveTo(rx, ry);
        g.arc(rx, ry, rr, (i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2);
        g.closePath();
        g.fill();
      }
      drawPrecisionRings2D(g, rx, ry, [rr, rr * 0.58], "rgba(18, 14, 30, 0.9)", isThumb ? 1.8 : 3);
      drawArchFrame2D(g, w, h, "rgba(20, 16, 32, 0.88)", "gothic");
      break;
    }

    case "cloud_kingdom": {
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.74,
        [
          [0.24, 0.62],
          [0.54, 0.58],
          [0.82, 0.64],
        ],
        "rgba(200, 192, 214, 0.70)"
      );
      drawHorizonReflect2D(g, w, h, 0.70, "rgba(224, 216, 232, 0.65)", "rgba(196, 188, 208, 0.88)");
      // Outer ivory-travertine colonnade flanking pilasters
      g.fillStyle = "rgba(190, 182, 196, 0.74)";
      g.fillRect(0, 0, w * 0.10, h);
      g.fillRect(w * 0.90, 0, w * 0.10, h);
      g.fillStyle = "rgba(194, 158, 104, 0.55)";
      g.fillRect(w * 0.10, 0, isThumb ? 1.2 : 2, h);
      g.fillRect(w * 0.90 - (isThumb ? 1.2 : 2), 0, isThumb ? 1.2 : 2, h);
      break;
    }

    case "pixel_paradise": {
      // Stepped sky-blue architectural monoliths on outer flanks
      g.fillStyle = "#486E92";
      g.fillRect(0, h * 0.44, w * 0.16, h * 0.56);
      g.fillRect(w * 0.84, h * 0.46, w * 0.16, h * 0.54);
      g.fillStyle = "#5F8AB0";
      g.fillRect(w * 0.14, h * 0.58, w * 0.08, h * 0.42);
      g.fillRect(w * 0.78, h * 0.58, w * 0.08, h * 0.42);
      g.fillStyle = "rgba(232, 194, 108, 0.78)";
      g.fillRect(0, h * 0.44, w * 0.16, isThumb ? 2 : 3);
      g.fillRect(w * 0.84, h * 0.46, w * 0.16, isThumb ? 2 : 3);
      drawHorizonReflect2D(g, w, h, 0.74, "rgba(92, 134, 170, 0.56)", "rgba(56, 86, 118, 0.86)");
      break;
    }

    case "amber_forest": {
      g.save();
      g.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const beam = g.createLinearGradient(w * (0.28 + i * 0.2), 0, w * (0.14 + i * 0.2), h);
        beam.addColorStop(0, "rgba(220, 162, 86, 0.16)");
        beam.addColorStop(1, "rgba(220, 162, 86, 0)");
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(w * (0.24 + i * 0.2), 0);
        g.lineTo(w * (0.34 + i * 0.2), 0);
        g.lineTo(w * (0.22 + i * 0.2), h);
        g.lineTo(w * (0.08 + i * 0.2), h);
        g.closePath();
        g.fill();
      }
      g.restore();

      g.fillStyle = "#26150C";
      for (const tx of [0.05, 0.12, 0.88, 0.95]) {
        g.fillRect(w * tx - w * 0.016, 0, w * 0.032, h);
      }
      break;
    }

    case "celestial_observatory": {
      const cx = w * 0.68;
      const cy = h * 0.46;
      const cr = Math.min(w, h) * 0.26;
      drawPrecisionRings2D(g, cx, cy, [cr, cr * 0.74, cr * 0.48], "rgba(180, 146, 84, 0.62)", isThumb ? 1.4 : 2.2);
      g.strokeStyle = "rgba(180, 146, 84, 0.36)";
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(cx, cy, cr * 1.15, cr * 0.42, 0.42, 0, Math.PI * 2);
      g.stroke();
      drawArchFrame2D(g, w, h, "rgba(14, 20, 40, 0.72)", "semicircular");
      break;
    }

    case "paper_dreams": {
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.66,
        [
          [0.28, 0.54],
          [0.64, 0.60],
          [0.86, 0.52],
        ],
        "#CEBDAB"
      );
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.76,
        [
          [0.20, 0.68],
          [0.58, 0.64],
          [0.88, 0.72],
        ],
        "#BDA894"
      );
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.86,
        [
          [0.36, 0.78],
          [0.74, 0.82],
        ],
        "#A7917D"
      );
      g.strokeStyle = "rgba(118, 98, 82, 0.55)";
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(w * 0.78, 0);
      g.lineTo(w * 0.78, h * 0.26);
      g.stroke();
      g.fillStyle = "#B85E44";
      g.beginPath();
      g.arc(w * 0.78, h * 0.31, Math.min(w, h) * 0.08, 0, Math.PI * 2);
      g.fill();
      break;
    }

    case "golden_reverie": {
      const cx = w * 0.5;
      const cy = h * 0.48;
      const r = Math.min(w, h) * 0.30;
      drawPrecisionRings2D(g, cx, cy, [r, r * 0.70], "rgba(196, 164, 96, 0.58)", isThumb ? 1.5 : 2.2);
      drawArchFrame2D(g, w, h, "rgba(12, 34, 28, 0.84)", "minimal");
      break;
    }

    case "upside_down_city": {
      g.fillStyle = "#1E293B";
      for (const [tx, tw, th] of [
        [0.05, 0.08, 0.30],
        [0.14, 0.06, 0.22],
        [0.21, 0.06, 0.16],
        [0.73, 0.06, 0.17],
        [0.80, 0.06, 0.24],
        [0.87, 0.08, 0.31],
      ]) {
        g.fillRect(w * tx, 0, w * tw, h * th);
        g.fillStyle = "rgba(212, 164, 110, 0.55)";
        g.fillRect(w * tx + w * tw * 0.25, h * th - 5, w * tw * 0.5, 2.5);
        g.fillStyle = "#1E293B";
      }
      drawHorizonReflect2D(g, w, h, 0.72, "rgba(48, 64, 88, 0.55)", "rgba(20, 28, 42, 0.90)");
      break;
    }

    case "liquid_world": {
      const blobs: Array<[number, number, number, string]> = [
        [w * 0.28, h * 0.40, h * 0.28, "rgba(156, 214, 224, 0.28)"],
        [w * 0.72, h * 0.48, h * 0.30, "rgba(202, 178, 216, 0.24)"],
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
      drawHorizonReflect2D(g, w, h, 0.72, "rgba(96, 120, 152, 0.58)", "rgba(56, 72, 102, 0.88)");
      break;
    }

    case "mushroom_valley": {
      drawHorizonReflect2D(g, w, h, 0.72, "rgba(62, 128, 116, 0.34)", "rgba(14, 16, 30, 0.90)");
      drawArchFrame2D(g, w, h, "rgba(22, 18, 40, 0.84)", "ogee");
      break;
    }

    case "ink_horizon": {
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.66,
        [
          [0.24, 0.50],
          [0.56, 0.60],
          [0.84, 0.52],
        ],
        "rgba(164, 164, 166, 0.68)"
      );
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.76,
        [
          [0.18, 0.64],
          [0.64, 0.62],
        ],
        "rgba(130, 132, 138, 0.74)"
      );
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.86,
        [
          [0.34, 0.76],
          [0.74, 0.80],
        ],
        "rgba(94, 98, 106, 0.82)"
      );
      const sealSize = isThumb ? 9 : 16;
      g.fillStyle = "#B83B32";
      g.fillRect(w * 0.87, isThumb ? h * 0.14 : h * 0.18, sealSize, sealSize);
      break;
    }

    case "neon_afterglow": {
      const horizonY = h * 0.68;
      const sunR = Math.min(w, h) * 0.18;
      const sunGrad = g.createRadialGradient(w * 0.5, horizonY - sunR * 0.4, 2, w * 0.5, horizonY - sunR * 0.4, sunR * 1.4);
      sunGrad.addColorStop(0, "rgba(216, 144, 164, 0.65)");
      sunGrad.addColorStop(0.55, "rgba(110, 48, 86, 0.24)");
      sunGrad.addColorStop(1, "rgba(110, 48, 86, 0)");
      g.fillStyle = sunGrad;
      g.fillRect(0, 0, w, h);

      drawHorizonReflect2D(g, w, h, 0.68, "rgba(38, 22, 54, 0.72)", "rgba(12, 9, 22, 0.94)");
      g.strokeStyle = "rgba(92, 162, 184, 0.28)";
      g.lineWidth = 1;
      for (let i = -5; i <= 5; i++) {
        g.beginPath();
        g.moveTo(w * 0.5 + i * w * 0.05, horizonY);
        g.lineTo(w * 0.5 + i * w * 0.22, h);
        g.stroke();
      }
      drawArchFrame2D(g, w, h, "rgba(16, 12, 28, 0.86)", "minimal");
      g.fillStyle = "rgba(92, 174, 196, 0.65)";
      g.fillRect(w * 0.12, h * 0.18, isThumb ? 1.5 : 2.5, h * 0.74);
      g.fillStyle = "rgba(212, 110, 156, 0.65)";
      g.fillRect(w * 0.88 - (isThumb ? 1.5 : 2.5), h * 0.18, isThumb ? 1.5 : 2.5, h * 0.74);
      break;
    }

    case "clockwork_garden": {
      const cx = w * 0.5;
      const cy = h * 0.48;
      const r = Math.min(w, h) * 0.30;
      drawPrecisionRings2D(g, cx, cy, [r, r * 0.74, r * 0.50], "rgba(196, 152, 88, 0.54)", isThumb ? 1.6 : 2.4);
      drawArchFrame2D(g, w, h, "rgba(26, 20, 15, 0.84)", "semicircular");
      break;
    }

    case "floating_kyoto": {
      drawSmoothRidge2D(
        g,
        w,
        h,
        0.74,
        [
          [0.24, 0.58],
          [0.52, 0.68],
          [0.80, 0.56],
        ],
        "rgba(82, 69, 104, 0.78)"
      );
      drawHorizonReflect2D(g, w, h, 0.72, "rgba(128, 94, 118, 0.65)", "rgba(62, 50, 82, 0.88)");
      // Minimalist torii framing pillars + curved upper lintel
      g.fillStyle = "#9E3B3F";
      g.fillRect(w * 0.11, h * 0.16, w * 0.032, h * 0.84);
      g.fillRect(w * 0.858, h * 0.16, w * 0.032, h * 0.84);
      g.strokeStyle = "#2A2438";
      g.lineWidth = isThumb ? 4 : 8;
      g.beginPath();
      g.moveTo(w * 0.04, h * 0.14);
      g.quadraticCurveTo(w * 0.5, h * 0.19, w * 0.96, h * 0.14);
      g.stroke();
      g.strokeStyle = "#9E3B3F";
      g.lineWidth = isThumb ? 2 : 4;
      g.beginPath();
      g.moveTo(w * 0.09, h * 0.22);
      g.lineTo(w * 0.91, h * 0.22);
      g.stroke();
      break;
    }

    case "kaleidoscope": {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const r = Math.min(w, h) * 0.34;
      drawPrecisionRings2D(g, cx, cy, [r, r * 0.72, r * 0.46], "rgba(107, 198, 196, 0.48)", isThumb ? 1.4 : 2.2);
      drawArchFrame2D(g, w, h, "rgba(16, 13, 30, 0.84)", "minimal");
      break;
    }

    case "last_orbit": {
      const px = w * 0.70;
      const py = h * 0.36;
      const pr = Math.min(w, h) * 0.20;
      const pg = g.createRadialGradient(px - pr * 0.35, py - pr * 0.3, pr * 0.1, px, py, pr);
      pg.addColorStop(0, "#5B92B4");
      pg.addColorStop(0.55, "#1E3A54");
      pg.addColorStop(1, "#091220");
      g.fillStyle = pg;
      g.beginPath();
      g.arc(px, py, pr, 0, Math.PI * 2);
      g.fill();

      g.save();
      g.translate(px, py);
      g.rotate(-0.32);
      g.strokeStyle = "rgba(128, 172, 202, 0.44)";
      g.lineWidth = isThumb ? 2.5 : 5;
      g.beginPath();
      g.ellipse(0, 0, pr * 1.65, pr * 0.36, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();

      drawArchFrame2D(g, w, h, "rgba(10, 15, 26, 0.82)", "semicircular");
      break;
    }

    case "candy_dimension": {
      const glow = g.createRadialGradient(w * 0.5, h * 0.50, 0, w * 0.5, h * 0.50, w * 0.48);
      glow.addColorStop(0, "rgba(255, 244, 248, 0.56)");
      glow.addColorStop(1, "rgba(255, 244, 248, 0)");
      g.fillStyle = glow;
      g.fillRect(0, 0, w, h);

      drawPrecisionRings2D(g, w * 0.5, h * 0.44, [Math.min(w, h) * 0.22], "rgba(196, 152, 114, 0.64)", isThumb ? 1.4 : 2.2);
      drawHorizonReflect2D(g, w, h, 0.74, "rgba(210, 224, 220, 0.62)", "rgba(192, 180, 206, 0.84)");
      drawArchFrame2D(g, w, h, "rgba(218, 186, 202, 0.68)", "ogee");
      break;
    }

    case "gallery_warm_plaster": {
      const daylight = g.createRadialGradient(w * 0.36, h * 0.24, 0, w * 0.45, h * 0.42, Math.max(w, h) * 0.88);
      daylight.addColorStop(0, "rgba(255, 251, 244, 0.32)");
      daylight.addColorStop(0.55, "rgba(202, 196, 186, 0.08)");
      daylight.addColorStop(1, "rgba(130, 122, 110, 0.20)");
      g.fillStyle = daylight;
      g.fillRect(0, 0, w, h);
      break;
    }

    case "studio_slate_wall": {
      const softbox = g.createRadialGradient(w * 0.34, h * 0.26, 0, w * 0.42, h * 0.42, Math.max(w, h) * 0.85);
      softbox.addColorStop(0, "rgba(182, 202, 224, 0.24)");
      softbox.addColorStop(0.55, "rgba(118, 138, 162, 0.08)");
      softbox.addColorStop(1, "rgba(44, 58, 76, 0.22)");
      g.fillStyle = softbox;
      g.fillRect(0, 0, w, h);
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
 * Lightweight animated 2D ambient layer for 2D Canvas mode & World Gallery Hero Preview.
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

  if (id === "sakura_sanctuary" || id === "floating_kyoto" || id === "amber_forest") {
    const count = Math.round(22 * qScale);
    const isAutumn = id === "amber_forest";
    for (let i = 0; i < count; i++) {
      const omega = 1.1 + (i % 4) * 0.3;
      const angle = i * 0.9 + t * omega;
      const fall = ((t * (20 + (i % 4) * 6) + i * 47) % (h + 30)) - 15;
      const drift = (((i * 97 + t * 12 - Math.cos(angle) * 18) % (w + 30)) + w + 30) % (w + 30) - 15;
      ctx.save();
      ctx.translate(drift, fall);
      ctx.rotate(Math.sin(angle) * 0.5);
      ctx.scale(Math.max(0.28, Math.abs(Math.cos(angle))), 1);
      ctx.fillStyle = isAutumn
        ? "rgba(217, 138, 66, 0.56)"
        : "rgba(220, 162, 182, 0.56)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.5, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (id === "winter_letter") {
    const count = Math.round(30 * qScale);
    ctx.fillStyle = "rgba(219, 230, 242, 0.48)";
    for (let i = 0; i < count; i++) {
      const sx = (i * 89 + Math.sin(t * 0.8 + i) * 12) % w;
      const sy = (t * (20 + (i % 4) * 7) + i * 37) % h;
      ctx.beginPath();
      ctx.arc(sx, sy, 1.3 + (i % 3) * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (id === "clockwork_garden" || id === "celestial_observatory" || id === "kaleidoscope") {
    const cx = id === "celestial_observatory" ? w * 0.68 : w * 0.5;
    const cy = h * 0.48;
    const r = Math.min(w, h) * 0.25;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.16);
    ctx.strokeStyle =
      id === "kaleidoscope" ? "rgba(107, 198, 196, 0.34)" : "rgba(196, 152, 88, 0.36)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    const theme = getBackgroundTheme(id);
    const count = Math.round(16 * qScale);
    ctx.fillStyle = `${theme.accentHex}55`;
    for (let i = 0; i < count; i++) {
      const mx = ((i * 107 + t * 10) % w + w) % w;
      const my = ((h - ((t * 9 + i * 61) % h)) + h) % h;
      ctx.beginPath();
      ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}
