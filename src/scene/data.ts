export const TARGET_NAME = 'Như';

export type PaletteId = 'nordic' | 'frosted' | 'classic';

export interface ScenePalette {
  id: PaletteId;
  name: string;
  swatch: string;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  groundTint: string;
  treeSkirtBase: string;
  treeSkirtEdge: string;
  foliageDeep: string;
  foliageShadow: string;
  foliageMid: string;
  foliageLit: string;
  frost: [string, string, string];
  lightCore: string;
  lightWarm: string;
  amberBounce: string;
  baubles: Array<{ base: string; metallic: number }>;
  trunk: [string, string, string];
  starLit: string;
  starShade: string;
  hydrangea: [string[], string[]];
  leaf: [string, string];
  petalColors: string[];
}

export const PALETTES: ScenePalette[] = [
  {
    id: 'nordic',
    name: 'Thông Bắc Âu',
    swatch: 'linear-gradient(135deg, #174434, #e7c692)',
    skyTop: '#03060c',
    skyMid: '#07101b',
    skyHorizon: '#0e1928',
    groundTint: '#142030',
    treeSkirtBase: '#383029',
    treeSkirtEdge: '#665749',
    foliageDeep: '#071f17',
    foliageShadow: '#0d3629',
    foliageMid: '#185944',
    foliageLit: '#2e8669',
    frost: ['#d4e2ee', '#e9f0f7', '#b6cadb'],
    lightCore: '#fffaf0',
    lightWarm: '#ffcf8f',
    amberBounce: '#ffa857',
    baubles: [
      { base: '#8a262c', metallic: 0.72 },
      { base: '#be9857', metallic: 0.9 },
      { base: '#9da9b5', metallic: 0.85 },
      { base: '#214d3c', metallic: 0.68 }
    ],
    trunk: ['#4a3425', '#634632', '#332318'],
    starLit: '#f1d49c',
    starShade: '#8c6936',
    hydrangea: [
      ['#1e468a', '#2f68bf', '#5594e3', '#9ac4f5'],
      ['#3b3582', '#5b52b5', '#877fd6', '#bdb8f0']
    ],
    leaf: ['#0c2e1d', '#1c5436'],
    petalColors: ['#4f8be0', '#7c74d1', '#95bcf2']
  },
  {
    id: 'frosted',
    name: 'Thông Phủ Tuyết',
    swatch: 'linear-gradient(135deg, #3a504c, #e6ebf0)',
    skyTop: '#05080d',
    skyMid: '#0d141d',
    skyHorizon: '#16202d',
    groundTint: '#1d2735',
    treeSkirtBase: '#3c3935',
    treeSkirtEdge: '#6e6962',
    foliageDeep: '#162422',
    foliageShadow: '#263b38',
    foliageMid: '#46615c',
    foliageLit: '#7a9891',
    frost: ['#eef3f7', '#d2dce5', '#f5f2ea'],
    lightCore: '#fffdf7',
    lightWarm: '#ffdba8',
    amberBounce: '#ffb66e',
    baubles: [
      { base: '#bfa782', metallic: 0.88 },
      { base: '#cbd4dd', metallic: 0.9 },
      { base: '#768c96', metallic: 0.78 },
      { base: '#5c4b42', metallic: 0.62 }
    ],
    trunk: ['#4d3c31', '#695445', '#362a22'],
    starLit: '#f0dfbe',
    starShade: '#96794c',
    hydrangea: [
      ['#2c5b8f', '#4b86c2', '#82b4e3', '#cde4fa'],
      ['#5d4a7a', '#876da8', '#b79ed4', '#e3d6f2']
    ],
    leaf: ['#14332a', '#26594a'],
    petalColors: ['#689fd6', '#9f82c4', '#b9d8f5']
  },
  {
    id: 'classic',
    name: 'Giáng Sinh Cổ Điển',
    swatch: 'linear-gradient(135deg, #103a2a, #94262e)',
    skyTop: '#04060b',
    skyMid: '#0b0f18',
    skyHorizon: '#17151f',
    groundTint: '#1b1a22',
    treeSkirtBase: '#3d2824',
    treeSkirtEdge: '#734f44',
    foliageDeep: '#071d14',
    foliageShadow: '#0f3626',
    foliageMid: '#1a563e',
    foliageLit: '#2f7e5e',
    frost: ['#d5dee6', '#eae0cd', '#bec9d4'],
    lightCore: '#fff8ea',
    lightWarm: '#ffc578',
    amberBounce: '#ff9b42',
    baubles: [
      { base: '#961e26', metallic: 0.76 },
      { base: '#c99c4d', metallic: 0.92 },
      { base: '#7d2028', metallic: 0.66 },
      { base: '#a89f91', metallic: 0.84 }
    ],
    trunk: ['#4d3524', '#694a33', '#332217'],
    starLit: '#f4d08c',
    starShade: '#8f6224',
    hydrangea: [
      ['#7a223b', '#ad3658', '#d96c8a', '#f7b2c4'],
      ['#2d4e85', '#4c77bd', '#7fa6e0', '#bfd6f7']
    ],
    leaf: ['#0d2b1c', '#1c4d34'],
    petalColors: ['#cc5a79', '#6b94d1', '#f0a3b8']
  }
];

export type GiftKey = 'xeom' | 'dongvien' | 'ngogia';

export interface GiftTemplate {
  key: GiftKey;
  eyebrow: string;
  title: string;
  paragraphs: string[];
  highlight?: string;
  ticket?: {
    label: string;
    code: string;
    note: string;
  };
  action?: {
    label: string;
    type: 'fireworks';
  };
}

export const SURPRISE_TEMPLATES: Record<GiftKey, GiftTemplate> = {
  xeom: {
    key: 'xeom',
    eyebrow: 'Quà đặc biệt · Xe ôm',
    title: 'Vé “Xe ôm” miễn phí',
    paragraphs: [
      'Tặng Như 1 vé được chở đi miễn phí — đi ăn, đi cà phê, dạo phố, đi học hay những hôm lười tự chạy xe.',
      'Tài xế nhiệt tình, chạy êm, không phụ thu giờ cao điểm hay trời lạnh đêm Noel. Lúc nào cần cứ nhắn nhé!'
    ],
    highlight: '1 vé được chở đi miễn phí',
    ticket: {
      label: 'Vé xe ôm miễn phí',
      code: 'NHU-XE-OM',
      note: 'Hiệu lực dài hạn · Không giới hạn quãng đường gần'
    }
  },
  dongvien: {
    key: 'dongvien',
    eyebrow: 'Lời nhắn cuối năm',
    title: 'Một năm qua vất vả rồi',
    paragraphs: [
      'Biết năm nay có những lúc rất mệt, có chuyện không như ý và có ngày chỉ muốn bỏ qua tất cả… Nhưng Như đã cố gắng rất giỏi rồi.',
      'Giáng sinh này cho phép bản thân nghỉ ngơi một chút nhé. Những gì đã qua thì nhẹ lòng cho qua, sang năm mới mong Như luôn khỏe, bớt áp lực và gặp thật nhiều chuyện dễ thương.'
    ],
    highlight: 'Như đã cố gắng rất giỏi rồi',
    action: {
      label: 'Thả pháo hoa cổ vũ',
      type: 'fireworks'
    }
  },
  ngogia: {
    key: 'ngogia',
    eyebrow: 'Quà đặc biệt · Đồ uống',
    title: '1 ly Ngô Gia bao trọn gói',
    paragraphs: [
      'Tặng ngay 1 ly Hồng Trà Ngô Gia (hoặc bất kỳ món nào Như thích trong menu), size lớn, topping tùy chọn.',
      'Cứ chụp màn hình mã này gửi mình lúc nào thèm nhé, giao tận nơi hoặc chở đi uống luôn!'
    ],
    highlight: '1 ly Hồng Trà Ngô Gia',
    ticket: {
      label: 'Voucher Ngô Gia',
      code: 'NHU-NGO-GIA',
      note: 'Size lớn · Topping tùy chọn'
    }
  }
};

export interface WrapStyle {
  boxFront: string;
  boxSide: string;
  boxTop: string;
  ribbon: string;
  ribbonDark: string;
  tagPaper: string;
}

const WRAP_STYLES: WrapStyle[] = [
  // Deep velvet burgundy & champagne satin
  { boxFront: '#6e2128', boxSide: '#4a1419', boxTop: '#872b33', ribbon: '#dec087', ribbonDark: '#9e8048', tagPaper: '#e8dcc4' },
  // Dark Nordic pine & warm gold
  { boxFront: '#163b2f', boxSide: '#0d261e', boxTop: '#205242', ribbon: '#e5cc9b', ribbonDark: '#a68b58', tagPaper: '#efe4cf' },
  // Raw natural kraft paper & deep crimson silk
  { boxFront: '#8c6b4e', boxSide: '#634832', boxTop: '#a68262', ribbon: '#7c222a', ribbonDark: '#52141a', tagPaper: '#f2e8d5' },
  // Midnight slate navy & brushed silver
  { boxFront: '#1c2c45', boxSide: '#111c2e', boxTop: '#273c5c', ribbon: '#cfd8e3', ribbonDark: '#8795a8', tagPaper: '#ebe5d8' },
  // Warm oatmeal linen & burgundy ribbon
  { boxFront: '#bfb29e', boxSide: '#8e8270', boxTop: '#d4c9b8', ribbon: '#7a252d', ribbonDark: '#4f151a', tagPaper: '#f5eee2' },
  // Deep plum velvet & antique brass
  { boxFront: '#542a3a', boxSide: '#381a25', boxTop: '#6b374b', ribbon: '#e3c793', ribbonDark: '#9e824d', tagPaper: '#ede2ce' },
  // Warm espresso brown & cream silk
  { boxFront: '#523426', boxSide: '#362016', boxTop: '#6b4533', ribbon: '#e6d8be', ribbonDark: '#a6967a', tagPaper: '#f2eadb' },
  // Muted bronze gold & dark forest ribbon
  { boxFront: '#997d4d', boxSide: '#6e5833', boxTop: '#b39562', ribbon: '#193d31', ribbonDark: '#0e261e', tagPaper: '#f0e7d5' }
];

export interface GiftDef {
  id: number;
  // Normalized radius coordinates around baseRadius
  x: number;
  z: number;
  // Physical 3D dimensions (relative to tree base units)
  w: number;
  h: number;
  d: number;
  rotY: number;
  yLift: number; // optional stacking height
  featured: boolean;
  key: GiftKey;
  wrap: WrapStyle;
  template: GiftTemplate;
}

function seededRand(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildGiftsDef(): GiftDef[] {
  const rand = seededRand(20261224);
  const gifts: GiftDef[] = [];

  // 3 slightly larger signature gift boxes nestled prominently in front (-Z faces camera on load)
  const featured: Array<{
    x: number;
    z: number;
    w: number;
    h: number;
    d: number;
    rotY: number;
    key: GiftKey;
    wrapIdx: number;
  }> = [
    { x: -0.36, z: -0.72, w: 42, h: 32, d: 36, rotY: 0.28, key: 'xeom', wrapIdx: 0 },
    { x: 0.05, z: -0.84, w: 46, h: 30, d: 38, rotY: -0.14, key: 'dongvien', wrapIdx: 1 },
    { x: 0.44, z: -0.68, w: 38, h: 36, d: 36, rotY: -0.38, key: 'ngogia', wrapIdx: 4 }
  ];

  featured.forEach((f, idx) => {
    gifts.push({
      id: idx,
      x: f.x,
      z: f.z,
      w: f.w,
      h: f.h,
      d: f.d,
      rotY: f.rotY,
      yLift: 0,
      featured: true,
      key: f.key,
      wrap: WRAP_STYLES[f.wrapIdx],
      template: SURPRISE_TEMPLATES[f.key]
    });
  });

  // 39 additional lushly scattered ground-level 3D parcels encircling the entire tree base
  const keys: GiftKey[] = ['xeom', 'dongvien', 'ngogia'];
  let id = featured.length;
  let attempts = 0;

  while (gifts.length < 44 && attempts < 2400) {
    attempts++;
    const ring = gifts.length < 14 && attempts < 450 ? 0 : gifts.length < 28 && attempts < 1100 ? 1 : 2;
    const ang = rand() * Math.PI * 2;
    const rad =
      ring === 0
        ? 0.26 + rand() * 0.3
        : ring === 1
          ? 0.54 + rand() * 0.36
          : 0.84 + rand() * 0.52;

    const stretch = 1.0 + Math.cos(ang * 2) * 0.08;
    const x = Math.cos(ang) * rad * stretch;
    const z = Math.sin(ang) * rad * 0.94;

    // Avoid trunk center and keep clear of both stone-ringed campfires
    if (Math.hypot(x, z) < 0.22) continue;
    if (Math.hypot(x + 1.46, z - 0.36) < 0.34) continue;
    if (Math.hypot(x - 1.48, z - 0.3) < 0.34) continue;

    // Soft collision spacing so parcels sit tightly clustered without clipping heavily
    let overlaps = false;
    const w = 20 + rand() * 19;
    const d = 18 + rand() * 17;
    const h = 14 + rand() * 22;
    const approxR = Math.max(w, d) / 225;

    for (let i = 0; i < gifts.length; i++) {
      const other = gifts[i];
      const otherR = Math.max(other.w, other.d) / 225;
      if (Math.hypot(x - other.x, z - other.z) < (approxR + otherR) * 0.78) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;

    const key = keys[(id + Math.floor(rand() * 2)) % keys.length];
    const wrap = WRAP_STYLES[Math.floor(rand() * WRAP_STYLES.length)];

    gifts.push({
      id: id++,
      x,
      z,
      w,
      h,
      d,
      rotY: rand() * Math.PI * 2,
      yLift: 0,
      featured: false,
      key,
      wrap,
      template: SURPRISE_TEMPLATES[key]
    });
  }

  // Up to 16 charming smaller stacked parcels perched naturally on top of sturdy wider base boxes
  const baseCandidates = gifts
    .filter((g) => !g.featured && g.w >= 24 && g.d >= 22 && g.h <= 28)
    .sort(() => rand() - 0.5);
  const stackCount = Math.min(16, baseCandidates.length);
  for (let s = 0; s < stackCount; s++) {
    const base = baseCandidates[s];
    const w = base.w * (0.58 + rand() * 0.16);
    const d = base.d * (0.58 + rand() * 0.16);
    const h = 12 + rand() * 12;
    const key = keys[(id + s) % keys.length];
    // Pick a contrasting wrap style so stacked pairs pop beautifully
    const wrap = WRAP_STYLES[(Math.floor(rand() * (WRAP_STYLES.length - 1)) + 1) % WRAP_STYLES.length];

    gifts.push({
      id: id++,
      x: base.x + (rand() - 0.5) * 0.025,
      z: base.z + (rand() - 0.5) * 0.025,
      w,
      h,
      d,
      rotY: base.rotY + (rand() - 0.5) * 0.75 + 0.25,
      yLift: base.h + 1,
      featured: false,
      key,
      wrap,
      template: SURPRISE_TEMPLATES[key]
    });
  }

  return gifts;
}

export const GIFTS_DEF: GiftDef[] = buildGiftsDef();
