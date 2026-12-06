import * as THREE from 'three';

export const PALETTE = {
  skyNight: '#0b1c48',
  fogNight: '#0c1e4a',
  snow: '#f4f8ff',
  snowShadow: '#dceaff',
  biscuitPath: '#e8c39e',
  biscuitPathDark: '#d8ab7e',
  piazzaStone: '#ebd0b0',
  piazzaRim: '#cfa476',
  gingerbread: '#c47438',
  chocolateCottage: '#5e341e',
  darkCocoa: '#3c2012',
  icing: '#fffaf2',
  cherryRed: '#e53935',
  baseCrimson: '#b71c1c',
  gold: '#ffca3a',
  pineGreen: '#2e8b4e',
  pineDark: '#1f6a3b',
  windowAmber: '#ffd166',
  windowEmissive: '#ffaa2b',
  glassBlue: '#cceaff',
  gumdrops: ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#9b5de5'] as const,
  giftWraps: ['#e53935', '#1982c4', '#9b5de5', '#2e8b4e', '#ff8c42'] as const,
  stringLights: ['#ffd166', '#ff595e', '#52b788', '#64dfdf'] as const,
} as const;

/**
 * Diagonal red/white peppermint candy-cane stripe texture.
 */
export function createCandyStripeTexture(repeatX = 1, repeatY = 3): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = PALETTE.icing;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = PALETTE.cherryRed;
    const stripeWidth = 42;
    for (let offset = -size; offset < size * 2; offset += stripeWidth * 2) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + stripeWidth, 0);
      ctx.lineTo(offset + stripeWidth - size, size);
      ctx.lineTo(offset - size, size);
      ctx.closePath();
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Classic red-and-white peppermint pinwheel swirl medallion texture.
 */
export function createPeppermintSwirlTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2;

    ctx.fillStyle = PALETTE.icing;
    ctx.fillRect(0, 0, size, size);

    const wedges = 12;
    for (let i = 0; i < wedges; i++) {
      if (i % 2 === 0) {
        ctx.fillStyle = PALETTE.cherryRed;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        const a0 = (i / wedges) * Math.PI * 2;
        const a1 = ((i + 1) / wedges) * Math.PI * 2;
        ctx.arc(cx, cy, radius, a0, a1);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = PALETTE.icing;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.22, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d32f2f';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}



/**
 * Crisp 256x256 golden Bitcoin coin medallion texture.
 */
export function createBitcoinCoinTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const grad = ctx.createRadialGradient(cx - 24, cy - 28, 12, cx, cy, size / 2);
    grad.addColorStop(0, '#fff3b0');
    grad.addColorStop(0.45, '#ffca3a');
    grad.addColorStop(1, '#d98a12');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    ctx.fill();

    // Inner milled ring
    ctx.strokeStyle = '#9c5a00';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.39, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fff8d6';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.42, 0, Math.PI * 2);
    ctx.stroke();

    // Bold Bitcoin glyph
    ctx.fillStyle = '#733d00';
    ctx.font = '900 132px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('₿', cx, cy + 7);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}



/**
 * 512x512 transparent ornate golden snowflake/compass mosaic for the Central Piazza floor.
 */
export function createPiazzaMosaicTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;

    // Outer double ring
    ctx.strokeStyle = '#d9a426';
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ffe07d';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 224, 0, Math.PI * 2);
    ctx.stroke();

    // 8 radial compass spokes
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);

      ctx.fillStyle = i % 2 === 0 ? '#e6b22e' : '#f2c94c';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(214, -7);
      ctx.lineTo(214, 7);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();

      // Small diamond tip near outer ring
      ctx.fillStyle = '#fff0a6';
      ctx.beginPath();
      ctx.moveTo(158, 0);
      ctx.lineTo(176, -12);
      ctx.lineTo(194, 0);
      ctx.lineTo(176, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Central star medallion
    ctx.fillStyle = '#d9a426';
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffcf48';
    ctx.beginPath();
    ctx.arc(cx, cy, 60, 0, Math.PI * 2);
    ctx.fill();

    // Inner 8-point snowflake star
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 44 : 18;
      const a = (i / 16) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}



/**
 * Soft circular radial-gradient sprite texture for fluffy falling snow.
 */
export function createSnowflakeTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.55, 'rgba(244, 248, 255, 0.85)');
    grad.addColorStop(1, 'rgba(244, 248, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 1024x1024 stylized cartoon gingerbread & snow-cobble radial piazza floor texture
 * with candy-cane outer rim and ornate golden snowflake centerpiece.
 */
export function createGingerbreadPiazzaTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Frosty snow/icing mortar base
    ctx.fillStyle = '#eef5ff';
    ctx.fillRect(0, 0, size, size);

    // Outer candy-cane & icing curb ring
    const outerR = 496;
    const stripeCount = 48;
    for (let i = 0; i < stripeCount; i++) {
      const a0 = (i / stripeCount) * Math.PI * 2;
      const a1 = ((i + 1) / stripeCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, outerR, a0, a1);
      ctx.arc(cx, cy, outerR - 30, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? '#e63946' : '#fff8ee';
      ctx.fill();
    }

    // Warm icing inner border ring
    ctx.strokeStyle = '#fff8ee';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR - 32, 0, Math.PI * 2);
    ctx.stroke();

    // Concentric rings of warm cartoon gingerbread/honey cookie cobblestones
    const rings = [
      { rIn: 392, rOut: 458, count: 32, colors: ['#d88a45', '#c97834', '#e09a56'] },
      { rIn: 320, rOut: 382, count: 26, colors: ['#c97834', '#df9652', '#b86828'] },
      { rIn: 248, rOut: 310, count: 20, colors: ['#e09a56', '#cc7b36', '#d88a45'] },
      { rIn: 178, rOut: 238, count: 14, colors: ['#c97834', '#e09a56', '#bf6e2c'] },
    ];

    for (const ring of rings) {
      const gap = 0.032;
      for (let i = 0; i < ring.count; i++) {
        const step = (Math.PI * 2) / ring.count;
        const a0 = i * step + gap;
        const a1 = (i + 1) * step - gap;
        ctx.beginPath();
        ctx.arc(cx, cy, ring.rOut, a0, a1);
        ctx.arc(cx, cy, ring.rIn, a1, a0, true);
        ctx.closePath();
        ctx.fillStyle = ring.colors[i % ring.colors.length]!;
        ctx.fill();
        // Toasted caramel inner outline
        ctx.strokeStyle = '#994e1c';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Subtle sugar highlight dot on each cobble
        const midA = (a0 + a1) * 0.5;
        const midR = (ring.rIn + ring.rOut) * 0.5;
        ctx.fillStyle = 'rgba(255, 248, 232, 0.35)';
        ctx.beginPath();
        ctx.arc(cx + Math.cos(midA) * midR, cy + Math.sin(midA) * midR, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Central gingerbread medallion disc
    ctx.fillStyle = '#b96526';
    ctx.beginPath();
    ctx.arc(cx, cy, 170, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff8ee';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Golden compass & snowflake star inside medallion
    ctx.strokeStyle = '#ffca3a';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, 146, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? '#ffca3a' : '#ffe68a';
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(136, 0);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Center golden circle + crisp snow star
    ctx.fillStyle = '#e59a1a';
    ctx.beginPath();
    ctx.arc(cx, cy, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 40 : 16;
      const a = (i / 16) * Math.PI * 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * 256x256 baked gingerbread stepping-stone cookie with royal icing scalloped border.
 */
export function createCookieSteppingStoneTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;

    // Warm toasted gingerbread base
    const grad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 128);
    grad.addColorStop(0, '#e59a50');
    grad.addColorStop(0.72, '#cf7d34');
    grad.addColorStop(1, '#9e521b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Royal icing scalloped edge ring
    ctx.strokeStyle = '#fff8f0';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.stroke();

    // Cute piped icing dots around inner ring
    ctx.fillStyle = '#fff8f0';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 86, cy + Math.sin(a) * 86, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center piped snowflake cross
    ctx.strokeStyle = 'rgba(255, 248, 240, 0.85)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * 34, cy - Math.sin(a) * 34);
      ctx.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 34);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
