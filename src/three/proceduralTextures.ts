import * as THREE from 'three';

function createCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return { canvas, ctx };
}

export function createSolarSurfaceTexture(
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 256);
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, secondaryHex);
    grad.addColorStop(0.45, '#FDE68A');
    grad.addColorStop(0.7, primaryHex);
    grad.addColorStop(1, secondaryHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Solar plasma convection cells
    for (let i = 0; i < 160; i++) {
      const x = (Math.sin(i * 12.9898) * 0.5 + 0.5) * 512;
      const y = (Math.cos(i * 78.233) * 0.5 + 0.5) * 256;
      const r = 6 + (i % 18);
      const cell = ctx.createRadialGradient(x, y, 0, x, y, r);
      cell.addColorStop(0, i % 3 === 0 ? 'rgba(255,255,255,0.65)' : 'rgba(91,140,255,0.35)');
      cell.addColorStop(1, 'rgba(245,158,11,0)');
      ctx.fillStyle = cell;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGlowSpriteTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(256, 256);
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.2, 'rgba(191, 219, 254, 0.72)');
    grad.addColorStop(0.5, 'rgba(91, 140, 255, 0.25)');
    grad.addColorStop(1, 'rgba(15, 17, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPlanetTexture(
  variant: string,
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 256);
  if (ctx) {
    // Base gradient
    const bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#171C26');
    bg.addColorStop(0.25, primaryHex);
    bg.addColorStop(0.5, secondaryHex);
    bg.addColorStop(0.78, primaryHex);
    bg.addColorStop(1, '#111622');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    if (variant === 'dual-ring' || variant === 'beacon') {
      // Precision architectural latitude & longitude grid lines
      ctx.strokeStyle = 'rgba(237, 239, 242, 0.24)';
      ctx.lineWidth = 1.2;
      for (let x = 0; x <= 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      for (let y = 16; y < 256; y += 24) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      // Glowing equatorial telemetry band
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(0, 122, 512, 12);
    } else if (variant === 'telemetry') {
      // Topographic pressure isolines for Pipeline Digital Twin
      ctx.strokeStyle = 'rgba(237, 239, 242, 0.28)';
      ctx.lineWidth = 1.5;
      for (let row = 0; row < 10; row++) {
        const baseY = 24 + row * 22;
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 8) {
          const y = baseY + Math.sin(x * 0.04 + row * 0.9) * 8;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Subtle sensor nodes
      ctx.fillStyle = 'rgba(52, 211, 153, 0.75)';
      for (let i = 0; i < 14; i++) {
        const nx = (i * 41 + 18) % 512;
        const ny = 40 + ((i * 53) % 176);
        ctx.beginPath();
        ctx.arc(nx, ny, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Smooth atmospheric cloud bands & craters/swirls
      for (let band = 0; band < 18; band++) {
        const y = (band / 18) * 256;
        const h = 6 + (band % 5) * 4;
        ctx.fillStyle =
          band % 2 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(15, 17, 21, 0.22)';
        ctx.fillRect(0, y, 512, h);
      }
      for (let i = 0; i < 36; i++) {
        const cx = ((i * 73) % 480) + 16;
        const cy = ((i * 47) % 210) + 22;
        const r = 6 + (i % 12);
        const swirl = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
        swirl.addColorStop(0, 'rgba(255, 255, 255, 0.25)');
        swirl.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = swirl;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRingTexture(
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas(512, 32);
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.15, primaryHex);
    grad.addColorStop(0.35, 'rgba(237,239,242,0.5)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.08)');
    grad.addColorStop(0.7, secondaryHex);
    grad.addColorStop(0.9, primaryHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}
