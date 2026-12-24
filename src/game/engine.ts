import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from './audio';
import {
  buildBottomBunWithPlate,
  buildFinishBooth,
  buildGateMesh,
  buildIngredientMesh,
  buildObstacleMesh,
  buildPickupGroup,
  buildTopBun,
  createSharedAssets,
  type SharedAssets,
} from './models';
import {
  INGREDIENT_META,
  MAX_VISIBLE_LAYERS,
  TRACK_WIDTH,
  applyGateToStack,
  clampPlayerX,
  computeStackHeightCm,
  computeStackScore,
  evaluateServing,
  generateLevel,
  trimStackByObstacle,
} from './rules';
import type { CustomerExpression } from './customerRig';
import {
  createCheckerTexture,
  createSkyTexture,
  createTrackTexture,
} from './textures';
import {
  CUSTOMERS,
  type CalloutEvent,
  type CustomerId,
  type GamePhase,
  type GateSpec,
  type HudSnapshot,
  type IngredientKind,
  type LevelData,
  type ObstacleSpec,
  type PickupSpec,
} from './types';

interface RuntimePickup {
  spec: PickupSpec;
  mesh: THREE.Group;
  collected: boolean;
}

interface RuntimeGate {
  spec: GateSpec;
  group: THREE.Group;
  tex: THREE.CanvasTexture;
  triggered: boolean;
  pairId: string;
}

interface RuntimeObstacle {
  spec: ObstacleSpec;
  mesh: THREE.Group;
  hit: boolean;
  currentX: number;
}

interface Particle {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
  gravity: number;
}

interface StackLayerVisual {
  kind: IngredientKind;
  mesh: THREE.Group;
  yTarget: number;
  yCurrent: number;
  popScale: number;
}

const MAX_PARTICLES = 120;
const STORAGE_BEST_KEY = 'burger_master_best_v1';
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _v3 = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class BurgerGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private assets: SharedAssets;

  private trackGroup = new THREE.Group();
  private worldPropsGroup = new THREE.Group();
  private dynamicGroup = new THREE.Group();
  private playerRoot = new THREE.Group();
  private stackGroup = new THREE.Group();
  private skyDome!: THREE.Mesh;
  private sunLight!: THREE.DirectionalLight;
  private topBunGroup: THREE.Group | null = null;
  private finishBoothRef: ReturnType<typeof buildFinishBooth> | null = null;

  private trackTexture: THREE.CanvasTexture;
  private sideCheckerTex: THREE.CanvasTexture;
  private skyTex: THREE.CanvasTexture;

  private particleMesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private particleCursor = 0;

  private levelData!: LevelData;
  private phase: GamePhase = 'title';
  private level = 1;
  private preferredCustomer: CustomerId | 'auto' = 'auto';
  private bestScore = 0;
  private hasSwiped = false;

  private layers: IngredientKind[] = [];
  private layerVisuals: StackLayerVisual[] = [];
  private pickups: RuntimePickup[] = [];
  private gates: RuntimeGate[] = [];
  private obstacles: RuntimeObstacle[] = [];

  private playerX = 0;
  private targetPlayerX = 0;
  private playerVelX = 0;
  private playerZ = 0;
  private elapsedTime = 0;
  private servingTime = 0;
  private chompStage = 0;
  private currentExpression: CustomerExpression = 'idle';
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private fovKick = 0;
  private squashY = 1;
  private wobbleAngle = 0;
  private wobbleVel = 0;

  private calloutId = 1;
  private lastCallout: CalloutEvent | null = null;
  private lastHudEmit = 0;
  private lastResult: HudSnapshot['result'] = null;

  private keysHeld = new Set<string>();
  private pointerActive = false;
  private lastPointerX = 0;
  private frameId = 0;
  private isTimeoutFrame = false;
  private disposed = false;
  private lastFrameMs = 0;
  private resizeObserver: ResizeObserver;

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;

    try {
      const saved = Number(localStorage.getItem(STORAGE_BEST_KEY) || '0');
      if (Number.isFinite(saved) && saved > 0) this.bestScore = Math.floor(saved);
    } catch {
      // ignore storage errors
    }

    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xe6cfb2, 42, 138);

    // Sky gradient dome (always centered on camera in tick() so long tracks never clip outside)
    this.skyTex = createSkyTexture();
    this.scene.background = new THREE.Color(0x5fa8eb);
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 18, 14),
      new THREE.MeshBasicMaterial({
        map: this.skyTex,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
      }),
    );
    this.skyDome.renderOrder = -100;
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    // Studio environment reflections (PMREM RoomEnvironment) balanced for sunlit outdoor warmth
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.assets = createSharedAssets(maxAniso);
    this.trackTexture = createTrackTexture(maxAniso);
    this.sideCheckerTex = createCheckerTexture('#C92C22', '#FFF4DE', 1, 32, maxAniso);

    this.camera = new THREE.PerspectiveCamera(56, width / Math.max(height, 1), 0.2, 520);
    this.camera.position.set(0, 6.4, -10.2);
    this.camera.lookAt(0, 1.8, 10);

    // Warm sunlit key + cool sky / warm bounce hemisphere light + crisp rim backlight
    const hemi = new THREE.HemisphereLight(0xaad6ff, 0x9b6b3e, 0.56);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xffe9c2, 1.38);
    this.sunLight.position.set(14, 24, -10);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 85;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -16;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rim = new THREE.DirectionalLight(0xffdfb0, 0.42);
    rim.position.set(-10, 10, 28);
    this.scene.add(rim);

    // Pooled InstancedMesh particle burst buffer (zero per-frame GC)
    const pGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
    const pMat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05 });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        size: 0.001,
        color: new THREE.Color(0xffffff),
        gravity: 16,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.scene.add(this.particleMesh);

    this.scene.add(this.trackGroup);
    this.scene.add(this.worldPropsGroup);
    this.scene.add(this.dynamicGroup);

    // Player root holding plate + bottom bun + growing stack group
    const baseBun = buildBottomBunWithPlate(this.assets);
    this.playerRoot.add(baseBun);
    this.stackGroup.position.y = 0.3;
    this.playerRoot.add(this.stackGroup);
    this.scene.add(this.playerRoot);

    // Load initial level & title showcase stack
    this.loadLevel(1);
    this.seedTitleShowcaseStack();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind input listeners
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.emitSnapshot(true);
    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  private onPointerDown = (e: PointerEvent): void => {
    soundEngine.unlock();
    if (this.phase !== 'playing') return;
    this.pointerActive = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerActive || this.phase !== 'playing') return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    if (Math.abs(dx) > 1.5 && !this.hasSwiped) {
      this.hasSwiped = true;
      this.emitSnapshot(true);
    }
    const width = Math.max(this.container.clientWidth, 320);
    // Inverted sign because camera sits at -Z looking toward +Z, so +X is SCREEN LEFT!
    // Wait: let's keep right-drag = screen right using world X flipped cleanly!
    const deltaWorld = -(dx / width) * (TRACK_WIDTH * 1.48);
    this.targetPlayerX = clampPlayerX(this.targetPlayerX + deltaWorld);
  };

  private onPointerUp = (): void => {
    this.pointerActive = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'Space') {
      e.preventDefault();
    }
    this.keysHeld.add(code);
    if (
      (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') &&
      this.phase === 'playing' &&
      !this.hasSwiped
    ) {
      this.hasSwiped = true;
      this.emitSnapshot(true);
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private onBlur = (): void => {
    this.keysHeld.clear();
    this.pointerActive = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keysHeld.clear();
      this.pointerActive = false;
    }
  };

  public setPreferredCustomer(choice: CustomerId | 'auto'): void {
    this.preferredCustomer = choice;
    this.loadLevel(this.level);
    if (this.phase === 'title') {
      this.seedTitleShowcaseStack();
    }
    this.emitSnapshot(true);
  }

  public startGame(levelNumber?: number): void {
    soundEngine.unlock();
    this.keysHeld.clear();
    this.pointerActive = false;
    if (typeof levelNumber === 'number') {
      this.level = Math.max(1, Math.floor(levelNumber));
    }
    this.loadLevel(this.level);
    // Start with a tasty starter patty & cheese so first gate feels immediately juicy
    this.setLayers(['patty', 'cheese'], false);
    this.phase = 'playing';
    this.lastResult = null;
    this.lastCallout = null;
    this.playerX = 0;
    this.targetPlayerX = 0;
    this.playerVelX = 0;
    this.playerZ = 0;
    this.servingTime = 0;
    this.chompStage = 0;
    this.wobbleAngle = 0;
    this.wobbleVel = 0;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.fovKick = 0;
    this.playerRoot.scale.set(1, 1, 1);
    this.currentExpression = 'idle';
    this.emitSnapshot(true);
  }

  public nextLevel(): void {
    this.startGame(this.level + 1);
  }

  public restartLevel(): void {
    this.startGame(this.level);
  }

  public returnToTitle(): void {
    this.keysHeld.clear();
    this.pointerActive = false;
    this.phase = 'title';
    this.currentExpression = 'idle';
    this.loadLevel(this.level);
    this.seedTitleShowcaseStack();
    this.emitSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.keysHeld.clear();
      this.pointerActive = false;
      this.emitSnapshot(true);
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastFrameMs = performance.now();
      this.emitSnapshot(true);
    }
  }

  public toggleMute(): void {
    soundEngine.toggleMute();
    this.emitSnapshot(true);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      group.remove(group.children[0]);
    }
  }

  private loadLevel(levelNum: number): void {
    this.level = levelNum;
    // Dispose old dynamic textures
    for (const g of this.gates) {
      g.tex.dispose();
    }
    if (this.finishBoothRef) {
      this.finishBoothRef.signTex.dispose();
      this.finishBoothRef.customerRig.dispose();
      this.finishBoothRef = null;
    }

    this.clearGroup(this.trackGroup);
    this.clearGroup(this.worldPropsGroup);
    this.clearGroup(this.dynamicGroup);
    this.clearGroup(this.stackGroup);
    this.topBunGroup = null;
    this.layerVisuals = [];
    this.pickups = [];
    this.gates = [];
    this.obstacles = [];
    this.layers = [];

    this.levelData = generateLevel(levelNum, this.preferredCustomer);
    const len = this.levelData.trackLength;

    // Ground boardwalk/sand stretching cleanly to horizon fog
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xe3c299,
      roughness: 0.94,
      metalness: 0,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(260, len + 130), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.45, len * 0.5);
    ground.receiveShadow = true;
    this.trackGroup.add(ground);

    // Lush sunlit meadow grass lawns flanking the diner boardwalk
    const lawnMat = new THREE.MeshStandardMaterial({
      color: 0x4b9c38,
      roughness: 0.9,
      metalness: 0,
    });
    for (const sx of [-1, 1]) {
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(110, len + 120), lawnMat);
      lawn.rotation.x = -Math.PI / 2;
      lawn.position.set(sx * 58.6, -0.41, len * 0.5);
      lawn.receiveShadow = true;
      this.trackGroup.add(lawn);
    }

    // Conveyor wood track deck
    this.trackTexture.repeat.set(1, Math.max(8, Math.round(len / 8)));
    const deckMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.trackTexture,
      roughness: 0.58,
      metalness: 0.03,
    });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 0.4, len + 12), deckMat);
    deck.position.set(0, -0.2, len * 0.5 - 2);
    deck.receiveShadow = true;
    this.trackGroup.add(deck);

    // Checkered curb trim + brushed chrome side rails
    this.sideCheckerTex.repeat.set(1, Math.max(12, Math.round(len / 4)));
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.sideCheckerTex,
      roughness: 0.48,
    });
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.52, len + 12), curbMat);
      curb.position.set(side * (TRACK_WIDTH * 0.5 + 0.22), -0.14, len * 0.5 - 2);
      this.trackGroup.add(curb);

      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, len + 12, 8),
        this.assets.materials.chrome,
      );
      rail.rotation.x = Math.PI / 2;
      rail.position.set(side * (TRACK_WIDTH * 0.5 + 0.22), 0.34, len * 0.5 - 2);
      this.trackGroup.add(rail);
    }

    // Side diner scenery (trees + grounded shrubs + retro lamp posts + colorful pennant bunting)
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f4322, roughness: 0.88 });
    const leafMatA = new THREE.MeshStandardMaterial({ color: 0x2e7d2b, roughness: 0.78 });
    const leafMatB = new THREE.MeshStandardMaterial({ color: 0x3f9b34, roughness: 0.76 });
    const pennantColors = [0xe03e2f, 0xffc82c, 0xfff5e0];

    for (let z = 6; z < len - 6; z += 14) {
      for (const side of [-1, 1]) {
        // Multi-part lollipop tree with grounded bush cluster
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.5, 8), trunkMat);
        trunk.position.y = 1.25;
        const crown = new THREE.Mesh(
          new THREE.IcosahedronGeometry(1.55 + ((z + side) % 3) * 0.18, 1),
          side === -1 ? leafMatA : leafMatB,
        );
        crown.position.y = 3.25;
        const puff = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.95, 1),
          side === -1 ? leafMatB : leafMatA,
        );
        puff.position.set(side * 0.75, 2.55, 0.55);
        const shrub = new THREE.Mesh(
          new THREE.SphereGeometry(0.75, 8, 6),
          leafMatA,
        );
        shrub.scale.set(1.3, 0.65, 1.1);
        shrub.position.set(-side * 1.15, 0.25, 0.6);
        tree.add(trunk, crown, puff, shrub);
        tree.position.set(side * (TRACK_WIDTH * 0.5 + 4.9 + ((z * 3) % 4) * 0.65), -0.4, z);
        this.worldPropsGroup.add(tree);

        // Retro awning lamppost beside rail
        const poleX = side * (TRACK_WIDTH * 0.5 + 1.45);
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.11, 3.9, 8),
          this.assets.materials.redPaint,
        );
        pole.position.set(poleX, 1.55, z + 5);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.25, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xffe89e }),
        );
        bulb.position.set(poleX, 3.55, z + 5);
        this.worldPropsGroup.add(pole, bulb);

        // Colorful diner bunting flags hanging between consecutive poles
        if (z + 19 < len - 6) {
          for (let f = 0; f < 5; f++) {
            const flag = new THREE.Mesh(
              new THREE.ConeGeometry(0.32, 0.68, 3),
              new THREE.MeshBasicMaterial({
                color: pennantColors[(f + (side > 0 ? 1 : 0)) % pennantColors.length],
              }),
            );
            flag.rotation.z = Math.PI;
            flag.position.set(poleX, 3.15 - Math.sin((f / 4) * Math.PI) * 0.35, z + 7.2 + f * 2.4);
            this.worldPropsGroup.add(flag);
          }
        }
      }
    }

    // Soft coastal rolling hills on the horizon for natural outdoor depth
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x62aa50, roughness: 0.95 });
    for (let h = -3; h <= 3; h++) {
      if (h === 0) continue;
      const hill = new THREE.Mesh(new THREE.SphereGeometry(18 + Math.abs(h) * 4, 14, 10), hillMat);
      hill.scale.set(1.8, 0.48, 1.2);
      hill.position.set(h * 22, -4.5, len + 26 + Math.abs(h) * 5);
      this.worldPropsGroup.add(hill);
    }

    // Build pickups
    for (const pSpec of this.levelData.pickups) {
      const mesh = buildPickupGroup(pSpec.ingredient, this.assets);
      mesh.position.set(pSpec.x, 0, pSpec.z);
      this.dynamicGroup.add(mesh);
      this.pickups.push({ spec: pSpec, mesh, collected: false });
    }

    // Build gates
    for (const gSpec of this.levelData.gates) {
      const { group, tex } = buildGateMesh(gSpec, this.assets);
      group.position.set(gSpec.x, 0, gSpec.z);
      this.dynamicGroup.add(group);
      this.gates.push({
        spec: gSpec,
        group,
        tex,
        triggered: false,
        pairId: `${Math.round(gSpec.z)}`,
      });
    }

    // Build obstacles
    for (const oSpec of this.levelData.obstacles) {
      const mesh = buildObstacleMesh(oSpec, this.assets);
      mesh.position.set(oSpec.x, 0, oSpec.z);
      this.dynamicGroup.add(mesh);
      this.obstacles.push({ spec: oSpec, mesh, hit: false, currentX: oSpec.x });
    }

    // Finish booth with sculpted 3D animated customer character
    const customerProfile = CUSTOMERS[this.levelData.customer];
    const booth = buildFinishBooth(this.levelData.customer, customerProfile.name, this.assets);
    booth.group.position.set(0, 0, len + 0.5);
    this.dynamicGroup.add(booth.group);
    this.finishBoothRef = booth;

    this.playerRoot.position.set(0, 0, 0);
  }

  private seedTitleShowcaseStack(): void {
    this.setLayers(
      ['lettuce', 'patty', 'cheese', 'tomato', 'egg', 'patty', 'cheese', 'bacon', 'chili'],
      false,
    );
    this.attachTopBun();
    this.playerZ = 0;
    this.playerX = 0;
    this.targetPlayerX = 0;
  }

  private attachTopBun(): void {
    if (!this.topBunGroup) {
      this.topBunGroup = buildTopBun(this.assets);
      this.stackGroup.add(this.topBunGroup);
    }
    let totalH = 0;
    for (const v of this.layerVisuals) {
      totalH += INGREDIENT_META[v.kind].height;
    }
    this.topBunGroup.position.set(0, totalH + 0.02, 0);
  }

  private setLayers(next: IngredientKind[], animatePop: boolean): void {
    this.layers = next.slice();
    const visibleSlice = this.layers.slice(Math.max(0, this.layers.length - MAX_VISIBLE_LAYERS));

    // Rebuild stack visual cleanly (cheap for <= 38 layers, triggered only on discrete events)
    this.clearGroup(this.stackGroup);
    this.topBunGroup = null;
    this.layerVisuals = [];

    let accY = 0;
    for (let i = 0; i < visibleSlice.length; i++) {
      const kind = visibleSlice[i];
      const mesh = buildIngredientMesh(kind, this.assets);
      mesh.position.y = accY;
      this.stackGroup.add(mesh);
      const isNewTop = animatePop && i >= visibleSlice.length - 1;
      this.layerVisuals.push({
        kind,
        mesh,
        yTarget: accY,
        yCurrent: isNewTop ? accY + 0.35 : accY,
        popScale: isNewTop ? 1.32 : 1,
      });
      accY += INGREDIENT_META[kind].height;
    }
  }

  private pushCallout(text: string, tone: CalloutEvent['tone']): void {
    this.lastCallout = { id: this.calloutId++, text, tone };
    this.emitSnapshot(true);
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.pos.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.vel.set(Math.cos(angle) * spd, speed * (0.6 + Math.random() * 0.8), Math.sin(angle) * spd);
      p.life = 0;
      p.maxLife = 0.45 + Math.random() * 0.35;
      p.size = 0.14 + Math.random() * 0.16;
      p.color.setHex(colorHex);
      p.gravity = 16;
    }
  }

  private getStackTopWorldY(): number {
    let h = 0.35;
    for (const v of this.layerVisuals) {
      h += INGREDIENT_META[v.kind].height;
    }
    return h;
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      const s = p.size * t;
      _scale.set(s, s, s);
      _quat.setFromEuler(
        new THREE.Euler(p.life * 6, p.life * 5, i * 0.5),
      );
      _mat4.compose(p.pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsedTime += dt;

    // Gentle idle animation during title/playing
    if (this.finishBoothRef && (this.phase === 'title' || this.phase === 'playing')) {
      this.finishBoothRef.customerRig.update(dt, this.elapsedTime, 'idle', 0);
    }

    // Idle spin/float pickups & sweep obstacles
    for (const p of this.pickups) {
      if (p.collected) continue;
      const inner = p.mesh.userData.inner as THREE.Object3D | undefined;
      if (inner) {
        inner.rotation.y = this.elapsedTime * 1.4 + p.spec.z * 0.25;
        inner.position.y = 0.32 + Math.sin(this.elapsedTime * 3 + p.spec.z) * 0.08;
      }
    }
    for (const o of this.obstacles) {
      const spec = o.spec;
      if (spec.sweepRange > 0) {
        o.currentX = Math.sin(this.elapsedTime * spec.sweepSpeed + spec.phase) * spec.sweepRange;
        o.mesh.position.x = o.currentX;
      } else {
        o.currentX = spec.x;
      }
      if (spec.kind === 'rolling_pin') {
        const roller = o.mesh.userData.roller as THREE.Object3D | undefined;
        if (roller) roller.rotation.x += dt * 4.5;
      }
    }

    if (this.phase === 'title') {
      // Frame the tall showcase burger cleanly in the middle negative space above the bottom CTA
      this.playerRoot.position.set(0, 0.55, 0.5);
      this.playerRoot.rotation.y = Math.sin(this.elapsedTime * 0.65) * 0.28;
      const camX = Math.sin(this.elapsedTime * 0.36) * 1.9;
      this.camera.position.set(camX, 3.7, -7.8);
      this.camera.lookAt(0, 0.8, 2.5);
      return;
    }

    if (this.phase === 'paused' || this.phase === 'result') {
      if (this.finishBoothRef && this.phase === 'result') {
        this.finishBoothRef.customerRig.update(dt, this.elapsedTime, this.currentExpression, 0);
      }
      return;
    }

    if (this.phase === 'serving') {
      this.servingTime += dt;
      const t = this.servingTime;
      const len = this.levelData.trackLength;

      // Peek ingredient mix so the customer's face visibly reacts mid-chomp!
      let hasGross = false;
      let chiliCount = 0;
      for (const item of this.layers) {
        const cat = INGREDIENT_META[item].category;
        if (cat === 'gross') hasGross = true;
        else if (cat === 'spicy') chiliCount++;
      }

      // Drop top bun smoothly onto tower first
      if (!this.topBunGroup) {
        this.attachTopBun();
        this.topBunGroup!.position.y += 4.2;
      }
      let stackH = 0;
      for (const v of this.layerVisuals) stackH += INGREDIENT_META[v.kind].height;
      this.topBunGroup!.position.y = THREE.MathUtils.damp(
        this.topBunGroup!.position.y,
        stackH + 0.02,
        14,
        dt,
      );

      // Compute burger flying arc right into the 3D character's wide-open mouth!
      const mouthWorldY = 3.29;
      const mouthWorldZ = len + 2.82;
      let targetZ = len + 0.6;
      let targetY = 0;
      let targetScale = 1;
      let mouthOpen = 0;
      let expr: CustomerExpression = 'eager';

      if (t < 0.72) {
        // Phase A: Approach counter, jaw drops WIDE open ("AAAAH!")
        const p = Math.min(1, t / 0.72);
        const eased = 1 - Math.pow(1 - p, 3);
        targetZ = len + 0.6 + eased * 1.1;
        targetY = eased * 1.9;
        targetScale = 1;
        mouthOpen = Math.min(1, p * 1.3);
        expr = 'eager';
      } else if (t < 1.92) {
        // Phase B: Burger flies right into wide-open 3D mouth with 3 big chomps!
        const chompT = t - 0.72; // 0..1.20
        const bitePhase = (chompT / 0.4) % 1; // 3 cycles of 0.4s
        const biteIdx = Math.floor(chompT / 0.4); // 0, 1, 2
        const feedP = Math.min(1, chompT / 1.15);

        targetZ = len + 1.7 + feedP * (mouthWorldZ - (len + 1.7));
        targetY = 1.9 + feedP * (mouthWorldY - 1.9 - Math.min(1.4, stackH * 0.35));
        targetScale = Math.max(0.08, 1 - feedP * 0.92);

        mouthOpen = bitePhase < 0.55 ? 1 - bitePhase * 1.45 : (bitePhase - 0.55) * 2.15;
        // Start showing spicy RED or gross GREEN-BROWN reaction right after first bite!
        if (this.chompStage >= 1 && hasGross) {
          expr = 'gross';
        } else if (this.chompStage >= 1 && chiliCount >= 2) {
          expr = 'spicy';
        } else if (this.chompStage >= 2 && chiliCount === 1) {
          expr = 'spicy';
        } else {
          expr = 'chewing';
        }

        // Fire bite sound + crumb particles at each chomp impact
        if (biteIdx + 1 > this.chompStage && bitePhase > 0.45) {
          this.chompStage = biteIdx + 1;
          soundEngine.playChomp();
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
          const crumbColor = hasGross ? 0x84cc16 : chiliCount >= 2 ? 0xff4518 : 0xf6c35c;
          this.spawnBurst(0, 3.35, len + 2.7, crumbColor, 14, 5.2);
          this.spawnBurst(0, 3.55, len + 2.7, 0x8d4a26, 8, 4.4);
          const callText =
            hasGross && biteIdx >= 1
              ? 'UWEK!'
              : chiliCount >= 2 && biteIdx >= 1
                ? 'PEDAS!'
                : biteIdx === 0
                  ? 'AAAM!'
                  : biteIdx === 1
                    ? 'NYAM!'
                    : 'HMMM!';
          this.pushCallout(
            callText,
            hasGross && biteIdx >= 1 ? 'gross' : chiliCount >= 2 && biteIdx >= 1 ? 'spicy' : 'good',
          );
        }
      } else {
        // Phase C: Burger swallowed, big expressive 3D reaction face + VFX!
        targetZ = mouthWorldZ;
        targetY = mouthWorldY;
        targetScale = 0.01;
        mouthOpen = 0.9;
        expr = this.lastResult?.verdict ?? 'good';
      }

      this.currentExpression = expr;
      this.playerZ = THREE.MathUtils.damp(this.playerZ, targetZ, 9, dt);
      this.playerX = THREE.MathUtils.damp(this.playerX, 0, 8, dt);
      this.playerRoot.position.set(this.playerX, targetY, this.playerZ);
      this.playerRoot.rotation.set(t < 1.92 ? -0.18 * Math.min(1, t / 0.7) : 0, 0, 0);
      this.playerRoot.scale.setScalar(targetScale);

      // Drive the full sculpted 3D animated character rig + reactions + VFX!
      this.finishBoothRef?.customerRig.update(dt, this.elapsedTime, expr, mouthOpen);

      // Close-up 3/4 heroic framing showcasing the full 3D face, hair/cap/hijab, arms, and VFX!
      const camTargetPos =
        t < 0.72
          ? _v3.set(2.35, 4.15, len - 4.4)
          : t < 1.92
            ? _v3.set(1.45, 3.95, len - 2.9)
            : _v3.set(1.15, 3.95, len - 3.35);
      this.camera.position.lerp(camTargetPos, 1 - Math.exp(-5.2 * dt));
      this.camera.lookAt(0, 3.45, len + 3.4);

      // Fire final serving verdict right after last chomp
      if (t > 1.92 && !this.lastResult) {
        const result = evaluateServing(this.layers, this.levelData.customer);
        this.lastResult = result;
        if (result.score > this.bestScore) {
          this.bestScore = result.score;
          try {
            localStorage.setItem(STORAGE_BEST_KEY, String(this.bestScore));
          } catch {
            // ignore
          }
        }
        soundEngine.playServe(result.verdict);
        const burstColor =
          result.verdict === 'gross'
            ? 0x84cc16
            : result.verdict === 'spicy'
              ? 0xff4d1c
              : 0xffcc33;
        this.spawnBurst(0, 3.5, len + 2.8, burstColor, 34, 7.5);
        this.spawnBurst(0, 3.8, len + 2.9, 0xffffff, 18, 6.2);
        this.pushCallout(
          result.verdict === 'gross'
            ? 'UWEK!'
            : result.verdict === 'spicy'
              ? 'HUH HAH PEDAS!'
              : result.verdict === 'delicious'
                ? 'MANTAP!'
                : 'ENAK!',
          result.verdict === 'gross' ? 'gross' : result.verdict === 'spicy' ? 'spicy' : 'gate',
        );
      }

      if (t > 2.65) {
        this.phase = 'result';
        this.emitSnapshot(true);
      }
      return;
    }

    // --- Active 'playing' phase ---
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.4);
      this.updateCamera(dt);
      return;
    }

    // Keyboard steering (Left arrow / A moves to screen LEFT which is +X because camera is at -Z looking +Z)
    let steer = 0;
    if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) steer += 1;
    if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) steer -= 1;
    if (steer !== 0) {
      this.targetPlayerX = clampPlayerX(this.targetPlayerX + steer * 7.8 * dt);
    }

    // Exponential damping for silky responsive swipe movement
    const prevX = this.playerX;
    this.playerX = THREE.MathUtils.damp(this.playerX, this.targetPlayerX, 16, dt);
    this.playerVelX = (this.playerX - prevX) / Math.max(dt, 0.001);

    // Advance down the conveyor track
    this.playerZ += this.levelData.speed * dt;
    this.playerRoot.position.set(this.playerX, 0, this.playerZ);
    this.playerRoot.rotation.y = 0;

    // Physical spring wobble propagated up the burger stack
    const targetWobble = THREE.MathUtils.clamp(-this.playerVelX * 0.018, -0.22, 0.22);
    const springForce = (targetWobble - this.wobbleAngle) * 72 - this.wobbleVel * 9.5;
    this.wobbleVel += springForce * dt;
    this.wobbleAngle += this.wobbleVel * dt;

    // Recover squash & stretch
    this.squashY = THREE.MathUtils.damp(this.squashY, 1, 16, dt);
    this.playerRoot.scale.set(1 / Math.sqrt(Math.max(0.6, this.squashY)), this.squashY, 1 / Math.sqrt(Math.max(0.6, this.squashY)));

    for (let i = 0; i < this.layerVisuals.length; i++) {
      const v = this.layerVisuals[i];
      v.yCurrent = THREE.MathUtils.damp(v.yCurrent, v.yTarget, 18, dt);
      v.popScale = THREE.MathUtils.damp(v.popScale, 1, 14, dt);
      const heightFactor = (i + 1) / Math.max(1, this.layerVisuals.length);
      v.mesh.position.y = v.yCurrent;
      v.mesh.position.x = Math.sin(this.wobbleAngle * 2.2) * heightFactor * Math.min(1.4, this.layerVisuals.length * 0.06);
      v.mesh.rotation.z = this.wobbleAngle * heightFactor * 0.85;
      v.mesh.scale.setScalar(v.popScale);
    }

    // Collisions: Pickups
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (Math.abs(p.spec.z - this.playerZ) < 1.1 && Math.abs(p.spec.x - this.playerX) < 1.25) {
        p.collected = true;
        p.mesh.visible = false;
        const meta = INGREDIENT_META[p.spec.ingredient];
        const nextLayers = [...this.layers, p.spec.ingredient];
        this.setLayers(nextLayers, true);
        this.squashY = 0.86;
        const topY = this.getStackTopWorldY();

        if (meta.category === 'gross') {
          soundEngine.playGross();
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
          this.spawnBurst(this.playerX, topY, this.playerZ, 0x84cc16, 12, 4.8);
          this.pushCallout(`${meta.label.toUpperCase()}! YUCK!`, 'gross');
        } else if (meta.category === 'spicy') {
          soundEngine.playChili();
          this.fovKick = 3.2;
          this.spawnBurst(this.playerX, topY, this.playerZ, 0xff4518, 14, 5.5);
          this.pushCallout('CABAI PEDAS! +40', 'spicy');
        } else {
          soundEngine.playPickup();
          this.spawnBurst(
            this.playerX,
            topY,
            this.playerZ,
            new THREE.Color(meta.color).getHex(),
            8,
            4.2,
          );
          this.pushCallout(`+${meta.label.toUpperCase()}`, 'good');
        }
      }
    }

    // Collisions: Multiplier & Choice Gates
    for (const g of this.gates) {
      if (g.triggered) continue;
      if (
        Math.abs(g.spec.z - this.playerZ) < 0.95 &&
        Math.abs(g.spec.x - this.playerX) < g.spec.width * 0.56
      ) {
        // Trigger entire gate pair so player doesn't accidentally hit both sides
        for (const other of this.gates) {
          if (other.pairId === g.pairId) {
            other.triggered = true;
          }
        }
        g.group.visible = false;
        const nextLayers = applyGateToStack(this.layers, g.spec);
        this.setLayers(nextLayers, true);
        const positive = g.spec.tone === 'positive' || g.spec.tone === 'spicy' || g.spec.tone === 'clean';
        soundEngine.playGate(positive);
        this.squashY = positive ? 0.78 : 1.18;
        this.fovKick = positive ? 6.5 : -2.5;
        this.shakeTrauma = Math.min(1, this.shakeTrauma + (positive ? 0.3 : 0.6));
        const burstHex =
          g.spec.tone === 'positive'
            ? 0x4ade80
            : g.spec.tone === 'spicy'
              ? 0xff5a1f
              : g.spec.tone === 'clean'
                ? 0x38bdf8
                : g.spec.tone === 'gross'
                  ? 0x84cc16
                  : 0xf87171;
        this.spawnBurst(this.playerX, this.getStackTopWorldY(), this.playerZ, burstHex, 20, 6.2);
        this.pushCallout(
          `${g.spec.label} ${g.spec.sublabel}`,
          g.spec.tone === 'gross'
            ? 'gross'
            : g.spec.tone === 'spicy'
              ? 'spicy'
              : positive
                ? 'gate'
                : 'hit',
        );
      }
    }

    // Collisions: Obstacles
    for (const o of this.obstacles) {
      if (o.hit) continue;
      if (
        Math.abs(o.spec.z - this.playerZ) < 0.92 &&
        Math.abs(o.currentX - this.playerX) < o.spec.width * 0.48 + 0.56
      ) {
        o.hit = true;
        const { remaining, dropped } = trimStackByObstacle(this.layers, o.spec.damage);
        this.setLayers(remaining, false);
        soundEngine.playHit();
        this.hitstopTimer = 0.055;
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.75);
        this.squashY = 1.24;
        this.spawnBurst(this.playerX, this.getStackTopWorldY() + 0.5, this.playerZ, 0xffd08a, 18, 6.8);
        this.pushCallout(dropped.length > 0 ? `-${dropped.length} LAPIS!` : 'AWAS!', 'hit');
      }
    }

    // Reached finish serving counter!
    if (this.playerZ >= this.levelData.trackLength - 0.6) {
      this.phase = 'serving';
      this.servingTime = 0;
      this.chompStage = 0;
      this.lastResult = null;
      this.emitSnapshot(true);
      return;
    }

    this.updateCamera(dt);
    this.emitSnapshot(false);
  }

  private updateCamera(dt: number): void {
    const stackH = Math.min(9.5, this.layerVisuals.length * 0.14);
    const desiredX = this.playerX * 0.42;
    const desiredY = 5.4 + stackH * 0.55;
    const desiredZ = this.playerZ - (8.8 + stackH * 0.72);

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, desiredX, 8, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, desiredY, 6, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, desiredZ, 12, dt);

    // Trauma-squared shake
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.1);
    const shakeAmt = this.shakeTrauma * this.shakeTrauma * 0.35;
    if (shakeAmt > 0.002) {
      this.camera.position.x += (Math.random() * 2 - 1) * shakeAmt;
      this.camera.position.y += (Math.random() * 2 - 1) * shakeAmt;
    }

    // Smooth dynamic FOV kick on gates/chili
    this.fovKick = THREE.MathUtils.damp(this.fovKick, 0, 5.5, dt);
    const nextFov = 56 + this.fovKick;
    if (Math.abs(this.camera.fov - nextFov) > 0.05) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }

    this.camera.lookAt(this.playerX * 0.25, 1.55 + stackH * 0.35, this.playerZ + 11);
  }

  private emitSnapshot(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudEmit < 100) return;
    this.lastHudEmit = now;

    let chiliCount = 0;
    let grossCount = 0;
    for (const item of this.layers) {
      if (item === 'chili') chiliCount++;
      else if (INGREDIENT_META[item].category === 'gross') grossCount++;
    }

    const snap: HudSnapshot = {
      phase: this.phase,
      level: this.level,
      customer: this.levelData.customer,
      score: computeStackScore(this.layers),
      bestScore: this.bestScore,
      layerCount: this.layers.length,
      chiliCount,
      grossCount,
      heightCm: computeStackHeightCm(this.layers),
      progress: Math.min(1, Math.max(0, this.playerZ / Math.max(1, this.levelData.trackLength))),
      muted: soundEngine.isMuted(),
      hasSwiped: this.hasSwiped,
      result: this.lastResult,
      lastCallout: this.lastCallout,
    };
    this.onSnapshot(snap);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.isTimeoutFrame = true;
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.isTimeoutFrame = true;
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.isTimeoutFrame = true;
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.isTimeoutFrame = true;
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    this.isTimeoutFrame = false;
    this.frameId = requestAnimationFrame(this.tick);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.stepSimulation(dt);
    this.updateParticles(dt);

    // Keep skyDome infinitely centered on camera and shadow frustum tracking player down long tracks
    this.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
    this.sunLight.position.set(14, 24, this.playerZ - 10);
    this.sunLight.target.position.set(0, 0, this.playerZ + 6);
    this.sunLight.target.updateMatrixWorld();

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.scheduleNextFrame();
    }
  };

  public dispose(): void {
    this.disposed = true;
    if (this.isTimeoutFrame) {
      window.clearTimeout(this.frameId);
    } else {
      cancelAnimationFrame(this.frameId);
    }
    this.resizeObserver.disconnect();
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    for (const g of this.gates) g.tex.dispose();
    if (this.finishBoothRef) {
      this.finishBoothRef.signTex.dispose();
      this.finishBoothRef.customerRig.dispose();
    }
    this.trackTexture.dispose();
    this.sideCheckerTex.dispose();
    this.skyTex.dispose();
    for (const d of this.assets.disposables) d.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
