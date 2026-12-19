import * as THREE from 'three';

const keycapTextureCache = new Map<string, THREE.CanvasTexture>();

export function getKeycapTexture(
  label: string,
  baseHex: string,
  accentHex: string,
  maxAnisotropy: number,
  kind: 'normal' | 'boost' | 'bounce' | 'checkpoint' | 'ghost' | 'finish' = 'normal',
  aspectRatio = 1,
): THREE.CanvasTexture {
  const aspectKey = aspectRatio.toFixed(2);
  const cacheKey = `${label}|${baseHex}|${accentHex}|${kind}|${aspectKey}`;
  const cached = keycapTextureCache.get(cacheKey);
  if (cached) return cached;

  const width = Math.min(512, Math.round(256 * Math.max(1, Math.min(2.2, aspectRatio))));
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, baseHex);
  grad.addColorStop(1, '#090d16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Outer sculpted bevel lip
  ctx.fillStyle = baseHex;
  ctx.beginPath();
  ctx.roundRect(10, 10, width - 20, height - 20, 26);
  ctx.fill();

  // Tactile concave PBT keycap dish shading
  const dishGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.44,
    18,
    width * 0.5,
    height * 0.5,
    width * 0.6,
  );
  dishGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
  dishGrad.addColorStop(0.55, 'rgba(255,255,255,0.03)');
  dishGrad.addColorStop(1, 'rgba(0,0,0,0.26)');
  ctx.fillStyle = dishGrad;
  ctx.beginPath();
  ctx.roundRect(18, 18, width - 36, height - 36, 22);
  ctx.fill();

  // Top highlight rim
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(16, 16, width - 32, height - 32, 22);
  ctx.stroke();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(22, 22, width - 44, height - 44, 18);
  ctx.stroke();

  if (kind === 'boost') {
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 72px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('>>>', width / 2, height * 0.45);
    ctx.font = '800 28px Outfit, system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('TURBO', width / 2, height * 0.72);
  } else if (kind === 'bounce') {
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SPACE', width / 2, height * 0.43);
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '800 28px Outfit, system-ui, sans-serif';
    ctx.fillText('▲ BOUNCE', width / 2, height * 0.67);
  } else if (kind === 'checkpoint') {
    ctx.fillStyle = '#ecfeff';
    ctx.font = '900 40px Outfit, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, width / 2, height * 0.42);
    ctx.fillStyle = '#86efac';
    ctx.font = '800 26px Outfit, system-ui, sans-serif';
    ctx.fillText('CHECKPOINT', width / 2, height * 0.67);
  } else if (kind === 'finish') {
    const sq = 32;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < Math.ceil(width / sq); x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#090d16';
        ctx.fillRect(x * sq, y * sq, sq, sq);
      }
    }
    ctx.fillStyle = label.includes('WIN') ? 'rgba(217, 119, 6, 0.94)' : 'rgba(16, 185, 129, 0.94)';
    ctx.beginPath();
    ctx.roundRect(22, 74, width - 44, 108, 16);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    const fSize = label.length > 9 ? 34 : 42;
    ctx.font = `900 ${fSize}px Outfit, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label || 'FINISH!', width / 2, height / 2);
  } else {
    const len = label.length;
    let fontSize = 92;
    if (len === 2) fontSize = 70;
    else if (len === 3) fontSize = 56;
    else if (len === 4) fontSize = 44;
    else if (len >= 5) fontSize = 36;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.font = `900 ${fontSize}px Outfit, system-ui, sans-serif`;
    ctx.fillText(label, width / 2 + 2, height / 2 + 4);

    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, width / 2, height / 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  keycapTextureCache.set(cacheKey, tex);
  return tex;
}

export function createFinishBannerTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);

  const sq = 20;
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111827';
      ctx.fillRect(x * sq, y * sq, sq, sq);
      ctx.fillRect(512 - (x + 1) * sq, y * sq, sq, sq);
    }
  }

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 8;
  ctx.strokeRect(86, 10, 340, 140);

  ctx.fillStyle = '#fef08a';
  ctx.font = '900 72px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', 256, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createBaseplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 512, 512);

  const cell = 64;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += cell) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const cx = x * cell + cell / 2;
      const cy = y * cell + cell / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.arc(cx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 12);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.55)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createChocolateWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#4a2511';
  ctx.fillRect(0, 0, 512, 512);

  // Chocolate bar squares with glossy caramel bevels
  const cols = 4;
  const rows = 4;
  const w = 512 / cols;
  const h = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * w + 8;
      const y = r * h + 8;
      const bw = w - 16;
      const bh = h - 16;

      ctx.fillStyle = '#2d1408';
      ctx.fillRect(x, y, bw, bh);

      const grad = ctx.createLinearGradient(x, y, x + bw, y + bh);
      grad.addColorStop(0, '#7c3f1d');
      grad.addColorStop(0.5, '#5c2c14');
      grad.addColorStop(1, '#3b1b0b');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 6, y + 6, bw - 12, bh - 12);

      // Gloss highlight edge
      ctx.fillStyle = 'rgba(255, 224, 194, 0.22)';
      ctx.fillRect(x + 8, y + 8, bw - 16, 8);
    }
  }

  // Pink strawberry frosting drip along top edge
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(0, 0, 512, 28);
  for (let x = 20; x < 512; x += 48) {
    ctx.beginPath();
    ctx.arc(x, 28, 16, 0, Math.PI);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createCandyWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fff1f2';
  ctx.fillRect(0, 0, 512, 512);

  // Vibrant candy-cane diagonal stripes
  const stripeColors = ['#ec4899', '#38bdf8', '#facc15', '#34d399'];
  const stripeW = 48;
  ctx.save();
  for (let i = -12; i < 24; i++) {
    ctx.fillStyle = stripeColors[((i % stripeColors.length) + stripeColors.length) % stripeColors.length];
    ctx.beginPath();
    const x0 = i * stripeW * 1.6;
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0 + stripeW, 0);
    ctx.lineTo(x0 + stripeW - 512, 512);
    ctx.lineTo(x0 - 512, 512);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Frosted white border & sprinkles
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 18;
  ctx.strokeRect(9, 9, 494, 494);

  const sprinkleColors = ['#fde047', '#ec4899', '#22d3ee', '#a855f7'];
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = sprinkleColors[i % sprinkleColors.length];
    const sx = ((i * 97) % 460) + 26;
    const sy = ((i * 131) % 460) + 26;
    ctx.fillRect(sx, sy, 14, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.beginPath();
  ctx.roundRect(8, 8, 496, 176, 28);
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.roundRect(12, 12, 488, 168, 24);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.font = '900 56px Inter, system-ui, sans-serif';
  ctx.fillText(title, 259, 76);

  ctx.fillStyle = '#ffffff';
  ctx.fillText(title, 256, 72);

  ctx.fillStyle = accentHex;
  ctx.font = '800 30px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 256, 136);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createTreadmillBeltTexture(accentHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 512);

  // Dark rubber tread ribs
  ctx.fillStyle = '#1e293b';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(10, y, 236, 10);
  }

  // Glowing forward chevrons (>>>)
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 64; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(46, y + 36);
    ctx.lineTo(128, y - 22);
    ctx.lineTo(210, y + 36);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}
