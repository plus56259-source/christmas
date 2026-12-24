import { ScenePalette, TARGET_NAME } from './data';

export interface SceneSprites {
  deep: HTMLCanvasElement[];
  shadow: HTMLCanvasElement[];
  mid: HTMLCanvasElement[];
  lit: HTMLCanvasElement[];
  warmLit: HTMLCanvasElement[];
  frost: HTMLCanvasElement[];
  trunk: HTMLCanvasElement[];
  goldWord: HTMLCanvasElement;
  bulbWarm: HTMLCanvasElement;
  lanternGlow: HTMLCanvasElement;
  baubles: HTMLCanvasElement[];
  snowOrb: HTMLCanvasElement;
  snowCrystal: HTMLCanvasElement[];
  snowSoft: HTMLCanvasElement;
  snowWarmBokeh: HTMLCanvasElement;
  hydrangeas: HTMLCanvasElement[];
  pinecone: HTMLCanvasElement;
  petals: HTMLCanvasElement[];
}

function hexToRgb(hex: string) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function hexToRgba(hex: string, a: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

export function mixColor(c1: string, c2: string, t: number): string {
  const a = hexToRgb(c1);
  const b = hexToRgb(c2);
  const k = Math.max(0, Math.min(1, t));
  return `rgb(${Math.round(a.r + (b.r - a.r) * k)},${Math.round(a.g + (b.g - a.g) * k)},${Math.round(a.b + (b.b - a.b) * k)})`;
}

// High-resolution crisp calligraphic "Như" sprite (320×144)
function makeWordSprite(color: string, style: 'italic' | 'display', glow = 0): HTMLCanvasElement {
  const w = 320;
  const h = 144;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return c;

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font =
    style === 'italic'
      ? 'italic 600 92px "Cormorant Garamond", "Palatino Linotype", Georgia, serif'
      : '600 80px "Playfair Display", "Palatino Linotype", Georgia, serif';

  if (glow > 0) {
    g.save();
    g.shadowColor = color;
    g.shadowBlur = glow;
    g.fillStyle = color;
    g.fillText(TARGET_NAME, w / 2, h / 2);
    g.restore();
  }

  g.fillStyle = color;
  g.fillText(TARGET_NAME, w / 2, h / 2);
  return c;
}

function makeRadialGlow(coreCol: string, glowCol: string, size: number, softness: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const m = size / 2;
  const grad = g.createRadialGradient(m, m, 0, m, m, m);
  grad.addColorStop(0, coreCol);
  grad.addColorStop(0.08 * softness, hexToRgba(coreCol, 0.92));
  grad.addColorStop(0.24 * softness, hexToRgba(glowCol, 0.56));
  grad.addColorStop(0.55, hexToRgba(glowCol, 0.14));
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function makeRealisticBauble(baseColor: string, metallic: number): HTMLCanvasElement {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const m = size / 2;
  const r = size * 0.36;

  // Hanging wire ring
  g.strokeStyle = 'rgba(218, 194, 146, 0.72)';
  g.lineWidth = 1.6;
  g.beginPath();
  g.arc(m, m - r * 1.18, r * 0.14, 0, Math.PI * 2);
  g.stroke();

  // Base blown-glass sphere shading
  const grad = g.createRadialGradient(m - r * 0.32, m - r * 0.34, r * 0.05, m, m, r);
  grad.addColorStop(0, mixColor(baseColor, '#fff8eb', 0.45 + metallic * 0.25));
  grad.addColorStop(0.25, mixColor(baseColor, '#ffffff', 0.12 + metallic * 0.1));
  grad.addColorStop(0.65, baseColor);
  grad.addColorStop(0.92, mixColor(baseColor, '#04060b', 0.68));
  grad.addColorStop(1, mixColor(baseColor, '#ffd39c', 0.22)); // warm rim bounce from fairy lights

  g.fillStyle = grad;
  g.beginPath();
  g.arc(m, m, r, 0, Math.PI * 2);
  g.fill();

  // Subtle curved room/window specular reflection
  g.save();
  g.beginPath();
  g.arc(m, m, r, 0, Math.PI * 2);
  g.clip();

  // Soft warm bottom reflection from tree lights & hearths
  const warmRefl = g.createRadialGradient(m + r * 0.2, m + r * 0.58, r * 0.05, m + r * 0.2, m + r * 0.58, r * 0.62);
  warmRefl.addColorStop(0, `rgba(255, 210, 145, ${0.28 + metallic * 0.18})`);
  warmRefl.addColorStop(1, 'rgba(255, 210, 145, 0)');
  g.fillStyle = warmRefl;
  g.fillRect(m - r, m - r, r * 2, r * 2);

  // Curved glass window highlight
  g.fillStyle = `rgba(255, 253, 248, ${0.42 + metallic * 0.34})`;
  g.beginPath();
  g.ellipse(m - r * 0.34, m - r * 0.36, r * 0.19, r * 0.1, -0.68, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = 'rgba(255, 255, 255, 0.22)';
  g.beginPath();
  g.ellipse(m - r * 0.12, m - r * 0.56, r * 0.08, r * 0.04, -0.4, 0, Math.PI * 2);
  g.fill();
  g.restore();

  // Ribbed brushed brass collar cap
  const capW = r * 0.42;
  const capH = r * 0.24;
  const capGrad = g.createLinearGradient(m - capW / 2, 0, m + capW / 2, 0);
  capGrad.addColorStop(0, '#6e5630');
  capGrad.addColorStop(0.35, '#e8cfa0');
  capGrad.addColorStop(0.65, '#b89452');
  capGrad.addColorStop(1, '#543f20');
  g.fillStyle = capGrad;
  g.fillRect(m - capW / 2, m - r * 1.12, capW, capH);

  return c;
}

function drawSepal(
  g: CanvasRenderingContext2D,
  len: number,
  wid: number,
  colInner: string,
  colMid: string,
  colOuter: string,
  shade: number,
  rimWarm: number,
  frostTip: boolean
) {
  const grad = g.createRadialGradient(len * 0.22, 0, len * 0.04, len * 0.56, 0, len * 0.95);
  grad.addColorStop(0, mixColor(colInner, '#ffffff', Math.max(0, (shade - 0.55) * 0.24)));
  grad.addColorStop(0.32, colInner);
  grad.addColorStop(0.7, colMid);
  grad.addColorStop(0.92, colOuter);
  grad.addColorStop(1, mixColor(colOuter, '#060c18', Math.max(0.28, 0.64 - shade * 0.28)));

  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(0, 0);
  // Crisp natural cupped petal silhouette with softly ruffled outer edge
  g.bezierCurveTo(len * 0.15, -wid * 0.44, len * 0.52, -wid * 0.74, len * 0.84, -wid * 0.42);
  g.bezierCurveTo(len * 1.02, -wid * 0.24, len * 1.07, -wid * 0.04, len * 1.02, 0);
  g.bezierCurveTo(len * 1.07, wid * 0.04, len * 1.02, wid * 0.24, len * 0.84, wid * 0.42);
  g.bezierCurveTo(len * 0.52, wid * 0.74, len * 0.15, wid * 0.44, 0, 0);
  g.closePath();
  g.fill();

  g.save();
  g.clip();

  // Sharp botanical primary midrib + curved lateral veins visible even at small screen sizes
  g.strokeStyle = `rgba(255, 255, 255, ${0.18 + shade * 0.16})`;
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(len * 0.05, 0);
  g.quadraticCurveTo(len * 0.5, -wid * 0.015, len * 0.94, 0);
  g.stroke();

  g.strokeStyle = `rgba(8, 16, 36, ${0.24 + (1 - shade) * 0.18})`;
  g.lineWidth = 0.72;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(len * 0.12, 0);
    g.quadraticCurveTo(len * 0.42, s * wid * 0.22, len * 0.78, s * wid * 0.36);
    g.moveTo(len * 0.28, 0);
    g.quadraticCurveTo(len * 0.56, s * wid * 0.16, len * 0.88, s * wid * 0.2);
    g.stroke();
  }

  // Translucent backlit warm rim from nearby lanterns & hearths
  if (rimWarm > 0.08) {
    const wg = g.createRadialGradient(len * 0.78, 0, 0, len * 0.78, 0, len * 0.5);
    wg.addColorStop(0, `rgba(255, 206, 128, ${rimWarm * 0.24})`);
    wg.addColorStop(1, 'rgba(255, 206, 128, 0)');
    g.fillStyle = wg;
    g.fillRect(0, -wid, len * 1.2, wid * 2);
  }

  // Subtle silvery frost edge only on topmost crown sepals
  if (frostTip) {
    const fg = g.createRadialGradient(len * 0.92, 0, 0, len * 0.92, 0, len * 0.24);
    fg.addColorStop(0, 'rgba(236, 245, 255, 0.28)');
    fg.addColorStop(1, 'rgba(236, 245, 255, 0)');
    g.fillStyle = fg;
    g.fillRect(len * 0.55, -wid, len * 0.65, wid * 2);
  }
  g.restore();

  // Crisp subtle edge definition so overlapping florets stay razor-sharp
  g.strokeStyle = `rgba(6, 12, 26, ${0.32 + (1 - shade) * 0.14})`;
  g.lineWidth = 0.85;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(len * 0.15, -wid * 0.44, len * 0.52, -wid * 0.74, len * 0.84, -wid * 0.42);
  g.bezierCurveTo(len * 1.02, -wid * 0.24, len * 1.07, -wid * 0.04, len * 1.02, 0);
  g.bezierCurveTo(len * 1.07, wid * 0.04, len * 1.02, wid * 0.24, len * 0.84, wid * 0.42);
  g.bezierCurveTo(len * 0.52, wid * 0.74, len * 0.15, wid * 0.44, 0, 0);
  g.stroke();

  // Crisp rim highlight along sunlit upper edge
  if (shade > 0.5) {
    g.strokeStyle = `rgba(244, 249, 255, ${(shade - 0.45) * 0.36})`;
    g.lineWidth = 0.75;
    g.beginPath();
    g.moveTo(len * 0.2, -wid * 0.38);
    g.quadraticCurveTo(len * 0.62, -wid * 0.68, len * 0.92, -wid * 0.32);
    g.stroke();
  }
}

function makeHydrangeaSprite(shades: string[], leafCols: [string, string], seed: number): HTMLCanvasElement {
  const outSize = 400;
  const size = 360;
  const c = document.createElement('canvas');
  c.width = outSize;
  c.height = outSize;
  const g = c.getContext('2d');
  if (!g) return c;
  g.scale(outSize / size, outSize / size);
  const cx = size / 2;
  const cy = size / 2;
  let s = seed * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  // 1) Waxy dark serrated hydrangea leaves with realistic veining & moonlight sheen
  const leafCount = 5 + (seed % 2);
  for (let i = 0; i < leafCount; i++) {
    const ang = (i / leafCount) * Math.PI * 2 + 0.35 + (rand() - 0.5) * 0.32;
    const len = 112 + rand() * 28;
    const wid = 46 + rand() * 12;
    g.save();
    g.translate(cx, cy + 18);
    g.rotate(ang);

    // Leaf shadow
    g.fillStyle = 'rgba(2, 6, 12, 0.42)';
    g.beginPath();
    g.ellipse(len * 0.55, 6, len * 0.46, wid * 0.36, 0, 0, Math.PI * 2);
    g.fill();

    const lg = g.createLinearGradient(0, -wid * 0.3, len, wid * 0.4);
    lg.addColorStop(0, '#040b08');
    lg.addColorStop(0.45, leafCols[0]);
    lg.addColorStop(0.88, leafCols[1]);
    lg.addColorStop(1, mixColor(leafCols[1], '#b8cad8', 0.16)); // faint winter frost tip

    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(0, 0);
    for (let t = 1; t <= 8; t++) {
      const u = t / 8;
      const env = Math.sin(u * Math.PI);
      g.lineTo(len * u - 5, -wid * env * 0.66);
      g.lineTo(len * u, -wid * env * 0.52);
    }
    g.lineTo(len * 1.03, 0);
    for (let t = 8; t >= 1; t--) {
      const u = t / 8;
      const env = Math.sin(u * Math.PI);
      g.lineTo(len * u, wid * env * 0.52);
      g.lineTo(len * u - 5, wid * env * 0.66);
    }
    g.closePath();
    g.fill();

    // Leaf midrib and lateral herringbone veins
    g.save();
    g.clip();
    g.strokeStyle = 'rgba(195, 220, 200, 0.18)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.moveTo(4, 0);
    g.lineTo(len * 0.94, 0);
    g.stroke();
    g.lineWidth = 0.65;
    for (let v = 1; v <= 6; v++) {
      const vx = len * (v / 7.5);
      const vw = wid * Math.sin((v / 7.5) * Math.PI) * 0.52;
      g.beginPath();
      g.moveTo(vx, 0);
      g.quadraticCurveTo(vx + 8, -vw * 0.5, vx + 15, -vw);
      g.moveTo(vx, 0);
      g.quadraticCurveTo(vx + 8, vw * 0.5, vx + 15, vw);
      g.stroke();
    }
    g.restore();
    g.restore();
  }

  // 2) Deep interior ambient occlusion cavity beneath the mophead
  const coreShadow = g.createRadialGradient(cx, cy + 12, 16, cx, cy + 8, 108);
  coreShadow.addColorStop(0, mixColor(shades[0], '#03080e', 0.8));
  coreShadow.addColorStop(0.65, mixColor(shades[0], '#040912', 0.88));
  coreShadow.addColorStop(1, 'rgba(4, 10, 18, 0)');
  g.fillStyle = coreShadow;
  g.beginPath();
  g.arc(cx, cy + 8, 108, 0, Math.PI * 2);
  g.fill();

  // 3) Natural organic multi-lobed mophead dome (3 slightly offset sub-clusters)
  const lobes = [
    { ox: -22, oy: -12, rad: 62, count: 24 },
    { ox: 24, oy: -8, rad: 60, count: 24 },
    { ox: 0, oy: 16, rad: 66, count: 28 },
    { ox: 0, oy: -2, rad: 78, count: 32 }
  ];

  const florets: Array<{
    fx: number;
    fy: number;
    nz: number;
    r: number;
    rot: number;
    shade: number;
    rimWarm: number;
    toneShift: number;
    frostTip: boolean;
    petalCount: number;
  }> = [];

  const GOLDEN = 2.3999632;
  for (const lobe of lobes) {
    for (let i = 0; i < lobe.count; i++) {
      const f = (i + 0.5) / lobe.count;
      const dist = Math.sqrt(f) * lobe.rad;
      const ang = i * GOLDEN + seed * 0.4 + (rand() - 0.5) * 0.28;
      const fx = cx + lobe.ox + Math.cos(ang) * dist;
      const fy = cy + lobe.oy + Math.sin(ang) * dist * 0.84;
      const fromCenter = Math.hypot(fx - cx, (fy - cy) / 0.86) / 106;
      const nz = Math.sqrt(Math.max(0.06, 1 - Math.min(0.95, fromCenter * fromCenter)));
      const nx = (fx - cx) / 106;
      const ny = (fy - cy) / 106;
      const moonDot = Math.max(0, -nx * 0.45 - ny * 0.54 + nz * 0.72);
      const rimWarm = Math.max(0, 0.22 + nx * 0.48 + ny * 0.14) * (0.38 + 0.62 * nz);

      florets.push({
        fx,
        fy,
        nz,
        r: (14.5 + nz * 7.2) * (0.84 + rand() * 0.3),
        rot: rand() * Math.PI * 2,
        shade: Math.min(1, 0.14 + moonDot * 0.84),
        rimWarm,
        toneShift: rand(),
        frostTip: rand() > 0.76 && ny < 0.2,
        petalCount: rand() > 0.86 ? 5 : 4
      });
    }
  }

  // Painter's depth order: deep shaded tucked florets first, lush moonlit crown florets on top
  florets.sort((a, b) => a.nz * 0.85 + a.shade * 0.35 - (b.nz * 0.85 + b.shade * 0.35));

  for (const fl of florets) {
    const basePick = fl.toneShift > 0.72 ? shades[2] : fl.toneShift > 0.32 ? shades[1] : shades[0];
    // Natural subtle vintage blush variation on selected petals
    const outer = fl.toneShift > 0.9 ? mixColor(basePick, '#b69db2', 0.26) : basePick;
    const mid = mixColor(outer, shades[2], 0.36);
    const inner = mixColor(outer, shades[3], Math.min(0.96, 0.36 + fl.shade * 0.58));

    g.save();
    g.translate(fl.fx, fl.fy);
    g.rotate(fl.rot);

    // Individual floret drop shadow onto lower petals for crisp 3D relief
    g.fillStyle = `rgba(3, 7, 16, ${0.42 + (1 - fl.shade) * 0.28})`;
    g.beginPath();
    g.ellipse(1.6, 2.8, fl.r * 1.04, fl.r * 0.94, 0, 0, Math.PI * 2);
    g.fill();

    for (let p = 0; p < fl.petalCount; p++) {
      g.save();
      g.rotate((p * Math.PI * 2) / fl.petalCount + (rand() - 0.5) * 0.08);
      // Slight organic petal size variance per floret
      const pr = fl.r * (0.92 + (p % 2) * 0.1);
      drawSepal(g, pr, pr * 0.86, inner, mid, outer, fl.shade, fl.rimWarm, fl.frostTip && p % 2 === 0);
      g.restore();
    }

    // Crisp botanical creamy-pistachio fertile floret center & micro-stamens
    const centerCol = mixColor('#e3ecc2', '#1f3628', 0.2 + (1 - fl.shade) * 0.42);
    g.fillStyle = centerCol;
    g.beginPath();
    g.arc(0, 0, fl.r * 0.19, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(12, 24, 18, 0.35)';
    g.lineWidth = 0.55;
    g.stroke();
    g.fillStyle = 'rgba(255, 250, 224, 0.88)';
    for (let st = 0; st < 3; st++) {
      const sa = st * 2.1 + fl.rot;
      g.beginPath();
      g.arc(Math.cos(sa) * fl.r * 0.085, Math.sin(sa) * fl.r * 0.085, fl.r * 0.05, 0, Math.PI * 2);
      g.fill();
    }

    g.restore();
  }
  return c;
}

// Delicate crystalline falling snow sprites (soft multi-branched organic ice crystals)
function makeSnowCrystalSprite(branches: number, fuzz: number): HTMLCanvasElement {
  const size = 48;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  const m = size / 2;

  // Ultra-soft feathery outer halo
  const halo = g.createRadialGradient(m, m, 0, m, m, m * 0.9);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  halo.addColorStop(0.22, 'rgba(232, 242, 255, 0.48)');
  halo.addColorStop(0.55, 'rgba(210, 228, 248, 0.12)');
  halo.addColorStop(1, 'rgba(210, 228, 248, 0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);

  g.save();
  g.translate(m, m);
  g.strokeStyle = `rgba(248, 252, 255, ${0.78 - fuzz * 0.18})`;
  g.lineCap = 'round';
  g.lineWidth = 1.2 + fuzz * 0.4;

  const arm = 15 - fuzz * 2;
  for (let i = 0; i < branches; i++) {
    g.save();
    g.rotate((i * Math.PI * 2) / branches);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -arm);
    // Tiny angled side feather needles
    g.moveTo(0, -arm * 0.52);
    g.lineTo(-arm * 0.28, -arm * 0.72);
    g.moveTo(0, -arm * 0.52);
    g.lineTo(arm * 0.28, -arm * 0.72);
    g.moveTo(0, -arm * 0.78);
    g.lineTo(-arm * 0.16, -arm * 0.92);
    g.moveTo(0, -arm * 0.78);
    g.lineTo(arm * 0.16, -arm * 0.92);
    g.stroke();
    g.restore();
  }
  g.restore();
  return c;
}

function makePineconeSprite(): HTMLCanvasElement {
  const size = 68;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;

  g.translate(size / 2, size / 2);
  g.rotate(-0.35);

  // Overlapping natural woody scales from top tip to base
  const rows = 5;
  for (let r = 0; r < rows; r++) {
    const f = r / (rows - 1);
    const y = -16 + f * 30;
    const count = 2 + Math.round(Math.sin(f * Math.PI) * 2.2);
    const spread = 5 + Math.sin(f * Math.PI) * 10;
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : i / (count - 1) - 0.5;
      const sx = u * spread * 2;
      const ang = u * 0.48;
      g.save();
      g.translate(sx, y);
      g.rotate(ang);
      const grad = g.createLinearGradient(0, -6, 0, 7);
      grad.addColorStop(0, '#785035');
      grad.addColorStop(0.5, '#543520');
      grad.addColorStop(1, '#26170d');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(0, 0, 6.2, 4.8, 0, 0, Math.PI * 2);
      g.fill();

      // Faint frost dusting on upper rim of scale
      g.fillStyle = 'rgba(235, 240, 246, 0.24)';
      g.beginPath();
      g.ellipse(0, -2.5, 4.2, 1.4, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  return c;
}

function makePetalSprite(col: string): HTMLCanvasElement {
  const size = 48;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return c;
  g.translate(size / 2, size / 2);
  for (let p = 0; p < 4; p++) {
    g.save();
    g.rotate((p * Math.PI) / 2);
    drawSepal(g, 14.5, 12.6, mixColor(col, '#e8f1ff', 0.28), col, mixColor(col, '#1c3259', 0.45), 0.78, 0.12, p === 0);
    g.restore();
  }
  return c;
}

export function createGrainCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 192;
  const g = c.getContext('2d');
  if (!g) return c;
  const img = g.createImageData(192, 192);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 112 + Math.random() * 72;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 9;
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function buildSprites(p: ScenePalette): SceneSprites {
  // Third softly blended hydrangea shade between the two palette tones for natural garden diversity
  const blendedShades = p.hydrangea[0].map((col, idx) => mixColor(col, p.hydrangea[1][idx], 0.48));

  return {
    deep: [
      makeWordSprite(p.foliageDeep, 'italic', 0),
      makeWordSprite(mixColor(p.foliageDeep, p.foliageShadow, 0.45), 'display', 0)
    ],
    shadow: [
      makeWordSprite(p.foliageShadow, 'italic', 0),
      makeWordSprite(mixColor(p.foliageShadow, p.foliageMid, 0.45), 'display', 0)
    ],
    mid: [
      makeWordSprite(p.foliageMid, 'italic', 1),
      makeWordSprite(mixColor(p.foliageMid, p.foliageLit, 0.45), 'display', 1)
    ],
    lit: [
      makeWordSprite(p.foliageLit, 'italic', 2),
      makeWordSprite(mixColor(p.foliageLit, p.lightWarm, 0.18), 'italic', 3)
    ],
    warmLit: [
      makeWordSprite(mixColor(p.foliageLit, p.lightWarm, 0.46), 'italic', 5),
      makeWordSprite(mixColor(p.foliageMid, p.amberBounce, 0.42), 'display', 4)
    ],
    frost: p.frost.map((col) => makeWordSprite(col, 'italic', 3)),
    trunk: p.trunk.map((col) => makeWordSprite(col, 'display', 0)),
    goldWord: makeWordSprite(p.lightWarm, 'italic', 9),
    bulbWarm: makeRadialGlow(p.lightCore, p.lightWarm, 72, 1.0),
    lanternGlow: makeRadialGlow('#fff4d4', p.amberBounce, 160, 1.2),
    baubles: p.baubles.map((b) => makeRealisticBauble(b.base, b.metallic)),
    snowOrb: makeRadialGlow('#ffffff', '#d8e6f5', 28, 0.9),
    snowCrystal: [makeSnowCrystalSprite(6, 0.15), makeSnowCrystalSprite(6, 0.5)],
    snowSoft: makeRadialGlow('#eef5fc', '#c7d9ec', 56, 1.35),
    snowWarmBokeh: makeRadialGlow('#fff6e5', '#ffd89c', 44, 1.25),
    hydrangeas: [
      makeHydrangeaSprite(p.hydrangea[0], p.leaf, 17),
      makeHydrangeaSprite(p.hydrangea[1], p.leaf, 31),
      makeHydrangeaSprite(blendedShades, p.leaf, 53)
    ],
    pinecone: makePineconeSprite(),
    petals: p.petalColors.map((col) => makePetalSprite(col))
  };
}
