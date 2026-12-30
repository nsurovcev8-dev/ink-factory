import * as THREE from 'three';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d') };
}

function toTexture(canvas, { srgb = true, repeatX = 1, repeatY = 1 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

export function createRadialGlowTexture(color = 'rgba(255,255,255,1)', innerStop = 0.0) {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(innerStop, color);
  grad.addColorStop(0.45, color.replace(/[\d.]+\)$/, '0.32)'));
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(canvas, { srgb: true });
}

export function createContactShadowTexture() {
  const { canvas, ctx } = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(5, 7, 12, 0.72)');
  grad.addColorStop(0.55, 'rgba(5, 7, 12, 0.34)');
  grad.addColorStop(1, 'rgba(5, 7, 12, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return toTexture(canvas, { srgb: true });
}

export function createConcreteFloorTextures(colorA = '#2f343d', colorB = '#383e48') {
  const size = 256;
  const rand = mulberry32(42);
  const { canvas, ctx } = makeCanvas(size, size);

  const cells = 2;
  const cell = size / cells;

  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const base = (x + y) % 2 === 0 ? colorA : colorB;
      ctx.fillStyle = base;
      ctx.fillRect(x * cell, y * cell, cell, cell);

      const g = ctx.createLinearGradient(x * cell, y * cell, (x + 1) * cell, (y + 1) * cell);
      g.addColorStop(0, 'rgba(255,255,255,0.04)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.0)');
      g.addColorStop(1, 'rgba(0,0,0,0.07)');
      ctx.fillStyle = g;
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }

  for (let i = 0; i < 180; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rad = 1.5 + rand() * 8;
    const alpha = 0.018 + rand() * 0.025;
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(10,12,18,${alpha})`;
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(12, 15, 22, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
  ctx.beginPath();
  ctx.moveTo(cell, 0);
  ctx.lineTo(cell, size);
  ctx.moveTo(0, cell);
  ctx.lineTo(size, cell);
  ctx.stroke();

  return {
    map: toTexture(canvas, { srgb: true, repeatX: 4, repeatY: 3 }),
  };
}

export function createBrickWallTextures(tint = 'loft') {
  const w = 512;
  const h = 256;
  const rand = mulberry32(tint === 'tokyo' ? 91 : tint === 'tropical' ? 123 : 77);
  const { canvas, ctx } = makeCanvas(w, h);
  const { canvas: bCanvas, ctx: bCtx } = makeCanvas(w, h);

  const mortarColor = tint === 'tokyo' ? '#1c1830' : tint === 'tropical' ? '#36443f' : '#2e2b2b';
  const palette =
    tint === 'tokyo'
      ? ['#3b2f58', '#463768', '#33294d', '#4f3a66', '#2e2542']
      : tint === 'tropical'
        ? ['#756452', '#826e58', '#6a5b4a', '#8c755d', '#635344']
        : ['#7c4a3c', '#8b5443', '#6e4033', '#965d49', '#61392f', '#805042'];

  ctx.fillStyle = mortarColor;
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = 'rgb(70,70,70)';
  bCtx.fillRect(0, 0, w, h);

  const rows = 8;
  const cols = 6;
  const brickH = h / rows;
  const brickW = w / cols;
  const gap = 4;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : brickW * 0.5;
    for (let c = -1; c <= cols; c++) {
      const bx = c * brickW + offset + gap * 0.5;
      const by = r * brickH + gap * 0.5;
      const bw = brickW - gap;
      const bh = brickH - gap;

      const baseHex = palette[Math.floor(rand() * palette.length)];
      ctx.fillStyle = baseHex;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 3);
      ctx.fill();

      // Subtle brick top highlight & bottom shade
      const g = ctx.createLinearGradient(bx, by, bx, by + bh);
      g.addColorStop(0, 'rgba(255,220,200,0.09)');
      g.addColorStop(0.55, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(0,0,0,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(bx, by, bw, bh);

      // Tiny pitted grain
      for (let s = 0; s < 5; s++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.14)' : 'rgba(255,230,210,0.06)';
        ctx.fillRect(bx + rand() * bw, by + rand() * bh, 3 + rand() * 5, 2 + rand() * 3);
      }

      const bVal = Math.floor(180 + rand() * 55);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.beginPath();
      bCtx.roundRect(bx, by, bw, bh, 3);
      bCtx.fill();
    }
  }

  return {
    map: toTexture(canvas, { srgb: true, repeatX: 2.2, repeatY: 1.0 }),
    bumpMap: toTexture(bCanvas, { srgb: false, repeatX: 2.2, repeatY: 1.0 }),
  };
}

export function createNeonSignTexture(cyan = '#38e8ff', pink = '#ff4da6') {
  const { canvas, ctx } = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);

  // Subtle dark mounting glow
  const backGlow = ctx.createRadialGradient(256, 128, 20, 256, 128, 220);
  backGlow.addColorStop(0, 'rgba(56, 232, 255, 0.22)');
  backGlow.addColorStop(0.55, 'rgba(255, 77, 166, 0.14)');
  backGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = backGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Top "INK" in hollow neon tube style (matching photo-1.jpg!)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 118px "Arial Black", Impact, sans-serif';
  ctx.lineJoin = 'round';
  ctx.shadowColor = cyan;
  ctx.shadowBlur = 24;
  ctx.strokeStyle = cyan;
  ctx.lineWidth = 10;
  ctx.strokeText('INK', 256, 86);
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#e0faff';
  ctx.lineWidth = 3.5;
  ctx.strokeText('INK', 256, 86);

  // Bottom "FACTORY" in crisp pink neon
  ctx.font = '800 66px Inter, "Segoe UI", Arial, sans-serif';
  ctx.shadowColor = pink;
  ctx.shadowBlur = 22;
  ctx.fillStyle = pink;
  ctx.fillText('FACTORY', 256, 184);
  ctx.shadowBlur = 6;
  ctx.fillStyle = '#ffe4f2';
  ctx.fillText('FACTORY', 256, 184);

  return toTexture(canvas, { srgb: true });
}

export function createWindowTexture(tint = 'loft') {
  const { canvas, ctx } = makeCanvas(192, 256);
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  if (tint === 'tokyo') {
    g.addColorStop(0, '#2e1d52');
    g.addColorStop(0.55, '#3b2e75');
    g.addColorStop(1, '#1d2b4e');
  } else if (tint === 'tropical') {
    g.addColorStop(0, '#245863');
    g.addColorStop(0.6, '#39807c');
    g.addColorStop(1, '#1c3e45');
  } else {
    g.addColorStop(0, '#2c3d59');
    g.addColorStop(0.55, '#466185');
    g.addColorStop(1, '#26344a');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 192, 256);

  // Subtle diagonal glass reflections
  ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 175);
  ctx.lineTo(192, 42);
  ctx.lineTo(192, 84);
  ctx.lineTo(0, 217);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.moveTo(0, 230);
  ctx.lineTo(192, 96);
  ctx.lineTo(192, 112);
  ctx.lineTo(0, 246);
  ctx.closePath();
  ctx.fill();

  // Dark steel window mullions (2x3 industrial loft grid)
  ctx.strokeStyle = '#181c24';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 182, 246);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(96, 0);
  ctx.lineTo(96, 256);
  ctx.moveTo(0, 85);
  ctx.lineTo(192, 85);
  ctx.moveTo(0, 170);
  ctx.lineTo(192, 170);
  ctx.stroke();

  return toTexture(canvas, { srgb: true });
}

export function createFlashPosterTexture(variant = 0) {
  const { canvas, ctx } = makeCanvas(192, 256);

  // Warm parchment paper
  const g = ctx.createLinearGradient(0, 0, 192, 256);
  g.addColorStop(0, '#f3ead9');
  g.addColorStop(1, '#dfd2bc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 192, 256);

  // Inner thin border
  ctx.strokeStyle = '#2d2620';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 172, 236);

  ctx.save();
  ctx.translate(96, 128);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (variant === 0) {
    // Skull + roses flash sheet
    ctx.fillStyle = '#1f232c';
    ctx.beginPath();
    ctx.arc(0, -18, 42, Math.PI * 0.9, Math.PI * 2.1);
    ctx.lineTo(28, 34);
    ctx.lineTo(-28, 34);
    ctx.closePath();
    ctx.strokeStyle = '#1f232c';
    ctx.lineWidth = 5;
    ctx.fillStyle = '#f8f2e4';
    ctx.fill();
    ctx.stroke();
    // Eye sockets
    ctx.fillStyle = '#1f232c';
    ctx.beginPath();
    ctx.arc(-16, -14, 11, 0, Math.PI * 2);
    ctx.arc(16, -14, 11, 0, Math.PI * 2);
    ctx.fill();
    // Nose + teeth
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(-7, 12);
    ctx.lineTo(7, 12);
    ctx.closePath();
    ctx.fill();
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 9, 20);
      ctx.lineTo(i * 9, 34);
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    // Rose accents
    ctx.fillStyle = '#dc4c64';
    ctx.beginPath();
    ctx.arc(-44, 42, 18, 0, Math.PI * 2);
    ctx.arc(44, 42, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f232c';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.ellipse(-42, 66, 16, 7, 0.5, 0, Math.PI * 2);
    ctx.ellipse(42, 66, 16, 7, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 1) {
    // Dagger & floral flash
    ctx.strokeStyle = '#1f232c';
    ctx.lineWidth = 4;
    ctx.fillStyle = '#cfd8e3';
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(14, -10);
    ctx.lineTo(0, 62);
    ctx.lineTo(-14, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Crossguard
    ctx.fillStyle = '#d4a34a';
    ctx.fillRect(-38, -24, 76, 12);
    ctx.strokeRect(-38, -24, 76, 12);
    // Hilt & pommel
    ctx.fillStyle = '#2d2620';
    ctx.fillRect(-8, -68, 16, 44);
    ctx.beginPath();
    ctx.arc(0, -76, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#d4a34a';
    ctx.fill();
    ctx.stroke();
    // Ribbon
    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-48, 18);
    ctx.quadraticCurveTo(0, 48, 48, 14);
    ctx.stroke();
  } else if (variant === 2) {
    // Blackwork geometric moth / mandala
    ctx.fillStyle = '#1b1f27';
    ctx.strokeStyle = '#1b1f27';
    ctx.lineWidth = 4;
    // Upper wings
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.bezierCurveTo(s * 35, -65, s * 78, -50, s * 64, 4);
      ctx.bezierCurveTo(s * 50, 26, s * 18, 20, 0, 12);
      ctx.closePath();
      ctx.fillStyle = '#1f2937';
      ctx.fill();
      ctx.stroke();
      // Wing eyes
      ctx.fillStyle = '#f3ead9';
      ctx.beginPath();
      ctx.arc(s * 38, -16, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(s * 38, -16, 5, 0, Math.PI * 2);
      ctx.fill();
      // Lower wings
      ctx.fillStyle = '#2d3544';
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.quadraticCurveTo(s * 46, 30, s * 34, 68);
      ctx.quadraticCurveTo(s * 14, 72, 0, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // Body
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, 12, 8, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Crescent moon
    ctx.beginPath();
    ctx.arc(0, -56, 15, 0.25 * Math.PI, 1.75 * Math.PI);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#1b1f27';
    ctx.stroke();
  } else {
    // Traditional eagle / sunburst heart
    ctx.strokeStyle = '#1f232c';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 42, Math.sin(a) * 42);
      ctx.lineTo(Math.cos(a) * 68, Math.sin(a) * 68);
      ctx.strokeStyle = i % 2 === 0 ? '#d97706' : '#1f232c';
      ctx.stroke();
    }
    // Heart
    ctx.fillStyle = '#e11d48';
    ctx.strokeStyle = '#1f232c';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.bezierCurveTo(-60, 4, -56, -54, 0, -24);
    ctx.bezierCurveTo(56, -54, 60, 4, 0, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Highlight
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(-18, -16, 10, 16, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  return toTexture(canvas, { srgb: true });
}

export function createDashedPadTexture(color = '#38bdf8') {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  // Faint radial center pool
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 120);
  grad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  grad.addColorStop(0.75, 'rgba(56, 189, 248, 0.08)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();

  // Glowing dashed circle (like "$500 UNLOCK" in photo-1.jpg)
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.setLineDash([28, 18]);
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return toTexture(canvas, { srgb: true });
}

export function createFaceTexture({
  skin = '#e8be9e',
  eyeColor = '#1e293b',
  beard = false,
  beardColor = '#2a1f18',
  female = false,
  sunglasses = false,
  smile = true,
} = {}) {
  const { canvas, ctx } = makeCanvas(256, 192);
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 256, 192);

  // Subtle cheek warmth
  ctx.fillStyle = female ? 'rgba(244, 114, 182, 0.24)' : 'rgba(220, 110, 90, 0.14)';
  ctx.beginPath();
  ctx.ellipse(76, 112, 22, 13, 0, 0, Math.PI * 2);
  ctx.ellipse(180, 112, 22, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Beard / stubble for iconic tattoo artists
  if (beard) {
    ctx.fillStyle = beardColor;
    ctx.beginPath();
    ctx.moveTo(44, 104);
    ctx.quadraticCurveTo(60, 188, 128, 192);
    ctx.quadraticCurveTo(196, 188, 212, 104);
    ctx.lineTo(192, 116);
    ctx.quadraticCurveTo(170, 134, 128, 132);
    ctx.quadraticCurveTo(86, 134, 64, 116);
    ctx.closePath();
    ctx.fill();
    // Mustache
    ctx.beginPath();
    ctx.ellipse(110, 132, 24, 9, -0.15, 0, Math.PI * 2);
    ctx.ellipse(146, 132, 24, 9, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows
  ctx.strokeStyle = beardColor;
  ctx.lineWidth = female ? 7 : 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(68, 66);
  ctx.quadraticCurveTo(88, 56, 108, 64);
  ctx.moveTo(148, 64);
  ctx.quadraticCurveTo(168, 56, 188, 66);
  ctx.stroke();

  if (sunglasses) {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(56, 70, 62, 34, 10);
    ctx.roundRect(138, 70, 62, 34, 10);
    ctx.fill();
    ctx.fillRect(114, 78, 28, 8);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4;
    ctx.strokeRect(58, 72, 58, 30);
    ctx.strokeRect(140, 72, 58, 30);
    // Glint
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(66, 76, 16, 6);
    ctx.fillRect(148, 76, 16, 6);
  } else {
    // Expressive cartoon eyes with white sclera + specular highlight
    for (const cx of [90, 166]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, 88, 17, female ? 15 : 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(cx, 89, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b0e14';
      ctx.beginPath();
      ctx.arc(cx, 89, 5.5, 0, Math.PI * 2);
      ctx.fill();
      // Catchlights
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 4, 84, 3.8, 0, Math.PI * 2);
      ctx.arc(cx + 4, 93, 1.8, 0, Math.PI * 2);
      ctx.fill();
      if (female) {
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, 88, 17, Math.PI * 1.12, Math.PI * 1.9);
        ctx.stroke();
      }
    }
  }

  // Mouth / confident smile
  if (smile) {
    ctx.strokeStyle = female ? '#be123c' : beard ? '#f8fafc' : '#7c3f34';
    ctx.fillStyle = beard ? '#f8fafc' : '#e11d48';
    ctx.lineWidth = female ? 6 : 5;
    ctx.beginPath();
    ctx.arc(128, 126, beard ? 22 : 20, 0.18 * Math.PI, 0.82 * Math.PI);
    if (beard) {
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.stroke();
    }
  }

  return toTexture(canvas, { srgb: true });
}

export function createTattooSleeveTexture(skin = '#e8be9e', ink = '#1e293b', gold = false) {
  const { canvas, ctx } = makeCanvas(128, 128);
  ctx.fillStyle = skin;
  ctx.fillRect(0, 0, 128, 128);

  const rand = mulberry32(gold ? 999 : 33);
  ctx.strokeStyle = gold ? '#fde047' : ink;
  ctx.lineWidth = gold ? 5 : 4;
  ctx.lineCap = 'round';
  if (gold) {
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 8;
  }

  // Stylized swirls, bands, and tribal marks
  for (let i = 0; i < 6; i++) {
    const y = 14 + i * 19;
    ctx.beginPath();
    ctx.moveTo(4, y);
    ctx.bezierCurveTo(36, y + (rand() - 0.5) * 26, 86, y + (rand() - 0.5) * 26, 124, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(64, 62, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(64, 102);
  ctx.stroke();

  return toTexture(canvas, { srgb: true });
}

export function createRainbowHairTexture() {
  const { canvas, ctx } = makeCanvas(256, 128);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0.0, '#ff4da6');
  g.addColorStop(0.35, '#a855f7');
  g.addColorStop(0.7, '#38bdf8');
  g.addColorStop(1.0, '#22d3ee');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle hair strand lines
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const x = (i / 24) * 256;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.quadraticCurveTo(x + 12, 64, x - 6, 128);
    ctx.stroke();
  }
  return toTexture(canvas, { srgb: true });
}

export function createTabletScreenTexture() {
  const { canvas, ctx } = makeCanvas(128, 96);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 96);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 88);

  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(46, 48, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(46, 22);
  ctx.lineTo(46, 74);
  ctx.moveTo(20, 48);
  ctx.lineTo(72, 48);
  ctx.stroke();

  // Mini color swatches
  ['#38bdf8', '#f43f5e', '#facc15', '#a855f7'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(86, 18 + i * 16, 26, 10);
  });

  return toTexture(canvas, { srgb: true });
}
