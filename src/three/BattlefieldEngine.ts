import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BIOMES,
  MAX_VISIBLE_SQUAD,
  PLAYER_Z,
  ROAD_HALF_WIDTH,
  WEAPONS,
} from '../game/config';
import { getDict } from '../game/i18n';
import {
  BiomeId,
  BossEntity,
  EnemyEntity,
  GameSimulation,
  GateEntity,
  Language,
  PickupEntity,
  SimEvent,
} from '../game/types';
import { BossRig, CaptainRig, SculptAssetRegistry, SquadRig } from './modelSculptor';

// Reusable module-scope math scratch objects (Zero GC inside render loop)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _color = new THREE.Color();

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: THREE.Color;
}

interface ShockwaveSlot {
  mesh: THREE.Mesh;
  active: boolean;
  life: number;
  maxLife: number;
  maxScale: number;
}

interface GateVisual {
  group: THREE.Group;
  screenMat: THREE.MeshBasicMaterial;
  screenTex: THREE.CanvasTexture;
  screenGeo: THREE.BufferGeometry;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  pillarMat: THREE.MeshStandardMaterial;
  lastKey: string;
}

const MAX_PROJECTILES = 240;
const MAX_PARTICLES = 240;
const MAX_SHOCKWAVES = 16;

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  // Vibrant royal-cobalt futuristic sky-bridge titanium deck
  const baseGrad = ctx.createLinearGradient(0, 0, c.width, 0);
  baseGrad.addColorStop(0, '#1e3a6e');
  baseGrad.addColorStop(0.18, '#284a87');
  baseGrad.addColorStop(0.5, '#335ca3');
  baseGrad.addColorStop(0.82, '#284a87');
  baseGrad.addColorStop(1, '#1e3a6e');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Clean stylized modular sci-fi deck panels (Clash-Royale toy-tech readability)
  for (let y = 0; y < c.height; y += 128) {
    // Panel recessed seam
    ctx.fillStyle = 'rgba(7, 18, 43, 0.55)';
    ctx.fillRect(28, y, c.width - 56, 5);
    // Crisp specular bevel lip below seam
    ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.fillRect(28, y + 5, c.width - 56, 3);

    // Subtle glowing cyan chevron energy guide in both lanes
    const drawChevron = (cx: number, cy: number) => {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - 34, cy + 16);
      ctx.lineTo(cx, cy - 12);
      ctx.lineTo(cx + 34, cy + 16);
      ctx.stroke();
    };
    drawChevron(134, y + 66);
    drawChevron(378, y + 66);
  }

  // Polished Royal-Gold side armor rails + dark comic outline
  ctx.fillStyle = '#07122b';
  ctx.fillRect(0, 0, 34, c.height);
  ctx.fillRect(c.width - 34, 0, 34, c.height);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(6, 0, 16, c.height);
  ctx.fillRect(c.width - 22, 0, 16, c.height);

  // Glowing cyan energy conduits inside the gold side strips
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(24, 0, 6, c.height);
  ctx.fillRect(c.width - 30, 0, 6, c.height);

  // Futuristic glowing cyan-white center energy rail divider
  ctx.fillStyle = 'rgba(7, 18, 43, 0.65)';
  ctx.fillRect(c.width / 2 - 12, 0, 24, c.height);
  for (let y = 18; y < c.height; y += 128) {
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(c.width / 2 - 7, y, 14, 76);
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(c.width / 2 - 3, y + 6, 6, 64);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5.5);
  tex.anisotropy = maxAniso;
  return tex;
}

function createHazardRailTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;

  // Royal cobalt-gold futuristic sci-fi energy parapet
  ctx.fillStyle = '#173775';
  ctx.fillRect(0, 0, c.width, c.height);

  // Crown gold top and bottom armor trim
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, c.width, 14);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 2, c.width, 4);
  ctx.fillStyle = '#07122b';
  ctx.fillRect(0, 14, c.width, 4);
  ctx.fillRect(0, 50, c.width, 4);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, 54, c.width, 10);

  // Glowing cyan energy cell bars along the parapet wall
  for (let x = 14; x < c.width; x += 64) {
    ctx.fillStyle = '#07122b';
    ctx.beginPath();
    ctx.roundRect(x - 3, 22, 42, 22, 6);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(x, 25, 36, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(x + 4, 27, 28, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(5, 13, 34, 0.62)');
  g.addColorStop(0.65, 'rgba(5, 13, 34, 0.22)');
  g.addColorStop(1, 'rgba(5, 13, 34, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

function createMeBadgeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 160, 96);

  // Chunky Clash-Royale Crown-Gold Shield Badge
  const grad = ctx.createLinearGradient(0, 10, 0, 66);
  grad.addColorStop(0, '#fef08a');
  grad.addColorStop(0.5, '#facc15');
  grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#07122b';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(20, 10, 120, 54, 14);
  ctx.fill();
  ctx.stroke();

  // Top gloss shine highlight
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath();
  ctx.roundRect(30, 15, 100, 12, 6);
  ctx.fill();

  // Downward pointer triangle
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(68, 62);
  ctx.lineTo(92, 62);
  ctx.lineTo(80, 84);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#07122b';
  ctx.font = '900 34px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ME', 80, 39);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class BattlefieldEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAniso: number;

  // Lighting & environment
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private roadTex: THREE.CanvasTexture;
  private railTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private meBadgeTex: THREE.CanvasTexture;
  private sculptor: SculptAssetRegistry;
  private roadMat: THREE.MeshStandardMaterial;
  private railAccentMat: THREE.MeshStandardMaterial;
  private currentBiome: BiomeId = 'harbor';

  // Hero Captain
  private captainRig: CaptainRig;
  private captainGroup: THREE.Group;
  private muzzleTimer = 0;

  // Squad Pool
  private squadPool: SquadRig[] = [];

  // Dynamic Entity Maps
  private gateVisuals = new Map<number, GateVisual>();
  private enemyVisuals = new Map<number, THREE.Group>();
  private pickupVisuals = new Map<number, THREE.Group>();
  private bossVisual: BossRig | null = null;
  private activeBossId = -1;

  // Support Airstrike Jet & Counter-Barrage Safe Lane Overlay
  private jetGroup: THREE.Group;
  private breachPlaneLeft: THREE.Mesh;
  private breachPlaneRight: THREE.Mesh;
  private breachMatLeft: THREE.MeshBasicMaterial;
  private breachMatRight: THREE.MeshBasicMaterial;

  // Instanced Projectiles & Pooled Particles
  private projInstanced: THREE.InstancedMesh;
  private particleInstanced: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private shockwaves: ShockwaveSlot[] = [];

  // Shared Geometries & Materials
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastNow = 0;
  private language: Language = 'zh';
  private screenShakeEnabled = true;

  private onStep: (dt: number) => GameSimulation | null;
  private onCameraParallax?: (normX: number) => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onStep: (dt: number) => GameSimulation | null,
    onCameraParallax?: (normX: number) => void,
  ) {
    this.container = container;
    this.onStep = onStep;
    this.onCameraParallax = onCameraParallax;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    // Scene & PMREM Studio Environment
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x93c5fd, 68, 138);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Camera
    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.3, 180);
    this.camera.position.set(0, 7.3, 11.2);
    this.camera.lookAt(0, 1.1, -18);

    // 3-Point Warm/Cool Sunlit Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x1e3a5f, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5d6, 2.2);
    this.sunLight.position.set(16, 28, 14);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 80;
    this.sunLight.shadow.camera.left = -16;
    this.sunLight.shadow.camera.right = 16;
    this.sunLight.shadow.camera.top = 24;
    this.sunLight.shadow.camera.bottom = -36;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
    this.rimLight.position.set(-14, 12, -26);
    this.scene.add(this.rimLight);

    // Build Procedural Textures & 3D Model Sculptor Registry
    this.roadTex = createRoadTexture(this.maxAniso);
    this.railTex = createHazardRailTexture(this.maxAniso);
    this.shadowTex = createContactShadowTexture();
    this.meBadgeTex = createMeBadgeTexture();
    this.sculptor = new SculptAssetRegistry(this.shadowTex);

    // Build 3D Futuristic Royal-Tech Sky-Bridge + Sculpted Floating Energy Pylons
    this.roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.roadTex,
      roughness: 0.48,
      metalness: 0.22,
    });
    this.railAccentMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.55,
    });
    this.buildBridge();

    // Lane Breach / Counter-Barrage Deck Overlays
    const laneGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH - 0.3, 64);
    laneGeo.rotateX(-Math.PI / 2);
    this.sharedGeos.push(laneGeo);
    this.breachMatLeft = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.breachMatRight = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.breachPlaneLeft = new THREE.Mesh(laneGeo, this.breachMatLeft);
    this.breachPlaneLeft.position.set(-ROAD_HALF_WIDTH * 0.5, 0.03, -24);
    this.breachPlaneRight = new THREE.Mesh(laneGeo, this.breachMatRight);
    this.breachPlaneRight.position.set(ROAD_HALF_WIDTH * 0.5, 0.03, -24);
    this.scene.add(this.breachPlaneLeft, this.breachPlaneRight);

    // Build Sculpted Hero Captain & Pooled Chibi Trooper Squad
    this.captainRig = this.sculptor.createCaptainModel(this.meBadgeTex);
    this.captainGroup = this.captainRig.group;
    this.scene.add(this.captainGroup);
    this.initSquadPool();

    // Build Sculpted Swept-Wing Orbital Support Starfighter
    this.jetGroup = this.sculptor.createSupportJetModel();
    this.jetGroup.visible = false;
    this.scene.add(this.jetGroup);

    // Instanced Tapered Plasma Bolt Projectiles (Zero GC)
    const projMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sharedMats.push(projMat);
    this.projInstanced = new THREE.InstancedMesh(this.sculptor.getProjectileGeo(), projMat, MAX_PROJECTILES);
    this.projInstanced.frustumCulled = false;
    this.projInstanced.count = 0;
    this.scene.add(this.projInstanced);

    // Instanced Sparks/Debris Particles (Zero GC Ring Buffer)
    const partGeo = new THREE.OctahedronGeometry(0.19, 0);
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.sharedGeos.push(partGeo);
    this.sharedMats.push(partMat);
    this.particleInstanced = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
    this.particleInstanced.frustumCulled = false;
    this.particleInstanced.count = MAX_PARTICLES;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        color: new THREE.Color(0xffffff),
      });
      _mat4.makeScale(0, 0, 0);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleInstanced);

    // Pooled Shockwave Rings
    const ringGeo = new THREE.RingGeometry(0.65, 1.0, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.sharedGeos.push(ringGeo);
    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.shockwaves.push({ mesh, active: false, life: 0, maxLife: 0.4, maxScale: 4 });
    }

    // ResizeObserver for crisp responsive framing
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Handle WebGL context loss safely
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.handleResize();
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Render initial frame immediately so first paint is never blank on software WebGL
    this.renderer.render(this.scene, this.camera);
    this.lastNow = performance.now();
    this.scheduleNextFrame();
  }

  public renderImmediate(sim: GameSimulation): void {
    if (this.disposed) return;
    this.syncScene(sim, 0.016);
    this.renderer.render(this.scene, this.camera);
  }

  public setPreferences(language: Language, screenShake: boolean): void {
    this.language = language;
    this.screenShakeEnabled = screenShake;
  }

  public screenXToWorldX(clientX: number): number {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const norm = ((clientX - rect.left) / rect.width) * 2 - 1;
    // Map comfortable central 70% of viewport width across the playable bridge lanes
    return THREE.MathUtils.clamp(norm * 6.4, -4.45, 4.45);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Widen FOV smoothly on portrait mobile so the full 2-lane bridge fits crisply
    this.camera.fov = aspect < 0.72 ? 68 : aspect < 1.0 ? 58 : 46;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private buildBridge(): void {
    const deckLen = 156;
    const centerZ = -62;
    this.roadTex.repeat.set(1, 9.0);
    this.railTex.repeat.set(36, 1);

    const deckGeo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, deckLen);
    deckGeo.rotateX(-Math.PI / 2);
    const deck = new THREE.Mesh(deckGeo, this.roadMat);
    deck.position.set(0, 0, centerZ);
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Steel structural underside slab
    const slabGeo = new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 1.2, 0.95, deckLen);
    const slabMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.72,
      metalness: 0.45,
    });
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(0, -0.5, centerZ);
    this.scene.add(slab);

    // Yellow-black hazard concrete jersey barriers on left & right
    const curbGeo = new THREE.BoxGeometry(0.58, 0.64, deckLen);
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.railTex,
      roughness: 0.55,
      metalness: 0.2,
    });
    const leftCurb = new THREE.Mesh(curbGeo, curbMat);
    leftCurb.position.set(-ROAD_HALF_WIDTH - 0.29, 0.31, centerZ);
    leftCurb.receiveShadow = true;
    const rightCurb = new THREE.Mesh(curbGeo, curbMat);
    rightCurb.position.set(ROAD_HALF_WIDTH + 0.29, 0.31, centerZ);
    rightCurb.receiveShadow = true;
    this.scene.add(leftCurb, rightCurb);

    // Sleek upper metallic railing + glowing accent guide strip
    const railGeo = new THREE.BoxGeometry(0.14, 0.14, deckLen);
    const leftRail = new THREE.Mesh(railGeo, this.railAccentMat);
    leftRail.position.set(-ROAD_HALF_WIDTH - 0.29, 0.98, centerZ);
    const rightRail = new THREE.Mesh(railGeo, this.railAccentMat);
    rightRail.position.set(ROAD_HALF_WIDTH + 0.29, 0.98, centerZ);
    this.scene.add(leftRail, rightRail);

    // Instanced guardrail stanchion posts along both bridge edges
    const postGeo = new THREE.BoxGeometry(0.22, 0.52, 0.22);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.45,
      metalness: 0.72,
    });
    const postsPerSide = 34;
    const posts = new THREE.InstancedMesh(postGeo, postMat, postsPerSide * 2);
    let idx = 0;
    for (let i = 0; i < postsPerSide; i++) {
      const z = 14 - i * 4.5;
      _pos.set(-ROAD_HALF_WIDTH - 0.29, 0.74, z);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      posts.setMatrixAt(idx++, _mat4);

      _pos.set(ROAD_HALF_WIDTH + 0.29, 0.74, z);
      _mat4.compose(_pos, _quat, _scale);
      posts.setMatrixAt(idx++, _mat4);
    }
    posts.instanceMatrix.needsUpdate = true;
    this.scene.add(posts);

    // Sculpted Royal-Tech Floating Sky-Arena Energy Pylons along both flanks
    this.scene.add(this.sculptor.createBridgePylons(ROAD_HALF_WIDTH, this.railAccentMat));

    this.sharedGeos.push(deckGeo, slabGeo, curbGeo, railGeo, postGeo);
    this.sharedMats.push(slabMat, curbMat, postMat);
  }

  private initSquadPool(): void {
    for (let i = 0; i < MAX_VISIBLE_SQUAD; i++) {
      const rig = this.sculptor.createSquadUnitModel();
      rig.group.visible = false;
      this.scene.add(rig.group);
      this.squadPool.push(rig);
    }
  }

  private createGateVisual(gate: GateEntity): GateVisual {
    const group = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.22,
      metalness: 0.45,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
    });

    this.sculptor.buildGateArchFrame(group, gate.width, pillarMat);

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 320;
    const ctx = canvas.getContext('2d')!;
    const screenTex = new THREE.CanvasTexture(canvas);
    screenTex.colorSpace = THREE.SRGBColorSpace;
    screenTex.anisotropy = this.maxAniso;

    const screenGeo = new THREE.PlaneGeometry(gate.width - 0.34, 2.86);
    const screenMat = new THREE.MeshBasicMaterial({
      map: screenTex,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.set(0, 1.66, 0);
    group.add(screen);

    this.scene.add(group);
    const vis: GateVisual = {
      group,
      screenMat,
      screenTex,
      screenGeo,
      canvas,
      ctx,
      pillarMat,
      lastKey: '',
    };
    this.redrawGateCanvas(vis, gate);
    return vis;
  }

  private redrawGateCanvas(vis: GateVisual, gate: GateEntity): void {
    const progBucket = Math.floor(gate.shootProgress * 8);
    const key = `${this.language}|${gate.kind}|${gate.value}|${gate.weaponId ?? ''}|${progBucket}`;
    if (vis.lastKey === key) return;
    vis.lastKey = key;

    const { ctx, canvas } = vis;
    const dict = getDict(this.language);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const isWeapon = gate.kind === 'weapon';
    const isPositive = isWeapon || gate.value > 0;
    const isEmerald = isPositive && (gate.kind === 'shots' || gate.kind === 'firerate' || gate.kind === 'power' || gate.kind === 'pierce' || gate.kind === 'bounce');

    let bgTop = '#0c4a6e';
    let bgBot = '#0369a1';
    let border = '#38bdf8';
    let accentHex = 0x38bdf8;

    if (isWeapon) {
      bgTop = '#78350f';
      bgBot = '#b45309';
      border = '#fbbf24';
      accentHex = 0xfbbf24;
    } else if (!isPositive) {
      bgTop = '#7f1d1d';
      bgBot = '#b91c1c';
      border = '#f87171';
      accentHex = 0xef4444;
    } else if (isEmerald) {
      bgTop = '#064e3b';
      bgBot = '#047857';
      border = '#34d399';
      accentHex = 0x10b981;
    }

    vis.pillarMat.color.setHex(accentHex);
    vis.pillarMat.emissive.setHex(accentHex);

    // Glossy Clash-Royale × Sci-Fi holographic portal plate
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, bgTop + 'f2');
    grad.addColorStop(1, bgBot + 'e0');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 28);
    ctx.fill();

    // Glossy top specular cartoon reflection bar
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.roundRect(30, 24, w - 60, 42, 16);
    ctx.fill();

    // Diagonal futuristic energy grid sheen lines
    ctx.strokeStyle = 'rgba(255,255,255,0.11)';
    ctx.lineWidth = 4;
    for (let x = -h; x < w + h; x += 52) {
      ctx.beginPath();
      ctx.moveTo(x, 14);
      ctx.lineTo(x + 80, h - 14);
      ctx.stroke();
    }

    // Thick comic dark outline + luminous inner border
    ctx.strokeStyle = '#07122b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(14, 14, w - 28, h - 28, 28);
    ctx.stroke();

    ctx.strokeStyle = border;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.roundRect(16, 16, w - 32, h - 32, 20);
    ctx.stroke();

    // Category label at top
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 38px "Noto Sans SC", "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const topLabel = dict.gateLabels[gate.kind];
    ctx.fillText(topLabel, w / 2, 66);

    // Giant crisp center value
    let mainText = '';
    if (isWeapon && gate.weaponId) {
      mainText = dict.weapons[gate.weaponId].name;
    } else if (gate.isMultiplier) {
      mainText = gate.value < 0 ? `÷${Math.abs(gate.value)}` : `×${gate.value}`;
    } else if (gate.kind === 'power' || gate.kind === 'firerate') {
      mainText = `${gate.value > 0 ? '+' : ''}${gate.value}%`;
    } else {
      mainText = `${gate.value > 0 ? '+' : ''}${gate.value}`;
    }

    ctx.font = isWeapon
      ? '900 58px "Noto Sans SC", "Chakra Petch", sans-serif'
      : '900 108px "Chakra Petch", "JetBrains Mono", sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(7, 17, 34, 0.85)';
    ctx.strokeText(mainText, w / 2, 168);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(mainText, w / 2, 168);

    // Side holographic directional chevrons matching Gatefront aesthetic
    ctx.fillStyle = border;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.moveTo(42, 160);
    ctx.lineTo(64, 138);
    ctx.lineTo(64, 182);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w - 42, 160);
    ctx.lineTo(w - 64, 138);
    ctx.lineTo(w - 64, 182);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // 8-segment charge progress bar at bottom (shows live shooting flip progress!)
    const segs = 8;
    const barW = 260;
    const startX = (w - barW) / 2;
    const segW = barW / segs - 6;
    for (let i = 0; i < segs; i++) {
      ctx.fillStyle = i < progBucket ? '#facc15' : 'rgba(15, 23, 42, 0.6)';
      ctx.fillRect(startX + i * (segW + 6), 258, segW, 18);
    }

    if (!isPositive) {
      ctx.fillStyle = '#fef08a';
      ctx.font = '800 22px "Noto Sans SC", "Chakra Petch", sans-serif';
      ctx.fillText(this.language === 'zh' ? '射击逆转' : 'SHOOT TO FLIP', w / 2, 240);
    }

    vis.screenTex.needsUpdate = true;
  }

  private createEnemyVisual(enemy: EnemyEntity): THREE.Group {
    const g = this.sculptor.createEnemyModel(enemy);
    this.scene.add(g);
    return g;
  }

  private createBossVisual(boss: BossEntity): BossRig {
    const rig = this.sculptor.createBossModel(boss);
    this.scene.add(rig.group);
    return rig;
  }

  private createPickupVisual(pk: PickupEntity): THREE.Group {
    const g = this.sculptor.createPickupModel(pk);
    this.scene.add(g);
    return g;
  }

  private spawnParticles(x: number, y: number, z: number, count: number, colorHex: number, speed = 8): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.x = x;
      p.y = y;
      p.z = z;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      p.vx = Math.cos(ang) * spd;
      p.vy = speed * (0.45 + Math.random() * 0.75);
      p.vz = Math.sin(ang) * spd;
      p.maxLife = 0.28 + Math.random() * 0.34;
      p.life = p.maxLife;
      p.size = 0.65 + Math.random() * 0.95;
      p.color.setHex(colorHex);
    }
  }

  private spawnShockwave(x: number, z: number, colorHex: number, maxScale = 4.5): void {
    const slot = this.shockwaves.find((s) => !s.active) ?? this.shockwaves[0];
    slot.active = true;
    slot.maxLife = 0.38;
    slot.life = slot.maxLife;
    slot.maxScale = maxScale;
    slot.mesh.position.set(x, 0.08, z);
    slot.mesh.scale.setScalar(0.3);
    (slot.mesh.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
    (slot.mesh.material as THREE.MeshBasicMaterial).opacity = 0.92;
    slot.mesh.visible = true;
  }

  private applyBiomeTheme(biomeId: BiomeId): void {
    if (this.currentBiome === biomeId) return;
    this.currentBiome = biomeId;
    const cfg = BIOMES.find((b) => b.id === biomeId) ?? BIOMES[0];
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.setHex(cfg.fogColor);
    }
    this.sunLight.color.setHex(cfg.sunColor);
    this.sunLight.intensity = cfg.sunIntensity;
    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.railAccentMat.color.setHex(cfg.railAccent);
    this.railAccentMat.emissive.setHex(cfg.railAccent);
  }

  private consumeEvents(events: SimEvent[]): void {
    for (const ev of events) {
      switch (ev.type) {
        case 'shot':
          this.muzzleTimer = 0.045;
          break;
        case 'gate_hit':
          this.spawnParticles(ev.x, 1.5, ev.z, 3, 0xfacc15, 5);
          break;
        case 'gate_flip':
          this.spawnParticles(ev.x, 1.8, ev.z, 18, 0x38bdf8, 10);
          this.spawnShockwave(ev.x, ev.z, 0x38bdf8, 4.6);
          break;
        case 'gate_pass':
          this.spawnParticles(ev.x, 1.2, ev.z, 14, (ev.value ?? 1) > 0 ? 0x34d399 : 0xef4444, 8);
          this.spawnShockwave(ev.x, ev.z, (ev.value ?? 1) > 0 ? 0x34d399 : 0xef4444, 3.6);
          break;
        case 'enemy_hit':
          this.spawnParticles(ev.x, 0.9, ev.z, 4, 0xfbbf24, 6);
          break;
        case 'enemy_kill':
          this.spawnParticles(ev.x, 0.9, ev.z, ev.heavy ? 20 : 11, ev.heavy ? 0xf59e0b : 0xf97316, 10);
          if (ev.heavy) this.spawnShockwave(ev.x, ev.z, 0xf59e0b, 3.8);
          break;
        case 'barrel_explode':
          this.spawnParticles(ev.x, 1.0, ev.z, 28, 0xf97316, 14);
          this.spawnShockwave(ev.x, ev.z, 0xf97316, 6.2);
          break;
        case 'boss_crit':
          this.spawnParticles(ev.x, 3.2, ev.z + 1.2, 6, 0xfacc15, 8);
          break;
        case 'boss_kill':
          this.spawnParticles(ev.x, 3.0, ev.z, 42, 0xfacc15, 16);
          this.spawnShockwave(ev.x, ev.z, 0xfacc15, 9.5);
          break;
        case 'support_strike':
        case 'airraid_strike':
          this.spawnParticles(0, 1.2, -16, 32, 0x38bdf8, 15);
          this.spawnShockwave(0, -16, 0x38bdf8, 9.0);
          this.spawnShockwave(-2.4, -24, 0xf59e0b, 6.5);
          this.spawnShockwave(2.4, -10, 0xf59e0b, 6.5);
          break;
        case 'player_hurt':
        case 'armor_break':
          this.spawnParticles(ev.x, 1.0, ev.z, 16, ev.type === 'armor_break' ? 0x38bdf8 : 0xef4444, 9);
          this.spawnShockwave(ev.x, ev.z, ev.type === 'armor_break' ? 0x38bdf8 : 0xef4444, 3.4);
          break;
        case 'overdrive':
        case 'field_clear':
          this.spawnShockwave(ev.x, ev.z, 0xfacc15, 4.4);
          break;
      }
    }
  }

  private syncScene(sim: GameSimulation, dt: number): void {
    this.applyBiomeTheme(sim.biome);
    this.consumeEvents(sim.events);

    // Scroll road & hazard guardrails smoothly with distance
    this.roadTex.offset.y = (sim.distance * 0.145) % 1;
    this.railTex.offset.x = -(sim.distance * 0.24) % 1;

    // Update Captain Position, Strafe Lean, Gait Cycle, Jetpack Flames, Recoil & Flowing Royal Cape
    this.captainGroup.position.set(sim.playerX, 0, PLAYER_Z);
    const leanTarget = -THREE.MathUtils.clamp(sim.playerVx * 0.032, -0.34, 0.34);
    this.captainGroup.rotation.z = THREE.MathUtils.damp(this.captainGroup.rotation.z, leanTarget, 14, dt);
    const gait = sim.time * 13.5;
    this.captainRig.leftLeg.rotation.x = Math.sin(gait) * 0.65;
    this.captainRig.rightLeg.rotation.x = -Math.sin(gait) * 0.65;
    this.captainGroup.position.y = Math.abs(Math.sin(gait)) * 0.11;

    // Pulse twin cyan jetpack exhaust cones smoothly
    const flamePulse = 0.84 + Math.sin(sim.time * 34) * 0.22 + (sim.overdriveTimer > 0 ? 0.38 : 0);
    for (let fi = 0; fi < this.captainRig.thrusterFlames.length; fi++) {
      this.captainRig.thrusterFlames[fi].scale.set(1, flamePulse, 1);
    }

    for (let i = 0; i < this.captainRig.scarfSegs.length; i++) {
      const seg = this.captainRig.scarfSegs[i];
      seg.position.x = 0.16 + i * 0.13 - sim.playerVx * 0.032 * (i + 1) + Math.sin(sim.time * 11 - i * 1.1) * 0.085;
      seg.position.y = 1.2 - i * 0.05 + Math.cos(sim.time * 13 - i) * 0.05;
    }

    // Muzzle flash, gun recoil kick & Armor halo
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      this.captainRig.muzzle.visible = true;
      this.captainRig.muzzle.rotation.z = sim.time * 42;
      this.captainRig.gunGroup.position.z = -0.36;
    } else {
      this.captainRig.muzzle.visible = false;
      this.captainRig.gunGroup.position.z = THREE.MathUtils.damp(this.captainRig.gunGroup.position.z, -0.46, 18, dt);
    }
    this.captainRig.shieldHalo.visible = sim.armor > 0;
    if (sim.armor > 0) {
      this.captainRig.shieldHalo.rotation.z = sim.time * 2.2;
    }

    // Update Squad Formation (Dynamic V-Chevron / Hex Phalanx around Captain)
    const visibleSquad = Math.min(MAX_VISIBLE_SQUAD, sim.squadCount);
    for (let i = 0; i < MAX_VISIBLE_SQUAD; i++) {
      const sv = this.squadPool[i];
      if (i < visibleSquad) {
        sv.group.visible = true;
        const row = Math.floor(i / 4) + 1;
        const col = i % 4;
        const side = col % 2 === 0 ? -1 : 1;
        const pair = Math.floor(col / 2) + 1;
        const offX = side * (0.82 * pair + (row % 2) * 0.25);
        const offZ = row * 1.02 + pair * 0.22;
        const tx = THREE.MathUtils.clamp(sim.playerX + offX, -ROAD_HALF_WIDTH + 0.65, ROAD_HALF_WIDTH - 0.65);
        sv.group.position.set(tx, Math.abs(Math.sin(gait + i * 0.9)) * 0.09, PLAYER_Z + offZ);
        sv.group.rotation.z = this.captainGroup.rotation.z * 0.85;
        sv.leftLeg.rotation.x = Math.sin(gait + i) * 0.6;
        sv.rightLeg.rotation.x = -Math.sin(gait + i) * 0.6;
        sv.rank2Fins.visible = sim.squadRank >= 2;
        sv.rank3Barrel.visible = sim.squadRank >= 3;
      } else {
        sv.group.visible = false;
      }
    }

    // Sync Gates
    const liveGateIds = new Set<number>();
    for (const g of sim.gates) {
      liveGateIds.add(g.id);
      let vis = this.gateVisuals.get(g.id);
      if (!vis) {
        vis = this.createGateVisual(g);
        this.gateVisuals.set(g.id, vis);
      }
      vis.group.position.set(g.x, 0, g.z);
      const pulse = g.hitFlash > 0 ? 1 + g.hitFlash * 0.65 : 1;
      vis.group.scale.set(pulse, pulse, 1);
      this.redrawGateCanvas(vis, g);
    }
    for (const [id, vis] of this.gateVisuals.entries()) {
      if (!liveGateIds.has(id)) {
        this.scene.remove(vis.group);
        vis.screenTex.dispose();
        vis.screenGeo.dispose();
        vis.screenMat.dispose();
        vis.pillarMat.dispose();
        this.gateVisuals.delete(id);
      }
    }

    // Sync Enemies
    const liveEnemyIds = new Set<number>();
    for (const e of sim.enemies) {
      liveEnemyIds.add(e.id);
      let mesh = this.enemyVisuals.get(e.id);
      if (!mesh) {
        mesh = this.createEnemyVisual(e);
        this.enemyVisuals.set(e.id, mesh);
      }
      mesh.position.set(e.x, e.dead ? Math.max(0, e.koTimer * 2.2) : 0, e.z);
      if (e.dead) {
        mesh.rotation.x = -(1 - e.koTimer / 0.34) * 1.4;
        mesh.scale.setScalar(Math.max(0.05, e.koTimer / 0.34));
      } else {
        mesh.rotation.x = 0;
        const flashScale = e.hitFlash > 0 ? 1.12 : 1.0;
        mesh.scale.setScalar(flashScale);
      }

      const body = mesh.getObjectByName('body');
      if (body) {
        const spin = body.getObjectByName('spin');
        if (spin) spin.rotation.y = sim.time * 4.2;
        const spin2 = body.getObjectByName('spin2');
        if (spin2) spin2.rotation.z = -sim.time * 5.1;
        const eLeft = body.getObjectByName('leftLeg');
        const eRight = body.getObjectByName('rightLeg');
        if (eLeft && eRight) {
          const eg = sim.time * 12 + e.id;
          eLeft.rotation.x = Math.sin(eg) * 0.55;
          eRight.rotation.x = -Math.sin(eg) * 0.55;
        }
        const telegraph = body.getObjectByName('telegraph');
        if (telegraph) {
          telegraph.visible = e.telegraphTimer > 0;
        }
      }
    }
    for (const [id, mesh] of this.enemyVisuals.entries()) {
      if (!liveEnemyIds.has(id)) {
        this.scene.remove(mesh);
        this.enemyVisuals.delete(id);
      }
    }

    // Sync Boss & Boss Danger Zones
    if (sim.boss) {
      if (this.activeBossId !== sim.boss.id) {
        this.clearBossVisual();
        this.bossVisual = this.createBossVisual(sim.boss);
        this.activeBossId = sim.boss.id;
      }
      if (this.bossVisual) {
        const b = sim.boss;
        const bv = this.bossVisual;
        bv.group.position.set(b.x, b.dead ? -((1 - b.koTimer) * 2.5) : Math.sin(sim.time * 2.6) * 0.14, b.z);
        bv.group.rotation.x = b.dead ? -(1 - b.koTimer) * 1.1 : 0;
        bv.coreMesh.rotation.y = sim.time * (b.coreOpen ? 5.5 : 1.5);
        bv.coreMesh.scale.setScalar(b.coreOpen ? 1.28 + Math.sin(sim.time * 14) * 0.12 : 0.72);
        bv.coreRing.rotation.z = -sim.time * (b.coreOpen ? 3.2 : 0.8);
        if (bv.crownSpin) {
          bv.crownSpin.rotation.z = sim.time * 1.4;
        }
        bv.coreMat.emissiveIntensity = b.coreHitFlash > 0 ? 3.2 : b.coreOpen ? 2.1 : 0.35;
        bv.bodyMat.emissive.setHex(b.hitFlash > 0 ? 0xffffff : 0x000000);
        bv.bodyMat.emissiveIntensity = b.hitFlash > 0 ? 0.55 : 0;
        bv.leftArm.rotation.x = Math.sin(sim.time * 3.1) * 0.18;
        bv.rightArm.rotation.x = -Math.sin(sim.time * 3.1) * 0.18;

        // Render Boss Red Telegraph Danger Lanes directly on deck
        const liveDzIds = new Set<number>();
        for (const dz of b.dangerZones) {
          liveDzIds.add(dz.id);
          let dm = bv.dangerMeshes.get(dz.id);
          if (!dm) {
            const len = Math.abs(dz.zEnd - dz.zStart);
            const geo = new THREE.PlaneGeometry(dz.width, len);
            geo.rotateX(-Math.PI / 2);
            const mat = new THREE.MeshBasicMaterial({
              color: 0xef4444,
              transparent: true,
              opacity: 0.35,
              depthWrite: false,
            });
            dm = new THREE.Mesh(geo, mat);
            this.scene.add(dm);
            bv.dangerMeshes.set(dz.id, dm);
          }
          dm.position.set(dz.x, 0.055, (dz.zStart + dz.zEnd) * 0.5);
          const mat = dm.material as THREE.MeshBasicMaterial;
          if (dz.triggered) {
            mat.color.setHex(0xfef08a);
            mat.opacity = 0.85;
          } else {
            const urgency = 1 - dz.windup / dz.maxWindup;
            mat.color.setHex(0xef4444);
            mat.opacity = 0.22 + urgency * 0.5 + Math.sin(sim.time * 24) * 0.08;
          }
        }
        for (const [id, dm] of bv.dangerMeshes.entries()) {
          if (!liveDzIds.has(id)) {
            this.scene.remove(dm);
            dm.geometry.dispose();
            (dm.material as THREE.Material).dispose();
            bv.dangerMeshes.delete(id);
          }
        }
      }
    } else if (this.bossVisual) {
      this.clearBossVisual();
    }

    // Sync Pickups (Gold Boss Chest & Star Cores)
    const livePkIds = new Set<number>();
    for (const pk of sim.pickups) {
      livePkIds.add(pk.id);
      let mesh = this.pickupVisuals.get(pk.id);
      if (!mesh) {
        mesh = this.createPickupVisual(pk);
        this.pickupVisuals.set(pk.id, mesh);
      }
      mesh.position.set(pk.x, Math.sin(sim.time * 4.5 + pk.id) * 0.16, pk.z);
      mesh.rotation.y = sim.time * (pk.kind === 'boss_chest' ? 1.5 : 2.2);
      const s1 = mesh.getObjectByName('spin');
      if (s1) s1.rotation.z = sim.time * 3.8;
      const s2 = mesh.getObjectByName('spin2');
      if (s2) s2.rotation.x = -sim.time * 4.4;
    }
    for (const [id, mesh] of this.pickupVisuals.entries()) {
      if (!livePkIds.has(id)) {
        this.scene.remove(mesh);
        this.pickupVisuals.delete(id);
      }
    }

    // Sync Support Jet Flyover
    if (sim.supportJetTimer > 0) {
      this.jetGroup.visible = true;
      const t = 1 - sim.supportJetTimer / 1.8;
      this.jetGroup.position.set(Math.sin(t * Math.PI) * 1.8, 6.2, 16 - t * 88);
      this.jetGroup.rotation.z = Math.cos(t * Math.PI) * 0.25;
    } else {
      this.jetGroup.visible = false;
    }

    // Sync Breach & Counter-Barrage Deck Tint (Green safe lane vs Red danger lane!)
    if (sim.counterWarnSide) {
      const pulse = 0.26 + Math.sin(sim.time * 18) * 0.12;
      this.breachMatLeft.color.setHex(sim.counterWarnSide === 'left' ? 0x22c55e : 0xef4444);
      this.breachMatRight.color.setHex(sim.counterWarnSide === 'right' ? 0x22c55e : 0xef4444);
      this.breachMatLeft.opacity = pulse;
      this.breachMatRight.opacity = pulse;
    } else if (sim.breachSide) {
      const pulse = 0.22 + Math.sin(sim.time * 14) * 0.1;
      this.breachMatLeft.color.setHex(0xef4444);
      this.breachMatRight.color.setHex(0xef4444);
      this.breachMatLeft.opacity = sim.breachSide === 'left' ? pulse : 0;
      this.breachMatRight.opacity = sim.breachSide === 'right' ? pulse : 0;
    } else {
      this.breachMatLeft.opacity = 0;
      this.breachMatRight.opacity = 0;
    }

    // Sync Instanced Projectiles (Zero GC)
    const pCount = Math.min(MAX_PROJECTILES, sim.projectiles.length);
    this.projInstanced.count = pCount;
    for (let i = 0; i < pCount; i++) {
      const p = sim.projectiles[i];
      _pos.set(p.x, p.y, p.z);
      _euler.set(0, Math.atan2(p.vx, p.vz), 0);
      _quat.setFromEuler(_euler);
      const isIon = p.weaponId === 'ion_beam';
      _scale.set(isIon ? 1.5 : 1.0, isIon ? 1.4 : 1.0, isIon ? 2.4 : 1.15);
      _mat4.compose(_pos, _quat, _scale);
      this.projInstanced.setMatrixAt(i, _mat4);
      _color.setHex(WEAPONS[p.weaponId].hex);
      this.projInstanced.setColorAt(i, _color);
    }
    this.projInstanced.instanceMatrix.needsUpdate = true;
    if (this.projInstanced.instanceColor) this.projInstanced.instanceColor.needsUpdate = true;

    // Update Pooled 3D Sparks/Debris Particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
      } else {
        p.vy -= 22 * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += p.vz * dt;
        const frac = p.life / p.maxLife;
        _pos.set(p.x, p.y, p.z);
        _euler.set(p.life * 9, p.life * 7, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(p.size * frac);
        _mat4.compose(_pos, _quat, _scale);
        this.particleInstanced.setMatrixAt(i, _mat4);
        this.particleInstanced.setColorAt(i, p.color);
      }
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;

    // Update Pooled Shockwaves
    for (const sw of this.shockwaves) {
      if (!sw.active) continue;
      sw.life -= dt;
      if (sw.life <= 0) {
        sw.active = false;
        sw.mesh.visible = false;
      } else {
        const t = 1 - sw.life / sw.maxLife;
        sw.mesh.scale.setScalar(0.35 + t * sw.maxScale);
        (sw.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
      }
    }

    // Dynamic Camera Follow, Portrait Framing, Overdrive FOV Surge & Trauma-Squared Shake
    const isPortrait = this.camera.aspect < 0.72;
    const isNarrow = this.camera.aspect < 1.0;
    const camTargetX = sim.playerX * (isPortrait ? 0.55 : 0.32);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, camTargetX, 7.5, dt);
    const shake = this.screenShakeEnabled ? sim.cameraTrauma * sim.cameraTrauma : 0;
    const sx = (Math.random() - 0.5) * shake * 0.75;
    const sy = (Math.random() - 0.5) * shake * 0.55;
    this.camera.position.y = (isPortrait ? 8.8 : 7.3) + sy;
    this.camera.position.z = isPortrait ? 13.8 : 11.2;
    this.camera.lookAt(this.camera.position.x * 0.65 + sx, 1.15 + sy * 0.5, -18);
    this.camera.rotation.z += -THREE.MathUtils.clamp(sim.playerVx * 0.004, -0.04, 0.04);

    const baseFov = isPortrait ? 68 : isNarrow ? 58 : 46;
    const desiredFov = baseFov + (sim.overdriveTimer > 0 ? 4.2 : 0);
    if (Math.abs(this.camera.fov - desiredFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, desiredFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    if (this.onCameraParallax) {
      this.onCameraParallax(this.camera.position.x / 4.5);
    }
  }

  private clearBossVisual(): void {
    if (!this.bossVisual) return;
    this.scene.remove(this.bossVisual.group);
    this.sculptor.disposeBossRig(this.bossVisual);
    for (const dm of this.bossVisual.dangerMeshes.values()) {
      this.scene.remove(dm);
      dm.geometry.dispose();
      (dm.material as THREE.Material).dispose();
    }
    this.bossVisual.dangerMeshes.clear();
    this.bossVisual = null;
    this.activeBossId = -1;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;

    const sim = this.onStep(rawDt);
    if (sim) {
      this.syncScene(sim, rawDt);
    }
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = window.requestAnimationFrame(this.tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearBossVisual();
    for (const vis of this.gateVisuals.values()) {
      vis.screenTex.dispose();
      vis.screenGeo.dispose();
      vis.screenMat.dispose();
      vis.pillarMat.dispose();
    }
    this.gateVisuals.clear();

    this.sculptor.dispose();
    this.roadTex.dispose();
    this.railTex.dispose();
    this.shadowTex.dispose();
    this.meBadgeTex.dispose();
    this.roadMat.dispose();
    this.railAccentMat.dispose();
    this.breachMatLeft.dispose();
    this.breachMatRight.dispose();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    for (const sw of this.shockwaves) (sw.mesh.material as THREE.Material).dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
