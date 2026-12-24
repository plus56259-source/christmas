import { GiftDef, GIFTS_DEF, PALETTES, ScenePalette, TARGET_NAME } from './data';
import { drawRealisticGiftBox3D, GiftHitPoly, ProjectedPt } from './gift3d';
import { MusicBoxPlayer } from './musicBox';
import { buildSprites, createGrainCanvas, hexToRgba, mixColor, SceneSprites } from './sprites';

interface WordNode {
  x: number;
  y: number;
  z: number;
  t: number;
  size: number;
  layer: 'core' | 'branch' | 'ribbon' | 'trunk';
  isAccent: boolean;
  isTip: boolean;
  delay: number;
  variant: 0 | 1;
  tiltAngle?: number;
}

interface RibbonStrand {
  isAccent: boolean;
  isCore: boolean;
  nodes: WordNode[];
}

interface FairyLight {
  tx: number;
  ty: number;
  tz: number;
  size: number;
  speed: number;
  phase: number;
  delay: number;
  isGround?: boolean;
}

interface Bauble {
  tx: number;
  ty: number;
  tz: number;
  idx: number;
  size: number;
  delay: number;
}

interface GarlandBead {
  tx: number;
  ty: number;
  tz: number;
  size: number;
  delay: number;
}

interface MiniStar {
  tx: number;
  ty: number;
  tz: number;
  size: number;
  phase: number;
  delay: number;
}

interface Hydrangea {
  tx: number;
  ty: number;
  tz: number;
  idx: number;
  scale: number;
  delay: number;
}

interface PineconeDecor {
  tx: number;
  ty: number;
  tz: number;
  scale: number;
  rot: number;
  delay: number;
}

interface PineSprig {
  tx: number;
  ty: number;
  tz: number;
  ang: number;
  len: number;
  delay: number;
}

interface LanternPos {
  x: number;
  z: number;
  scale: number;
  phase: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  r: number;
  tail: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grow: number;
  life: number;
  decay: number;
}

interface FireworkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  isWord: boolean;
  size: number;
}

interface BgStar {
  x: number;
  y: number;
  r: number;
  a: number;
  phase: number;
  speed: number;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  driftSpeed: number;
  alpha: number;
  depth: number;
  kind: 'powder' | 'crystal' | 'bokeh';
  variant: 0 | 1;
  rot: number;
  rotSpeed: number;
}

interface PetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  rotSpeed: number;
  swayPhase: number;
  scale: number;
  idx: number;
  alpha: number;
  life?: number;
  decay?: number;
}

interface DistantPine {
  x: number;
  w: number;
  h: number;
  shade: number;
}

export interface EngineCallbacks {
  onOpenGift: (gift: GiftDef) => void;
  onZoomChange: (pct: number) => void;
  onPaletteChange: (palette: ScenePalette) => void;
  onToast: (message: string) => void;
}

const MIN_ZOOM = 0.72;
const MAX_ZOOM = 5.0;
const BUILD_DURATION = 3.4;

function easeOutCubic(x: number): number {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
}

// Natural Nordmann fir silhouette (9 graceful gently drooping tiers)
function firRadiusAt(t: number, baseRadius: number, angleJitter = 0): number {
  const taper = Math.pow(1 - t, 0.86);
  const tiers = 9.0;
  const phase = (t * tiers) % 1;
  // Crisp bough flare at bottom of each tier, tucking in softly above
  const tierWave = 0.78 + 0.25 * Math.pow(1 - phase, 0.78);
  const organic = 1 + Math.sin(angleJitter * 3 + t * 14) * 0.045;
  return Math.max(2.5, baseRadius * taper * tierWave * organic);
}

export class ChristmasTreeEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private music = new MusicBoxPlayer();

  private width = window.innerWidth;
  private height = window.innerHeight;
  private dpr = Math.min(window.devicePixelRatio || 1, 2);
  private reducedMotion = false;

  private paletteIndex = 0;
  private pal: ScenePalette = PALETTES[0];
  private sprites: SceneSprites;
  private grainCanvas: HTMLCanvasElement;
  private grainPattern: CanvasPattern | null = null;

  private rafId: number | null = null;
  private lastTime = performance.now();
  private elapsed = 0;
  private buildStart = 0;
  private crownBurstDone = false;
  private lastReportedZoom = 100;
  private fireworkTimers: number[] = [];

  // Camera state
  private rotY = -0.06;
  private rotVelocity = 0.1;
  private targetTiltX = 0.09;
  private currentTiltX = 0.09;
  private zoom = 1;
  private targetZoom = 1;
  private panX = 0;
  private panY = 0;
  private targetPanX = 0;
  private targetPanY = 0;

  // Input state
  private isDragging = false;
  private isPanning = false;
  private dragLastX = 0;
  private dragLastY = 0;
  private dragTotal = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist: number | null = null;
  private lastPinchCenter: { x: number; y: number } | null = null;

  // Interactive gifts
  private giftHits: GiftHitPoly[] = [];
  private hoveredGiftId = -1;
  private openedGifts = new Set<number>();

  // Scene geometry pools
  private strands: RibbonStrand[] = [];
  private branchNodes: WordNode[] = [];
  private trunkColumns: WordNode[][] = [];
  private fairyLights: FairyLight[] = [];
  private baubles: Bauble[] = [];
  private garlandBeads: GarlandBead[] = [];
  private miniStars: MiniStar[] = [];
  private hydrangeas: Hydrangea[] = [];
  private pinecones: PineconeDecor[] = [];
  private sprigs: PineSprig[] = [];
  private lanterns: LanternPos[] = [];

  // Independent spark & smoke pools per hearth
  private leftSparks: Spark[] = [];
  private rightSparks: Spark[] = [];
  private leftSmoke: SmokePuff[] = [];
  private rightSmoke: SmokePuff[] = [];

  // Atmosphere pools
  private bgStars: BgStar[] = [];
  private distantPines: DistantPine[] = [];
  private snowFlakes: SnowFlake[] = [];
  private driftingPetals: PetalParticle[] = [];
  private burstPetals: PetalParticle[] = [];
  private fireworks: FireworkParticle[] = [];

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.grainCanvas = createGrainCanvas();
    this.grainPattern = this.ctx.createPattern(this.grainCanvas, 'repeat');
    this.sprites = buildSprites(this.pal);

    this.setupListeners();
    this.resize();
    this.buildStart = 0;
    this.crownBurstDone = false;
    this.rotVelocity = 0.42;

    if (document.fonts && document.fonts.ready) {
      void document.fonts.ready.then(() => {
        this.sprites = buildSprites(this.pal);
      });
    }

    this.lastTime = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private treeMetrics() {
    const isMobile = this.width < 640;
    const treeHeight = Math.max(
      290,
      Math.min(this.height * (isMobile ? 0.56 : 0.63), this.width * 0.9, 610)
    );
    const baseRadius = treeHeight * (isMobile ? 0.43 : 0.42);
    const centerY = this.height * (isMobile ? 0.45 : 0.46);
    return { treeHeight, baseRadius, centerY, isMobile };
  }

  private project3D = (x: number, y: number, z: number, fov: number, centerY: number): ProjectedPt => {
    const sY = Math.sin(this.rotY);
    const cY = Math.cos(this.rotY);
    const rx = x * cY - z * sY;
    let rz = x * sY + z * cY;

    const sX = Math.sin(this.currentTiltX);
    const cX = Math.cos(this.currentTiltX);
    const ry = y * cX - rz * sX;
    rz = y * sX + rz * cX;

    const scale = (fov / (fov + rz + 290)) * this.zoom;
    return {
      x: this.width * 0.5 + this.panX + rx * scale,
      y: centerY + this.panY + ry * scale,
      scale,
      z: rz
    };
  };

  private initAtmosphere() {
    this.bgStars = [];
    const starCount = Math.min(140, Math.floor((this.width * this.height) / 9000));
    for (let i = 0; i < starCount; i++) {
      this.bgStars.push({
        x: Math.random(),
        y: Math.random() * 0.62,
        r: 0.35 + Math.random() * 1.15,
        a: 0.14 + Math.random() * 0.42,
        phase: Math.random() * Math.PI * 2,
        speed: 0.45 + Math.random() * 1.25
      });
    }

    // Subtle distant blurred treeline horizon for genuine photographic depth
    this.distantPines = [];
    const pineCount = Math.max(18, Math.floor(this.width / 56));
    for (let i = 0; i < pineCount; i++) {
      this.distantPines.push({
        x: (i / pineCount) * this.width + (Math.random() - 0.5) * 44,
        w: 38 + Math.random() * 48,
        h: 72 + Math.random() * 115,
        shade: 0.25 + Math.random() * 0.45
      });
    }

    this.snowFlakes = [];
    const snowCount = this.width < 640 ? 185 : 320;
    for (let i = 0; i < snowCount; i++) {
      const depth = Math.random();
      const kind: SnowFlake['kind'] =
        depth > 0.85 ? 'bokeh' : depth > 0.45 ? 'crystal' : 'powder';
      this.snowFlakes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        r:
          kind === 'bokeh'
            ? 4.2 + Math.random() * 5.2
            : kind === 'crystal'
              ? 2.8 + Math.random() * 3.0
              : 0.9 + Math.random() * 1.8,
        vy:
          kind === 'bokeh'
            ? 56 + Math.random() * 34
            : kind === 'crystal'
              ? 28 + Math.random() * 28
              : 16 + Math.random() * 22,
        vx: -10 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
        driftSpeed: 0.45 + Math.random() * 0.95,
        alpha:
          kind === 'bokeh'
            ? 0.16 + Math.random() * 0.18
            : kind === 'crystal'
              ? 0.42 + Math.random() * 0.46
              : 0.24 + Math.random() * 0.42,
        depth,
        kind,
        variant: (i % 2) as 0 | 1,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.05
      });
    }

    this.driftingPetals = [];
    for (let i = 0; i < (this.width < 640 ? 6 : 10); i++) {
      this.driftingPetals.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vy: 14 + Math.random() * 16,
        vx: 5 + Math.random() * 11,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.72,
        swayPhase: Math.random() * Math.PI * 2,
        scale: 0.28 + Math.random() * 0.24,
        idx: i % 3,
        alpha: 0.4 + Math.random() * 0.3
      });
    }
  }

  private generateTree() {
    this.strands = [];
    this.branchNodes = [];
    this.trunkColumns = [];
    this.fairyLights = [];
    this.baubles = [];
    this.garlandBeads = [];
    this.miniStars = [];
    this.hydrangeas = [];
    this.pinecones = [];
    this.sprigs = [];

    const { treeHeight, baseRadius, isMobile } = this.treeMetrics();
    let seed = 9187;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // 1) DENSE INNER EVERGREEN CORE (solid volume built from dark shadowed "Như" words)
    const coreTurns = isMobile ? 12 : 16;
    const coreArc = isMobile ? 13.5 : 12.0;
    const coreNodes: WordNode[] = [];
    let ct = 0;
    let cg = 0;
    const coreMax = isMobile ? 520 : 680;
    while (ct < 0.985 && cg < coreMax) {
      cg++;
      const r = firRadiusAt(ct, baseRadius, cg * 0.1) * (0.58 + (cg % 3) * 0.08);
      const ang = ct * coreTurns * Math.PI * 2 + 0.35;
      coreNodes.push({
        x: Math.cos(ang) * r,
        y: (1 - ct) * treeHeight - treeHeight * 0.5,
        z: Math.sin(ang) * r,
        t: ct,
        size: (isMobile ? 0.25 : 0.275) * (1.05 - ct * 0.44),
        layer: 'core',
        isAccent: false,
        isTip: false,
        delay: ct * 0.62,
        variant: (cg % 2) as 0 | 1
      });
      const circ = Math.max(16, 2 * Math.PI * r);
      const cdt = ((coreArc * (1 - ct * 0.35)) / circ) / coreTurns;
      ct += Math.max(0.0022, Math.min(0.028, cdt));
    }
    this.strands.push({ isAccent: false, isCore: true, nodes: coreNodes });

    // 2) LAYERED RADIATING FIR BOUGHS (dense overlapping "Như" words flowing outward like real branches!)
    const tierCount = isMobile ? 11 : 14;
    for (let tier = 0; tier < tierCount; tier++) {
      const tBase = 0.03 + (tier / tierCount) * 0.91;
      const tierRadius = firRadiusAt(tBase, baseRadius, tier);
      const boughsInTier = Math.max(6, Math.round((isMobile ? 13 : 18) * (1 - tBase * 0.62)));
      const yTier = (1 - tBase) * treeHeight - treeHeight * 0.5;
      const tierRot = tier * 0.628;

      for (let b = 0; b < boughsInTier; b++) {
        const ang = tierRot + (b / boughsInTier) * Math.PI * 2 + (rand() - 0.5) * 0.14;
        const maxLen = tierRadius * (0.94 + rand() * 0.15);
        const steps = Math.max(2, Math.round((isMobile ? 4 : 5) * (1 - tBase * 0.52)));

        for (let s = 1; s <= steps; s++) {
          const u = s / steps;
          const r = maxLen * (0.38 + u * 0.62);
          // Natural graceful gravity droop along each bough
          const droop = u * u * (isMobile ? 14 : 18) * (1 - tBase * 0.65);
          const x = Math.cos(ang) * r;
          const z = Math.sin(ang) * r;
          const y = yTier + droop + (rand() - 0.5) * 3;
          const isTip = s === steps;
          this.branchNodes.push({
            x,
            y,
            z,
            t: tBase,
            size: (isMobile ? 0.185 : 0.205) * (1.08 - tBase * 0.48) * (0.86 + u * 0.2),
            layer: 'branch',
            isAccent: false,
            isTip,
            delay: tBase * 0.68 + u * 0.06,
            variant: ((tier + b + s) % 2) as 0 | 1,
            tiltAngle: (rand() - 0.5) * 0.22
          });
        }
      }
    }

    // 3) CONTINUOUS UNIFIED CALLIGRAPHY RIBBONS weaving seamlessly all the way to the apex
    const turns = isMobile ? 17 : 24;
    const strandCount = isMobile ? 5 : 6;
    const arcBase = isMobile ? 10.5 : 7.8;

    for (let sIdx = 0; sIdx < strandCount; sIdx++) {
      const isAccent = sIdx === strandCount - 1 || sIdx === strandCount - 2;
      const phaseOffset = (sIdx / strandCount) * Math.PI * 2;
      const radialFactor = isAccent ? 1.025 : 0.9 + (sIdx % 3) * 0.04;
      const nodes: WordNode[] = [];
      let t = 0;
      let guard = 0;
      const maxSteps = isMobile ? 760 : 1050;

      while (t < 0.994 && guard < maxSteps) {
        guard++;
        const ang = t * turns * Math.PI * 2 + phaseOffset;
        const maxR = firRadiusAt(t, baseRadius, ang) * radialFactor;
        const y = (1 - t) * treeHeight - treeHeight * 0.5;
        nodes.push({
          x: Math.cos(ang) * maxR,
          y,
          z: Math.sin(ang) * maxR,
          t,
          size: (isMobile ? 0.205 : 0.225) * (1.05 - t * 0.46) * (isAccent ? 0.92 : 1.04),
          layer: 'ribbon',
          isAccent,
          isTip: t > 0.84,
          delay: t * 0.7,
          variant: (guard % 2) as 0 | 1
        });
        const circ = Math.max(14, 2 * Math.PI * maxR);
        const dt = ((arcBase * (1 - t * 0.42)) / circ) / turns;
        t += Math.max(0.0014, Math.min(0.022, dt));
      }
      this.strands.push({ isAccent, isCore: false, nodes });
    }

    // 4) Unified vertical trunk built from warm-umber "Như" columns
    const colCount = 7;
    const trunkH = treeHeight * 0.115;
    const rows = 5;
    for (let c = 0; c < colCount; c++) {
      const ang = (c / colCount) * Math.PI * 2;
      const col: WordNode[] = [];
      for (let rIdx = 0; rIdx < rows; rIdx++) {
        const f = rIdx / (rows - 1);
        const rad = baseRadius * (0.068 + f * 0.02);
        col.push({
          x: Math.cos(ang) * rad,
          y: treeHeight * 0.5 + f * trunkH,
          z: Math.sin(ang) * rad,
          t: 0,
          size: (isMobile ? 0.2 : 0.22) * (0.94 + f * 0.12),
          layer: 'trunk',
          isAccent: false,
          isTip: false,
          delay: 0.04 + f * 0.05,
          variant: (rIdx % 2) as 0 | 1
        });
      }
      this.trunkColumns.push(col);
    }

    // 5) Warm tungsten micro-LED fairy lights nestled inside & along the branches
    const treeLightCount = isMobile ? 380 : 620;
    for (let i = 0; i < treeLightCount; i++) {
      const frac = i / treeLightCount;
      const t = frac * 0.97 + 0.01;
      const ang = frac * (isMobile ? 16 : 21) * Math.PI * 2 + 0.8;
      const depth = i % 3 === 0 ? 0.88 : 1.015;
      const r = firRadiusAt(t, baseRadius, ang) * depth;
      const sag = Math.sin(frac * 74) * 5;
      this.fairyLights.push({
        tx: Math.cos(ang) * r,
        ty: (1 - t) * treeHeight - treeHeight * 0.5 + sag,
        tz: Math.sin(ang) * r,
        size: 10 + rand() * 14,
        speed: 1.2 + rand() * 2.1,
        phase: frac * 42,
        delay: t * 0.68 + 0.04
      });
    }

    // Warm micro-lights coiled along the snow & wool tree skirt beneath the tree
    const groundLights = isMobile ? 85 : 140;
    for (let i = 0; i < groundLights; i++) {
      const frac = i / groundLights;
      const ang = frac * Math.PI * 8 + rand() * 0.25;
      const r = (0.34 + 0.98 * Math.sin(frac * Math.PI * 0.96) * (0.7 + 0.3 * Math.sin(ang * 3))) * baseRadius;
      this.fairyLights.push({
        tx: Math.cos(ang) * r,
        ty: treeHeight * 0.59 + (rand() - 0.5) * 4,
        tz: Math.sin(ang) * r * 0.94,
        size: 12 + rand() * 13,
        speed: 1.1 + rand() * 1.8,
        phase: rand() * 25,
        delay: 0.25 + frac * 0.35,
        isGround: true
      });
    }

    // 6) Blown-glass realistic baubles
    const baubleCount = isMobile ? 74 : 122;
    const GOLDEN = 2.399963229728653;
    for (let i = 0; i < baubleCount; i++) {
      const t = 0.04 + (i / baubleCount) * 0.89;
      const ang = i * GOLDEN * 1.15 + 0.25;
      const r = firRadiusAt(t, baseRadius, ang) * (1.02 + (i % 3) * 0.024);
      this.baubles.push({
        tx: Math.cos(ang) * r,
        ty: (1 - t) * treeHeight - treeHeight * 0.5 + 3,
        tz: Math.sin(ang) * r,
        idx: i % this.pal.baubles.length,
        size: (isMobile ? 13 : 16.5) * (0.74 + (1 - t) * 0.5),
        delay: t * 0.72 + 0.07
      });
    }

    // 7) Draped antique champagne-gold bead garland
    const gCount = isMobile ? 220 : 380;
    const gTurns = 7.4;
    for (let i = 0; i < gCount; i++) {
      const frac = i / gCount;
      const t = frac * 0.93 + 0.02;
      const ang = frac * gTurns * Math.PI * 2;
      const r = firRadiusAt(t, baseRadius, ang) * 1.06;
      const sag = Math.abs(Math.sin(frac * gTurns * Math.PI * 2.5)) * 13 * (1 - t * 0.62);
      this.garlandBeads.push({
        tx: Math.cos(ang) * r,
        ty: (1 - t) * treeHeight - treeHeight * 0.5 + sag,
        tz: Math.sin(ang) * r,
        size: (isMobile ? 3.1 : 3.8) * (0.8 + (1 - t) * 0.4),
        delay: t * 0.72 + 0.05
      });
    }

    // 8) Delicate brass starlight accents
    const starCount = isMobile ? 26 : 44;
    for (let i = 0; i < starCount; i++) {
      const t = 0.06 + (i / starCount) * 0.84;
      const ang = i * GOLDEN * 1.48 + 1.0;
      const r = firRadiusAt(t, baseRadius, ang) * 1.065;
      this.miniStars.push({
        tx: Math.cos(ang) * r,
        ty: (1 - t) * treeHeight - treeHeight * 0.5,
        tz: Math.sin(ang) * r,
        size: (isMobile ? 6.5 : 8.5) * (0.82 + (1 - t) * 0.36),
        phase: rand() * Math.PI * 2,
        delay: t * 0.68 + 0.08
      });
    }

    // 9) Cozy 4 wrought-iron candle lanterns framing the warm gift circle
    this.lanterns = [
      { x: -0.96, z: 0.74, scale: 1.04, phase: 0.4 },
      { x: 0.94, z: 0.78, scale: 0.96, phase: 2.1 },
      { x: -0.62, z: -0.92, scale: 0.9, phase: 3.8 },
      { x: 0.72, z: -0.84, scale: 0.92, phase: 5.2 }
    ];

    // 10) Lush crisp botanical hydrangeas overflowing warmly around the base & gift perimeter
    const hCount = isMobile ? 44 : 68;
    for (let i = 0; i < hCount; i++) {
      const ang = (i / hCount) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const rad = i < hCount * 0.35 ? 0.54 + rand() * 0.34 : i < hCount * 0.72 ? 0.88 + rand() * 0.32 : 1.16 + rand() * 0.26;
      const stretch = 1.0 + Math.sin(ang * 2 + 0.5) * 0.1;
      const tx = Math.cos(ang) * rad * stretch * baseRadius;
      const tz = Math.sin(ang) * rad * baseRadius * 0.92;
      // Keep blooms clear of the two campfire rings
      if (Math.hypot(tx / baseRadius + 1.46, tz / baseRadius - 0.36) < 0.28) continue;
      if (Math.hypot(tx / baseRadius - 1.48, tz / baseRadius - 0.3) < 0.28) continue;
      this.hydrangeas.push({
        tx,
        ty: treeHeight * 0.58 + (rand() - 0.45) * treeHeight * 0.022,
        tz,
        idx: i % 3,
        scale: (isMobile ? 0.66 : 0.8) * (0.56 + rand() * 0.46),
        delay: 0.14 + rand() * 0.3
      });
    }

    // 11) Natural pinecones & frosted evergreen twigs scattered warmly around gifts
    for (let i = 0; i < (isMobile ? 20 : 32); i++) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.42 + rand() * 0.98;
      this.pinecones.push({
        tx: Math.cos(ang) * rad * baseRadius,
        ty: treeHeight * 0.59,
        tz: Math.sin(ang) * rad * baseRadius * 0.92,
        scale: 0.46 + rand() * 0.32,
        rot: (rand() - 0.5) * 1.4,
        delay: 0.22 + rand() * 0.25
      });
    }

    for (let i = 0; i < (isMobile ? 28 : 44); i++) {
      const ang = rand() * Math.PI * 2;
      const rad = 0.36 + rand() * 1.02;
      this.sprigs.push({
        tx: Math.cos(ang) * rad * baseRadius,
        ty: treeHeight * 0.595,
        tz: Math.sin(ang) * rad * baseRadius * 0.92,
        ang: rand() * Math.PI * 2,
        len: 22 + rand() * 22,
        delay: 0.2 + rand() * 0.25
      });
    }
  }

  private drawSkyAndBackdrop(t: number, fov: number, centerY: number, treeHeight: number, baseRadius: number, reveal: number) {
    const ctx = this.ctx;

    // Deep atmospheric Nordic night sky gradient
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    bg.addColorStop(0, this.pal.skyTop);
    bg.addColorStop(0.55, this.pal.skyMid);
    bg.addColorStop(1, this.pal.skyHorizon);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle soft moonlight haze from upper left
    const moonX = this.width * 0.2;
    const moonY = this.height * 0.14;
    const moon = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, Math.max(this.width, this.height) * 0.7);
    moon.addColorStop(0, 'rgba(186, 208, 236, 0.12)');
    moon.addColorStop(0.35, 'rgba(130, 160, 200, 0.04)');
    moon.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = moon;
    ctx.fillRect(0, 0, this.width, this.height);

    // Delicate distant stars
    ctx.fillStyle = '#eef4fb';
    for (const s of this.bgStars) {
      const tw = 0.52 + 0.48 * Math.sin(t * s.speed + s.phase);
      ctx.globalAlpha = s.a * tw;
      ctx.beginPath();
      ctx.arc(s.x * this.width, s.y * this.height, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Ground horizon line following camera tilt & pan
    const floorProj = this.project3D(0, treeHeight * 0.595, 0, fov, centerY);
    const horizonY = Math.min(this.height * 0.9, Math.max(this.height * 0.45, floorProj.y - baseRadius * 0.22 * this.zoom));

    // Distant blurred snowy evergreen forest silhouettes for realistic depth
    ctx.save();
    for (const p of this.distantPines) {
      const px = p.x + Math.sin(this.rotY * 0.5) * 28;
      const py = horizonY + 12;
      const alpha = 0.2 + p.shade * 0.18;
      ctx.fillStyle = hexToRgba(this.pal.foliageDeep, alpha);
      ctx.beginPath();
      ctx.moveTo(px, py - p.h);
      ctx.lineTo(px + p.w * 0.5, py);
      ctx.lineTo(px - p.w * 0.5, py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Soft rolling winter mist band along the horizon
    const mist = ctx.createLinearGradient(0, horizonY - 68, 0, horizonY + 86);
    mist.addColorStop(0, 'rgba(0,0,0,0)');
    mist.addColorStop(0.5, hexToRgba(this.pal.groundTint, 0.48));
    mist.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizonY - 68, this.width, 154);

    // Snow ground mound with subtle cool moonlight + warm amber tree spill
    const rScaled = baseRadius * this.zoom;
    ctx.save();
    ctx.translate(floorProj.x, floorProj.y + 8 * this.zoom);
    ctx.scale(1, 0.25);

    const mound = ctx.createRadialGradient(0, 0, rScaled * 0.1, 0, 0, rScaled * 3.4);
    mound.addColorStop(0, 'rgba(206, 218, 232, 0.16)');
    mound.addColorStop(0.42, 'rgba(132, 154, 182, 0.08)');
    mound.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mound;
    ctx.beginPath();
    ctx.arc(0, 0, rScaled * 3.4, 0, Math.PI * 2);
    ctx.fill();

    // Warm golden ambient glow spilling from tree lights & lanterns onto snow
    const spill = ctx.createRadialGradient(0, 0, rScaled * 0.06, 0, 0, rScaled * 1.85);
    spill.addColorStop(0, hexToRgba(this.pal.amberBounce, 0.22 * reveal));
    spill.addColorStop(0.35, hexToRgba(this.pal.lightWarm, 0.11 * reveal));
    spill.addColorStop(0.7, hexToRgba(this.pal.amberBounce, 0.03 * reveal));
    spill.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.arc(0, 0, rScaled * 1.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Cozy woven circular tree skirt resting in true 3D perspective under the gifts
    this.drawTreeSkirt(fov, centerY, treeHeight * 0.592, baseRadius * 1.18, reveal);
  }

  private drawTreeSkirt(fov: number, centerY: number, yFloor: number, radius: number, reveal: number) {
    if (reveal < 0.08) return;
    const ctx = this.ctx;
    const segs = 48;
    const outerPts: ProjectedPt[] = [];
    const innerPts: ProjectedPt[] = [];

    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ruffle = 1 + Math.sin(a * 12) * 0.018;
      outerPts.push(this.project3D(Math.cos(a) * radius * ruffle, yFloor, Math.sin(a) * radius * 0.94 * ruffle, fov, centerY));
      innerPts.push(this.project3D(Math.cos(a) * radius * 0.72, yFloor, Math.sin(a) * radius * 0.68, fov, centerY));
    }

    ctx.save();
    ctx.globalAlpha = Math.min(1, reveal * 1.4);

    // Woven wool base
    ctx.beginPath();
    outerPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = hexToRgba(this.pal.treeSkirtBase, 0.74);
    ctx.fill();

    // Warm stitched trim border
    ctx.strokeStyle = hexToRgba(this.pal.treeSkirtEdge, 0.62);
    ctx.lineWidth = Math.max(1.2, 2.2 * this.zoom);
    ctx.setLineDash([4 * this.zoom, 3 * this.zoom]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner subtle knitted ring
    ctx.beginPath();
    innerPts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.strokeStyle = hexToRgba(this.pal.lightWarm, 0.14);
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.restore();
  }

  private drawLantern3D(proj: ProjectedPt, scale: number, phase: number, t: number, reveal: number) {
    if (reveal < 0.25) return;
    const ctx = this.ctx;
    const alpha = Math.min(1, (reveal - 0.25) / 0.35);
    const sc = proj.scale * scale;
    const flicker = 0.9 + 0.1 * Math.sin(t * 9.2 + phase) + 0.06 * Math.sin(t * 17.5 + phase * 1.4);

    const cx = proj.x;
    const cy = proj.y;
    const w = 16 * sc;
    const h = 24 * sc;

    ctx.save();
    ctx.globalAlpha = alpha;

    // Warm radial candlelight pool on snow
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const poolR = 72 * sc * flicker;
    const pool = ctx.createRadialGradient(cx, cy, 2, cx, cy, poolR);
    pool.addColorStop(0, 'rgba(255, 198, 108, 0.42)');
    pool.addColorStop(0.35, 'rgba(245, 150, 56, 0.15)');
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2 * sc, poolR, poolR * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft glass ambient halo around lantern
    const haloSize = 54 * sc * flicker;
    ctx.drawImage(this.sprites.lanternGlow, cx - haloSize / 2, cy - h * 0.55 - haloSize / 2, haloSize, haloSize);
    ctx.restore();

    // Contact shadow
    ctx.fillStyle = 'rgba(2,4,8,0.52)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2 * sc, w * 0.72, w * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();

    // Frosted warm glass interior
    const glassGrad = ctx.createLinearGradient(cx, cy - h, cx, cy);
    glassGrad.addColorStop(0, 'rgba(255, 196, 105, 0.45)');
    glassGrad.addColorStop(0.65, 'rgba(255, 224, 150, 0.75)');
    glassGrad.addColorStop(1, 'rgba(180, 118, 52, 0.58)');
    ctx.fillStyle = glassGrad;
    ctx.fillRect(cx - w * 0.36, cy - h * 0.85, w * 0.72, h * 0.82);

    // Cream beeswax pillar candle inside
    ctx.fillStyle = '#f2e6cf';
    ctx.fillRect(cx - w * 0.15, cy - h * 0.42, w * 0.3, h * 0.38);

    // Tiny bright candle flame
    ctx.fillStyle = '#fff9df';
    ctx.beginPath();
    ctx.ellipse(
      cx + Math.sin(t * 11 + phase) * 0.7 * sc,
      cy - h * 0.54,
      Math.max(1.2, 2.2 * sc * flicker),
      Math.max(2, 4.2 * sc * flicker),
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Dark hand-forged iron frame & pyramid roof
    ctx.fillStyle = '#1b1e23';
    ctx.fillRect(cx - w * 0.46, cy - h * 0.08, w * 0.92, h * 0.1);
    ctx.fillRect(cx - w * 0.44, cy - h * 0.88, w * 0.88, h * 0.08);
    // Vertical iron bars
    ctx.fillRect(cx - w * 0.4, cy - h * 0.85, Math.max(1, 1.5 * sc), h * 0.82);
    ctx.fillRect(cx + w * 0.4 - Math.max(1, 1.5 * sc), cy - h * 0.85, Math.max(1, 1.5 * sc), h * 0.82);
    // Lantern roof cap
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.48, cy - h * 0.88);
    ctx.lineTo(cx, cy - h * 1.15);
    ctx.lineTo(cx + w * 0.48, cy - h * 0.88);
    ctx.closePath();
    ctx.fill();
    // Hanging ring
    ctx.strokeStyle = '#333840';
    ctx.lineWidth = Math.max(0.8, 1.2 * sc);
    ctx.beginPath();
    ctx.arc(cx, cy - h * 1.22, Math.max(1.6, 2.5 * sc), 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }

  // Photorealistic stacked-log campfire with glowing embers, turbulent flames, smoke curls, and independent sparks
  private drawFireBrazier3D(
    proj: ProjectedPt,
    sparks: Spark[],
    smoke: SmokePuff[],
    t: number,
    dt: number,
    reveal: number,
    seedOffset: number
  ) {
    if (reveal < 0.26) return;
    const ctx = this.ctx;
    const sc = proj.scale;
    const alpha = Math.min(1, (reveal - 0.26) / 0.34);
    const cx = proj.x;
    const cy = proj.y;
    const flicker =
      0.9 +
      0.08 * Math.sin(t * 9.8 + seedOffset) +
      0.05 * Math.sin(t * 16.4 + seedOffset * 1.7) +
      0.03 * Math.cos(t * 25.1 + seedOffset);

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1) Warm dynamic ground illumination spilling across melted snow & nearby gifts
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lightR = 148 * sc * flicker;
    const pool = ctx.createRadialGradient(cx, cy - 6 * sc, 4 * sc, cx, cy + 4 * sc, lightR);
    pool.addColorStop(0, 'rgba(255, 162, 62, 0.42)');
    pool.addColorStop(0.28, 'rgba(232, 102, 30, 0.22)');
    pool.addColorStop(0.62, 'rgba(170, 56, 16, 0.08)');
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4 * sc, lightR * 1.24, lightR * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2) Subtle rising translucent woodsmoke curls above flames
    if (!this.reducedMotion && Math.random() < 0.16 && smoke.length < 14) {
      smoke.push({
        x: cx + (Math.random() - 0.5) * 10 * sc,
        y: cy - 32 * sc,
        vx: (Math.random() - 0.5) * 8 * sc,
        vy: -(16 + Math.random() * 14) * sc,
        r: (7 + Math.random() * 5) * sc,
        grow: 10 * sc,
        life: 1,
        decay: 0.26 + Math.random() * 0.14
      });
    }
    const wind = Math.sin(t * 0.35) * 9 * sc;
    for (let i = smoke.length - 1; i >= 0; i--) {
      const sm = smoke[i];
      sm.x += (sm.vx + wind + Math.sin(t * 1.4 + i + seedOffset) * 5 * sc) * dt;
      sm.y += sm.vy * dt;
      sm.r += sm.grow * dt;
      sm.life -= sm.decay * dt;
      if (sm.life <= 0) {
        smoke.splice(i, 1);
        continue;
      }
      const sg = ctx.createRadialGradient(sm.x, sm.y, 1, sm.x, sm.y, sm.r);
      const warmTint = Math.max(0, sm.life - 0.45);
      sg.addColorStop(0, `rgba(${Math.round(135 + warmTint * 110)}, ${Math.round(115 + warmTint * 45)}, ${Math.round(108)}, ${sm.life * 0.11})`);
      sg.addColorStop(1, 'rgba(60, 62, 68, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3) Melted-snow ash pit base & ambient shadow
    ctx.fillStyle = 'rgba(12, 10, 10, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 5 * sc, 31 * sc, 10.5 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(58, 52, 48, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4 * sc, 21 * sc, 6.8 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4) Natural irregular snow-dusted stone ring (back half drawn behind logs)
    const stones = 10;
    const drawStone = (i: number) => {
      const ang = (i / stones) * Math.PI * 2 + seedOffset * 0.3;
      const radX = 25 + Math.sin(i * 3.7 + seedOffset) * 2.2;
      const sx = cx + Math.cos(ang) * radX * sc;
      const sy = cy + Math.sin(ang) * 8.4 * sc + 4 * sc;
      const rx = (6.4 + (i % 3) * 1.1) * sc;
      const ry = (3.8 + (i % 2) * 0.8) * sc;
      const stGrad = ctx.createRadialGradient(
        sx - Math.cos(ang) * rx * 0.45,
        sy - ry * 0.25,
        0.5,
        sx,
        sy,
        rx * 1.15
      );
      stGrad.addColorStop(0, `rgba(255, 168, 86, ${0.32 * flicker})`);
      stGrad.addColorStop(0.45, i % 2 === 0 ? '#4b4d52' : '#3a3d42');
      stGrad.addColorStop(1, '#1f2226');
      ctx.fillStyle = stGrad;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, Math.sin(i * 2.1) * 0.28, 0, Math.PI * 2);
      ctx.fill();

      // Cool faint snow dusting on outer stone crest
      ctx.fillStyle = 'rgba(218, 228, 240, 0.22)';
      ctx.beginPath();
      ctx.ellipse(sx + Math.cos(ang) * rx * 0.22, sy - ry * 0.42, rx * 0.46, ry * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    for (let i = 0; i < stones; i++) {
      if (Math.sin((i / stones) * Math.PI * 2 + seedOffset * 0.3) < 0) drawStone(i);
    }

    // 5) Realistic rough charred logs with bark texture, ash ends & glowing ember seams
    const drawLog = (x1: number, y1: number, x2: number, y2: number, thick: number, barkCol: string) => {
      const ang = Math.atan2(y2 - y1, x2 - x1);
      const len = Math.hypot(x2 - x1, y2 - y1) * sc;
      const lw = thick * sc;
      ctx.save();
      ctx.translate(cx + ((x1 + x2) * 0.5) * sc, cy + ((y1 + y2) * 0.5) * sc);
      ctx.rotate(ang);

      const lg = ctx.createLinearGradient(0, -lw * 0.5, 0, lw * 0.5);
      lg.addColorStop(0, '#5a3d2a');
      lg.addColorStop(0.38, barkCol);
      lg.addColorStop(0.82, '#1d120c');
      lg.addColorStop(1, `rgba(255, 118, 36, ${0.65 * flicker})`);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.roundRect(-len * 0.5, -lw * 0.5, len, lw, lw * 0.4);
      ctx.fill();

      // Cracked charred glowing fissures near center of log
      ctx.strokeStyle = `rgba(255, 128, 38, ${0.58 * flicker})`;
      ctx.lineWidth = Math.max(0.7, 1.1 * sc);
      ctx.beginPath();
      ctx.moveTo(-len * 0.16, lw * 0.25);
      ctx.lineTo(len * 0.08, lw * 0.32);
      ctx.moveTo(-len * 0.06, lw * 0.1);
      ctx.lineTo(len * 0.15, lw * 0.18);
      ctx.stroke();

      // Cut pale wood/ash end ring
      ctx.fillStyle = '#5c4b3f';
      ctx.beginPath();
      ctx.ellipse(-len * 0.48, 0, lw * 0.22, lw * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawLog(-21, 5, 18, -3, 6.4, '#3d281b');
    drawLog(20, 6, -17, -4, 6.2, '#332116');
    drawLog(-14, 1, 14, 4, 5.4, '#472f21');
    drawLog(-7, -14, 9, 4, 4.6, '#2f1e14');
    drawLog(8, -13, -8, 4, 4.4, '#382419');

    // 6) Pulsating bed of hot glowing charcoal nuggets
    for (let e = 0; e < 14; e++) {
      const ang = e * 2.39996 + seedOffset;
      const dist = Math.sqrt(e / 14) * 14 * sc;
      const ex = cx + Math.cos(ang) * dist;
      const ey = cy + Math.sin(ang) * dist * 0.32 + 1.5 * sc;
      const heat = 0.55 + 0.45 * Math.sin(t * (3.2 + (e % 4)) + e * 1.9 + seedOffset);
      ctx.fillStyle =
        heat > 0.8
          ? `rgba(255, 224, 132, ${0.88 * heat})`
          : heat > 0.55
            ? `rgba(255, 118, 28, ${0.85 * heat})`
            : `rgba(176, 42, 16, ${0.78})`;
      ctx.beginPath();
      ctx.ellipse(ex, ey, (2.2 + (e % 3) * 0.8) * sc, (1.4 + (e % 2) * 0.5) * sc, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 7) Multi-frequency turbulent natural flame tongues
    const drawFlameLayer = (
      xOff: number,
      w: number,
      h: number,
      swayA: number,
      swayB: number,
      cBot: string,
      cMid: string,
      cTop: string
    ) => {
      const bx = cx + xOff * sc;
      const grad = ctx.createLinearGradient(bx, cy + 2 * sc, bx + swayA, cy - h);
      grad.addColorStop(0, cBot);
      grad.addColorStop(0.45, cMid);
      grad.addColorStop(1, cTop);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(bx - w, cy + 2 * sc);
      ctx.bezierCurveTo(
        bx - w * 1.25,
        cy - h * 0.32,
        bx - w * 0.52 + swayB * 0.65,
        cy - h * 0.72,
        bx + swayA,
        cy - h
      );
      ctx.bezierCurveTo(
        bx + w * 0.42 + swayB * 0.55,
        cy - h * 0.74,
        bx + w * 1.18,
        cy - h * 0.35,
        bx + w,
        cy + 2 * sc
      );
      ctx.closePath();
      ctx.fill();
    };

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const sw1 = (Math.sin(t * 6.8 + seedOffset) * 5 + Math.sin(t * 14.2 + seedOffset) * 2.2) * sc;
    const sw2 = (Math.cos(t * 8.9 + seedOffset + 1.2) * 4 + Math.sin(t * 19.3) * 1.6) * sc;
    const sw3 = (Math.sin(t * 11.4 + seedOffset + 0.4) * 2.8 + Math.cos(t * 21.1) * 1.1) * sc;

    // Deep crimson-orange outer mantle
    drawFlameLayer(0, 15.5 * sc, 48 * sc * flicker, sw1, sw2, 'rgba(210, 56, 14, 0.85)', 'rgba(242, 108, 22, 0.52)', 'rgba(255, 130, 32, 0)');
    // Side licking secondary tongues
    drawFlameLayer(-8.5, 8.2 * sc, 30 * sc * (0.88 + 0.14 * Math.sin(t * 11.2 + seedOffset)), sw2 - 5 * sc, sw1 * 0.6, 'rgba(228, 78, 18, 0.76)', 'rgba(255, 148, 36, 0.42)', 'rgba(255, 180, 72, 0)');
    drawFlameLayer(8, 7.6 * sc, 27 * sc * (0.88 + 0.14 * Math.cos(t * 10.1 + seedOffset)), sw1 + 4 * sc, sw2 * 0.6, 'rgba(228, 78, 18, 0.74)', 'rgba(255, 148, 36, 0.38)', 'rgba(255, 180, 72, 0)');
    // Warm golden inner flame
    drawFlameLayer(0, 10.2 * sc, 34 * sc * flicker, sw2 * 0.85, sw3, 'rgba(255, 162, 38, 0.92)', 'rgba(255, 212, 92, 0.62)', 'rgba(255, 226, 132, 0)');
    // Incandescent cream-white combustion core
    drawFlameLayer(0, 5.8 * sc, 19 * sc * flicker, sw3, sw2 * 0.4, 'rgba(255, 250, 224, 0.96)', 'rgba(255, 228, 142, 0.68)', 'rgba(255, 212, 96, 0)');

    // Detached rising glowing flame wisp
    const wispPhase = (t * 2.4 + seedOffset) % 1;
    const wispY = cy - (34 + wispPhase * 24) * sc;
    const wispX = cx + sw1 * (0.7 + wispPhase * 0.5) + Math.sin(t * 7 + seedOffset) * 3 * sc;
    const wispAlpha = Math.sin(wispPhase * Math.PI) * 0.56;
    ctx.fillStyle = `rgba(255, 152, 46, ${wispAlpha})`;
    ctx.beginPath();
    ctx.ellipse(wispX, wispY, (3.2 * (1 - wispPhase * 0.5)) * sc, (6.2 * (1 - wispPhase * 0.4)) * sc, sw1 * 0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Front half of stone ring drawn over bottom log bases for genuine 3D occlusion
    for (let i = 0; i < stones; i++) {
      if (Math.sin((i / stones) * Math.PI * 2 + seedOffset * 0.3) >= 0) drawStone(i);
    }

    // 8) Independent curling ember sparks with faint motion tails
    if (!this.reducedMotion && Math.random() < 0.38 && sparks.length < 28) {
      sparks.push({
        x: cx + (Math.random() - 0.5) * 14 * sc,
        y: cy - 12 * sc,
        vx: (Math.random() - 0.5) * 24 * sc,
        vy: -(28 + Math.random() * 44) * sc,
        life: 1,
        decay: 0.48 + Math.random() * 0.52,
        r: (0.9 + Math.random() * 1.5) * Math.min(1.45, sc),
        tail: 0.06 + Math.random() * 0.05
      });
    }

    ctx.lineCap = 'round';
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      const vxNow = sp.vx + wind * 0.8 + Math.sin(t * 5.8 + i + seedOffset) * 12 * sc;
      sp.x += vxNow * dt;
      sp.y += sp.vy * dt;
      sp.life -= sp.decay * dt;
      if (sp.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      const gCol = Math.round(110 + sp.life * 135);
      const bCol = Math.round(28 + sp.life * 115);
      ctx.strokeStyle = `rgba(255, ${gCol}, ${bCol}, ${sp.life * 0.82})`;
      ctx.lineWidth = Math.max(0.7, sp.r * sp.life * 1.25);
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - vxNow * sp.tail, sp.y - sp.vy * sp.tail);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Museum-grade sculpted dual-tier Bethlehem star with brass mounting collar, beveled facets, crystal core & motes
  private drawTopStar(t: number, fov: number, centerY: number, treeHeight: number, reveal: number) {
    const sr = Math.max(0, Math.min(1, (reveal - 0.66) / 0.34));
    if (sr <= 0.01) return;
    const ctx = this.ctx;
    const p = this.project3D(0, -treeHeight * 0.532, 0, fov, centerY);
    const s = (this.width < 640 ? 40 : 50) * p.scale * easeOutCubic(sr);
    const breathe = 0.92 + 0.08 * Math.sin(t * 1.6);
    const glintShift = Math.sin(this.rotY * 2 + t * 0.9);

    ctx.save();
    ctx.translate(p.x, p.y);

    // 1) Engraved brass spiral mounting collar anchoring the star to the tree apex
    const collarH = s * 0.52;
    const collarW = s * 0.14;
    ctx.strokeStyle = mixColor(this.pal.starShade, this.pal.starLit, 0.55);
    ctx.lineWidth = Math.max(1.2, 2.0 * p.scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.2);
    ctx.lineTo(0, s * 0.2 + collarH);
    ctx.stroke();
    for (let c = 0; c < 3; c++) {
      const cy = s * 0.34 + c * (collarH * 0.26);
      const cw = collarW * (0.72 + c * 0.22);
      ctx.beginPath();
      ctx.ellipse(0, cy, cw, cw * 0.32, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 2) Warm layered volumetric aura behind the star
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const haloR = Math.max(2, s * 3.1 * breathe);
    const halo = ctx.createRadialGradient(0, 0, Math.min(1, haloR * 0.1), 0, 0, haloR);
    halo.addColorStop(0, hexToRgba(this.pal.lightCore, 0.85 * sr));
    halo.addColorStop(0.14, hexToRgba(this.pal.lightWarm, 0.42 * sr));
    halo.addColorStop(0.38, hexToRgba(this.pal.amberBounce, 0.14 * sr));
    halo.addColorStop(0.72, hexToRgba(this.pal.amberBounce, 0.03 * sr));
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Delicate gossamer optical diffraction beams
    const drawRay = (ang: number, len: number, width: number, op: number) => {
      ctx.save();
      ctx.rotate(ang);
      const rg = ctx.createLinearGradient(-len, 0, len, 0);
      rg.addColorStop(0, 'rgba(255,250,235,0)');
      rg.addColorStop(0.42, hexToRgba(this.pal.lightWarm, op * 0.35 * sr));
      rg.addColorStop(0.5, hexToRgba(this.pal.lightCore, op * sr));
      rg.addColorStop(0.58, hexToRgba(this.pal.lightWarm, op * 0.35 * sr));
      rg.addColorStop(1, 'rgba(255,250,235,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.ellipse(0, 0, len, width, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };
    drawRay(0, s * 1.95 * breathe, Math.max(1.2, 2.0 * p.scale), 0.56);
    drawRay(Math.PI * 0.5, s * 2.25 * breathe, Math.max(1.2, 2.2 * p.scale), 0.6);
    drawRay(Math.PI * 0.25, s * 1.25 * breathe, Math.max(0.9, 1.3 * p.scale), 0.28);
    drawRay(-Math.PI * 0.25, s * 1.25 * breathe, Math.max(0.9, 1.3 * p.scale), 0.28);
    ctx.restore();

    // 3) Outer sculpted 8-point Bethlehem star (elongated vertical & balanced cardinal rays)
    const drawFacetedStar = (pts: number, longR: number, shortR: number, innerR: number, rotOff: number, brightness: number) => {
      for (let i = 0; i < pts; i++) {
        const a = (i * Math.PI * 2) / pts - Math.PI / 2 + rotOff;
        // Elongate bottom ray slightly for true classic Bethlehem star grace
        const isBottom = i === Math.floor(pts / 2) && rotOff === 0;
        const isTop = i === 0 && rotOff === 0;
        const outerR = i % 2 === 0 ? (isBottom ? longR * 1.22 : isTop ? longR * 1.08 : longR) : shortR;

        const tx = Math.cos(a) * outerR;
        const ty = Math.sin(a) * outerR;
        const lx = Math.cos(a - Math.PI / pts) * innerR;
        const ly = Math.sin(a - Math.PI / pts) * innerR;
        const rx = Math.cos(a + Math.PI / pts) * innerR;
        const ry = Math.sin(a + Math.PI / pts) * innerR;

        // Dynamic metallic bevel shading shifting with camera rotation
        const litBoost = 0.22 + brightness * 0.2 + Math.max(0, Math.cos(a - glintShift * 1.4)) * 0.26;
        const leftGrad = ctx.createLinearGradient(0, 0, tx, ty);
        leftGrad.addColorStop(0, mixColor(this.pal.starLit, '#ffffff', Math.min(0.85, litBoost + 0.16)));
        leftGrad.addColorStop(0.55, mixColor(this.pal.starLit, '#fff6df', Math.min(0.65, litBoost)));
        leftGrad.addColorStop(1, mixColor(this.pal.starShade, this.pal.starLit, 0.55));

        ctx.fillStyle = leftGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();

        const rightGrad = ctx.createLinearGradient(0, 0, tx, ty);
        rightGrad.addColorStop(0, mixColor(this.pal.starShade, this.pal.starLit, 0.35));
        rightGrad.addColorStop(0.65, this.pal.starShade);
        rightGrad.addColorStop(1, mixColor(this.pal.starShade, '#2a1d0e', 0.45));

        ctx.fillStyle = rightGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.lineTo(rx, ry);
        ctx.closePath();
        ctx.fill();

        // Crisp specular ridge hairline down the center of each bevel
        ctx.strokeStyle = `rgba(255, 250, 232, ${0.42 + brightness * 0.25})`;
        ctx.lineWidth = Math.max(0.5, 0.75 * p.scale);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(tx, ty);
        ctx.stroke();
      }
    };

    // Delicate recessed secondary filigree starburst rotated 22.5°
    drawFacetedStar(8, s * 0.52, s * 0.38, s * 0.15, Math.PI / 8, 0.1);
    // Primary sculpted 3D Bethlehem star
    drawFacetedStar(8, s * 0.84, s * 0.46, s * 0.19, 0, 0.5);

    // 4) Cut-crystal incandescent center jewel
    const cr = Math.max(0.5, s * 0.16);
    const gemGrad = ctx.createRadialGradient(-cr * 0.22, -cr * 0.22, cr * 0.1, 0, 0, cr);
    gemGrad.addColorStop(0, '#ffffff');
    gemGrad.addColorStop(0.35, '#fff4cf');
    gemGrad.addColorStop(0.75, this.pal.starLit);
    gemGrad.addColorStop(1, this.pal.starShade);
    ctx.fillStyle = gemGrad;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const gx = Math.cos(a) * cr;
      const gy = Math.sin(a) * cr;
      if (k === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.closePath();
    ctx.fill();

    // 5) Fine golden starlight motes drifting softly around the crown
    if (!this.reducedMotion) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let m = 0; m < 6; m++) {
        const ma = t * (0.45 + (m % 2) * 0.18) + (m * Math.PI * 2) / 6;
        const mr = s * (0.78 + Math.sin(t * 1.1 + m) * 0.22);
        const mx = Math.cos(ma) * mr;
        const my = Math.sin(ma) * mr * 0.62;
        const mp = 0.4 + 0.6 * Math.sin(t * 2.8 + m * 1.7);
        const ms = (2.4 + mp * 2.6) * p.scale;
        ctx.globalAlpha = mp * 0.72 * sr;
        ctx.drawImage(this.sprites.bulbWarm, mx - ms, my - ms, ms * 2, ms * 2);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawPineSprig(proj: ProjectedPt, ang: number, len: number, lp: number) {
    const ctx = this.ctx;
    const l = len * proj.scale * easeOutCubic(lp);
    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(ang);
    ctx.scale(1, 0.42);
    ctx.strokeStyle = hexToRgba(this.pal.foliageLit, 0.58 * lp);
    ctx.lineWidth = Math.max(0.8, 1.3 * proj.scale);
    ctx.beginPath();
    ctx.moveTo(-l * 0.45, 0);
    ctx.lineTo(l * 0.55, 0);
    ctx.stroke();

    for (let i = -3; i <= 4; i++) {
      const x = (i / 4) * l * 0.45;
      const nl = (6 + (4 - Math.abs(i)) * 1.4) * proj.scale;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + nl * 0.55, -nl);
      ctx.moveTo(x, 0);
      ctx.lineTo(x + nl * 0.55, nl);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawWordCrisp(
    node: WordNode,
    proj: ProjectedPt,
    rot: number,
    sprite: HTMLCanvasElement,
    colorForVector: string,
    alpha: number
  ) {
    const ctx = this.ctx;
    const sc = proj.scale * node.size;
    const ww = 128 * sc;
    const hh = 58 * sc;

    // Skip sub-pixel tiny sprites outside viewport
    if (proj.x + ww < -20 || proj.x - ww > this.width + 20 || proj.y + hh < -20 || proj.y - hh > this.height + 20) {
      return;
    }

    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    // When deeply zoomed in on front-facing visible words, switch to native crisp vector text!
    if (this.zoom >= 2.15 && ww >= 26 && node.layer !== 'core' && proj.z < 120) {
      const fontSize = Math.max(9, Math.round(hh * 0.72));
      ctx.font =
        node.variant === 0
          ? `italic 600 ${fontSize}px "Cormorant Garamond", "Palatino Linotype", Georgia, serif`
          : `600 ${Math.round(fontSize * 0.88)}px "Playfair Display", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = colorForVector;
      ctx.fillText(TARGET_NAME, 0, 0);
    } else {
      ctx.drawImage(sprite, -ww / 2, -hh / 2, ww, hh);
    }
    ctx.restore();
  }

  private drawTreeScene(t: number, dt: number, reveal: number) {
    const ctx = this.ctx;
    const { treeHeight, baseRadius, centerY } = this.treeMetrics();
    const fov = Math.max(640, Math.min(960, this.width * 0.92));
    const depthRange = baseRadius * 1.06;

    const unitScale = baseRadius / 185;
    this.giftHits = [];

    // Precompute lantern world positions for real warm-light bounce on adjacent gifts
    const lanternWorld = this.lanterns.map((l) => ({
      x: l.x * baseRadius,
      z: l.z * baseRadius
    }));

    type DrawItem =
      | { type: 'word'; obj: WordNode; proj: ProjectedPt; rot: number; lp: number }
      | { type: 'light'; obj: FairyLight; proj: ProjectedPt; lp: number }
      | { type: 'bead'; obj: GarlandBead; proj: ProjectedPt; lp: number }
      | { type: 'miniStar'; obj: MiniStar; proj: ProjectedPt; lp: number }
      | { type: 'bauble'; obj: Bauble; proj: ProjectedPt; lp: number }
      | { type: 'hydrangea'; obj: Hydrangea; proj: ProjectedPt; lp: number }
      | { type: 'pinecone'; obj: PineconeDecor; proj: ProjectedPt; lp: number }
      | { type: 'sprig'; obj: PineSprig; proj: ProjectedPt; lp: number }
      | { type: 'lantern'; obj: LanternPos; proj: ProjectedPt; lp: number }
      | { type: 'gift'; obj: GiftDef; wx: number; wz: number; proj: ProjectedPt; lp: number }
      | { type: 'brazier'; isLeft: boolean; proj: ProjectedPt; lp: number };

    const items: DrawItem[] = [];

    const assembleWord = (n: WordNode, raw: number): ProjectedPt => {
      if (raw >= 1) {
        return this.project3D(n.x, n.y, n.z, fov, centerY);
      }
      const e = easeOutCubic(raw);
      const rem = 1 - e;
      const swirlAng = rem * (n.layer === 'trunk' ? 1.0 : 2.35);
      const s = Math.sin(swirlAng);
      const c = Math.cos(swirlAng);
      const expand = 1 + rem * (n.layer === 'core' ? 0.65 : n.layer === 'trunk' ? 0.4 : 1.08);
      const ax = (n.x * c - n.z * s) * expand;
      const az = (n.x * s + n.z * c) * expand;
      const ay = n.y + rem * treeHeight * (n.layer === 'trunk' ? 0.14 : 0.28);
      return this.project3D(ax, ay, az, fov, centerY);
    };

    // 1) Continuous unified filigree strands linking calligraphy spirals
    for (const strand of this.strands) {
      const nodes = strand.nodes;
      const projNodes: ProjectedPt[] = [];
      let visibleCount = 0;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (reveal < n.delay) break;
        const raw = Math.min(1, (reveal - n.delay) / 0.24);
        projNodes.push(assembleWord(n, raw));
        visibleCount = i + 1;
      }

      if (!strand.isCore && reveal > 0.06) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 0; i < visibleCount - 1; i++) {
          const n1 = nodes[i];
          const n2 = nodes[i + 1];
          // Draw thread smoothly once neighboring words start locking into place
          if (reveal - n1.delay < 0.14 || reveal - n2.delay < 0.14) continue;
          const p1 = projNodes[i];
          const p2 = projNodes[i + 1];
          const dl = Math.max(0, Math.min(1, 0.54 - ((p1.z + p2.z) * 0.5) / (depthRange * 1.9)));
          ctx.strokeStyle = strand.isAccent
            ? hexToRgba(this.pal.lightWarm, 0.06 + dl * 0.16)
            : hexToRgba(this.pal.foliageLit, 0.08 + dl * 0.24);
          ctx.lineWidth = (strand.isAccent ? 0.65 : 0.9) * Math.max(0.6, (p1.scale + p2.scale) * 0.42);
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (let i = 0; i < visibleCount; i++) {
        const n = nodes[i];
        const lp = Math.min(1, (reveal - n.delay) / 0.24);
        const pCur = projNodes[i];
        const pNext = i + 1 < visibleCount ? projNodes[i + 1] : i > 0 ? projNodes[i - 1] : pCur;
        const dx = i + 1 < visibleCount ? pNext.x - pCur.x : pCur.x - pNext.x;
        const dy = i + 1 < visibleCount ? pNext.y - pCur.y : pCur.y - pNext.y;
        let rot = Math.atan2(dy, dx);
        if (rot > Math.PI * 0.5) rot -= Math.PI;
        if (rot < -Math.PI * 0.5) rot += Math.PI;

        items.push({ type: 'word', obj: n, proj: pCur, rot, lp });
      }
    }

    // 2) Radiating layered fir bough "Như" words spiraling into place
    for (const n of this.branchNodes) {
      if (reveal < n.delay) continue;
      const lp = Math.min(1, (reveal - n.delay) / 0.25);
      items.push({
        type: 'word',
        obj: n,
        proj: assembleWord(n, lp),
        rot: (n.tiltAngle ?? 0) + (1 - easeOutCubic(lp)) * 0.65,
        lp
      });
    }

    // 3) Unified trunk columns rising from the snow
    for (const col of this.trunkColumns) {
      const pCol = col.map((n) => {
        const raw = Math.max(0, Math.min(1, (reveal - n.delay) / 0.22));
        return assembleWord(n, raw);
      });
      if (reveal > 0.14) {
        ctx.save();
        ctx.strokeStyle = hexToRgba(this.pal.trunk[1], 0.36 * Math.min(1, (reveal - 0.14) * 3));
        ctx.lineWidth = Math.max(0.8, 1.2 * this.zoom);
        ctx.beginPath();
        pCol.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < col.length; i++) {
        const raw = (reveal - col[i].delay) / 0.22;
        if (raw <= 0) continue;
        items.push({ type: 'word', obj: col[i], proj: pCol[i], rot: 0, lp: Math.min(1, raw) });
      }
    }

    // 4) Ornaments, lights, garland, stars
    for (const l of this.fairyLights) {
      const raw = (reveal - l.delay) / 0.28;
      if (raw <= 0) continue;
      items.push({ type: 'light', obj: l, proj: this.project3D(l.tx, l.ty, l.tz, fov, centerY), lp: Math.min(1, raw) });
    }

    for (const b of this.garlandBeads) {
      const raw = (reveal - b.delay) / 0.28;
      if (raw <= 0) continue;
      items.push({ type: 'bead', obj: b, proj: this.project3D(b.tx, b.ty, b.tz, fov, centerY), lp: Math.min(1, raw) });
    }

    for (const st of this.miniStars) {
      const raw = (reveal - st.delay) / 0.28;
      if (raw <= 0) continue;
      items.push({ type: 'miniStar', obj: st, proj: this.project3D(st.tx, st.ty, st.tz, fov, centerY), lp: Math.min(1, raw) });
    }

    for (const b of this.baubles) {
      const raw = (reveal - b.delay) / 0.3;
      if (raw <= 0) continue;
      items.push({ type: 'bauble', obj: b, proj: this.project3D(b.tx, b.ty, b.tz, fov, centerY), lp: Math.min(1, raw) });
    }

    // 5) Base cozy decor: twigs, pinecones, hydrangeas, lanterns, gifts, fire braziers
    for (const sp of this.sprigs) {
      const raw = (reveal - sp.delay) / 0.3;
      if (raw <= 0) continue;
      items.push({ type: 'sprig', obj: sp, proj: this.project3D(sp.tx, sp.ty, sp.tz, fov, centerY), lp: Math.min(1, raw) });
    }

    for (const pc of this.pinecones) {
      const raw = (reveal - pc.delay) / 0.3;
      if (raw <= 0) continue;
      items.push({ type: 'pinecone', obj: pc, proj: this.project3D(pc.tx, pc.ty, pc.tz, fov, centerY), lp: Math.min(1, raw) });
    }

    for (const h of this.hydrangeas) {
      const raw = (reveal - h.delay) / 0.4;
      if (raw <= 0) continue;
      items.push({ type: 'hydrangea', obj: h, proj: this.project3D(h.tx, h.ty, h.tz, fov, centerY), lp: Math.min(1, raw) });
    }

    for (const ln of this.lanterns) {
      items.push({
        type: 'lantern',
        obj: ln,
        proj: this.project3D(ln.x * baseRadius, treeHeight * 0.592, ln.z * baseRadius, fov, centerY),
        lp: 1
      });
    }

    for (let i = 0; i < GIFTS_DEF.length; i++) {
      const gd = GIFTS_DEF[i];
      const raw = (reveal - (0.2 + Math.min(0.45, i * 0.011))) / 0.34;
      if (raw <= 0) continue;
      const wx = gd.x * baseRadius;
      const wz = gd.z * baseRadius;
      items.push({
        type: 'gift',
        obj: gd,
        wx,
        wz,
        proj: this.project3D(wx, treeHeight * 0.594 - gd.yLift * unitScale, wz, fov, centerY),
        lp: Math.min(1, raw)
      });
    }

    items.push({
      type: 'brazier',
      isLeft: true,
      proj: this.project3D(-1.46 * baseRadius, treeHeight * 0.596, 0.36 * baseRadius, fov, centerY),
      lp: 1
    });
    items.push({
      type: 'brazier',
      isLeft: false,
      proj: this.project3D(1.48 * baseRadius, treeHeight * 0.596, 0.3 * baseRadius, fov, centerY),
      lp: 1
    });

    items.sort((a, b) => {
      const za = a.type === 'gift' ? a.proj.z - a.obj.yLift * 0.25 : a.proj.z;
      const zb = b.type === 'gift' ? b.proj.z - b.obj.yLift * 0.25 : b.proj.z;
      return zb - za;
    });

    const floorY = treeHeight * 0.594;
    const projectFn = (x: number, y: number, z: number) => this.project3D(x, y, z, fov, centerY);

    for (const it of items) {
      const { proj, lp } = it;
      const depthLight = Math.max(0, Math.min(1, 0.52 - proj.z / (depthRange * 1.9)));
      const sideLight = Math.max(0, Math.min(1, 0.55 - (proj.x - this.width * 0.5 - this.panX) / (baseRadius * this.zoom * 2.2)));
      const lit = depthLight * 0.72 + sideLight * 0.28;

      if (it.type === 'word') {
        const n = it.obj;
        let sp: HTMLCanvasElement;
        let vecCol = this.pal.foliageLit;
        let alpha = 0.6;

        if (n.layer === 'trunk') {
          sp = this.sprites.trunk[1];
          vecCol = this.pal.trunk[1];
          alpha = 0.45 + depthLight * 0.5;
        } else if (n.layer === 'core') {
          sp = this.sprites.deep[n.variant];
          vecCol = this.pal.foliageDeep;
          alpha = 0.62 + depthLight * 0.26;
        } else if (n.isAccent) {
          if (n.t > 0.76) {
            sp = this.sprites.frost[n.variant];
            vecCol = this.pal.frost[n.variant];
          } else {
            sp = this.sprites.warmLit[n.variant];
            vecCol = mixColor(this.pal.foliageLit, this.pal.lightWarm, 0.44);
          }
          alpha = 0.56 + depthLight * 0.44;
        } else if (n.isTip && lit > 0.64) {
          sp = this.sprites.frost[n.variant];
          vecCol = this.pal.frost[n.variant];
          alpha = 0.6 + depthLight * 0.4;
        } else if (lit > 0.56) {
          sp = this.sprites.lit[n.variant];
          vecCol = this.pal.foliageLit;
          alpha = 0.58 + depthLight * 0.42;
        } else if (lit > 0.3) {
          sp = this.sprites.mid[n.variant];
          vecCol = this.pal.foliageMid;
          alpha = 0.52 + depthLight * 0.42;
        } else {
          sp = this.sprites.shadow[n.variant];
          vecCol = this.pal.foliageShadow;
          alpha = 0.48 + depthLight * 0.38;
        }

        // Golden champagne shimmer while each "Như" word flies in and locks onto the tree!
        if (lp < 0.96) {
          const e = easeOutCubic(lp);
          const flash = Math.sin(lp * Math.PI);
          const flyScale = 0.48 + e * 0.52;
          const shimmerSp = flash > 0.42 && n.layer !== 'core' ? this.sprites.warmLit[n.variant] : sp;
          const synthProj = { ...proj, scale: proj.scale * flyScale };
          this.drawWordCrisp(
            n,
            synthProj,
            it.rot,
            shimmerSp,
            mixColor(vecCol, this.pal.lightWarm, flash * 0.6),
            Math.min(1, (alpha + flash * 0.28) * Math.min(1, lp * 1.6))
          );
        } else {
          this.drawWordCrisp(n, proj, it.rot, sp, vecCol, alpha);
        }
      } else if (it.type === 'light') {
        const l = it.obj;
        const tw = this.reducedMotion ? 0.92 : 0.72 + 0.28 * Math.sin(t * l.speed + l.phase);
        const sz = Math.max(0.6, l.size * proj.scale * tw * lp);
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = (l.isGround ? 0.5 : 0.3 + depthLight * 0.62) * tw * lp;
        ctx.drawImage(this.sprites.bulbWarm, proj.x - sz / 2, proj.y - sz / 2, sz, sz);
        ctx.restore();
      } else if (it.type === 'bead') {
        const r = it.obj.size * proj.scale * lp;
        ctx.save();
        ctx.globalAlpha = (0.36 + depthLight * 0.56) * lp;
        ctx.fillStyle = depthLight > 0.5 ? '#eed29e' : '#a98548';
        ctx.beginPath();
        ctx.arc(proj.x, proj.y, Math.max(1.0, r * 0.52), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (it.type === 'miniStar') {
        const st = it.obj;
        const tw = this.reducedMotion ? 0.9 : 0.68 + 0.32 * Math.sin(t * 2.1 + st.phase);
        const r = st.size * proj.scale * tw * lp;
        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.globalAlpha = (0.38 + depthLight * 0.56) * tw * lp;
        ctx.fillStyle = this.pal.starLit;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const rad = k % 2 === 0 ? r : r * 0.3;
          const a = (k * Math.PI) / 4 - Math.PI / 2;
          if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (it.type === 'bauble') {
        const sz = it.obj.size * proj.scale * lp;
        ctx.save();
        ctx.globalAlpha = (0.62 + depthLight * 0.38) * lp;
        ctx.drawImage(this.sprites.baubles[it.obj.idx], proj.x - sz / 2, proj.y - sz / 2, sz, sz);
        ctx.restore();
      } else if (it.type === 'sprig') {
        this.drawPineSprig(proj, it.obj.ang, it.obj.len, lp);
      } else if (it.type === 'pinecone') {
        const sz = 28 * it.obj.scale * proj.scale * lp;
        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.rotate(it.obj.rot);
        ctx.globalAlpha = (0.72 + depthLight * 0.24) * lp;
        ctx.fillStyle = 'rgba(2,4,8,0.42)';
        ctx.beginPath();
        ctx.ellipse(0, sz * 0.22, sz * 0.38, sz * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(this.sprites.pinecone, -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      } else if (it.type === 'hydrangea') {
        const sz = 114 * it.obj.scale * proj.scale * easeOutCubic(lp);
        ctx.save();
        ctx.translate(proj.x, proj.y);
        ctx.fillStyle = `rgba(2, 5, 10, ${0.48 * lp})`;
        ctx.beginPath();
        ctx.ellipse(0, sz * 0.24, sz * 0.36, sz * 0.11, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = (0.9 + depthLight * 0.1) * lp;
        ctx.drawImage(this.sprites.hydrangeas[it.obj.idx], -sz / 2, -sz / 2, sz, sz);
        ctx.restore();
      } else if (it.type === 'lantern') {
        this.drawLantern3D(proj, it.obj.scale, it.obj.phase, t, reveal);
      } else if (it.type === 'gift') {
        // Compute warm proximity bounce from nearest lantern or fire brazier
        let warmBounce = 0.22;
        for (const lw of lanternWorld) {
          const dist = Math.hypot(it.wx - lw.x, it.wz - lw.z) / baseRadius;
          warmBounce += Math.max(0, 1 - dist * 0.95) * 0.48;
        }
        const dl = Math.hypot(it.wx + 1.46 * baseRadius, it.wz - 0.36 * baseRadius) / baseRadius;
        const dr = Math.hypot(it.wx - 1.48 * baseRadius, it.wz - 0.3 * baseRadius) / baseRadius;
        warmBounce += Math.max(0, 1 - Math.min(dl, dr) * 0.85) * 0.45;

        const revealScale = easeOutCubic(lp);
        const hit = drawRealisticGiftBox3D(
          ctx,
          it.obj,
          it.wx,
          floorY - it.obj.yLift * unitScale + (1 - revealScale) * 8,
          it.wz,
          unitScale * revealScale,
          projectFn,
          it.obj.id === this.hoveredGiftId,
          this.openedGifts.has(it.obj.id),
          Math.min(1, warmBounce),
          t
        );
        this.giftHits.push(hit);
      } else if (it.type === 'brazier') {
        this.drawFireBrazier3D(
          proj,
          it.isLeft ? this.leftSparks : this.rightSparks,
          it.isLeft ? this.leftSmoke : this.rightSmoke,
          t,
          dt,
          reveal,
          it.isLeft ? 0.3 : 2.9
        );
      }
    }

    // Ascending golden assembly shimmer ring tracking the weaving height of the tree
    if (reveal > 0.02 && reveal < 0.94) {
      const waveT = Math.min(1, reveal / 0.86);
      const yWave = (1 - waveT) * treeHeight - treeHeight * 0.5;
      const rWave = firRadiusAt(waveT, baseRadius) * 1.16;
      const ringAlpha = Math.sin(waveT * Math.PI) * 0.85;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + t * 2.8;
        const rp = this.project3D(Math.cos(ang) * rWave, yWave, Math.sin(ang) * rWave, fov, centerY);
        const sz = (12 + 6 * Math.sin(t * 6 + i)) * rp.scale;
        ctx.globalAlpha = ringAlpha * (0.45 + 0.5 * Math.sin(ang + this.rotY));
        ctx.drawImage(this.sprites.bulbWarm, rp.x - sz / 2, rp.y - sz / 2, sz, sz);
      }
      ctx.restore();
    }

    // Celebratory subtle golden shimmer burst when star crown locks onto the finished tree
    if (reveal >= 0.98 && !this.crownBurstDone) {
      this.crownBurstDone = true;
      const topPt = this.project3D(0, -treeHeight * 0.53, 0, fov, centerY);
      for (let i = 0; i < 20; i++) {
        const ang = (Math.PI * 2 * i) / 20 + (Math.random() - 0.5) * 0.18;
        const spd = 44 + Math.random() * 88;
        const isWord = i % 5 === 0;
        this.fireworks.push({
          x: topPt.x,
          y: topPt.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          life: 1,
          decay: 0.72 + Math.random() * 0.25,
          isWord,
          size: isWord ? 0.22 : 9 + Math.random() * 8
        });
      }
    }

    this.drawTopStar(t, fov, centerY, treeHeight, reveal);
  }

  private drawAtmosphereFX(t: number, dt: number) {
    const ctx = this.ctx;

    // Cohesive winter wind gust wave affecting all flakes organically (always softly falling)
    const windGust = Math.sin(t * 0.3) * 20 + Math.sin(t * 0.13 + 1.2) * 11;
    const treeCenterX = this.width * 0.5 + this.panX;
    const treeCenterY = this.height * 0.52 + this.panY;
    const warmZoneR = Math.min(this.width, this.height) * 0.38 * this.zoom;

    for (const f of this.snowFlakes) {
      f.y += f.vy * dt;
      const depthWind = 0.42 + f.depth * 0.88;
      f.x += (f.vx + windGust * depthWind + Math.sin(t * f.driftSpeed + f.phase) * 15) * dt;
      f.rot += f.rotSpeed * dt;
      if (f.y > this.height + 24) {
        f.y = -24;
        f.x = Math.random() * this.width;
      }
      if (f.x < -24) f.x = this.width + 24;
      if (f.x > this.width + 24) f.x = -24;

      const distToWarm = Math.hypot(f.x - treeCenterX, f.y - treeCenterY);
      const nearWarmGlow = distToWarm < warmZoneR && f.kind !== 'powder';

      ctx.save();
      ctx.globalAlpha = f.alpha;

      if (f.kind === 'crystal') {
        const sz = f.r * 4.1;
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.drawImage(this.sprites.snowCrystal[f.variant], -sz / 2, -sz / 2, sz, sz);
        if (nearWarmGlow) {
          ctx.globalAlpha = f.alpha * (1 - distToWarm / warmZoneR) * 0.62;
          ctx.drawImage(this.sprites.snowWarmBokeh, -sz * 0.56, -sz * 0.56, sz * 1.12, sz * 1.12);
        }
      } else if (f.kind === 'bokeh') {
        const sz = f.r * 4.8;
        const img = nearWarmGlow ? this.sprites.snowWarmBokeh : this.sprites.snowSoft;
        ctx.drawImage(img, f.x - sz / 2, f.y - sz / 2, sz, sz);
      } else {
        const sz = f.r * 3.3;
        ctx.drawImage(this.sprites.snowOrb, f.x - sz / 2, f.y - sz / 2, sz, sz);
      }
      ctx.restore();
    }

    for (const p of this.driftingPetals) {
      p.y += p.vy * dt;
      p.x += (p.vx + windGust * 0.45 + Math.sin(t * 0.72 + p.swayPhase) * 18) * dt;
      p.rot += p.rotSpeed * dt;
      if (p.y > this.height + 28) {
        p.y = -28;
        p.x = Math.random() * this.width;
      }
      if (p.x > this.width + 28) p.x = -28;
      if (p.x < -28) p.x = this.width + 28;
      const sz = 40 * p.scale;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.drawImage(this.sprites.petals[p.idx], -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }

    for (let i = this.burstPetals.length - 1; i >= 0; i--) {
      const p = this.burstPetals[i];
      // Gentle terminal velocity & fluttering side-to-side breeze so petals float dreamily
      p.vy = Math.min(78, p.vy + 16 * dt);
      p.vx += (Math.sin(t * 1.9 + p.swayPhase) * 32 + windGust * 0.5 - p.vx * 0.9) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += (p.rotSpeed + Math.cos(t * 1.6 + p.swayPhase) * 0.5) * dt;
      p.life = (p.life ?? 1) - (p.decay ?? 0.08) * dt;
      if ((p.life ?? 0) <= 0 || p.y > this.height + 48) {
        this.burstPetals.splice(i, 1);
        continue;
      }
      const sz = 42 * p.scale;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, (p.life ?? 0) * 1.15) * p.alpha);
      ctx.drawImage(this.sprites.petals[p.idx], -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }

    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const fw = this.fireworks[i];
      fw.x += fw.vx * dt;
      fw.y += fw.vy * dt;
      fw.vy += 42 * dt;
      fw.vx *= 0.982;
      fw.life -= fw.decay * dt;
      if (fw.life <= 0) {
        this.fireworks.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, fw.life);
      if (fw.isWord) {
        const ww = 128 * fw.size;
        const hh = 58 * fw.size;
        ctx.drawImage(this.sprites.goldWord, fw.x - ww / 2, fw.y - hh / 2, ww, hh);
      } else {
        ctx.globalCompositeOperation = 'screen';
        const s = fw.size * fw.life;
        ctx.drawImage(this.sprites.bulbWarm, fw.x - s, fw.y - s, s * 2, s * 2);
      }
      ctx.restore();
    }

    ctx.globalAlpha = 1;
  }

  private drawFilmFinish() {
    const ctx = this.ctx;
    const vig = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      Math.min(this.width, this.height) * 0.34,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.8
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(1, 3, 7, 0.46)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);

    // Cached film grain pattern (no per-frame allocation!)
    if (this.grainPattern) {
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.fillStyle = this.grainPattern;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
  }

  private hitTestGift(x: number, y: number): number {
    // Check frontmost rendered box first
    for (let i = this.giftHits.length - 1; i >= 0; i--) {
      const b = this.giftHits[i];
      if (x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY) {
        return b.id;
      }
    }
    return -1;
  }

  private clampPan() {
    const maxPanX = this.width * 0.42 * Math.max(0, this.zoom - 0.85);
    const maxPanY = this.height * 0.48 * Math.max(0, this.zoom - 0.85);
    this.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, this.targetPanX));
    this.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, this.targetPanY));
  }

  private tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    if (!this.isDragging) {
      this.rotVelocity += (0.095 - this.rotVelocity) * Math.min(1, dt * 1.45);
      this.rotY += this.rotVelocity * dt;
    }

    this.currentTiltX += (this.targetTiltX - this.currentTiltX) * Math.min(1, dt * 3.2);
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 8.5);
    this.panX += (this.targetPanX - this.panX) * Math.min(1, dt * 8.5);
    this.panY += (this.targetPanY - this.panY) * Math.min(1, dt * 8.5);

    const pct = Math.round(this.zoom * 100);
    if (pct !== this.lastReportedZoom) {
      this.lastReportedZoom = pct;
      this.callbacks.onZoomChange(pct);
    }

    const { treeHeight, baseRadius, centerY } = this.treeMetrics();
    const fov = Math.max(640, Math.min(960, this.width * 0.92));
    // Always play the full swirling "Như" build-up animation on initial load & Replay
    const reveal = Math.min(1, Math.max(0, (this.elapsed - this.buildStart) / BUILD_DURATION));

    this.drawSkyAndBackdrop(this.elapsed, fov, centerY, treeHeight, baseRadius, reveal);
    this.drawTreeScene(this.elapsed, dt, reveal);
    this.drawAtmosphereFX(this.elapsed, dt);
    this.drawFilmFinish();

    this.rafId = window.requestAnimationFrame(this.tick);
  };

  private resize = () => {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.clampPan();
    this.initAtmosphere();
    this.generateTree();
  };

  private onPointerDown = (e: PointerEvent) => {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.isDragging = true;
      this.isPanning = e.button === 2 || e.shiftKey;
      this.dragLastX = e.clientX;
      this.dragLastY = e.clientY;
      this.dragTotal = 0;
      this.canvas.style.cursor = 'grabbing';
    }
    this.canvas.setPointerCapture(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent) => {
    const ny = e.clientY / this.height;
    if (!this.isDragging && this.targetZoom <= 1.25) {
      this.targetTiltX = 0.08 + (ny - 0.5) * 0.09;
    }

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Two-finger touch pinch & pan
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const center = { x: (pts[0].x + pts[1].x) * 0.5, y: (pts[0].y + pts[1].y) * 0.5 };
      if (this.lastPinchDist !== null && this.lastPinchCenter !== null) {
        this.setZoom(this.targetZoom * (dist / this.lastPinchDist), center.x, center.y);
        this.targetPanX += center.x - this.lastPinchCenter.x;
        this.targetPanY += center.y - this.lastPinchCenter.y;
        this.clampPan();
      }
      this.lastPinchDist = dist;
      this.lastPinchCenter = center;
      this.isDragging = false;
      return;
    }
    this.lastPinchDist = null;
    this.lastPinchCenter = null;

    if (!this.isDragging) {
      this.hoveredGiftId = this.hitTestGift(e.clientX, e.clientY);
      this.canvas.style.cursor = this.hoveredGiftId !== -1 ? 'pointer' : 'grab';
      return;
    }

    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    this.dragTotal += Math.hypot(dx, dy);

    if (this.isPanning) {
      this.targetPanX += dx;
      this.targetPanY += dy;
      this.clampPan();
    } else {
      this.rotY += dx * 0.0072;
      this.rotVelocity = dx * 0.085;
      // When zoomed in, dragging vertically smoothly pans to inspect star top or base gifts
      if (this.targetZoom > 1.32) {
        this.targetPanY += dy;
        this.clampPan();
      } else {
        this.targetTiltX = Math.max(-0.04, Math.min(0.28, this.targetTiltX + dy * 0.0018));
      }
    }
  };

  private onPointerUp = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
      this.lastPinchCenter = null;
    }

    if (this.isDragging && this.dragTotal < 8) {
      const hitId = this.hitTestGift(e.clientX, e.clientY);
      if (hitId !== -1) {
        this.openGiftById(hitId);
      }
    }

    this.isDragging = false;
    this.isPanning = false;
    this.canvas.style.cursor = this.hoveredGiftId !== -1 ? 'pointer' : 'grab';
  };

  private onPointerCancel = (e: PointerEvent) => {
    this.activePointers.delete(e.pointerId);
    this.lastPinchDist = null;
    this.lastPinchCenter = null;
    this.isDragging = false;
    this.isPanning = false;
  };

  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 0.87;
    this.setZoom(this.targetZoom * factor, e.clientX, e.clientY);
  };

  private onDoubleClick = (e: MouseEvent) => {
    if (this.hitTestGift(e.clientX, e.clientY) !== -1) return;
    if (this.targetZoom > 1.6) {
      this.resetView();
    } else {
      this.setZoom(2.8, e.clientX, e.clientY);
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private setupListeners() {
    window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerup', this.onPointerUp);
    this.canvas.addEventListener('pointercancel', this.onPointerCancel);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('dblclick', this.onDoubleClick);
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  private openGiftById(id: number) {
    const gift = GIFTS_DEF.find((g) => g.id === id);
    if (!gift) return;
    this.openedGifts.add(id);
    this.music.playOpenChime();

    // Subtle warm golden celebration sparkle
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      const spd = 48 + Math.random() * 88;
      this.fireworks.push({
        x: this.width * 0.5,
        y: this.height * 0.68,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 55,
        life: 1,
        decay: 0.72,
        isWord: i % 4 === 0,
        size: i % 4 === 0 ? 0.24 : 10
      });
    }

    this.callbacks.onOpenGift(gift);
  }

  // ==================== PUBLIC CONTROLS ====================
  public setZoom(val: number, pivotX = this.width * 0.5, pivotY = this.height * 0.48) {
    const prevZoom = this.targetZoom;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, val));
    if (Math.abs(nextZoom - prevZoom) < 0.0001) return;

    // Smooth zoom anchored toward cursor / pinch point
    const ratio = nextZoom / prevZoom;
    const dx = pivotX - (this.width * 0.5 + this.targetPanX);
    const dy = pivotY - (this.height * 0.46 + this.targetPanY);
    this.targetPanX -= dx * (ratio - 1);
    this.targetPanY -= dy * (ratio - 1);
    this.targetZoom = nextZoom;

    if (nextZoom <= 1.04) {
      this.targetPanX *= 0.25;
      this.targetPanY *= 0.25;
    }
    this.clampPan();
  }

  public zoomIn() {
    this.setZoom(this.targetZoom * 1.32);
  }

  public zoomOut() {
    this.setZoom(this.targetZoom / 1.32);
  }

  public resetView() {
    this.targetZoom = 1;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.targetTiltX = 0.09;
  }

  public cyclePalette(): ScenePalette {
    this.paletteIndex = (this.paletteIndex + 1) % PALETTES.length;
    this.pal = PALETTES[this.paletteIndex];
    this.sprites = buildSprites(this.pal);
    this.callbacks.onPaletteChange(this.pal);
    this.callbacks.onToast(this.pal.name);
    return this.pal;
  }

  private spawnPetalWave(count: number, ySpread: number) {
    // Keep total active petals capped smoothly for mobile performance
    if (this.burstPetals.length > 260) {
      this.burstPetals.splice(0, this.burstPetals.length - 200);
    }
    for (let i = 0; i < count; i++) {
      this.burstPetals.push({
        x: Math.random() * this.width,
        y: -24 - Math.random() * ySpread,
        vx: -24 + Math.random() * 48,
        vy: 26 + Math.random() * 40,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 1.6,
        swayPhase: Math.random() * Math.PI * 2,
        scale: 0.28 + Math.random() * 0.44,
        idx: Math.floor(Math.random() * this.sprites.petals.length),
        alpha: 0.65 + Math.random() * 0.3,
        life: 1,
        decay: 0.055 + Math.random() * 0.045
      });
    }
  }

  public triggerPetals() {
    // Lush multi-wave cascading shower of hydrangea petals
    this.spawnPetalWave(55, 160);
    const wave2 = window.setTimeout(() => this.spawnPetalWave(38, 220), 420);
    const wave3 = window.setTimeout(() => this.spawnPetalWave(28, 240), 920);
    this.fireworkTimers.push(wave2, wave3);
  }

  public launchFireworks() {
    const bursts = [
      { x: this.width * 0.25, y: this.height * 0.26, delay: 0 },
      { x: this.width * 0.75, y: this.height * 0.24, delay: 230 },
      { x: this.width * 0.5, y: this.height * 0.17, delay: 460 },
      { x: this.width * 0.36, y: this.height * 0.33, delay: 720 },
      { x: this.width * 0.65, y: this.height * 0.31, delay: 940 }
    ];
    for (const b of bursts) {
      const id = window.setTimeout(() => {
        this.music.playSparkle(659.25 + Math.random() * 260);
        for (let i = 0; i < 28; i++) {
          const ang = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.22;
          const spd = 68 + Math.random() * 142;
          const isWord = i % 5 === 0;
          this.fireworks.push({
            x: b.x,
            y: b.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            decay: 0.4 + Math.random() * 0.24,
            isWord,
            size: isWord ? 0.26 + Math.random() * 0.12 : 10 + Math.random() * 12
          });
        }
      }, b.delay);
      this.fireworkTimers.push(id);
    }
  }

  public replay() {
    this.buildStart = this.elapsed;
    this.crownBurstDone = false;
    this.leftSparks = [];
    this.rightSparks = [];
    this.leftSmoke = [];
    this.rightSmoke = [];
    this.rotVelocity = 0.42;
    this.resetView();
    this.generateTree();
  }

  public setMusic(enabled: boolean) {
    this.music.setEnabled(enabled);
  }

  public saveSnapshot() {
    try {
      const out = document.createElement('canvas');
      out.width = this.canvas.width;
      out.height = this.canvas.height;
      const octx = out.getContext('2d');
      if (!octx) return;

      octx.drawImage(this.canvas, 0, 0);
      octx.save();
      octx.textAlign = 'center';
      octx.fillStyle = 'rgba(244, 246, 250, 0.92)';
      octx.shadowColor = 'rgba(0,0,0,0.72)';
      octx.shadowBlur = 14 * this.dpr;
      octx.font = `italic 500 ${28 * this.dpr}px "Cormorant Garamond", Georgia, serif`;
      octx.fillText('Merry Christmas, Quỳnh Như', out.width / 2, out.height - 52 * this.dpr);
      octx.font = `400 ${11 * this.dpr}px "Be Vietnam Pro", system-ui, sans-serif`;
      octx.fillStyle = 'rgba(225, 232, 242, 0.65)';
      octx.fillText('24 · 12 · 2026', out.width / 2, out.height - 28 * this.dpr);
      octx.restore();

      const a = document.createElement('a');
      a.download = 'quynh-nhu-christmas.png';
      a.href = out.toDataURL('image/png');
      a.click();
      this.callbacks.onToast('Đã lưu ảnh PNG');
    } catch {
      this.callbacks.onToast('Không thể lưu ảnh trên trình duyệt này');
    }
  }

  public dispose() {
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.fireworkTimers.forEach((id) => window.clearTimeout(id));
    this.fireworkTimers = [];
    this.music.dispose();

    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('dblclick', this.onDoubleClick);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }
}
