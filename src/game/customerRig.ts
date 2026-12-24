import * as THREE from 'three';
import type { CustomerId } from './types';

export type CustomerExpression =
  | 'idle'
  | 'eager'
  | 'chewing'
  | 'spicy'
  | 'gross'
  | 'delicious'
  | 'good'
  | 'tiny';

export interface CustomerRig {
  root: THREE.Group;
  mouthWorldOffset: THREE.Vector3;
  update: (
    dt: number,
    elapsed: number,
    expression: CustomerExpression,
    mouthOpen: number,
  ) => void;
  dispose: () => void;
}

interface CharacterPalette {
  skin: number;
  shirt: number;
  collar: number;
  hair: number;
  blush: number;
  headScale: [number, number, number];
  shoulderWidth: number;
  eyeScale: number;
  isKid: boolean;
  capColor?: number;
  capDark?: number;
  capTiltZ?: number;
  capTiltY?: number;
  brimSide?: number;
}

const CHARACTER_PALETTES: Record<CustomerId, CharacterPalette> = {
  ayah: {
    skin: 0xf1c29b,
    shirt: 0xf7f5f0,
    collar: 0xcbd0d8,
    hair: 0x222026,
    blush: 0xe68478,
    headScale: [0.98, 1.04, 0.96],
    shoulderWidth: 1.08,
    eyeScale: 0.94,
    isKid: false,
  },
  ibu: {
    skin: 0xf7caa7,
    shirt: 0x282930,
    collar: 0x1c1d23,
    hair: 0x282930,
    blush: 0xef948d,
    headScale: [0.95, 1.01, 0.94],
    shoulderWidth: 0.96,
    eyeScale: 0.96,
    isKid: false,
  },
  jalu: {
    skin: 0xf5c59d,
    shirt: 0xf8f6f2,
    collar: 0x7b5239,
    hair: 0x2f2119,
    blush: 0xf08c82,
    headScale: [0.98, 0.94, 0.95],
    shoulderWidth: 0.9,
    eyeScale: 1.12,
    isKid: true,
    capColor: 0x2c66ac,
    capDark: 0x1c4476,
    capTiltZ: 0.04,
    capTiltY: 0.05,
    brimSide: -1,
  },
  jais: {
    skin: 0xf4c197,
    shirt: 0xf8f6f2,
    collar: 0x3b6696,
    hair: 0x2c1f17,
    blush: 0xf08a80,
    headScale: [1.02, 0.94, 0.96],
    shoulderWidth: 0.92,
    eyeScale: 1.14,
    isKid: true,
    capColor: 0x3475c0,
    capDark: 0x1f4b82,
    capTiltZ: -0.04,
    capTiltY: -0.03,
    brimSide: -1,
  },
};

// Reusable color targets (zero per-frame allocations)
const _targetSkinColor = new THREE.Color();
const _targetEmissive = new THREE.Color();
const _targetBlush = new THREE.Color();
const _colorSpicySkin = new THREE.Color(0xe63826);
const _colorSpicyEmissive = new THREE.Color(0x520900);
const _colorSpicyBlush = new THREE.Color(0xff2b1c);
const _colorGrossSkin = new THREE.Color(0x7c8f3d);
const _colorGrossEmissive = new THREE.Color(0x1f2d07);
const _colorGrossBlush = new THREE.Color(0x5c5124);
const _colorTinySkin = new THREE.Color(0xdcc2aa);
const _colorDeliciousEmissive = new THREE.Color(0x281004);
const _colorZero = new THREE.Color(0x000000);

/** Creates a subtle vertical warm-shading skin texture. */
function createSkinTexture(baseHex: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,246,236,0.12)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(130,72,42,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Creates a rounded 3D ear sharing the character's live skin material. */
function buildEar(skinMat: THREE.Material, innerMat: THREE.Material, side: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), skinMat);
  outer.scale.set(0.5, 1.05, 0.72);
  outer.castShadow = true;
  g.add(outer);

  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), innerMat);
  inner.scale.set(0.4, 0.84, 0.55);
  inner.position.set(side * 0.045, -0.01, 0.05);
  g.add(inner);

  return g;
}

/** Builds a backwards royal-blue snapback cap perched high above eyes & eyebrows. */
function buildBackwardsCap(
  palette: CharacterPalette,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const capGroup = new THREE.Group();
  const capMat = new THREE.MeshStandardMaterial({
    color: palette.capColor ?? 0x2c66ac,
    roughness: 0.72,
    metalness: 0.02,
  });
  const capDarkMat = new THREE.MeshStandardMaterial({
    color: palette.capDark ?? 0x1c4476,
    roughness: 0.82,
    metalness: 0.02,
  });
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x173761, roughness: 0.86 });
  const studMat = new THREE.MeshStandardMaterial({ color: 0x122c4f, roughness: 0.35, metalness: 0.4 });
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.78 });
  disposables.push(capMat, capDarkMat, seamMat, studMat, hairMat);

  // Cute short side hair peeks below cap behind ears
  for (const sx of [-1, 1]) {
    const sideHair = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), hairMat);
    sideHair.scale.set(0.65, 1.25, 1.15);
    sideHair.position.set(sx * 0.83, -0.1, -0.12);
    capGroup.add(sideHair);
  }
  // Back hair lower rim
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.76, 16, 12), hairMat);
  backHair.scale.set(1.06, 0.7, 0.65);
  backHair.position.set(0, -0.22, -0.52);
  capGroup.add(backHair);

  // Main crown dome (sits snugly on upper half of skull, leaving eyes & brows 100% clear!)
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
    capMat,
  );
  dome.scale.set(1.02, 0.86, 1.04);
  dome.position.set(0, 0.06, -0.02);
  dome.castShadow = true;
  capGroup.add(dome);

  // Bottom sweatband rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.945, 0.055, 10, 28), capDarkMat);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1.01, 1.03, 1);
  rim.position.set(0, 0.1, -0.02);
  capGroup.add(rim);

  // Raised cap panel seam ribs grouped under dome's exact scale so they hug the fabric flush
  const ribsGroup = new THREE.Group();
  ribsGroup.position.set(0, 0.06, -0.02);
  ribsGroup.scale.set(1.022, 0.862, 1.042);
  const ribGeo = new THREE.TorusGeometry(0.952, 0.012, 6, 18, Math.PI * 0.45);
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(ribGeo, seamMat);
    rib.rotation.y = (i / 6) * Math.PI * 2 + 0.25;
    rib.rotation.z = Math.PI * 0.5;
    ribsGroup.add(rib);
  }
  capGroup.add(ribsGroup);

  // Top fabric button
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), capDarkMat);
  btn.scale.set(1, 0.5, 1);
  btn.position.set(0, 0.88, -0.02);
  capGroup.add(btn);

  // Front-facing rear eyelets
  const eyeletGeo = new THREE.TorusGeometry(0.04, 0.012, 6, 12);
  for (const ex of [-0.34, 0.34]) {
    const eyelet = new THREE.Mesh(eyeletGeo, seamMat);
    eyelet.position.set(ex, 0.65, 0.58);
    eyelet.rotation.set(-0.68, ex * 0.5, 0);
    capGroup.add(eyelet);
  }

  // Front-facing rear snapback arch cutout showing dark hair inside!
  const archBacking = new THREE.Mesh(new THREE.CircleGeometry(0.41, 18, 0, Math.PI), hairMat);
  archBacking.position.set(0, 0.14, 0.91);
  capGroup.add(archBacking);

  const archFrame = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.05, 8, 20, Math.PI), capDarkMat);
  archFrame.position.set(0, 0.14, 0.91);
  capGroup.add(archFrame);

  // Adjustable snapback strap across forehead arch with 5 raised snap studs
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.115, 0.07), capMat);
  strap.position.set(0, 0.2, 0.935);
  capGroup.add(strap);

  const strapBorder = new THREE.Mesh(new THREE.BoxGeometry(0.87, 0.14, 0.05), seamMat);
  strapBorder.position.set(0, 0.2, 0.92);
  capGroup.add(strapBorder);

  const studGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.04, 8);
  studGeo.rotateX(Math.PI / 2);
  for (let i = -2; i <= 2; i++) {
    const s = new THREE.Mesh(studGeo, studMat);
    s.position.set(i * 0.11, 0.2, 0.975);
    capGroup.add(s);
  }

  // Cute hair bangs peeking nicely below the strap onto upper forehead
  const bangGeo = new THREE.ConeGeometry(0.09, 0.22, 7);
  for (let i = -2; i <= 2; i++) {
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.position.set(i * 0.135, 0.07 - Math.abs(i) * 0.02, 0.87 - Math.abs(i) * 0.04);
    bang.rotation.set(0.24, 0, Math.PI + i * 0.22);
    capGroup.add(bang);
  }

  // Iconic backwards curved brim sticking out behind ear & angled downward so silhouette reads instantly!
  const brimShape = new THREE.Shape();
  brimShape.moveTo(-0.74, 0);
  brimShape.quadraticCurveTo(-0.82, -0.78, 0, -0.96);
  brimShape.quadraticCurveTo(0.82, -0.78, 0.74, 0);
  brimShape.quadraticCurveTo(0, 0.12, -0.74, 0);

  const brim = new THREE.Mesh(
    new THREE.ExtrudeGeometry(brimShape, {
      depth: 0.075,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.024,
      bevelSegments: 2,
      curveSegments: 16,
    }),
    capDarkMat,
  );
  brim.rotation.x = Math.PI * 0.5 + 0.52;
  brim.rotation.z = (palette.brimSide ?? -1) * 0.42;
  brim.position.set((palette.brimSide ?? -1) * 0.42, 0.06, -0.66);
  brim.castShadow = true;
  capGroup.add(brim);

  // Perch high on forehead & tilt slightly back so eyes & brows are 100% open & readable!
  capGroup.position.set(0, 0.36, -0.05);
  capGroup.rotation.set(-0.14, palette.capTiltY ?? 0, palette.capTiltZ ?? 0);

  return capGroup;
}

/** Builds Ayah's signature layered wavy/curly dark charcoal hair sitting cleanly above brows. */
function buildAyahCurlyHair(
  hairColor: number,
  disposables: Array<{ dispose: () => void }>,
): THREE.Group {
  const g = new THREE.Group();
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.76,
    metalness: 0.04,
  });
  const hairHiMat = new THREE.MeshStandardMaterial({
    color: 0x38343e,
    roughness: 0.68,
    metalness: 0.05,
  });
  disposables.push(hairMat, hairHiMat);

  // Base skull cap (ends well above eyebrows!)
  const baseCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.43),
    hairMat,
  );
  baseCap.scale.set(1.02, 0.94, 1.0);
  baseCap.position.set(0, 0.25, -0.08);
  baseCap.castShadow = true;
  g.add(baseCap);

  // Back of head hair mass
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 14), hairMat);
  backHair.position.set(0, 0.14, -0.34);
  backHair.scale.set(1.02, 0.92, 0.76);
  g.add(backHair);

  // Rich curly puff cluster framing crown & temples (all kept high above brow line!)
  const puffGeo = new THREE.SphereGeometry(0.27, 12, 10);
  const curls: Array<[number, number, number, number, number, number]> = [
    // Top crown waves
    [0, 1.04, 0.04, 1.18, 0.85, 1.06],
    [-0.36, 0.99, 0.14, 1.05, 0.88, 1.0],
    [0.36, 0.99, 0.14, 1.05, 0.88, 1.0],
    [-0.66, 0.82, 0.06, 0.95, 0.82, 0.95],
    [0.66, 0.82, 0.06, 0.95, 0.82, 0.95],
    // High forehead curly fringe (well above eyebrows!)
    [-0.48, 0.84, 0.48, 0.86, 0.68, 0.8],
    [0.48, 0.84, 0.48, 0.86, 0.68, 0.8],
    [-0.18, 0.91, 0.56, 0.85, 0.65, 0.76],
    [0.2, 0.89, 0.55, 0.82, 0.65, 0.76],
    // Back volume
    [-0.26, 1.0, -0.32, 1.2, 0.9, 1.1],
    [0.28, 1.0, -0.32, 1.2, 0.9, 1.1],
    [0, 0.94, -0.62, 1.28, 0.92, 0.98],
    // Side hair framing ears cleanly
    [-0.86, 0.48, -0.06, 0.58, 1.1, 0.95],
    [0.86, 0.48, -0.06, 0.58, 1.1, 0.95],
    [-0.84, 0.2, -0.24, 0.55, 0.9, 0.88],
    [0.84, 0.2, -0.24, 0.55, 0.9, 0.88],
  ];
  curls.forEach(([x, y, z, sx, sy, sz], i) => {
    const puff = new THREE.Mesh(puffGeo, i % 3 === 0 ? hairHiMat : hairMat);
    puff.position.set(x, y, z);
    puff.scale.set(sx, sy, sz);
    puff.castShadow = true;
    g.add(puff);
  });

  // Signature center forehead wavy swoop curl (stays above brows!)
  const swoopCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, 0.89, 0.66),
    new THREE.Vector3(-0.1, 0.72, 0.76),
    new THREE.Vector3(0.05, 0.66, 0.78),
    new THREE.Vector3(0.14, 0.75, 0.74),
  ]);
  const swoop = new THREE.Mesh(new THREE.TubeGeometry(swoopCurve, 12, 0.085, 8, false), hairMat);
  g.add(swoop);

  // Subtle sideburns by ears
  for (const sx of [-1, 1]) {
    const sb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.2), hairMat);
    sb.position.set(sx * 0.84, 0.05, 0.14);
    sb.rotation.z = sx * -0.1;
    g.add(sb);
  }

  return g;
}

/** Builds Ibu's smooth sculpted charcoal hijab framing her oval face cleanly (zero clipping!). */
function buildIbuHijab(
  disposables: Array<{ dispose: () => void }>,
): { headHijab: THREE.Group; neckDrape: THREE.Group } {
  const outerMat = new THREE.MeshStandardMaterial({
    color: 0x2a2b33,
    roughness: 0.74,
    metalness: 0.03,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0x1a1b20,
    roughness: 0.82,
    metalness: 0.02,
  });
  const foldMat = new THREE.MeshStandardMaterial({
    color: 0x393b47,
    roughness: 0.7,
    metalness: 0.03,
  });
  disposables.push(outerMat, innerMat, foldMat);

  const headHijab = new THREE.Group();

  // Solid rear hijab sphere tucked cleanly behind front face features (zero gaps, zero face clipping!)
  const backShell = new THREE.Mesh(new THREE.SphereGeometry(1.04, 28, 22), outerMat);
  backShell.scale.set(1.03, 1.07, 0.88);
  backShell.position.set(0, 0.07, -0.22);
  backShell.castShadow = true;
  headHijab.add(backShell);

  // Subtle rear hair bun silhouette under hijab
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 12), outerMat);
  bun.position.set(0, -0.02, -0.78);
  headHijab.add(bun);

  // Full closed smooth torus hood ring framing Ibu's entire oval face cleanly (zero sharp corners!)
  const hoodFrame = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.175, 16, 36), outerMat);
  hoodFrame.scale.set(0.96, 1.12, 1.25);
  hoodFrame.position.set(0, 0.04, 0.22);
  headHijab.add(hoodFrame);

  // Darker inner forehead underscarf band peeking gracefully under top hood
  const innerBand = new THREE.Mesh(
    new THREE.TorusGeometry(0.76, 0.068, 10, 24, Math.PI * 0.72),
    innerMat,
  );
  innerBand.rotation.z = Math.PI * 0.14;
  innerBand.position.set(0, 0.25, 0.44);
  innerBand.scale.set(0.95, 1.02, 1.0);
  headHijab.add(innerBand);

  // Graceful layered neck & chest scarf drape sitting cleanly on shoulders
  const neckDrape = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const fold = new THREE.Mesh(
      new THREE.TorusGeometry(0.62 + i * 0.14, 0.165 - i * 0.015, 12, 26),
      i === 1 ? foldMat : outerMat,
    );
    fold.rotation.x = Math.PI * 0.5 + 0.14;
    fold.position.set(0, 1.72 - i * 0.17, 0.06 + i * 0.05);
    fold.scale.set(1.12, 0.88, 0.9);
    neckDrape.add(fold);
  }
  const bib = new THREE.Mesh(new THREE.SphereGeometry(0.74, 20, 14), outerMat);
  bib.scale.set(1.12, 0.68, 0.48);
  bib.position.set(0, 1.24, 0.34);
  neckDrape.add(bib);

  return { headHijab, neckDrape };
}

/** Creates a 5-point beveled golden star mesh for celebratory orbit VFX. */
function buildStarMesh(mat: THREE.Material, size: number): THREE.Mesh {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? size : size * 0.45;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.Mesh(
    new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: false }),
    mat,
  );
}

/** Creates a cute plump heart mesh for delicious reactions. */
function buildHeartMesh(mat: THREE.Material, size: number): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, -size * 0.65);
  s.bezierCurveTo(size * 0.85, -size * 0.05, size * 0.9, size * 0.75, 0, size * 0.35);
  s.bezierCurveTo(-size * 0.9, size * 0.75, -size * 0.85, -size * 0.05, 0, -size * 0.65);
  return new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.07,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    }),
    mat,
  );
}

/** Builds a fully articulated 3D animated character bust + arms behind the diner counter. */
export function buildCustomer3DRig(customerId: CustomerId): CustomerRig {
  const palette = CHARACTER_PALETTES[customerId];
  const disposables: Array<{ dispose: () => void }> = [];

  const root = new THREE.Group();

  // Separate head skin material (flushes vivid red/green-brown!) from body/arm skin (stays natural!)
  const baseSkinColor = new THREE.Color(palette.skin);
  const faceTex = createSkinTexture(palette.skin);
  const skinMat = new THREE.MeshStandardMaterial({
    color: palette.skin,
    map: faceTex,
    roughness: 0.56,
    metalness: 0.02,
    emissive: 0x000000,
    emissiveIntensity: 0,
  });
  const bodySkinMat = new THREE.MeshStandardMaterial({
    color: palette.skin,
    roughness: 0.58,
    metalness: 0.02,
  });
  const earInnerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(palette.skin).multiplyScalar(0.84),
    roughness: 0.65,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: palette.shirt,
    roughness: 0.78,
    metalness: 0.02,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: palette.collar,
    roughness: 0.76,
    metalness: 0.03,
  });
  const blushMat = new THREE.MeshBasicMaterial({
    color: palette.blush,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const darkFeatureMat = new THREE.MeshStandardMaterial({
    color: 0x261a14,
    roughness: 0.68,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf9,
    roughness: 0.14,
    metalness: 0.02,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x3b2012,
    roughness: 0.08,
    metalness: 0.06,
  });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0b080a });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mouthCavityMat = new THREE.MeshStandardMaterial({
    color: 0x3b0b12,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const teethMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf6,
    roughness: 0.22,
    metalness: 0.05,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0xef5d70,
    roughness: 0.28,
    metalness: 0.04,
  });
  const lipMat = new THREE.MeshStandardMaterial({
    color: customerId === 'ibu' ? 0xd96e68 : 0xc97362,
    roughness: 0.42,
    metalness: 0.02,
  });
  const grossLineMat = new THREE.MeshStandardMaterial({
    color: 0x353112,
    roughness: 0.72,
  });

  disposables.push(
    faceTex,
    skinMat,
    bodySkinMat,
    earInnerMat,
    shirtMat,
    collarMat,
    blushMat,
    darkFeatureMat,
    scleraMat,
    irisMat,
    pupilMat,
    catchlightMat,
    mouthCavityMat,
    teethMat,
    tongueMat,
    lipMat,
    grossLineMat,
  );

  // --- Body & Articulated Shoulders/Arms ---
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const sw = palette.shoulderWidth;
  // Smooth broad sculpted torso
  const torso = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.86 * sw, 0.85, 10, 22),
    shirtMat,
  );
  torso.scale.set(1.06, 1.0, 0.62);
  torso.position.set(0, 0.85, 0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Soft crew-neck collar ring sitting flush around neck base (Ibu uses hijab scarf drape)
  if (customerId !== 'ibu') {
    const collar = new THREE.Mesh(
      new THREE.TorusGeometry(0.39, 0.082, 10, 26),
      collarMat,
    );
    collar.rotation.x = Math.PI / 2 - 0.1;
    collar.position.set(0, 1.66, 0.01);
    bodyGroup.add(collar);
  }

  // Smooth neck linking torso into head
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.31, 0.36, 0.64, 16),
    bodySkinMat,
  );
  neck.position.set(0, 1.82, -0.01);
  bodyGroup.add(neck);

  // Articulated 2-segment arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.96 * sw, 1.44, 0.02);

    const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), shirtMat);
    shoulder.add(shoulderCap);

    const sleeve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 0.22, 0.42, 12),
      shirtMat,
    );
    sleeve.position.set(0, -0.18, 0);
    shoulder.add(sleeve);

    const upperArm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.18, 0.36, 6, 10),
      customerId === 'ibu' ? shirtMat : bodySkinMat,
    );
    upperArm.position.set(0, -0.44, 0);
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.7, 0);
    shoulder.add(elbow);

    const elbowJoint = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 10, 8),
      customerId === 'ibu' ? shirtMat : bodySkinMat,
    );
    elbow.add(elbowJoint);

    const forearm = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.165, 0.42, 6, 10),
      customerId === 'ibu' ? shirtMat : bodySkinMat,
    );
    forearm.position.set(0, -0.25, 0);
    elbow.add(forearm);

    const hand = new THREE.Group();
    hand.position.set(0, -0.56, 0.02);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), bodySkinMat);
    palm.scale.set(0.95, 1.08, 0.68);
    hand.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.14, 4, 8), bodySkinMat);
    thumb.position.set(-side * 0.14, 0.03, 0.06);
    thumb.rotation.z = side * 0.65;
    hand.add(thumb);

    elbow.add(hand);
    bodyGroup.add(shoulder);
    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // --- Head Group (sculpted 3D face + moving jaw + ears + hair/cap/hijab) ---
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 2.52, 0.04);
  root.add(headPivot);

  const headMeshGroup = new THREE.Group();
  headMeshGroup.scale.set(...palette.headScale);
  headPivot.add(headMeshGroup);

  // Primary sculpted head ovoid
  const headGeo = new THREE.SphereGeometry(0.92, 30, 22);
  const hp = headGeo.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    let x = hp.getX(i);
    let y = hp.getY(i);
    let z = hp.getZ(i);
    if (y < -0.1) {
      const chinT = Math.min(1, (-y - 0.1) / 0.82);
      x *= 1 - chinT * 0.16;
      if (z > 0) z *= 1 + chinT * 0.04;
    } else if (y < 0.25 && z > 0.2) {
      x *= 1.04;
    }
    hp.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  const cranium = new THREE.Mesh(headGeo, skinMat);
  cranium.castShadow = true;
  cranium.receiveShadow = true;
  headMeshGroup.add(cranium);

  // Soft chin/jaw cushion that drops DOWN when mouth opens WIDE!
  const jawGroup = new THREE.Group();
  jawGroup.position.set(0, -0.45, 0.27);
  const chinMesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), skinMat);
  chinMesh.scale.set(1.06, 0.6, 0.9);
  jawGroup.add(chinMesh);
  headMeshGroup.add(jawGroup);

  // Ears (hidden gracefully under Ibu's hijab)
  if (customerId !== 'ibu') {
    const earL = buildEar(skinMat, earInnerMat, -1);
    earL.position.set(-0.89, -0.02, -0.04);
    earL.rotation.y = -0.22;
    headMeshGroup.add(earL);

    const earR = buildEar(skinMat, earInnerMat, 1);
    earR.position.set(0.89, -0.02, -0.04);
    earR.rotation.y = 0.22;
    headMeshGroup.add(earR);
  }

  // Soft rosy/reactive cheek blushes sitting cleanly on front cheekbones
  const blushCheeks: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 10), blushMat);
    cheek.scale.set(1.08, 0.62, 0.16);
    cheek.position.set(sx * 0.49, -0.1, 0.78);
    cheek.rotation.y = sx * 0.5;
    headMeshGroup.add(cheek);
    blushCheeks.push(cheek);
  }

  // Sculpted 3D nose sharing animated skinMat
  const noseGroup = new THREE.Group();
  noseGroup.position.set(0, -0.04, 0.92);
  const noseTip = new THREE.Mesh(
    new THREE.SphereGeometry(palette.isKid ? 0.11 : 0.13, 14, 10),
    skinMat,
  );
  noseTip.scale.set(1.16, 0.84, 0.88);
  noseGroup.add(noseTip);
  if (!palette.isKid) {
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.2, 6, 8), skinMat);
    bridge.position.set(0, 0.13, -0.05);
    bridge.rotation.x = -0.26;
    noseGroup.add(bridge);
  }
  headMeshGroup.add(noseGroup);

  // Subtle sculpted mustache & goatee for Ayah
  if (customerId === 'ayah') {
    for (const sx of [-1, 1]) {
      const mCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.21, 0.9),
        new THREE.Vector3(sx * 0.13, -0.2, 0.89),
        new THREE.Vector3(sx * 0.27, -0.25, 0.83),
      ]);
      const stache = new THREE.Mesh(
        new THREE.TubeGeometry(mCurve, 10, 0.022, 6, false),
        darkFeatureMat,
      );
      headMeshGroup.add(stache);
    }
    const goatee = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), darkFeatureMat);
    goatee.scale.set(1.4, 0.36, 0.4);
    goatee.position.set(0, -0.14, 0.51);
    jawGroup.add(goatee);
  }

  // --- Expressive 3D Eyes & Eyelids (iris clearly OUTSIDE sclera dome!) ---
  interface EyeParts {
    group: THREE.Group;
    ball: THREE.Mesh;
    lash: THREE.Mesh;
    upperLid: THREE.Mesh;
    lowerLid: THREE.Mesh;
    happyArc: THREE.Mesh;
    squintX: THREE.Group;
    tearDrop: THREE.Mesh;
    brow: THREE.Mesh;
    iris: THREE.Group;
  }

  const tearMat = new THREE.MeshStandardMaterial({
    color: 0x4cc9ff,
    emissive: 0x0b6fa8,
    emissiveIntensity: 0.35,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.92,
  });
  disposables.push(tearMat);

  const buildEye = (side: -1 | 1): EyeParts => {
    const group = new THREE.Group();
    const es = palette.eyeScale;
    group.position.set(side * 0.32, 0.19, 0.78);
    group.rotation.y = side * 0.22;
    group.scale.setScalar(es);

    // Glossy eyeball sclera (front surface reaches local z = 0.185 * 0.58 = 0.1073)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.185, 18, 14), scleraMat);
    ball.scale.set(1.06, 0.98, 0.58);
    group.add(ball);

    // Iris + pupil + double catchlights cleanly positioned IN FRONT of sclera (z >= 0.116)!
    const iris = new THREE.Group();
    iris.position.set(0, 0, 0.118);
    const irisMesh = new THREE.Mesh(new THREE.CircleGeometry(0.115, 20), irisMat);
    iris.add(irisMesh);
    const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.068, 16), pupilMat);
    pupil.position.z = 0.006;
    iris.add(pupil);
    const hi1 = new THREE.Mesh(new THREE.CircleGeometry(0.038, 10), catchlightMat);
    hi1.position.set(0.038, 0.044, 0.012);
    iris.add(hi1);
    const hi2 = new THREE.Mesh(new THREE.CircleGeometry(0.02, 8), catchlightMat);
    hi2.position.set(-0.04, -0.034, 0.012);
    iris.add(hi2);
    group.add(iris);

    // Animated upper eyelid (wraps cleanly outside iris for blinking & droop!)
    const upperLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.205, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      skinMat,
    );
    upperLid.scale.set(1.08, 1.0, 0.72);
    upperLid.rotation.x = -1.35; // tucked neatly up behind brow when open
    group.add(upperLid);

    // Animated lower eyelid
    const lowerLid = new THREE.Mesh(
      new THREE.SphereGeometry(0.202, 16, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      skinMat,
    );
    lowerLid.scale.set(1.08, 1.0, 0.72);
    lowerLid.rotation.x = 1.35;
    group.add(lowerLid);

    // Upper lash line (extra graceful wing for Ibu!)
    const lash = new THREE.Mesh(
      new THREE.TorusGeometry(0.175, customerId === 'ibu' ? 0.026 : 0.02, 8, 18, Math.PI * 0.88),
      darkFeatureMat,
    );
    lash.rotation.z = Math.PI * 0.06;
    lash.position.set(0, 0.035, 0.115);
    group.add(lash);

    // Happy crescent arc eye overlay (⌒) shown on delicious/good!
    const happyArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.145, 0.03, 8, 18, Math.PI),
      darkFeatureMat,
    );
    happyArc.position.set(0, -0.025, 0.148);
    happyArc.visible = false;
    group.add(happyArc);

    // Wincing chevron (> <) shown on spicy / gross!
    const squintX = new THREE.Group();
    squintX.position.set(0, 0, 0.15);
    const bar1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.22, 4, 8), darkFeatureMat);
    bar1.rotation.z = side * 0.95;
    bar1.position.y = 0.048;
    const bar2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.22, 4, 8), darkFeatureMat);
    bar2.rotation.z = -side * 0.95;
    bar2.position.y = -0.048;
    squintX.add(bar1, bar2);
    squintX.visible = false;
    group.add(squintX);

    // Glossy watery tear drop for spicy reaction
    const tearDrop = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), tearMat);
    tearDrop.scale.set(0.9, 1.38, 0.72);
    tearDrop.position.set(side * 0.08, -0.17, 0.145);
    tearDrop.visible = false;
    group.add(tearDrop);

    // Sculpted 3D eyebrow perched clearly above eye!
    const brow = new THREE.Mesh(
      new THREE.CapsuleGeometry(customerId === 'ayah' ? 0.042 : 0.034, 0.24, 6, 10),
      darkFeatureMat,
    );
    brow.rotation.z = Math.PI / 2;
    brow.position.set(side * 0.31, 0.45, 0.805);
    brow.rotation.y = side * 0.22;
    headMeshGroup.add(brow);

    headMeshGroup.add(group);
    return { group, ball, lash, upperLid, lowerLid, happyArc, squintX, tearDrop, brow, iris };
  };

  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // --- Sculpted 3D Articulated Mouth & Tongue ---
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.34, 0.85);
  headMeshGroup.add(mouthGroup);

  // Friendly closed/gentle smile arc for idle state!
  const idleSmileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.22, 0.03, 0.045),
    new THREE.Vector3(0, -0.055, 0.085),
    new THREE.Vector3(0.22, 0.03, 0.045),
  ]);
  const idleSmile = new THREE.Mesh(
    new THREE.TubeGeometry(idleSmileCurve, 14, 0.026, 8, false),
    lipMat,
  );
  mouthGroup.add(idleSmile);

  // Deep maroon recessed inner mouth bowl (shown when mouth opens!)
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 22, 16),
    mouthCavityMat,
  );
  mouthCavity.scale.set(1.0, 0.35, 0.36);
  mouthGroup.add(mouthCavity);

  // Outer lip framing torus
  const lipRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.27, 0.038, 10, 24),
    lipMat,
  );
  lipRing.scale.set(1.0, 0.38, 0.65);
  lipRing.position.z = 0.03;
  mouthGroup.add(lipRing);

  // Pearly upper teeth band tucked cleanly inside cavity width and clearly visible
  const upperTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.072, 0.065), teethMat);
  upperTeeth.position.set(0, 0.055, 0.078);
  mouthGroup.add(upperTeeth);

  // Pearly lower teeth band tucked cleanly inside cavity width
  const lowerTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.058, 0.065), teethMat);
  lowerTeeth.position.set(0, -0.065, 0.072);
  mouthGroup.add(lowerTeeth);

  // Sculpted glossy rosy tongue (sticks far out panting when spicy!)
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 12), tongueMat);
  tongue.scale.set(1.12, 0.52, 1.32);
  tongue.position.set(0, -0.09, 0.05);
  mouthGroup.add(tongue);

  // Wavy nauseous grimace tube (shown when eating gross poop/mud!)
  const grossCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.26, -0.02, 0.06),
    new THREE.Vector3(-0.13, 0.06, 0.09),
    new THREE.Vector3(0.0, -0.04, 0.1),
    new THREE.Vector3(0.13, 0.06, 0.09),
    new THREE.Vector3(0.26, -0.02, 0.06),
  ]);
  const grossMouth = new THREE.Mesh(
    new THREE.TubeGeometry(grossCurve, 18, 0.04, 8, false),
    grossLineMat,
  );
  grossMouth.visible = false;
  mouthGroup.add(grossMouth);

  // --- Attach Iconic Character Hair / Cap / Hijab ---
  if (customerId === 'ayah') {
    headMeshGroup.add(buildAyahCurlyHair(palette.hair, disposables));
  } else if (customerId === 'ibu') {
    const { headHijab, neckDrape } = buildIbuHijab(disposables);
    headMeshGroup.add(headHijab);
    bodyGroup.add(neckDrape);
  } else {
    headMeshGroup.add(buildBackwardsCap(palette, disposables));
  }

  // --- 3D Reaction VFX Group ---
  const vfxGroup = new THREE.Group();
  root.add(vfxGroup);

  const steamMat = new THREE.MeshStandardMaterial({
    color: 0xfff5ec,
    emissive: 0xff8a65,
    emissiveIntensity: 0.45,
    roughness: 0.9,
    transparent: true,
    opacity: 0.92,
  });
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff4518 });
  const stinkMat = new THREE.MeshStandardMaterial({
    color: 0x99cc2a,
    emissive: 0x456b08,
    emissiveIntensity: 0.52,
    roughness: 0.35,
    transparent: true,
    opacity: 0.9,
  });
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xffd43b,
    emissive: 0xb87800,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.6,
  });
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0xff5a8a,
    emissive: 0x99123a,
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const sweatMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.3,
    roughness: 0.1,
  });
  disposables.push(steamMat, flameMat, stinkMat, starMat, heartMat, sweatMat);

  // 1) Spicy ear steam plumes & fiery cones
  const spicyVfx = new THREE.Group();
  spicyVfx.visible = false;
  const steamPuffs: Array<{ mesh: THREE.Mesh; side: number; idx: number }> = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18 + i * 0.05, 10, 8), steamMat);
      spicyVfx.add(puff);
      steamPuffs.push({ mesh: puff, side, idx: i });
    }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.52, 7), flameMat);
    flame.position.set(side * 1.08, 2.7, 0.12);
    flame.rotation.z = -side * 0.65;
    spicyVfx.add(flame);
  }
  vfxGroup.add(spicyVfx);

  // 2) Gross green stink bubbles + orbiting dizzy halo
  const grossVfx = new THREE.Group();
  grossVfx.visible = false;
  const stinkBubbles: Array<{ mesh: THREE.Mesh; angle: number; speed: number; baseH: number }> = [];
  for (let i = 0; i < 5; i++) {
    const bubble = new THREE.Mesh(
      new THREE.SphereGeometry(0.13 + (i % 3) * 0.05, 10, 8),
      stinkMat,
    );
    grossVfx.add(bubble);
    stinkBubbles.push({
      mesh: bubble,
      angle: (i / 5) * Math.PI * 2,
      speed: 1.5 + (i % 2) * 0.6,
      baseH: 2.3 + (i % 3) * 0.45,
    });
  }
  const dizzyOrbit = new THREE.Group();
  dizzyOrbit.position.set(0, 3.68, 0.08);
  for (let i = 0; i < 3; i++) {
    const s = buildStarMesh(starMat, 0.18);
    const a = (i / 3) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.72, 0, Math.sin(a) * 0.52);
    dizzyOrbit.add(s);
  }
  grossVfx.add(dizzyOrbit);
  vfxGroup.add(grossVfx);

  // 3) Delicious orbiting stars & floating hearts hovering gracefully above crown (never crosses face!)
  const deliciousVfx = new THREE.Group();
  deliciousVfx.visible = false;
  const celebOrbit = new THREE.Group();
  celebOrbit.position.set(0, 3.82, 0.0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const item = i % 2 === 0 ? buildStarMesh(starMat, 0.22) : buildHeartMesh(heartMat, 0.2);
    item.position.set(Math.cos(a) * 1.12, (i % 2) * 0.22, Math.sin(a) * 0.58);
    celebOrbit.add(item);
  }
  deliciousVfx.add(celebOrbit);
  vfxGroup.add(deliciousVfx);

  // 4) Tiny awkward blue sweat drop on temple
  const tinyVfx = new THREE.Group();
  tinyVfx.visible = false;
  const sweatDrop = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), sweatMat);
  sweatDrop.scale.set(0.75, 1.38, 0.65);
  sweatDrop.position.set(0.84, 2.95, 0.68);
  tinyVfx.add(sweatDrop);
  vfxGroup.add(tinyVfx);

  // Smoothed state variables
  let curMouthOpen = 0;
  let curCheekPuff = 0;
  let curBrowTilt = 0;
  let curBrowLift = 0;
  let curLidClose = 0;
  let blinkTimer = 1.8;
  let blinkAmt = 0;

  const update = (
    dt: number,
    elapsed: number,
    expression: CustomerExpression,
    mouthOpenTarget: number,
  ): void => {
    const d = Math.min(0.05, Math.max(0.001, dt));

    blinkTimer -= d;
    if (blinkTimer <= 0) {
      blinkTimer = 2.6 + (Math.sin(elapsed * 7.3) + 1) * 1.1;
    }
    const wantBlink = blinkTimer < 0.14 ? 1 : 0;
    blinkAmt = THREE.MathUtils.damp(blinkAmt, wantBlink, 24, d);

    // 1) Smooth skin & blush tint transitions
    let targetSkin = baseSkinColor;
    let targetEmissive = _colorZero;
    let targetEmissiveInt = 0;
    let targetBlush = new THREE.Color(palette.blush);
    let targetBlushOp = 0.4;

    if (expression === 'spicy') {
      targetSkin = _colorSpicySkin;
      targetEmissive = _colorSpicyEmissive;
      targetEmissiveInt = 0.44;
      targetBlush = _colorSpicyBlush;
      targetBlushOp = 0.85;
    } else if (expression === 'gross') {
      targetSkin = _colorGrossSkin;
      targetEmissive = _colorGrossEmissive;
      targetEmissiveInt = 0.38;
      targetBlush = _colorGrossBlush;
      targetBlushOp = 0.72;
    } else if (expression === 'tiny') {
      targetSkin = _colorTinySkin;
      targetBlushOp = 0.18;
    } else if (expression === 'delicious') {
      targetEmissive = _colorDeliciousEmissive;
      targetEmissiveInt = 0.22;
      targetBlushOp = 0.65;
    } else if (expression === 'good' || expression === 'eager') {
      targetBlushOp = 0.56;
    }

    _targetSkinColor.copy(targetSkin);
    _targetEmissive.copy(targetEmissive);
    _targetBlush.copy(targetBlush);

    const colorSpeed = expression === 'spicy' || expression === 'gross' ? 9.5 : 5.5;
    skinMat.color.lerp(_targetSkinColor, 1 - Math.exp(-colorSpeed * d));
    skinMat.emissive.lerp(_targetEmissive, 1 - Math.exp(-colorSpeed * d));
    skinMat.emissiveIntensity = THREE.MathUtils.damp(
      skinMat.emissiveIntensity,
      targetEmissiveInt,
      colorSpeed,
      d,
    );
    blushMat.color.lerp(_targetBlush, 1 - Math.exp(-colorSpeed * d));
    blushMat.opacity = THREE.MathUtils.damp(blushMat.opacity, targetBlushOp, colorSpeed, d);

    // 2) Mouth openness, idle smile, jaw drop, tongue pant, gross grimace
    const mouthGoal =
      expression === 'spicy'
        ? 0.78 + Math.sin(elapsed * 20) * 0.14
        : expression === 'gross'
          ? 0.0
          : expression === 'delicious'
            ? 0.85
            : expression === 'good'
              ? 0.48
              : expression === 'tiny'
                ? 0.04
                : expression === 'idle'
                  ? 0.0
                  : Math.min(1, Math.max(0, mouthOpenTarget));

    curMouthOpen = THREE.MathUtils.damp(curMouthOpen, mouthGoal, 16, d);

    const puffGoal =
      expression === 'chewing'
        ? 0.55 + Math.abs(Math.sin(elapsed * 14)) * 0.45
        : expression === 'gross'
          ? 0.85 + Math.sin(elapsed * 18) * 0.12
          : 0;
    curCheekPuff = THREE.MathUtils.damp(curCheekPuff, puffGoal, 12, d);

    for (const c of blushCheeks) {
      const s = 1 + curCheekPuff * 0.25;
      c.scale.set(1.08 * s, 0.62 * s, 0.16 + curCheekPuff * 0.18);
    }

    jawGroup.position.y = -0.45 - curMouthOpen * 0.23;
    jawGroup.scale.set(1 + curCheekPuff * 0.08, 1, 1);

    const showGrossMouth = expression === 'gross';
    const showIdleSmile = !showGrossMouth && curMouthOpen < 0.1 && expression !== 'tiny';
    const showOpenMouth = !showGrossMouth && !showIdleSmile;

    grossMouth.visible = showGrossMouth;
    idleSmile.visible = showIdleSmile;
    mouthCavity.visible = showOpenMouth;
    lipRing.visible = showOpenMouth;
    upperTeeth.visible = showOpenMouth && expression !== 'tiny';
    lowerTeeth.visible = showOpenMouth && curMouthOpen > 0.36;
    tongue.visible = showOpenMouth && (curMouthOpen > 0.24 || expression === 'spicy');

    if (showGrossMouth) {
      grossMouth.position.y = -0.02 + Math.sin(elapsed * 22) * 0.02;
      grossMouth.scale.set(0.95 + Math.sin(elapsed * 16) * 0.08, 1, 1);
    } else if (showOpenMouth) {
      const mw = expression === 'tiny' ? 0.56 : expression === 'delicious' ? 1.15 : 0.9 + curMouthOpen * 0.2;
      const mh = expression === 'tiny' ? 0.18 : 0.32 + curMouthOpen * 0.92;
      mouthCavity.scale.set(mw, mh, 0.36 + curMouthOpen * 0.14);
      lipRing.scale.set(mw, mh * 1.03, 0.65);
      mouthGroup.rotation.z = expression === 'tiny' ? -0.14 : 0;

      upperTeeth.position.y = 0.08 + curMouthOpen * 0.15;
      lowerTeeth.position.y = -0.08 - curMouthOpen * 0.15;

      if (expression === 'spicy') {
        tongue.scale.set(1.18, 0.45, 2.55 + Math.sin(elapsed * 22) * 0.4);
        tongue.position.set(0, -0.16 - curMouthOpen * 0.1, 0.24);
      } else {
        tongue.scale.set(1.06, 0.48, 1.18);
        tongue.position.set(0, -0.1 - curMouthOpen * 0.1, 0.05);
      }
    } else {
      mouthGroup.rotation.z = 0;
    }

    // 3) Expressive eyes, happy arcs, wincing X-eyes, tears & eyebrows
    const wantHappyEyes = expression === 'delicious' || expression === 'good';
    const wantSquintX = expression === 'spicy' || expression === 'gross';
    const wantTears = expression === 'spicy';

    let browTiltGoal = 0;
    let browLiftGoal = 0;
    let lidCloseGoal = 0;

    if (expression === 'eager') {
      browLiftGoal = 0.1;
      browTiltGoal = 0.06;
    } else if (expression === 'spicy') {
      browTiltGoal = -0.45;
      browLiftGoal = -0.06;
    } else if (expression === 'gross') {
      browTiltGoal = 0.38;
      browLiftGoal = -0.07;
      lidCloseGoal = 0.55;
    } else if (expression === 'delicious') {
      browLiftGoal = 0.1;
      browTiltGoal = 0.14;
    } else if (expression === 'tiny') {
      browTiltGoal = 0.26;
      browLiftGoal = -0.02;
      lidCloseGoal = 0.3;
    } else if (expression === 'chewing') {
      browLiftGoal = 0.04;
    }

    curBrowTilt = THREE.MathUtils.damp(curBrowTilt, browTiltGoal, 14, d);
    curBrowLift = THREE.MathUtils.damp(curBrowLift, browLiftGoal, 14, d);
    curLidClose = THREE.MathUtils.damp(curLidClose, lidCloseGoal, 14, d);

    const eyesArr: Array<[EyeParts, number]> = [
      [leftEye, -1],
      [rightEye, 1],
    ];
    for (const [eye, side] of eyesArr) {
      eye.happyArc.visible = wantHappyEyes;
      eye.squintX.visible = wantSquintX;
      eye.tearDrop.visible = wantTears;

      const hideNormalEyes = wantHappyEyes || wantSquintX;
      eye.ball.visible = !hideNormalEyes;
      eye.lash.visible = !hideNormalEyes;
      eye.iris.visible = !hideNormalEyes;
      eye.upperLid.visible = !hideNormalEyes;
      eye.lowerLid.visible = !hideNormalEyes;

      if (!hideNormalEyes) {
        const lidAmt = Math.min(1, Math.max(curLidClose, blinkAmt));
        eye.upperLid.rotation.x = THREE.MathUtils.lerp(-1.35, -0.05, lidAmt);
        eye.lowerLid.rotation.x = THREE.MathUtils.lerp(1.35, 0.72, curLidClose * 0.8);
      }

      if (wantTears) {
        const dropPulse = 0.9 + Math.abs(Math.sin(elapsed * 12 + side)) * 0.45;
        eye.tearDrop.scale.set(0.9 * dropPulse, 1.38 * dropPulse, 0.72);
        eye.tearDrop.position.y = -0.15 - ((elapsed * 0.3 + (side > 0 ? 0.5 : 0)) % 0.14);
      }

      eye.brow.position.y = 0.45 + curBrowLift;
      eye.brow.rotation.z = Math.PI / 2 + side * curBrowTilt;
      if (expression === 'tiny' && side === 1) {
        eye.brow.position.y += 0.06;
      }
      if (expression === 'gross') {
        eye.squintX.rotation.z = Math.sin(elapsed * 18 + side) * 0.12;
      } else {
        eye.squintX.rotation.z = 0;
      }
    }

    // 4) Dynamic full-body pose, head motion & articulated arms
    let headBobY = 2.52 + Math.sin(elapsed * 2.8) * 0.035;
    let headRotX = 0;
    let headRotY = 0;
    let headRotZ = Math.sin(elapsed * 1.4) * 0.03;
    let bodyY = Math.sin(elapsed * 2.8) * 0.03;
    let bodyBreath = 1 + Math.sin(elapsed * 2.8) * 0.025;

    let lShX = 0.25, lShZ = -0.3 + Math.sin(elapsed * 3.4) * 0.08, lElX = -0.45;
    let rShX = 0.25, rShZ = 0.3 - Math.sin(elapsed * 3.4) * 0.08, rElX = -0.45;

    if (expression === 'eager') {
      headRotX = 0.12;
      headBobY = 2.58 + Math.sin(elapsed * 9) * 0.04;
      lShX = 0.85; lShZ = -0.58; lElX = -0.95;
      rShX = 0.85; rShZ = 0.58; rElX = -0.95;
    } else if (expression === 'chewing') {
      headRotX = Math.sin(elapsed * 15) * 0.16;
      headBobY = 2.54 + Math.abs(Math.sin(elapsed * 15)) * 0.08;
      lShX = 1.0; lShZ = -0.48; lElX = -1.1;
      rShX = 1.0; rShZ = 0.48; rElX = -1.1;
    } else if (expression === 'spicy') {
      headRotY = Math.sin(elapsed * 26) * 0.24;
      headRotZ = Math.sin(elapsed * 18) * 0.08;
      headBobY = 2.55 + Math.abs(Math.sin(elapsed * 16)) * 0.08;
      bodyY = Math.abs(Math.sin(elapsed * 16)) * 0.06;
      lShX = 1.35; lShZ = -0.18 + Math.sin(elapsed * 28) * 0.22; lElX = -1.55;
      rShX = 1.35; rShZ = 0.18 - Math.sin(elapsed * 28) * 0.22; rElX = -1.55;
    } else if (expression === 'gross') {
      headRotX = 0.18;
      headRotY = Math.sin(elapsed * 19) * 0.14;
      headRotZ = Math.sin(elapsed * 24) * 0.11;
      headBobY = 2.42 + Math.sin(elapsed * 20) * 0.03;
      bodyY = -0.08 + Math.sin(elapsed * 22) * 0.025;
      lShX = 1.2; lShZ = -0.42; lElX = -1.65;
      rShX = 1.2; rShZ = 0.42; rElX = -1.65;
    } else if (expression === 'delicious') {
      const j = Math.abs(Math.sin(elapsed * 7.5));
      headBobY = 2.55 + j * 0.22;
      bodyY = j * 0.2;
      headRotZ = Math.sin(elapsed * 7.5) * 0.09;
      lShX = 2.4; lShZ = -0.35 - j * 0.22; lElX = -0.4;
      rShX = 2.4; rShZ = 0.35 + j * 0.22; rElX = -0.4;
    } else if (expression === 'good') {
      const n = Math.sin(elapsed * 5.2);
      headRotX = n * 0.08;
      headBobY = 2.54 + Math.abs(n) * 0.06;
      lShX = 1.9; lShZ = -0.52; lElX = -0.3;
      rShX = 1.9; rShZ = 0.52; rElX = -0.3;
    } else if (expression === 'tiny') {
      bodyY = 0.02;
      headRotZ = 0.16;
      lShX = 0.45; lShZ = -0.95; lElX = -1.25;
      rShX = 0.45; rShZ = 0.95; rElX = -1.25;
    }

    headPivot.position.y = THREE.MathUtils.damp(headPivot.position.y, headBobY, 14, d);
    headPivot.rotation.x = THREE.MathUtils.damp(headPivot.rotation.x, headRotX, 14, d);
    headPivot.rotation.y = THREE.MathUtils.damp(headPivot.rotation.y, headRotY, 18, d);
    headPivot.rotation.z = THREE.MathUtils.damp(headPivot.rotation.z, headRotZ, 16, d);

    bodyGroup.position.y = THREE.MathUtils.damp(bodyGroup.position.y, bodyY, 12, d);
    bodyGroup.scale.set(bodyBreath, 1, bodyBreath);

    leftArm.shoulder.rotation.x = THREE.MathUtils.damp(leftArm.shoulder.rotation.x, -lShX, 14, d);
    leftArm.shoulder.rotation.z = THREE.MathUtils.damp(leftArm.shoulder.rotation.z, lShZ, 14, d);
    leftArm.elbow.rotation.x = THREE.MathUtils.damp(leftArm.elbow.rotation.x, lElX, 14, d);

    rightArm.shoulder.rotation.x = THREE.MathUtils.damp(rightArm.shoulder.rotation.x, -rShX, 14, d);
    rightArm.shoulder.rotation.z = THREE.MathUtils.damp(rightArm.shoulder.rotation.z, rShZ, 14, d);
    rightArm.elbow.rotation.x = THREE.MathUtils.damp(rightArm.elbow.rotation.x, rElX, 14, d);

    // 5) Animate Reaction 3D VFX
    spicyVfx.visible = expression === 'spicy';
    if (spicyVfx.visible) {
      for (const { mesh, side, idx } of steamPuffs) {
        const cycle = (elapsed * 2.2 + idx * 0.33) % 1;
        mesh.position.set(
          side * (0.98 + cycle * 0.92),
          2.55 + cycle * 0.72,
          0.1 + Math.sin(elapsed * 12 + idx) * 0.12,
        );
        const s = 0.55 + cycle * 0.95 * (1 - cycle * 0.5);
        mesh.scale.setScalar(s);
      }
    }

    grossVfx.visible = expression === 'gross';
    if (grossVfx.visible) {
      dizzyOrbit.rotation.y = elapsed * 4.2;
      dizzyOrbit.rotation.z = Math.sin(elapsed * 3.5) * 0.12;
      for (const b of stinkBubbles) {
        const cycle = (elapsed * 0.9 + b.angle) % 1;
        const a = b.angle + elapsed * b.speed * 0.4;
        b.mesh.position.set(
          Math.cos(a) * (1.05 + Math.sin(elapsed * 4 + b.angle) * 0.16),
          b.baseH + cycle * 1.1,
          Math.sin(a) * 0.65,
        );
        const s = 0.6 + Math.sin(cycle * Math.PI) * 0.65;
        b.mesh.scale.setScalar(s);
      }
    }

    deliciousVfx.visible = expression === 'delicious';
    if (deliciousVfx.visible) {
      celebOrbit.rotation.y = elapsed * 2.6;
      celebOrbit.position.y = 3.82 + Math.sin(elapsed * 4) * 0.14;
    }

    tinyVfx.visible = expression === 'tiny';
    if (tinyVfx.visible) {
      const slide = (elapsed * 0.65) % 1;
      sweatDrop.position.y = 3.02 - slide * 0.32;
    }
  };

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    root,
    mouthWorldOffset: new THREE.Vector3(0, 2.22, 0.95),
    update,
    dispose,
  };
}
