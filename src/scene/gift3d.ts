import { GiftDef } from './data';
import { mixColor } from './sprites';

export interface ProjectedPt {
  x: number;
  y: number;
  scale: number;
  z: number;
}

export type ProjectFn = (x: number, y: number, z: number) => ProjectedPt;

export interface GiftHitPoly {
  id: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  depth: number;
}

function faceSignedArea(pts: ProjectedPt[]): number {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area;
}

function rotateLocal(lx: number, ly: number, lz: number, ry: number, cx: number, cy: number, cz: number) {
  const s = Math.sin(ry);
  const c = Math.cos(ry);
  return {
    x: cx + lx * c - lz * s,
    y: cy + ly,
    z: cz + lx * s + lz * c
  };
}

function drawQuad(
  ctx: CanvasRenderingContext2D,
  p0: ProjectedPt,
  p1: ProjectedPt,
  p2: ProjectedPt,
  p3: ProjectedPt,
  fill: string,
  stroke?: string
) {
  ctx.beginPath();
  ctx.moveTo(p0.x, p0.y);
  ctx.lineTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.lineTo(p3.x, p3.y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.65;
    ctx.stroke();
  }
}

export function drawRealisticGiftBox3D(
  ctx: CanvasRenderingContext2D,
  gift: GiftDef,
  wx: number,
  wyBase: number,
  wz: number,
  unitScale: number,
  project: ProjectFn,
  isHovered: boolean,
  isOpened: boolean,
  warmLightStrength: number,
  elapsed: number
): GiftHitPoly {
  const hw = gift.w * 0.5 * unitScale;
  const hd = gift.d * 0.5 * unitScale;
  const h = gift.h * unitScale;
  const ry = gift.rotY;

  const hoverLift = isHovered ? -4.5 * unitScale : 0;
  const yBottom = wyBase + hoverLift;
  const yTop = yBottom - h;

  // Ground contact shadow ellipse projected beneath the box
  const cProj = project(wx, wyBase + 0.5, wz);
  ctx.save();
  ctx.fillStyle = `rgba(2, 4, 8, ${isHovered ? 0.58 : 0.44})`;
  ctx.beginPath();
  ctx.ellipse(
    cProj.x,
    cProj.y + 1.5 * cProj.scale,
    Math.max(hw, hd) * 1.28 * cProj.scale,
    Math.max(hw, hd) * 0.42 * cProj.scale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Warm invitation glow if hovered or featured unopened
  if (isHovered) {
    ctx.globalCompositeOperation = 'screen';
    const rGlow = Math.max(hw, hd) * 2.1 * cProj.scale;
    const g = ctx.createRadialGradient(cProj.x, cProj.y - h * 0.4 * cProj.scale, 2, cProj.x, cProj.y - h * 0.4 * cProj.scale, rGlow);
    g.addColorStop(0, 'rgba(255, 218, 152, 0.34)');
    g.addColorStop(1, 'rgba(255, 218, 152, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cProj.x, cProj.y - h * 0.4 * cProj.scale, rGlow, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // Transform 8 base box corners into world then project
  const localCorners = [
    [-hw, yTop, -hd], // 0: back-left-top
    [hw, yTop, -hd],  // 1: back-right-top
    [hw, yTop, hd],   // 2: front-right-top
    [-hw, yTop, hd],  // 3: front-left-top
    [-hw, yBottom, -hd], // 4: back-left-bot
    [hw, yBottom, -hd],  // 5: back-right-bot
    [hw, yBottom, hd],   // 6: front-right-bot
    [-hw, yBottom, hd]   // 7: front-left-bot
  ];

  const wp = localCorners.map(([lx, ly, lz]) => rotateLocal(lx, ly, lz, ry, wx, 0, wz));
  const sp = wp.map((p) => project(p.x, p.y, p.z));

  const ptAt = (lx: number, ly: number, lz: number) => {
    const w = rotateLocal(lx, ly, lz, ry, wx, 0, wz);
    return project(w.x, w.y, w.z);
  };

  const ribHalf = Math.min(hw, hd) * 0.17;
  const sideFaces: Array<{
    verts: [number, number, number, number];
    normal: [number, number, number];
    ribbon: () => [ProjectedPt, ProjectedPt, ProjectedPt, ProjectedPt];
  }> = [
    // Front (+Z)
    {
      verts: [3, 2, 6, 7],
      normal: [0, 0, 1],
      ribbon: () => [ptAt(-ribHalf, yTop, hd + 0.25), ptAt(ribHalf, yTop, hd + 0.25), ptAt(ribHalf, yBottom, hd + 0.25), ptAt(-ribHalf, yBottom, hd + 0.25)]
    },
    // Back (-Z)
    {
      verts: [1, 0, 4, 5],
      normal: [0, 0, -1],
      ribbon: () => [ptAt(-ribHalf, yTop, -hd - 0.25), ptAt(ribHalf, yTop, -hd - 0.25), ptAt(ribHalf, yBottom, -hd - 0.25), ptAt(-ribHalf, yBottom, -hd - 0.25)]
    },
    // Right (+X)
    {
      verts: [2, 1, 5, 6],
      normal: [1, 0, 0],
      ribbon: () => [ptAt(hw + 0.25, yTop, -ribHalf), ptAt(hw + 0.25, yTop, ribHalf), ptAt(hw + 0.25, yBottom, ribHalf), ptAt(hw + 0.25, yBottom, -ribHalf)]
    },
    // Left (-X)
    {
      verts: [0, 3, 7, 4],
      normal: [-1, 0, 0],
      ribbon: () => [ptAt(-hw - 0.25, yTop, -ribHalf), ptAt(-hw - 0.25, yTop, ribHalf), ptAt(-hw - 0.25, yBottom, ribHalf), ptAt(-hw - 0.25, yBottom, -ribHalf)]
    }
  ];

  const baseColor = gift.wrap.boxFront;
  const darkColor = gift.wrap.boxSide;
  const warmCol = '#ffc578';

  const drawSideList: Array<{ zAvg: number; draw: () => void }> = [];

  for (const face of sideFaces) {
    const [a, b, c, d] = face.verts;
    const pts = [sp[a], sp[b], sp[c], sp[d]];
    // Back-face cull using signed screen area (project3D uses +Z away from camera, so camera-facing faces have negative signed area)
    if (faceSignedArea(pts) >= 0) continue;

    // World-space lighting from warm front-left key light + lantern spill
    const nx = face.normal[0] * Math.cos(ry) - face.normal[2] * Math.sin(ry);
    const nz = face.normal[0] * Math.sin(ry) + face.normal[2] * Math.cos(ry);
    const shade = Math.max(0, Math.min(1, 0.52 - nz * 0.34 - nx * 0.24));
    let faceFill = mixColor(darkColor, baseColor, shade * 0.85 + 0.15);
    if (warmLightStrength > 0.05) {
      faceFill = mixColor(faceFill, warmCol, Math.min(0.28, warmLightStrength * (0.1 + shade * 0.18)));
    }

    const rShade = Math.max(0, Math.min(1, shade * 0.8 + 0.2));
    const ribbonFill = mixColor(gift.wrap.ribbonDark, gift.wrap.ribbon, rShade);
    const ribPts = face.ribbon();
    const zAvg = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;

    drawSideList.push({
      zAvg,
      draw: () => {
        drawQuad(ctx, pts[0], pts[1], pts[2], pts[3], faceFill, 'rgba(0,0,0,0.22)');
        drawQuad(ctx, ribPts[0], ribPts[1], ribPts[2], ribPts[3], ribbonFill);
        // Subtle inner crease shadow under lid lip
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.lineTo(pts[1].x, pts[1].y + Math.max(1.5, h * 0.14 * pts[1].scale));
        ctx.lineTo(pts[0].x, pts[0].y + Math.max(1.5, h * 0.14 * pts[0].scale));
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  drawSideList.sort((a, b) => b.zAvg - a.zAvg);
  for (const s of drawSideList) s.draw();

  // Optional subtle warm light emerging from inside if opened
  if (isOpened) {
    const insideCenter = ptAt(0, yTop - 1, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const ig = ctx.createRadialGradient(
      insideCenter.x,
      insideCenter.y,
      1,
      insideCenter.x,
      insideCenter.y - 6 * insideCenter.scale,
      hw * 1.45 * insideCenter.scale
    );
    ig.addColorStop(0, 'rgba(255, 224, 158, 0.55)');
    ig.addColorStop(1, 'rgba(255, 224, 158, 0)');
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(insideCenter.x, insideCenter.y, hw * 1.45 * insideCenter.scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Overhanging 3D Lid (slightly lifted & tilted when opened)
  const lidPad = 1.07;
  const lhw = hw * lidPad;
  const lhd = hd * lidPad;
  const lidH = Math.max(4.5 * unitScale, h * 0.26);
  const lidLift = isOpened ? lidH * 0.95 : 0;
  const lidTilt = isOpened ? -0.14 : 0;

  const lidPt = (lx: number, lyLocal: number, lz: number) => {
    const ty = lyLocal * Math.cos(lidTilt) - lx * Math.sin(lidTilt);
    const tx = lx * Math.cos(lidTilt) + lyLocal * Math.sin(lidTilt);
    return ptAt(tx, yTop - lidLift + ty, lz);
  };

  const lTop = [
    lidPt(-lhw, -lidH * 0.22, -lhd),
    lidPt(lhw, -lidH * 0.22, -lhd),
    lidPt(lhw, -lidH * 0.22, lhd),
    lidPt(-lhw, -lidH * 0.22, lhd)
  ];
  const lBot = [
    lidPt(-lhw, lidH * 0.78, -lhd),
    lidPt(lhw, lidH * 0.78, -lhd),
    lidPt(lhw, lidH * 0.78, lhd),
    lidPt(-lhw, lidH * 0.78, lhd)
  ];

  // Lid side lips
  const lipFaces: Array<{ idx: [number, number]; normal: [number, number, number]; rib: () => [ProjectedPt, ProjectedPt, ProjectedPt, ProjectedPt] }> = [
    {
      idx: [3, 2],
      normal: [0, 0, 1],
      rib: () => [lidPt(-ribHalf, -lidH * 0.22, lhd + 0.25), lidPt(ribHalf, -lidH * 0.22, lhd + 0.25), lidPt(ribHalf, lidH * 0.78, lhd + 0.25), lidPt(-ribHalf, lidH * 0.78, lhd + 0.25)]
    },
    {
      idx: [1, 0],
      normal: [0, 0, -1],
      rib: () => [lidPt(-ribHalf, -lidH * 0.22, -lhd - 0.25), lidPt(ribHalf, -lidH * 0.22, -lhd - 0.25), lidPt(ribHalf, lidH * 0.78, -lhd - 0.25), lidPt(-ribHalf, lidH * 0.78, -lhd - 0.25)]
    },
    {
      idx: [2, 1],
      normal: [1, 0, 0],
      rib: () => [lidPt(lhw + 0.25, -lidH * 0.22, -ribHalf), lidPt(lhw + 0.25, -lidH * 0.22, ribHalf), lidPt(lhw + 0.25, lidH * 0.78, ribHalf), lidPt(lhw + 0.25, lidH * 0.78, -ribHalf)]
    },
    {
      idx: [0, 3],
      normal: [-1, 0, 0],
      rib: () => [lidPt(-lhw - 0.25, -lidH * 0.22, -ribHalf), lidPt(-lhw - 0.25, -lidH * 0.22, ribHalf), lidPt(-lhw - 0.25, lidH * 0.78, ribHalf), lidPt(-lhw - 0.25, lidH * 0.78, -ribHalf)]
    }
  ];

  const drawLipList: Array<{ zAvg: number; draw: () => void }> = [];
  for (const lf of lipFaces) {
    const [a, b] = lf.idx;
    const pts = [lTop[a], lTop[b], lBot[b], lBot[a]];
    // Match camera-facing winding (negative signed area for +Z away from camera)
    if (faceSignedArea(pts) >= 0) continue;
    const nx = lf.normal[0] * Math.cos(ry) - lf.normal[2] * Math.sin(ry);
    const nz = lf.normal[0] * Math.sin(ry) + lf.normal[2] * Math.cos(ry);
    const shade = Math.max(0, Math.min(1, 0.54 - nz * 0.32 - nx * 0.22));
    const fill = mixColor(darkColor, gift.wrap.boxTop, shade * 0.78 + 0.2);
    const ribFill = mixColor(gift.wrap.ribbonDark, gift.wrap.ribbon, shade * 0.8 + 0.22);
    const rPts = lf.rib();
    const zAvg = (pts[0].z + pts[1].z + pts[2].z + pts[3].z) * 0.25;
    drawLipList.push({
      zAvg,
      draw: () => {
        drawQuad(ctx, pts[0], pts[1], pts[2], pts[3], fill, 'rgba(0,0,0,0.18)');
        drawQuad(ctx, rPts[0], rPts[1], rPts[2], rPts[3], ribFill);
      }
    });
  }
  drawLipList.sort((a, b) => b.zAvg - a.zAvg);
  for (const lp of drawLipList) lp.draw();

  // Lid top surface (warm moonlight + subtle ambient sheen)
  let topCol = gift.wrap.boxTop;
  if (warmLightStrength > 0.05) {
    topCol = mixColor(topCol, '#ffdfb0', Math.min(0.24, warmLightStrength * 0.22));
  }
  const topVisible = faceSignedArea(lTop) <= 0.5;
  if (topVisible) {
    drawQuad(ctx, lTop[0], lTop[1], lTop[2], lTop[3], topCol, 'rgba(255,255,255,0.1)');
  }

  // Top satin cross-ribbons
  const rTopA = [
    lidPt(-ribHalf, -lidH * 0.26, -lhd),
    lidPt(ribHalf, -lidH * 0.26, -lhd),
    lidPt(ribHalf, -lidH * 0.26, lhd),
    lidPt(-ribHalf, -lidH * 0.26, lhd)
  ];
  const rTopB = [
    lidPt(-lhw, -lidH * 0.26, -ribHalf),
    lidPt(lhw, -lidH * 0.26, -ribHalf),
    lidPt(lhw, -lidH * 0.26, ribHalf),
    lidPt(-lhw, -lidH * 0.26, ribHalf)
  ];
  const ribTopCol = mixColor(gift.wrap.ribbon, '#fff7e6', 0.14 + warmLightStrength * 0.14);
  if (topVisible) {
    drawQuad(ctx, rTopA[0], rTopA[1], rTopA[2], rTopA[3], ribTopCol);
    drawQuad(ctx, rTopB[0], rTopB[1], rTopB[2], rTopB[3], ribTopCol);
  }

  // Sculpted 3D double-loop satin bow on lid center
  const bowCenter = lidPt(0, -lidH * 0.55, 0);
  const bScale = Math.max(hw, hd) * 0.42 * bowCenter.scale;
  const bowPulse = gift.featured && !isOpened ? 1 + Math.sin(elapsed * 2.2 + gift.id) * 0.04 : 1;
  const loopAngles = [-0.55, 0.55, -2.4, 2.4];

  for (const ang of loopAngles) {
    ctx.save();
    ctx.translate(bowCenter.x, bowCenter.y);
    ctx.rotate(ang + Math.sin(ry) * 0.25);
    const lGrad = ctx.createRadialGradient(-bScale * 0.15, 0, 1, bScale * 0.45, 0, bScale * 0.72);
    lGrad.addColorStop(0, mixColor(gift.wrap.ribbonDark, gift.wrap.ribbon, 0.55));
    lGrad.addColorStop(0.55, ribTopCol);
    lGrad.addColorStop(1, gift.wrap.ribbonDark);
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.ellipse(bScale * 0.48 * bowPulse, 0, bScale * 0.52 * bowPulse, bScale * 0.25 * bowPulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Central ribbon knot
  ctx.fillStyle = mixColor(ribTopCol, '#fffdf5', 0.24);
  ctx.beginPath();
  ctx.arc(bowCenter.x, bowCenter.y, Math.max(1.8, bScale * 0.22), 0, Math.PI * 2);
  ctx.fill();

  // Delicate kraft gift tag dangling subtly on featured boxes
  if (gift.featured) {
    const tagAnchor = lidPt(lhw * 0.34, -lidH * 0.24, -lhd * 0.28);
    const tagX = tagAnchor.x + 7 * tagAnchor.scale;
    const tagY = tagAnchor.y + 8 * tagAnchor.scale;
    ctx.strokeStyle = 'rgba(222, 198, 152, 0.75)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(tagAnchor.x, tagAnchor.y);
    ctx.lineTo(tagX, tagY);
    ctx.stroke();

    ctx.save();
    ctx.translate(tagX, tagY);
    ctx.rotate(0.28 + Math.sin(elapsed * 1.4 + gift.id) * 0.05);
    const tw = 9 * tagAnchor.scale;
    const th = 5.5 * tagAnchor.scale;
    ctx.fillStyle = gift.wrap.tagPaper;
    ctx.beginPath();
    ctx.roundRect(-tw * 0.2, -th * 0.5, tw, th, 1.2);
    ctx.fill();
    ctx.restore();
  }

  // Hover prompt label rendered lightly above box
  if (isHovered) {
    ctx.save();
    ctx.font = `500 ${Math.max(11, 12 * Math.min(1.15, bowCenter.scale))}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff5e0';
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 10;
    ctx.fillText(isOpened ? 'Xem lại quà' : 'Mở hộp quà', bowCenter.x, bowCenter.y - bScale * 0.85 - 6);
    ctx.restore();
  }

  ctx.restore();

  // Compute screen bounding box for accurate hit-testing
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of [...sp, ...lTop]) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    id: gift.id,
    minX: minX - 4,
    maxX: maxX + 4,
    minY: minY - Math.max(8, bScale * 0.6),
    maxY: maxY + 4,
    depth: cProj.z
  };
}
