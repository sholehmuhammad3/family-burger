import * as THREE from 'three';
import { buildCustomer3DRig, type CustomerRig } from './customerRig';
import type { CustomerId, GateSpec, IngredientKind, ObstacleSpec } from './types';
import {
  createCheckerTexture,
  createFinishSignTexture,
  createGateTexture,
  createPattyTexture,
  createShadowTexture,
  createTomatoTexture,
} from './textures';

export interface SharedAssets {
  anisotropy: number;
  shadowTex: THREE.CanvasTexture;
  pattyTex: THREE.CanvasTexture;
  tomatoTex: THREE.CanvasTexture;
  checkerTex: THREE.CanvasTexture;
  materials: Record<string, THREE.Material>;
  disposables: Array<{ dispose: () => void }>;
}

export function createSharedAssets(anisotropy: number): SharedAssets {
  const shadowTex = createShadowTexture();
  const pattyTex = createPattyTexture(anisotropy);
  const tomatoTex = createTomatoTexture(anisotropy);
  const checkerTex = createCheckerTexture('#D93829', '#FFF6E6', 6, 1, anisotropy);

  const materials: Record<string, THREE.Material> = {
    bun: new THREE.MeshStandardMaterial({ color: 0xc97024, roughness: 0.52, metalness: 0.02 }),
    bunInner: new THREE.MeshStandardMaterial({ color: 0xe6ad60, roughness: 0.85, metalness: 0 }),
    sesame: new THREE.MeshStandardMaterial({ color: 0xfff0be, roughness: 0.45, metalness: 0 }),
    patty: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: pattyTex,
      roughness: 0.84,
      metalness: 0.04,
    }),
    cheese: new THREE.MeshStandardMaterial({
      color: 0xf6a60d,
      emissive: 0x452400,
      emissiveIntensity: 0.16,
      roughness: 0.62,
      metalness: 0.0,
    }),
    lettuce: new THREE.MeshStandardMaterial({
      color: 0x2ea027,
      roughness: 0.62,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
    tomatoSide: new THREE.MeshStandardMaterial({ color: 0xdf3124, roughness: 0.24, metalness: 0.04 }),
    tomatoTop: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tomatoTex,
      roughness: 0.2,
      metalness: 0.04,
    }),
    eggWhite: new THREE.MeshStandardMaterial({ color: 0xfffdf5, roughness: 0.45, metalness: 0 }),
    eggYolk: new THREE.MeshStandardMaterial({ color: 0xffa808, roughness: 0.14, metalness: 0.02 }),
    bacon: new THREE.MeshStandardMaterial({ color: 0xb93729, roughness: 0.48, metalness: 0.05 }),
    baconFat: new THREE.MeshStandardMaterial({ color: 0xf5d6bc, roughness: 0.38, metalness: 0 }),
    onion: new THREE.MeshStandardMaterial({ color: 0xa64ca6, roughness: 0.32, metalness: 0 }),
    onionInner: new THREE.MeshStandardMaterial({ color: 0xf4dcf4, roughness: 0.35, metalness: 0 }),
    chili: new THREE.MeshStandardMaterial({
      color: 0xff2214,
      emissive: 0x550600,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.05,
    }),
    chiliStem: new THREE.MeshStandardMaterial({ color: 0x2f8a2e, roughness: 0.65, metalness: 0 }),
    poop: new THREE.MeshStandardMaterial({ color: 0x6f4320, roughness: 0.42, metalness: 0.04 }),
    stink: new THREE.MeshStandardMaterial({
      color: 0xa3e635,
      emissive: 0x4d7c0f,
      emissiveIntensity: 0.4,
      roughness: 0.5,
      transparent: true,
      opacity: 0.85,
    }),
    mud: new THREE.MeshStandardMaterial({ color: 0x57402e, roughness: 0.28, metalness: 0.06 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xdfe4ea, roughness: 0.22, metalness: 0.88 }),
    woodLight: new THREE.MeshStandardMaterial({ color: 0xdca468, roughness: 0.58, metalness: 0.02 }),
    redPaint: new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.32, metalness: 0.08 }),
    creamPaint: new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.48, metalness: 0.02 }),
    darkIron: new THREE.MeshStandardMaterial({ color: 0x2f2d32, roughness: 0.55, metalness: 0.68 }),
    burnerCoil: new THREE.MeshStandardMaterial({
      color: 0xff5a1f,
      emissive: 0xff3b00,
      emissiveIntensity: 1.4,
      roughness: 0.35,
    }),
    gold: new THREE.MeshStandardMaterial({ color: 0xffcc33, roughness: 0.24, metalness: 0.72 }),
    plate: new THREE.MeshStandardMaterial({ color: 0xfefaf2, roughness: 0.18, metalness: 0.06 }),
    plateRim: new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.28, metalness: 0.08 }),
    shadow: new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  };

  return {
    anisotropy,
    shadowTex,
    pattyTex,
    tomatoTex,
    checkerTex,
    materials,
    disposables: [shadowTex, pattyTex, tomatoTex, checkerTex, ...Object.values(materials)],
  };
}

/** Bottom bun with serving plate underneath so it slides cleanly down the conveyor. */
export function buildBottomBunWithPlate(assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();

  // Contact shadow disc
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1.18, 24), assets.materials.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  // Ceramic diner plate
  const platePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.84, 0),
    new THREE.Vector2(1.06, 0.09),
    new THREE.Vector2(1.08, 0.12),
    new THREE.Vector2(0.95, 0.12),
    new THREE.Vector2(0.8, 0.06),
    new THREE.Vector2(0, 0.06),
  ];
  const plateGeo = new THREE.LatheGeometry(platePts, 24);
  const plate = new THREE.Mesh(plateGeo, assets.materials.plate);
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);

  // Red diner accent rim around plate edge
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.025, 8, 28), assets.materials.plateRim);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.11;
  group.add(rim);

  // Bottom toasted brioche bun
  const bunGeo = new THREE.CylinderGeometry(0.76, 0.72, 0.24, 20);
  const bun = new THREE.Mesh(bunGeo, assets.materials.bun);
  bun.position.y = 0.18;
  bun.castShadow = true;
  bun.receiveShadow = true;
  group.add(bun);

  // Lighter toasted top face
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.74, 20), assets.materials.bunInner);
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.303;
  group.add(face);

  return group;
}

/** Domed brioche top bun dotted with sesame seeds. */
export function buildTopBun(assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();
  const domePts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.76, 0),
    new THREE.Vector2(0.79, 0.1),
    new THREE.Vector2(0.74, 0.28),
    new THREE.Vector2(0.56, 0.44),
    new THREE.Vector2(0.26, 0.53),
    new THREE.Vector2(0, 0.55),
  ];
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domePts, 24), assets.materials.bun);
  dome.castShadow = true;
  dome.receiveShadow = true;
  group.add(dome);

  // Subtle rim cushion
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.75, 0.04, 20), assets.materials.bunInner);
  base.position.y = 0.015;
  group.add(base);

  // Sesame seeds arranged in rings on top dome
  const seedGeo = new THREE.SphereGeometry(0.036, 7, 5);
  seedGeo.scale(1.5, 0.55, 0.85);
  for (let r = 0; r < 3; r++) {
    const count = r === 0 ? 1 : r === 1 ? 7 : 12;
    const radius = r === 0 ? 0 : r === 1 ? 0.28 : 0.52;
    const y = r === 0 ? 0.54 : r === 1 ? 0.49 : 0.36;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + r * 0.4;
      const seed = new THREE.Mesh(seedGeo, assets.materials.sesame);
      seed.position.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
      seed.rotation.set(0.35 * Math.sin(a), -a, -0.35 * Math.cos(a));
      group.add(seed);
    }
  }
  return group;
}

/** Builds a wavy ruffled lettuce ring mesh. */
function createLettuceGeometry(): THREE.BufferGeometry {
  const geo = new THREE.CylinderGeometry(0.84, 0.82, 0.09, 28, 1, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const dist = Math.hypot(x, z);
    if (dist > 0.3) {
      const angle = Math.atan2(z, x);
      const wave = Math.sin(angle * 7) * 0.06 + Math.cos(angle * 11) * 0.03;
      const flare = 1 + Math.sin(angle * 6) * 0.1;
      pos.setXYZ(i, x * flare, y + wave, z * flare);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

let cachedLettuceGeo: THREE.BufferGeometry | null = null;

/** Builds a multi-part composite 3D ingredient pivoted cleanly at bottom-center (y = 0). */
export function buildIngredientMesh(kind: IngredientKind, assets: SharedAssets): THREE.Group {
  const g = new THREE.Group();

  switch (kind) {
    case 'patty': {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.72, 0.22, 20), assets.materials.patty);
      core.position.y = 0.12;
      core.castShadow = true;
      core.receiveShadow = true;
      g.add(core);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.075, 8, 22), assets.materials.patty);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.12;
      g.add(rim);
      break;
    }
    case 'cheese': {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 1.36), assets.materials.cheese);
      slab.position.y = 0.055;
      slab.rotation.y = Math.PI * 0.25;
      slab.castShadow = true;
      g.add(slab);
      // Seamless connected melting corner flaps slightly overhanging the slab edges
      const flapGeo = new THREE.BoxGeometry(0.32, 0.14, 0.32);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const droop = new THREE.Mesh(flapGeo, assets.materials.cheese);
        droop.position.set(Math.cos(a) * 0.72, 0.005, Math.sin(a) * 0.72);
        droop.rotation.set(Math.sin(a) * 0.42, -a + Math.PI * 0.25, -Math.cos(a) * 0.42);
        g.add(droop);
      }
      break;
    }
    case 'lettuce': {
      if (!cachedLettuceGeo) cachedLettuceGeo = createLettuceGeometry();
      const leaf = new THREE.Mesh(cachedLettuceGeo, assets.materials.lettuce);
      leaf.position.y = 0.07;
      leaf.castShadow = true;
      g.add(leaf);
      break;
    }
    case 'tomato': {
      for (const offset of [
        [-0.24, 0, 0.1],
        [0.24, 0.04, -0.08],
      ]) {
        const slice = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.09, 18),
          [assets.materials.tomatoSide, assets.materials.tomatoTop, assets.materials.tomatoTop],
        );
        slice.position.set(offset[0], 0.05 + offset[1], offset[2]);
        slice.castShadow = true;
        g.add(slice);
      }
      break;
    }
    case 'egg': {
      const white = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.72, 0.07, 18), assets.materials.eggWhite);
      white.scale.set(1.08, 1, 0.9);
      white.position.y = 0.04;
      white.castShadow = true;
      g.add(white);
      const lobe = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.065, 14), assets.materials.eggWhite);
      lobe.position.set(0.32, 0.038, 0.24);
      g.add(lobe);
      const yolk = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
        assets.materials.eggYolk,
      );
      yolk.position.set(-0.04, 0.06, -0.02);
      g.add(yolk);
      break;
    }
    case 'bacon': {
      for (const side of [-1, 1]) {
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.78, 0.05, side * 0.24),
          new THREE.Vector3(-0.35, 0.1, side * 0.18),
          new THREE.Vector3(0.05, 0.04, side * 0.28),
          new THREE.Vector3(0.42, 0.11, side * 0.16),
          new THREE.Vector3(0.78, 0.05, side * 0.24),
        ]);
        const strip = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.11, 6, false), assets.materials.bacon);
        strip.scale.set(1, 0.42, 1.35);
        strip.castShadow = true;
        g.add(strip);

        const fat = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.05, 5, false), assets.materials.baconFat);
        fat.scale.set(1, 0.48, 0.6);
        fat.position.y = 0.015;
        g.add(fat);
      }
      break;
    }
    case 'onion': {
      for (const [ox, oz, rad] of [
        [-0.22, -0.1, 0.36],
        [0.24, 0.12, 0.32],
        [0.0, -0.22, 0.24],
      ]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.055, 8, 18), assets.materials.onion);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(ox, 0.06, oz);
        g.add(ring);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(rad - 0.065, 0.032, 6, 16), assets.materials.onionInner);
        inner.rotation.x = Math.PI / 2;
        inner.position.set(ox, 0.06, oz);
        g.add(inner);
      }
      break;
    }
    case 'chili': {
      // Crossed glossy red chili peppers (Cabai Merah!)
      for (const side of [-1, 1]) {
        const pepperGroup = new THREE.Group();
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.55, 0.08, 0),
          new THREE.Vector3(-0.2, 0.14, 0.12 * side),
          new THREE.Vector3(0.24, 0.1, 0.08 * side),
          new THREE.Vector3(0.58, 0.05, -0.14 * side),
        ]);
        const body = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.11, 8, false), assets.materials.chili);
        body.castShadow = true;
        pepperGroup.add(body);

        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 8), assets.materials.chili);
        tip.position.set(0.68, 0.04, -0.19 * side);
        tip.rotation.z = -Math.PI * 0.48;
        tip.rotation.y = 0.25 * side;
        pepperGroup.add(tip);

        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.22, 6), assets.materials.chiliStem);
        stem.position.set(-0.62, 0.13, 0);
        stem.rotation.z = 0.72;
        pepperGroup.add(stem);

        pepperGroup.rotation.y = side * 0.55;
        pepperGroup.position.set(side * 0.12, 0.01, side * 0.14);
        g.add(pepperGroup);
      }
      break;
    }
    case 'poop': {
      // Classic comical 3-tier brown swirl (Kotoran) + floating stink bubbles
      const tiers: Array<[number, number, number]> = [
        [0.42, 0.14, 0.11],
        [0.29, 0.095, 0.25],
        [0.16, 0.068, 0.37],
      ];
      for (const [r, tube, y] of tiers) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 18), assets.materials.poop);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = y;
        ring.castShadow = true;
        g.add(ring);
      }
      const peak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 10), assets.materials.poop);
      peak.position.set(0.02, 0.49, 0);
      peak.rotation.z = -0.22;
      g.add(peak);

      // Comical cartoon eyes for immediate personality
      const eyeMat = assets.materials.eggWhite;
      const pupilMat = assets.materials.darkIron;
      for (const ex of [-0.14, 0.14]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), eyeMat);
        eye.position.set(ex, 0.24, 0.38);
        g.add(eye);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042, 6, 6), pupilMat);
        pupil.position.set(ex, 0.24, 0.445);
        g.add(pupil);
      }

      // Floating green stink dots
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 6), assets.materials.stink);
        puff.position.set(Math.cos(a) * 0.48, 0.56 + i * 0.09, Math.sin(a) * 0.35);
        g.add(puff);
      }
      break;
    }
    case 'mud': {
      // Gooey dark mud splat clump
      const main = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.78, 0.14, 12), assets.materials.mud);
      main.position.y = 0.07;
      g.add(main);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        const blob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), assets.materials.mud);
        blob.scale.set(1.2, 0.55, 1.0);
        blob.position.set(Math.cos(a) * 0.52, 0.09, Math.sin(a) * 0.5);
        g.add(blob);
      }
      const stink = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), assets.materials.stink);
      stink.position.set(0.25, 0.34, 0.15);
      g.add(stink);
      break;
    }
  }

  return g;
}

/** Wrap a track pickup with a floating contact shadow and subtle tilt pedestal. */
export function buildPickupGroup(kind: IngredientKind, assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.74, 16), assets.materials.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  const inner = buildIngredientMesh(kind, assets);
  inner.position.y = 0.32;
  inner.scale.setScalar(1.08);
  group.add(inner);
  group.userData.inner = inner;

  // Bright hazard ring under gross pickups for unmistakable warning contrast
  if (kind === 'poop' || kind === 'mud') {
    const warn = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.84, 20),
      assets.materials.stink,
    );
    warn.rotation.x = -Math.PI / 2;
    warn.position.y = 0.03;
    group.add(warn);
  } else if (kind === 'chili') {
    const glow = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.82, 20),
      assets.materials.burnerCoil,
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.03;
    group.add(glow);
  }

  return group;
}

/** Translucent glossy multiplier/topping choice gate. */
export function buildGateMesh(gate: GateSpec, assets: SharedAssets): {
  group: THREE.Group;
  tex: THREE.CanvasTexture;
} {
  const group = new THREE.Group();
  const w = gate.width;
  const h = 3.2;
  const tex = createGateTexture(gate, assets.anisotropy);

  // Translucent acrylic panel
  const panelMat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity: 0.94,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.14, h - 0.25), panelMat);
  panel.position.y = h * 0.52;
  panel.rotation.y = Math.PI;
  panel.renderOrder = 2;
  group.add(panel);

  // Chrome left/right upright posts + top bar
  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, h + 0.15, 10);
  for (const px of [-w * 0.5, w * 0.5]) {
    const post = new THREE.Mesh(postGeo, assets.materials.chrome);
    post.position.set(px, (h + 0.15) * 0.5, 0);
    post.castShadow = true;
    group.add(post);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), assets.materials.gold);
    cap.position.set(px, h + 0.2, 0);
    group.add(cap);
  }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 0.2, 0.22), assets.materials.chrome);
  bar.position.y = h + 0.08;
  group.add(bar);

  return { group, tex };
}

/** Composite 3D obstacles with clear silhouette contrast. */
export function buildObstacleMesh(obs: ObstacleSpec, assets: SharedAssets): THREE.Group {
  const group = new THREE.Group();

  const shadow = new THREE.Mesh(new THREE.CircleGeometry(obs.width * 0.6, 16), assets.materials.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  if (obs.kind === 'rolling_pin') {
    const roller = new THREE.Group();
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, obs.width * 0.85, 16),
      assets.materials.woodLight,
    );
    barrel.rotation.z = Math.PI / 2;
    barrel.position.y = 0.42;
    barrel.castShadow = true;
    roller.add(barrel);

    // Striped red accent band on rolling pin
    for (const bx of [-0.36, 0.36]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.365, 0.035, 8, 18), assets.materials.redPaint);
      band.rotation.y = Math.PI / 2;
      band.position.set(bx, 0.42, 0);
      roller.add(band);
    }
    for (const side of [-1, 1]) {
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.14, 0.48, 10),
        assets.materials.redPaint,
      );
      handle.rotation.z = Math.PI / 2;
      handle.position.set(side * (obs.width * 0.42 + 0.24), 0.42, 0);
      roller.add(handle);
    }
    group.add(roller);
    group.userData.roller = roller;
  } else if (obs.kind === 'burner') {
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width, 0.48, 1.35),
      assets.materials.darkIron,
    );
    base.position.y = 0.24;
    base.castShadow = true;
    group.add(base);

    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width + 0.08, 0.1, 1.43),
      assets.materials.redPaint,
    );
    trim.position.y = 0.1;
    group.add(trim);

    for (const r of [0.24, 0.44]) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 8, 22), assets.materials.burnerCoil);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.51;
      group.add(coil);
    }
    // Glowing warning flames
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 6), assets.materials.burnerCoil);
      flame.position.set(Math.cos(a) * 0.34, 0.68, Math.sin(a) * 0.28);
      group.add(flame);
    }
  } else {
    // Swinging stainless spatula obstacle
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 0.92, 0.14, 1.05),
      assets.materials.chrome,
    );
    blade.position.y = 0.72;
    blade.castShadow = true;
    group.add(blade);

    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(obs.width * 0.96, 0.08, 0.14),
      assets.materials.redPaint,
    );
    tip.position.set(0, 0.72, 0.56);
    group.add(tip);

    const neck = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 1.35, 0.18),
      assets.materials.darkIron,
    );
    neck.position.set(0, 1.42, -0.46);
    group.add(neck);

    const knob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.55, 10),
      assets.materials.redPaint,
    );
    knob.position.set(0, 2.25, -0.46);
    group.add(knob);
  }

  return group;
}

/**
 * Finish-line diner counter featuring a full articulated 3D animated customer
 * character behind the serving tray with dynamic facial expressions & VFX.
 */
export function buildFinishBooth(
  customerId: CustomerId,
  customerName: string,
  assets: SharedAssets,
): {
  group: THREE.Group;
  customerRig: CustomerRig;
  trayAnchor: THREE.Object3D;
  signTex: THREE.CanvasTexture;
} {
  const group = new THREE.Group();

  // Wide wooden diner deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.35, 8.8), assets.materials.woodLight);
  deck.position.set(0, -0.18, 2.75);
  deck.receiveShadow = true;
  group.add(deck);

  // Checkered finish floor strip
  const checkerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: assets.checkerTex,
    roughness: 0.45,
  });
  const finishLine = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.04, 1.15), checkerMat);
  finishLine.position.set(0, 0.025, -0.2);
  group.add(finishLine);

  // Front serving counter
  const counter = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.45, 1.9), assets.materials.creamPaint);
  counter.position.set(0, 0.72, 2.1);
  counter.castShadow = true;
  counter.receiveShadow = true;
  group.add(counter);

  const counterStripe = new THREE.Mesh(new THREE.BoxGeometry(7.26, 0.32, 1.94), assets.materials.redPaint);
  counterStripe.position.set(0, 0.65, 2.1);
  group.add(counterStripe);

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(7.55, 0.18, 2.25), assets.materials.chrome);
  counterTop.position.set(0, 1.5, 2.1);
  counterTop.receiveShadow = true;
  group.add(counterTop);

  // Serving tray anchor on top of the counter
  const trayAnchor = new THREE.Object3D();
  trayAnchor.position.set(0, 1.61, 1.95);
  group.add(trayAnchor);

  // Warm scalloped retro diner backsplash panel behind the 3D customer for rich depth & contrast
  const backPanel = new THREE.Mesh(
    new THREE.BoxGeometry(6.9, 5.4, 0.25),
    assets.materials.creamPaint,
  );
  backPanel.position.set(0, 2.9, 5.15);
  backPanel.receiveShadow = true;
  group.add(backPanel);

  const backTrim = new THREE.Mesh(
    new THREE.BoxGeometry(7.1, 0.28, 0.32),
    assets.materials.redPaint,
  );
  backTrim.position.set(0, 1.5, 5.15);
  group.add(backTrim);

  // Raised booth awning pillars giving generous headroom for 3D character + VFX
  for (const px of [-3.4, 3.4]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 6.25, 12), assets.materials.chrome);
    pillar.position.set(px, 3.12, 2.8);
    pillar.castShadow = true;
    group.add(pillar);
  }

  // Striped retro diner canopy roof
  const awning = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.72, 3.6), assets.materials.redPaint);
  awning.position.set(0, 6.38, 2.85);
  awning.rotation.x = 0.1;
  awning.castShadow = true;
  group.add(awning);

  const awningTrim = new THREE.Mesh(new THREE.BoxGeometry(8.26, 0.18, 3.66), assets.materials.creamPaint);
  awningTrim.position.set(0, 6.06, 2.85);
  awningTrim.rotation.x = 0.1;
  group.add(awningTrim);

  // Overhead sign banner reading "SAJIKAN KE <NAMA>!"
  const signTex = createFinishSignTexture(customerName, assets.anisotropy);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 1.4), signMat);
  sign.position.set(0, 6.26, 0.96);
  sign.rotation.y = Math.PI;
  group.add(sign);

  // Full sculpted 3D animated customer character standing proudly behind the counter
  const customerRig = buildCustomer3DRig(customerId);
  customerRig.root.position.set(0, 0.72, 3.38);
  customerRig.root.rotation.y = Math.PI; // face -Z down track toward player & camera
  customerRig.root.scale.setScalar(1.18);
  group.add(customerRig.root);

  // Diner condiments on counter flanks
  const ketchup = new THREE.Group();
  const kBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.62, 12), assets.materials.redPaint);
  kBody.position.y = 0.31;
  const kNoz = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 10), assets.materials.creamPaint);
  kNoz.position.y = 0.72;
  ketchup.add(kBody, kNoz);
  ketchup.position.set(-2.55, 1.59, 1.8);
  group.add(ketchup);

  const mustard = new THREE.Group();
  const mBody = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.62, 12), assets.materials.cheese);
  mBody.position.y = 0.31;
  const mNoz = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.22, 10), assets.materials.cheese);
  mNoz.position.y = 0.72;
  mustard.add(mBody, mNoz);
  mustard.position.set(2.55, 1.59, 1.8);
  group.add(mustard);

  return { group, customerRig, trayAnchor, signTex };
}
