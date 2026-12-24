import * as THREE from 'three';
import type { GateSpec } from './types';

function configureColorTex(tex: THREE.CanvasTexture, anisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

/** Warm butcher-block wooden conveyor track texture with subtle lane guides. */
export function createTrackTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich warm golden-honey butcher-block planks
  ctx.fillStyle = '#C98A49';
  ctx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const plankW = 512 / planks;
  for (let i = 0; i < planks; i++) {
    const shade = i % 2 === 0 ? '#D49552' : '#C18040';
    ctx.fillStyle = shade;
    ctx.fillRect(i * plankW, 0, plankW, 512);

    // Subtle wood grain streaks
    ctx.fillStyle = 'rgba(92, 48, 16, 0.14)';
    for (let g = 0; g < 12; g++) {
      const gx = i * plankW + (g * 7 + (i * 13) % 19) % plankW;
      ctx.fillRect(gx, 0, 2, 512);
    }

    // Plank seam
    ctx.fillStyle = 'rgba(78, 38, 12, 0.34)';
    ctx.fillRect(i * plankW, 0, 3, 512);
  }

  // Forward chevron lane arrows (crisp readable depth cues)
  ctx.strokeStyle = 'rgba(255, 240, 205, 0.36)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const laneX of [128, 384]) {
    for (const cy of [128, 384]) {
      ctx.beginPath();
      ctx.moveTo(laneX - 42, cy + 28);
      ctx.lineTo(laneX, cy - 18);
      ctx.lineTo(laneX + 42, cy + 28);
      ctx.stroke();
    }
  }

  // Crisp center dashed divider for dual gates
  ctx.fillStyle = 'rgba(255, 248, 232, 0.85)';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(251, y, 10, 38);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 22);
  return configureColorTex(tex, anisotropy);
}

/** Checkered red-and-cream diner trim strip texture. */
export function createCheckerTexture(
  colorA: string,
  colorB: string,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = colorB;
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillRect(64, 64, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return configureColorTex(tex, anisotropy);
}

/** Soft radial contact shadow disc texture. */
export function createShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(55, 28, 10, 0.55)');
  grad.addColorStop(0.55, 'rgba(55, 28, 10, 0.22)');
  grad.addColorStop(1, 'rgba(55, 28, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/** Grilled beef patty albedo texture with seared char stripes. */
export function createPattyTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#6E361E';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle cooked speckles
  for (let i = 0; i < 400; i++) {
    const x = (i * 73) % 256;
    const y = (i * 41 + Math.floor(i / 4) * 13) % 256;
    ctx.fillStyle = i % 3 === 0 ? '#4A2110' : '#85462A';
    ctx.fillRect(x, y, 4, 4);
  }
  // Grill sear marks
  ctx.fillStyle = 'rgba(38, 15, 6, 0.55)';
  for (let y = 26; y < 256; y += 52) {
    ctx.save();
    ctx.translate(128, y);
    ctx.rotate(-0.18);
    ctx.fillRect(-160, -8, 320, 16);
    ctx.restore();
  }
  return configureColorTex(new THREE.CanvasTexture(canvas), anisotropy);
}

/** Tomato slice radial seed wheel texture. */
export function createTomatoTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#E63529';
  ctx.fillRect(0, 0, 256, 256);

  // Inner juicy flesh ring
  ctx.fillStyle = '#FF5C4B';
  ctx.beginPath();
  ctx.arc(128, 128, 102, 0, Math.PI * 2);
  ctx.fill();

  // Seed pockets
  ctx.fillStyle = '#BD2218';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(
      128 + Math.cos(a) * 56,
      128 + Math.sin(a) * 56,
      26,
      16,
      a,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  // Yellow seeds
  ctx.fillStyle = '#FFE48E';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    for (const d of [-0.18, 0.18]) {
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a + d) * 60, 128 + Math.sin(a + d) * 60, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Center pith
  ctx.fillStyle = '#FF7E68';
  ctx.beginPath();
  ctx.arc(128, 128, 22, 0, Math.PI * 2);
  ctx.fill();

  return configureColorTex(new THREE.CanvasTexture(canvas), anisotropy);
}

/** Crisp translucent acrylic multiplier gate banner texture. */
export function createGateTexture(
  gate: Pick<GateSpec, 'label' | 'sublabel' | 'tone'>,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const palettes: Record<GateSpec['tone'], { bg: string; top: string; border: string; text: string }> = {
    positive: { bg: 'rgba(22, 163, 74, 0.92)', top: 'rgba(52, 211, 102, 0.94)', border: '#DCFCE7', text: '#FFFFFF' },
    negative: { bg: 'rgba(220, 38, 38, 0.92)', top: 'rgba(248, 92, 92, 0.94)', border: '#FEE2E2', text: '#FFFFFF' },
    spicy: { bg: 'rgba(234, 88, 12, 0.94)', top: 'rgba(251, 146, 60, 0.94)', border: '#FFEDD5', text: '#FFFFFF' },
    clean: { bg: 'rgba(2, 132, 199, 0.92)', top: 'rgba(56, 189, 248, 0.94)', border: '#E0F2FE', text: '#FFFFFF' },
    gross: { bg: 'rgba(92, 54, 24, 0.94)', top: 'rgba(124, 78, 42, 0.94)', border: '#EBD3B5', text: '#BEF264' },
  };
  const pal = palettes[gate.tone];

  ctx.clearRect(0, 0, 512, 512);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(14, 14, 484, 484);

  // Subtle top glossy reflection band
  ctx.fillStyle = pal.top;
  ctx.fillRect(14, 14, 484, 120);

  // Diagonal shimmer stripe
  ctx.save();
  ctx.beginPath();
  ctx.rect(14, 14, 484, 484);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.transform(1, 0, -0.45, 1, 140, 0);
  ctx.fillRect(0, 0, 70, 512);
  ctx.fillRect(100, 0, 26, 512);
  ctx.restore();

  // Crisp inner border
  ctx.strokeStyle = pal.border;
  ctx.lineWidth = 18;
  ctx.strokeRect(23, 23, 466, 466);

  // Main label
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mainSize = gate.label.length >= 5 ? 92 : 162;
  ctx.font = `700 ${mainSize}px Fredoka, "DM Sans", sans-serif`;
  ctx.lineWidth = 18;
  ctx.strokeStyle = '#2B160E';
  ctx.lineJoin = 'round';
  ctx.strokeText(gate.label, 256, 224);
  ctx.fillStyle = pal.text;
  ctx.fillText(gate.label, 256, 224);

  // Sublabel
  ctx.font = '700 54px Fredoka, "DM Sans", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeText(gate.sublabel, 256, 358);
  ctx.fillStyle = '#FFF9EE';
  ctx.fillText(gate.sublabel, 256, 358);

  return configureColorTex(new THREE.CanvasTexture(canvas), anisotropy);
}

/** Finish-line overhead diner sign banner. */
export function createFinishSignTexture(customerName: string, anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D93829';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#FFE4A3';
  ctx.lineWidth = 12;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 52px Fredoka, "DM Sans", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#3C1B0E';
  ctx.lineJoin = 'round';
  const text = `SAJIKAN KE ${customerName.toUpperCase()}!`;
  ctx.strokeText(text, 256, 82);
  ctx.fillStyle = '#FFF7DE';
  ctx.fillText(text, 256, 82);

  return configureColorTex(new THREE.CanvasTexture(canvas), anisotropy);
}

export interface PortraitAnimator {
  tex: THREE.CanvasTexture;
  setMouthOpen: (openness: number) => void;
  dispose: () => void;
}

interface MouthAnchor {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot: number;
  jawDrop: number;
}

const MOUTH_ANCHORS: Record<string, MouthAnchor> = {
  // Exact normalized smile-center coordinates measured from the uploaded portraits
  ayah: { cx: 0.503, cy: 0.674, rx: 0.095, ry: 0.11, rot: 0, jawDrop: 18 },
  ibu: { cx: 0.505, cy: 0.556, rx: 0.078, ry: 0.092, rot: -0.05, jawDrop: 11 },
  jalu: { cx: 0.568, cy: 0.650, rx: 0.068, ry: 0.080, rot: -0.02, jawDrop: 7 },
  jais: { cx: 0.508, cy: 0.703, rx: 0.088, ry: 0.096, rot: 0, jawDrop: 14 },
};

function traceOpenMouthPath(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
): void {
  ctx.beginPath();
  ctx.moveTo(-rx, -ry * 0.22);
  ctx.quadraticCurveTo(0, -ry * 0.58, rx, -ry * 0.22);
  ctx.bezierCurveTo(rx * 1.08, ry * 0.92, -rx * 1.08, ry * 0.92, -rx, -ry * 0.22);
  ctx.closePath();
}

function renderMouthFrame(
  ctx: CanvasRenderingContext2D,
  base: HTMLCanvasElement,
  anchor: MouthAnchor,
  openness: number,
): void {
  const size = base.width;
  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(base, 0, 0);

  if (openness <= 0.03) return;

  const t = Math.min(1, Math.max(0, openness));
  const cx = anchor.cx * size;
  const cy = anchor.cy * size;
  const rx = anchor.rx * size * (0.82 + t * 0.28);
  const ry = anchor.ry * size * (0.28 + t * 0.82);

  // Subtly shift the lower chin slice downward so the whole jaw visibly drops open
  const jawStartY = Math.round(cy + ry * 0.15);
  const jawDropPx = Math.round(t * anchor.jawDrop);
  if (jawDropPx > 1 && jawStartY < size - 24) {
    const sliceW = Math.round(rx * 2.3);
    const sliceX = Math.max(0, Math.round(cx - sliceW / 2));
    const sliceH = Math.min(size - jawStartY, Math.round(size * 0.14));
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(
      cx,
      jawStartY + sliceH * 0.42 + jawDropPx,
      sliceW * 0.46,
      sliceH * 0.5,
      anchor.rot,
      0,
      Math.PI * 2,
    );
    ctx.clip();
    ctx.drawImage(
      base,
      sliceX,
      jawStartY,
      sliceW,
      sliceH,
      sliceX,
      jawStartY + jawDropPx,
      sliceW,
      sliceH,
    );
    ctx.restore();
  }

  // Draw expressive wide-open comic mouth matching the portrait's warm dark linework
  ctx.save();
  ctx.translate(cx, cy + t * 7);
  ctx.rotate(anchor.rot);

  // Dark maroon inner mouth fill
  traceOpenMouthPath(ctx, rx, ry);
  const cavGrad = ctx.createLinearGradient(0, -ry * 0.4, 0, ry * 0.85);
  cavGrad.addColorStop(0, '#3D0F13');
  cavGrad.addColorStop(0.55, '#6B1A22');
  cavGrad.addColorStop(1, '#4A1016');
  ctx.fillStyle = cavGrad;
  ctx.fill();

  // Clip interior for teeth & tongue
  ctx.save();
  traceOpenMouthPath(ctx, rx, ry);
  ctx.clip();

  // Rosy tongue tucked cleanly inside lower cavity
  ctx.fillStyle = '#F06C78';
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.78, rx * 0.68, ry * 0.52, 0, Math.PI, 0, false);
  ctx.ellipse(0, ry * 0.78, rx * 0.68, ry * 0.26, 0, 0, Math.PI, false);
  ctx.fill();

  // Tongue center highlight curve
  ctx.strokeStyle = '#C94452';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, ry * 0.36);
  ctx.lineTo(0, ry * 0.72);
  ctx.stroke();

  // Crisp upper teeth arc
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.ellipse(0, -ry * 0.36, rx * 0.86, ry * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle lower teeth band tucked along bottom inner curve
  if (t > 0.35) {
    ctx.fillStyle = '#FFF8EE';
    ctx.beginPath();
    ctx.ellipse(0, ry * 0.94, rx * 0.52, ry * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // Re-trace the OUTER mouth cavity path so outline frames the full wide-open mouth cleanly!
  traceOpenMouthPath(ctx, rx, ry);
  ctx.strokeStyle = '#3C1F14';
  ctx.lineWidth = 5.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.restore();
}

/**
 * Loads a user-provided portrait JPEG and flood-fills only the connected outer
 * white backdrop to transparent, preserving smiling white teeth and shirts.
 * Also returns a live mouth-open animator for the burger-eating finale!
 */
export function loadCutoutPortraitTexture(
  customerId: string,
  url: string,
  anisotropy: number,
  onReady: (animator: PortraitAnimator) => void,
): void {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const size = 512;
    const baseCanvas = document.createElement('canvas');
    baseCanvas.width = size;
    baseCanvas.height = size;
    const bCtx = baseCanvas.getContext('2d')!;
    bCtx.drawImage(img, 0, 0, size, size);

    try {
      const imageData = bCtx.getImageData(0, 0, size, size);
      const data = imageData.data;
      const visited = new Uint8Array(size * size);
      const stack: number[] = [];

      const isBgWhite = (idx: number): boolean => {
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        return r >= 232 && g >= 232 && b >= 232 && max - min < 22;
      };

      // Seed border pixels
      for (let x = 0; x < size; x++) {
        stack.push(x, (size - 1) * size + x);
      }
      for (let y = 0; y < size; y++) {
        stack.push(y * size, y * size + (size - 1));
      }

      while (stack.length > 0) {
        const idx = stack.pop()!;
        if (visited[idx]) continue;
        visited[idx] = 1;
        if (!isBgWhite(idx)) continue;

        data[idx * 4 + 3] = 0;
        const x = idx % size;
        const y = (idx - x) / size;
        if (x > 0 && !visited[idx - 1]) stack.push(idx - 1);
        if (x < size - 1 && !visited[idx + 1]) stack.push(idx + 1);
        if (y > 0 && !visited[idx - size]) stack.push(idx - size);
        if (y < size - 1 && !visited[idx + size]) stack.push(idx + size);
      }

      // Soften 1px fringe around removed background
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          const idx = y * size + x;
          const p = idx * 4;
          if (data[p + 3] === 0) continue;
          const nTransparent =
            data[(idx - 1) * 4 + 3] === 0 ||
            data[(idx + 1) * 4 + 3] === 0 ||
            data[(idx - size) * 4 + 3] === 0 ||
            data[(idx + size) * 4 + 3] === 0;
          if (nTransparent && data[p] > 215 && data[p + 1] > 215 && data[p + 2] > 215) {
            data[p + 3] = 110;
          }
        }
      }

      bCtx.putImageData(imageData, 0, 0);
    } catch {
      // If canvas readback fails, keep clean image
    }

    const activeCanvas = document.createElement('canvas');
    activeCanvas.width = size;
    activeCanvas.height = size;
    const aCtx = activeCanvas.getContext('2d')!;
    aCtx.drawImage(baseCanvas, 0, 0);

    const tex = new THREE.CanvasTexture(activeCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, anisotropy);
    tex.needsUpdate = true;

    const anchor = MOUTH_ANCHORS[customerId] ?? MOUTH_ANCHORS.ayah;
    let lastOpen = 0;

    onReady({
      tex,
      setMouthOpen: (openness: number) => {
        const clamped = Math.min(1, Math.max(0, openness));
        if (Math.abs(clamped - lastOpen) < 0.03) return;
        lastOpen = clamped;
        renderMouthFrame(aCtx, baseCanvas, anchor, clamped);
        tex.needsUpdate = true;
      },
      dispose: () => {
        tex.dispose();
      },
    });
  };
  img.src = url;
}

/** Smooth sunlit sky gradient dome texture. */
export function createSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#2F7CD1');
  grad.addColorStop(0.32, '#5FA8EB');
  grad.addColorStop(0.52, '#A5D4F7');
  grad.addColorStop(0.68, '#F6D8B4');
  grad.addColorStop(1, '#E9B98A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
