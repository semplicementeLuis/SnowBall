import * as THREE from 'three';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface SceneTextures {
  snow: PbrTextureSet;
  frosting: PbrTextureSet;
  piazzaCobble: PbrTextureSet;
  biscuit: PbrTextureSet;
  gingerbread: PbrTextureSet;
  chocolate: PbrTextureSet;
  bakery: PbrTextureSet;
  shingle: PbrTextureSet;
  cocoaWood: PbrTextureSet;
  glowingWindow: THREE.CanvasTexture;
  pineFoliage: PbrTextureSet;
  giftStarRed: THREE.CanvasTexture;
  giftSnowBlue: THREE.CanvasTexture;
  giftPlaidGreen: THREE.CanvasTexture;
  knittedWool: PbrTextureSet;
  sugarCrystal: {
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
  pedestalOrnate: PbrTextureSet;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context');
  }
  return [canvas, ctx];
}

function toTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  tileable = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 2;
  if (tileable) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Draws a shape wrapped across canvas edges for seamless tiling.
 */
function drawWrapped(
  size: number,
  x: number,
  y: number,
  drawFn: (ox: number, oy: number) => void,
): void {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      drawFn(x + dx * size, y + dy * size);
    }
  }
}

function createSnowSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const [rough, rCtx] = makeCanvas(size);
  const rand = mulberry32(101);

  aCtx.fillStyle = '#f2f7ff';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, size, size);

  // Soft powdery snow drifts
  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 28 + rand() * 56;
    const bright = rand() > 0.45;

    drawWrapped(size, x, y, (ox, oy) => {
      const grad = aCtx.createRadialGradient(ox, oy, 2, ox, oy, r);
      grad.addColorStop(0, bright ? 'rgba(255,255,255,0.45)' : 'rgba(216,232,255,0.35)');
      grad.addColorStop(1, 'rgba(242,247,255,0)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.arc(ox, oy, r, 0, Math.PI * 2);
      aCtx.fill();

      const bGrad = bCtx.createRadialGradient(ox, oy, 2, ox, oy, r);
      bGrad.addColorStop(0, bright ? 'rgba(220,220,220,0.35)' : 'rgba(70,70,70,0.3)');
      bGrad.addColorStop(1, 'rgba(128,128,128,0)');
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(ox, oy, r, 0, Math.PI * 2);
      bCtx.fill();
    });
  }

  // Sparkling ice-crystal micro dots
  for (let i = 0; i < 450; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1.2 + rand() * 2.2;
    aCtx.fillStyle = rand() > 0.35 ? 'rgba(255,255,255,0.85)' : 'rgba(205,228,255,0.55)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    // Lower roughness = glossier icy sparkle
    rCtx.fillStyle = 'rgba(75,75,75,0.85)';
    rCtx.beginPath();
    rCtx.arc(x, y, rad * 1.15, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
    roughnessMap: toTexture(rough, false),
  };
}

function createFrostingSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const rand = mulberry32(202);

  aCtx.fillStyle = '#fffaf0';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);

  // Creamy swirled icing bands
  const waves = 6;
  for (let w = 0; w < waves; w++) {
    const baseY = (w / waves) * size;
    for (let x = 0; x < size; x += 6) {
      const t = (x / size) * Math.PI * 2;
      const y = baseY + Math.sin(t * 2 + w) * 16;
      drawWrapped(size, x, y, (ox, oy) => {
        aCtx.fillStyle = 'rgba(255, 240, 218, 0.42)';
        aCtx.beginPath();
        aCtx.arc(ox, oy, 14, 0, Math.PI * 2);
        aCtx.fill();

        bCtx.fillStyle = 'rgba(215, 215, 215, 0.35)';
        bCtx.beginPath();
        bCtx.arc(ox, oy, 11, 0, Math.PI * 2);
        bCtx.fill();
      });
    }
  }

  // Soft sugar-cream highlights
  for (let i = 0; i < 120; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 6 + rand() * 14;
    aCtx.fillStyle = 'rgba(255,255,255,0.5)';
    aCtx.beginPath();
    aCtx.arc(x, y, r, 0, Math.PI * 2);
    aCtx.fill();
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createPiazzaCobbleSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const rand = mulberry32(303);

  // Snowy mortar crevices
  aCtx.fillStyle = '#d4b795';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#282828';
  bCtx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 6;
  const cellW = size / cols;
  const cellH = size / rows;
  const stonePalette = ['#f2d6b3', '#e8c499', '#e2ba8c', '#edd0ab', '#dfB383'];

  for (let r = 0; r < rows; r++) {
    const rowShift = r % 2 === 1 ? cellW * 0.5 : 0;
    for (let c = 0; c < cols; c++) {
      const cx = (c * cellW + rowShift + (rand() - 0.5) * 6) % size;
      const cy = r * cellH + cellH * 0.5 + (rand() - 0.5) * 4;
      const w = cellW * (0.78 + rand() * 0.1);
      const h = cellH * (0.74 + rand() * 0.1);
      const rad = 16;
      const color = stonePalette[Math.floor(rand() * stonePalette.length)] ?? '#ead0ae';

      drawWrapped(size, cx, cy, (ox, oy) => {
        const x0 = ox - w / 2;
        const y0 = oy - h / 2;

        // Soft warm bevel stone
        aCtx.fillStyle = color;
        aCtx.beginPath();
        aCtx.roundRect(x0, y0, w, h, rad);
        aCtx.fill();

        aCtx.strokeStyle = 'rgba(255, 248, 236, 0.45)';
        aCtx.lineWidth = 3;
        aCtx.beginPath();
        aCtx.roundRect(x0 + 3, y0 + 3, w - 6, h - 6, rad - 2);
        aCtx.stroke();

        // Bump raised stone
        const bGrad = bCtx.createRadialGradient(ox, oy, 4, ox, oy, Math.max(w, h) * 0.6);
        bGrad.addColorStop(0, '#f0f0f0');
        bGrad.addColorStop(0.7, '#c2c2c2');
        bGrad.addColorStop(1, '#585858');
        bCtx.fillStyle = bGrad;
        bCtx.beginPath();
        bCtx.roundRect(x0, y0, w, h, rad);
        bCtx.fill();
      });
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createBiscuitSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const rand = mulberry32(404);

  aCtx.fillStyle = '#e4b783';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  // Toasted golden cookie blotches
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 24 + rand() * 44;
    drawWrapped(size, x, y, (ox, oy) => {
      const grad = aCtx.createRadialGradient(ox, oy, 2, ox, oy, r);
      grad.addColorStop(0, rand() > 0.5 ? 'rgba(204,142,82,0.28)' : 'rgba(247,214,168,0.28)');
      grad.addColorStop(1, 'rgba(228,183,131,0)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.arc(ox, oy, r, 0, Math.PI * 2);
      aCtx.fill();
    });
  }

  // Porous cookie dimples + sugar specks
  for (let i = 0; i < 380; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1.5 + rand() * 3.0;
    const isSugar = rand() > 0.6;
    aCtx.fillStyle = isSugar ? 'rgba(255, 246, 228, 0.72)' : 'rgba(155, 96, 46, 0.35)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = isSugar ? 'rgba(225,225,225,0.65)' : 'rgba(40,40,40,0.65)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad * 1.15, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createGingerbreadSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const rand = mulberry32(505);

  aCtx.fillStyle = '#c47438';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Subtle baked cookie-brick courses
  const rows = 6;
  const cols = 4;
  const bw = size / cols;
  const bh = size / rows;
  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 1 ? bw * 0.5 : 0;
    for (let c = 0; c < cols; c++) {
      const cx = (c * bw + shift) % size;
      const cy = r * bh;
      drawWrapped(size, cx, cy, (ox, oy) => {
        aCtx.fillStyle = (r + c) % 2 === 0 ? '#c8783b' : '#bc6c32';
        aCtx.beginPath();
        aCtx.roundRect(ox + 4, oy + 4, bw - 8, bh - 8, 12);
        aCtx.fill();

        aCtx.strokeStyle = 'rgba(130, 65, 22, 0.42)';
        aCtx.lineWidth = 3;
        aCtx.stroke();

        bCtx.fillStyle = '#b8b8b8';
        bCtx.beginPath();
        bCtx.roundRect(ox + 5, oy + 5, bw - 10, bh - 10, 11);
        bCtx.fill();
      });
    }
  }

  // Piped cream icing horizontal accent trim near top & bottom
  aCtx.strokeStyle = 'rgba(255, 248, 236, 0.72)';
  aCtx.lineWidth = 7;
  aCtx.beginPath();
  for (let x = 0; x <= size; x += 8) {
    const y = 34 + Math.sin((x / size) * Math.PI * 12) * 6;
    if (x === 0) aCtx.moveTo(x, y);
    else aCtx.lineTo(x, y);
  }
  aCtx.stroke();

  // Spice & sugar flecks
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 1.2 + rand() * 2.2;
    aCtx.fillStyle = rand() > 0.35 ? 'rgba(96, 44, 14, 0.35)' : 'rgba(255, 220, 175, 0.45)';
    aCtx.beginPath();
    aCtx.arc(x, y, rad, 0, Math.PI * 2);
    aCtx.fill();

    bCtx.fillStyle = rand() > 0.5 ? 'rgba(65,65,65,0.5)' : 'rgba(210,210,210,0.45)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createChocolateSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);

  // Dark cocoa crevices
  aCtx.fillStyle = '#3b1e10';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);

  const grid = 4;
  const step = size / grid;

  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const x = c * step;
      const y = r * step;

      // Outer beveled chocolate square
      aCtx.fillStyle = '#5c321d';
      aCtx.beginPath();
      aCtx.roundRect(x + 6, y + 6, step - 12, step - 12, 12);
      aCtx.fill();

      // Inner glossy raised tablet face
      aCtx.fillStyle = '#6b3b23';
      aCtx.beginPath();
      aCtx.roundRect(x + 18, y + 18, step - 36, step - 36, 8);
      aCtx.fill();

      // Subtle warm highlight rim on top-left edge
      aCtx.strokeStyle = 'rgba(255, 210, 175, 0.22)';
      aCtx.lineWidth = 3;
      aCtx.beginPath();
      aCtx.roundRect(x + 18, y + 18, step - 36, step - 36, 8);
      aCtx.stroke();

      // Bump bevel
      bCtx.fillStyle = '#9c9c9c';
      bCtx.beginPath();
      bCtx.roundRect(x + 6, y + 6, step - 12, step - 12, 12);
      bCtx.fill();

      bCtx.fillStyle = '#ececec';
      bCtx.beginPath();
      bCtx.roundRect(x + 18, y + 18, step - 36, step - 36, 8);
      bCtx.fill();
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createBakerySet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);

  // Golden honey-wafer walls
  aCtx.fillStyle = '#df9553';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#d4d4d4';
  bCtx.fillRect(0, 0, size, size);

  const grid = 8;
  const step = size / grid;

  for (let r = 0; r < grid; r++) {
    for (let c = 0; c < grid; c++) {
      const x = c * step;
      const y = r * step;

      // Recessed warm waffle pocket
      aCtx.fillStyle = '#b96d30';
      aCtx.beginPath();
      aCtx.roundRect(x + 8, y + 8, step - 16, step - 16, 7);
      aCtx.fill();

      aCtx.fillStyle = '#c87b3c';
      aCtx.beginPath();
      aCtx.roundRect(x + 11, y + 11, step - 22, step - 22, 5);
      aCtx.fill();

      bCtx.fillStyle = '#484848';
      bCtx.beginPath();
      bCtx.roundRect(x + 8, y + 8, step - 16, step - 16, 7);
      bCtx.fill();
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createShingleSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);

  aCtx.fillStyle = '#4a2614';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#454545';
  bCtx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 6;
  const w = size / cols;
  const h = size / rows;

  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 1 ? w * 0.5 : 0;
    for (let c = 0; c < cols; c++) {
      const cx = (c * w + shift) % size;
      const cy = r * h + h * 0.5;
      drawWrapped(size, cx, cy, (ox, oy) => {
        aCtx.fillStyle = (r + c) % 2 === 0 ? '#743d20' : '#65331a';
        aCtx.beginPath();
        aCtx.roundRect(ox - w * 0.46, oy - h * 0.46, w * 0.92, h * 0.92, [4, 4, 24, 24]);
        aCtx.fill();

        aCtx.strokeStyle = 'rgba(255, 224, 190, 0.16)';
        aCtx.lineWidth = 2;
        aCtx.stroke();

        bCtx.fillStyle = '#cfcfcf';
        bCtx.beginPath();
        bCtx.roundRect(ox - w * 0.45, oy - h * 0.45, w * 0.9, h * 0.9, [4, 4, 22, 22]);
        bCtx.fill();
      });
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createCocoaWoodSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const rand = mulberry32(606);

  aCtx.fillStyle = '#6f3e22';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#8c8c8c';
  bCtx.fillRect(0, 0, size, size);

  const planks = 4;
  const plankH = size / planks;
  const tones = ['#7d4627', '#713f22', '#864c2b', '#69391e'];

  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    aCtx.fillStyle = tones[p % tones.length] ?? '#754124';
    aCtx.fillRect(0, y0 + 2, size, plankH - 4);

    // Plank seam
    aCtx.fillStyle = '#3b1d0d';
    aCtx.fillRect(0, y0, size, 4);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(0, y0, size, 5);

    // Painterly wood grain streaks (periodic horizontally so seamless!)
    for (let g = 0; g < 12; g++) {
      const baseY = y0 + 14 + (g / 12) * (plankH - 24);
      const amp = 2 + rand() * 4;
      const phase = rand() * Math.PI * 2;
      aCtx.strokeStyle = g % 2 === 0 ? 'rgba(54, 24, 10, 0.25)' : 'rgba(235, 175, 120, 0.14)';
      aCtx.lineWidth = 2 + rand() * 2.5;
      bCtx.strokeStyle = g % 2 === 0 ? 'rgba(70,70,70,0.35)' : 'rgba(175,175,175,0.3)';
      bCtx.lineWidth = aCtx.lineWidth;

      aCtx.beginPath();
      bCtx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const yy = baseY + Math.sin((x / size) * Math.PI * 2 + phase) * amp;
        if (x === 0) {
          aCtx.moveTo(x, yy);
          bCtx.moveTo(x, yy);
        } else {
          aCtx.lineTo(x, yy);
          bCtx.lineTo(x, yy);
        }
      }
      aCtx.stroke();
      bCtx.stroke();
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createGlowingWindowTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);

  const grad = ctx.createRadialGradient(size * 0.5, size * 0.58, 12, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0, '#fff7cc');
  grad.addColorStop(0.45, '#ffd166');
  grad.addColorStop(0.82, '#f59e0b');
  grad.addColorStop(1, '#c2590a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle cozy draped curtains in upper corners
  ctx.fillStyle = 'rgba(180, 38, 38, 0.42)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(size * 0.34, 0);
  ctx.quadraticCurveTo(size * 0.2, size * 0.38, 0, size * 0.55);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(size * 0.66, 0);
  ctx.quadraticCurveTo(size * 0.8, size * 0.38, size, size * 0.55);
  ctx.closePath();
  ctx.fill();

  // Warm indoor bokeh circles
  ctx.fillStyle = 'rgba(255, 250, 220, 0.45)';
  [
    [82, 165, 16],
    [168, 152, 14],
    [128, 118, 22],
  ].forEach(([cx, cy, r]) => {
    ctx.beginPath();
    ctx.arc(cx ?? 128, cy ?? 128, r ?? 16, 0, Math.PI * 2);
    ctx.fill();
  });

  return toTexture(canvas, true, false);
}

function createPineFoliageSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);
  const rand = mulberry32(707);

  aCtx.fillStyle = '#1d6637';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#505050';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 8;
  const stepX = size / cols;
  const stepY = size / rows;

  for (let r = 0; r < rows; r++) {
    const shift = r % 2 === 1 ? stepX * 0.5 : 0;
    for (let c = 0; c < cols; c++) {
      const cx = (c * stepX + shift) % size;
      const cy = r * stepY + stepY * 0.5;
      const green = (r + c) % 2 === 0 ? '#2b8a4b' : '#247740';

      drawWrapped(size, cx, cy, (ox, oy) => {
        // Stylized fan of pine needles
        aCtx.fillStyle = green;
        aCtx.beginPath();
        aCtx.moveTo(ox, oy - stepY * 0.55);
        aCtx.lineTo(ox + stepX * 0.52, oy + stepY * 0.45);
        aCtx.quadraticCurveTo(ox, oy + stepY * 0.68, ox - stepX * 0.52, oy + stepY * 0.45);
        aCtx.closePath();
        aCtx.fill();

        // Frost-dusted tip
        if (rand() > 0.35) {
          aCtx.fillStyle = 'rgba(232, 246, 255, 0.32)';
          aCtx.beginPath();
          aCtx.arc(ox, oy + stepY * 0.42, stepX * 0.24, 0, Math.PI);
          aCtx.fill();
        }

        bCtx.fillStyle = '#cbcbcb';
        bCtx.beginPath();
        bCtx.moveTo(ox, oy - stepY * 0.5);
        bCtx.lineTo(ox + stepX * 0.48, oy + stepY * 0.42);
        bCtx.lineTo(ox - stepX * 0.48, oy + stepY * 0.42);
        bCtx.closePath();
        bCtx.fill();
      });
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function drawMiniStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function createGiftStarRedTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);

  ctx.fillStyle = '#d62828';
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const cx = x * step + step / 2 + (y % 2 === 1 ? step / 2 : 0);
      const cy = y * step + step / 2;
      drawWrapped(size, cx % size, cy, (ox, oy) => {
        ctx.fillStyle = '#ffd166';
        drawMiniStar(ctx, ox, oy, 14, 6);
        ctx.fillStyle = '#fff5d6';
        ctx.beginPath();
        ctx.arc(ox + 28, oy + 14, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  return toTexture(canvas, true);
}

function createGiftSnowBlueTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);

  ctx.fillStyle = '#1d78b8';
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const cx = x * step + step / 2 + (y % 2 === 1 ? step / 2 : 0);
      const cy = y * step + step / 2;
      drawWrapped(size, cx % size, cy, (ox, oy) => {
        ctx.strokeStyle = '#eaf6ff';
        ctx.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(ox - Math.cos(a) * 14, oy - Math.sin(a) * 14);
          ctx.lineTo(ox + Math.cos(a) * 14, oy + Math.sin(a) * 14);
          ctx.stroke();
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox + 26, oy - 14, 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  return toTexture(canvas, true);
}

function createGiftPlaidGreenTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size);

  ctx.fillStyle = '#1f7a44';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4; i++) {
    const pos = i * 64 + 16;
    ctx.fillStyle = 'rgba(220, 45, 45, 0.45)';
    ctx.fillRect(pos, 0, 20, size);
    ctx.fillRect(0, pos, size, 20);

    ctx.fillStyle = 'rgba(255, 212, 82, 0.72)';
    ctx.fillRect(pos + 24, 0, 5, size);
    ctx.fillRect(0, pos + 24, size, 5);
  }

  return toTexture(canvas, true);
}

export function createKnittedWoolSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);

  // Neutral bright grayscale so material color tints cleanly
  aCtx.fillStyle = '#e6e6e6';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  const cols = 12;
  const rows = 12;
  const w = size / cols;
  const h = size / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = c * w + w * 0.5;
      const cy = r * h + h * 0.5;

      // V-stitch left & right legs
      aCtx.strokeStyle = '#ffffff';
      aCtx.lineWidth = 4;
      bCtx.strokeStyle = '#eaeaea';
      bCtx.lineWidth = 4.5;

      for (const targetCtx of [aCtx, bCtx]) {
        targetCtx.beginPath();
        targetCtx.moveTo(cx - w * 0.34, cy - h * 0.34);
        targetCtx.lineTo(cx - 1, cy + h * 0.32);
        targetCtx.moveTo(cx + w * 0.34, cy - h * 0.34);
        targetCtx.lineTo(cx + 1, cy + h * 0.32);
        targetCtx.stroke();
      }
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

function createSugarCrystalSet(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const [bump, bCtx] = makeCanvas(size);
  const [rough, rCtx] = makeCanvas(size);
  const rand = mulberry32(808);

  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#b0b0b0';
  rCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 950; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const s = 1.5 + rand() * 2.5;
    bCtx.fillStyle = rand() > 0.35 ? '#f2f2f2' : '#404040';
    bCtx.fillRect(x, y, s, s);

    // Sparkling crystalline facets
    rCtx.fillStyle = rand() > 0.4 ? '#353535' : '#969696';
    rCtx.fillRect(x, y, s, s);
  }

  return {
    bumpMap: toTexture(bump, false),
    roughnessMap: toTexture(rough, false),
  };
}

function createPedestalOrnateSet(): PbrTextureSet {
  const size = 256;
  const [albedo, aCtx] = makeCanvas(size);
  const [bump, bCtx] = makeCanvas(size);

  // Rich glossy crimson lacquer
  const grad = aCtx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#c61c22');
  grad.addColorStop(0.5, '#b2161c');
  grad.addColorStop(1, '#991217');
  aCtx.fillStyle = grad;
  aCtx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#7a7a7a';
  bCtx.fillRect(0, 0, size, size);

  // Subtle gold filigree scrolls & stars along the band
  const motifs = 4;
  const step = size / motifs;
  for (let i = 0; i < motifs; i++) {
    const cx = i * step + step * 0.5;
    const cy = size * 0.5;

    for (const target of [
      { ctx: aCtx, stroke: 'rgba(255, 208, 72, 0.72)', fill: 'rgba(255, 224, 110, 0.85)' },
      { ctx: bCtx, stroke: '#e5e5e5', fill: '#f5f5f5' },
    ]) {
      const { ctx } = target;
      ctx.strokeStyle = target.stroke;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx - 32, cy, 24, Math.PI * 0.25, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + 32, cy, 24, Math.PI * 1.15, Math.PI * 2.75);
      ctx.stroke();

      ctx.fillStyle = target.fill;
      drawMiniStar(ctx, cx, cy, 18, 8);
    }
  }

  return {
    map: toTexture(albedo, true),
    bumpMap: toTexture(bump, false),
  };
}

let cachedTextures: SceneTextures | null = null;

function lazy<T>(factory: () => T): () => T {
  let value: T | undefined;
  return () => {
    if (value === undefined) {
      value = factory();
    }
    return value;
  };
}

/**
 * Returns the shared singleton procedural PBR texture library.
 * Each texture set is lazily generated on first access so unused sets consume 0 CPU & 0 VRAM.
 */
export function getSceneTextures(): SceneTextures {
  if (!cachedTextures) {
    const getters: { [K in keyof SceneTextures]: () => SceneTextures[K] } = {
      snow: lazy(createSnowSet),
      frosting: lazy(createFrostingSet),
      piazzaCobble: lazy(createPiazzaCobbleSet),
      biscuit: lazy(createBiscuitSet),
      gingerbread: lazy(createGingerbreadSet),
      chocolate: lazy(createChocolateSet),
      bakery: lazy(createBakerySet),
      shingle: lazy(createShingleSet),
      cocoaWood: lazy(createCocoaWoodSet),
      glowingWindow: lazy(createGlowingWindowTexture),
      pineFoliage: lazy(createPineFoliageSet),
      giftStarRed: lazy(createGiftStarRedTexture),
      giftSnowBlue: lazy(createGiftSnowBlueTexture),
      giftPlaidGreen: lazy(createGiftPlaidGreenTexture),
      knittedWool: lazy(createKnittedWoolSet),
      sugarCrystal: lazy(createSugarCrystalSet),
      pedestalOrnate: lazy(createPedestalOrnateSet),
    };

    const lib = {} as SceneTextures;
    for (const key of Object.keys(getters) as Array<keyof SceneTextures>) {
      Object.defineProperty(lib, key, {
        enumerable: true,
        get: getters[key],
      });
    }
    cachedTextures = lib;
  }
  return cachedTextures;
}

/**
 * Lightweight clone sharing the underlying canvas image with custom repeat tiling.
 */
export function cloneTexture(
  source: THREE.CanvasTexture,
  repeatX: number,
  repeatY: number,
): THREE.CanvasTexture {
  const cloned = source.clone();
  cloned.colorSpace = source.colorSpace;
  cloned.wrapS = THREE.RepeatWrapping;
  cloned.wrapT = THREE.RepeatWrapping;
  cloned.repeat.set(repeatX, repeatY);
  cloned.anisotropy = source.anisotropy;
  cloned.needsUpdate = true;
  return cloned;
}
