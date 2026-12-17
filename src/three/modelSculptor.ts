import * as THREE from 'three';
import { BossEntity, EnemyArchetype, EnemyEntity, PickupEntity } from '../game/types';

export interface CaptainRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  scarfSegs: THREE.Mesh[];
  thrusterFlames: THREE.Mesh[];
  muzzle: THREE.Group;
  shieldHalo: THREE.Mesh;
  gunGroup: THREE.Group;
}

export interface SquadRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  goldTrim: THREE.Mesh;
  rank2Fins: THREE.Group;
  rank3Barrel: THREE.Group;
}

export interface BossRig {
  group: THREE.Group;
  coreMesh: THREE.Mesh;
  coreRing: THREE.Mesh;
  coreMat: THREE.MeshStandardMaterial;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  crownSpin: THREE.Object3D | null;
  bodyMat: THREE.MeshPhysicalMaterial;
  dangerMeshes: Map<number, THREE.Mesh>;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.85, hh * 0.85);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function makeHexShape(rx: number, ry: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0, ry);
  s.lineTo(rx, ry * 0.48);
  s.lineTo(rx * 0.88, -ry * 0.52);
  s.lineTo(0, -ry);
  s.lineTo(-rx * 0.88, -ry * 0.52);
  s.lineTo(-rx, ry * 0.48);
  s.closePath();
  return s;
}

function makeVTaperTorsoShape(topW: number, botW: number, h: number): THREE.Shape {
  const s = new THREE.Shape();
  const hh = h / 2;
  s.moveTo(-botW * 0.5, -hh);
  s.lineTo(botW * 0.5, -hh);
  s.lineTo(topW * 0.5, hh * 0.52);
  s.lineTo(topW * 0.34, hh);
  s.lineTo(-topW * 0.34, hh);
  s.lineTo(-topW * 0.5, hh * 0.52);
  s.closePath();
  return s;
}

function makeExtruded(
  shape: THREE.Shape,
  depth: number,
  bevelSize = 0.04,
  bevelThickness = 0.04,
  bevelSegments = 2,
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments,
    steps: 1,
    bevelSize,
    bevelThickness,
    curveSegments: 8,
  });
  geo.center();
  return geo;
}

/**
 * Shared procedural 3D sculpting factory & resource registry.
 * Builds Supercell Clash-Royale × Futuristic Sci-Fi collectible toy-mecha models
 * using beveled ExtrudeGeometry, LatheGeometry, CapsuleGeometry, and calibrated
 * clearcoat/matte PBR materials — with zero per-frame allocations and full disposal.
 */
export class SculptAssetRegistry {
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  // Shared Supercell Toy-Armor Materials (high-contrast clearcoat vs matte gunmetal)
  public readonly royalBlue: THREE.MeshPhysicalMaterial;
  public readonly cobaltArmor: THREE.MeshPhysicalMaterial;
  public readonly titaniumWhite: THREE.MeshPhysicalMaterial;
  public readonly royalGold: THREE.MeshPhysicalMaterial;
  public readonly gunmetalMatte: THREE.MeshStandardMaterial;
  public readonly obsidianDark: THREE.MeshStandardMaterial;
  public readonly crimsonCape: THREE.MeshStandardMaterial;
  public readonly cyanVisor: THREE.MeshStandardMaterial;
  public readonly cyanGlow: THREE.MeshBasicMaterial;
  public readonly amberCore: THREE.MeshStandardMaterial;
  public readonly flameCyan: THREE.MeshBasicMaterial;
  public readonly flameGold: THREE.MeshBasicMaterial;
  public readonly shadowMat: THREE.MeshBasicMaterial;

  // Shared Enemy Materials
  public readonly enemyCrimson: THREE.MeshPhysicalMaterial;
  public readonly enemyEliteGold: THREE.MeshPhysicalMaterial;
  public readonly enemyArmorSlate: THREE.MeshPhysicalMaterial;
  public readonly enemyShieldDark: THREE.MeshPhysicalMaterial;
  public readonly enemyAmberEye: THREE.MeshStandardMaterial;
  public readonly enemyEmerald: THREE.MeshPhysicalMaterial;
  public readonly enemyEmeraldGlow: THREE.MeshStandardMaterial;
  public readonly enemyAmethyst: THREE.MeshPhysicalMaterial;
  public readonly enemyMagentaGlow: THREE.MeshStandardMaterial;
  public readonly enemyBarrelOrange: THREE.MeshPhysicalMaterial;
  public readonly warnLaneMat: THREE.MeshBasicMaterial;
  public readonly healBeamMat: THREE.MeshBasicMaterial;

  // Shared Squad Geometries (reused across all 24 pooled troopers)
  private sqShadowGeo: THREE.BufferGeometry;
  private sqLegGeo: THREE.BufferGeometry;
  private sqBootGeo: THREE.BufferGeometry;
  private sqTorsoGeo: THREE.BufferGeometry;
  private sqChestBadgeGeo: THREE.BufferGeometry;
  private sqHeadGeo: THREE.BufferGeometry;
  private sqCrestGeo: THREE.BufferGeometry;
  private sqVisorGeo: THREE.BufferGeometry;
  private sqEyeGeo: THREE.BufferGeometry;
  private sqGunGeo: THREE.BufferGeometry;
  private sqGunMuzzleGeo: THREE.BufferGeometry;
  private sqWingGeo: THREE.BufferGeometry;
  private sqCrownGeo: THREE.BufferGeometry;

  // Shared Enemy Geometries (reused across waves — zero allocation churn!)
  private enShadowGeo: THREE.BufferGeometry;
  private swCarapaceGeo: THREE.BufferGeometry;
  private swHeadGeo: THREE.BufferGeometry;
  private swHornGeo: THREE.BufferGeometry;
  private swLegGeo: THREE.BufferGeometry;
  private swShoulderGeo: THREE.BufferGeometry;
  private swClawGeo: THREE.BufferGeometry;
  private shTorsoGeo: THREE.BufferGeometry;
  private shTowerShieldGeo: THREE.BufferGeometry;
  private shShieldCoreGeo: THREE.BufferGeometry;
  private shLegGeo: THREE.BufferGeometry;
  private repHullGeo: THREE.BufferGeometry;
  private repPodGeo: THREE.BufferGeometry;
  private repRingGeo: THREE.BufferGeometry;
  private repBeamGeo: THREE.BufferGeometry;
  private relObeliskGeo: THREE.BufferGeometry;
  private relFinGeo: THREE.BufferGeometry;
  private relRingOuterGeo: THREE.BufferGeometry;
  private relRingInnerGeo: THREE.BufferGeometry;
  private chgHullGeo: THREE.BufferGeometry;
  private chgPlowGeo: THREE.BufferGeometry;
  private chgHornGeo: THREE.BufferGeometry;
  private chgTreadGeo: THREE.BufferGeometry;
  private chgNozzleGeo: THREE.BufferGeometry;
  private chgWarnGeo: THREE.BufferGeometry;
  private barCanisterGeo: THREE.BufferGeometry;
  private barCoreGeo: THREE.BufferGeometry;
  private barCollarGeo: THREE.BufferGeometry;
  private barValveGeo: THREE.BufferGeometry;

  // Shared Pickup, Gate & Projectile Geometries
  private projBoltGeo: THREE.BufferGeometry;
  private chestBaseGeo: THREE.BufferGeometry;
  private chestLidGeo: THREE.BufferGeometry;
  private chestStrapGeo: THREE.BufferGeometry;
  private chestRimGeo: THREE.BufferGeometry;
  private chestLockGeo: THREE.BufferGeometry;
  private chestPillarGeo: THREE.BufferGeometry;
  private chestPillarMat: THREE.MeshBasicMaterial;
  private starCrystalGeo: THREE.BufferGeometry;
  private starRingGeo: THREE.BufferGeometry;
  private gateBaseGeo: THREE.BufferGeometry;
  private gateStanchionGeo: THREE.BufferGeometry;
  private gateCapGeo: THREE.BufferGeometry;
  private gateEmitterGeo: THREE.BufferGeometry;
  private gateCrownGeo: THREE.BufferGeometry;
  private gateTopBarCache = new Map<number, { bar: THREE.BufferGeometry; glow: THREE.BufferGeometry }>();

  constructor(shadowTex: THREE.Texture) {
    this.royalBlue = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1d56d8,
        roughness: 0.24,
        metalness: 0.42,
        clearcoat: 0.72,
        clearcoatRoughness: 0.16,
      }),
    );
    this.cobaltArmor = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x2563eb,
        roughness: 0.26,
        metalness: 0.38,
        clearcoat: 0.65,
        clearcoatRoughness: 0.18,
      }),
    );
    this.titaniumWhite = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe2e8f0,
        roughness: 0.26,
        metalness: 0.25,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
      }),
    );
    this.royalGold = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfbbf24,
        roughness: 0.2,
        metalness: 0.78,
        clearcoat: 0.68,
        clearcoatRoughness: 0.14,
      }),
    );
    this.gunmetalMatte = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.62,
        metalness: 0.48,
      }),
    );
    this.obsidianDark = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x0b1224,
        roughness: 0.68,
        metalness: 0.35,
      }),
    );
    this.crimsonCape = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xe11d48,
        emissive: 0x881337,
        emissiveIntensity: 0.26,
        roughness: 0.76,
        metalness: 0.06,
      }),
    );
    this.cyanVisor = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.65,
        roughness: 0.12,
        metalness: 0.18,
      }),
    );
    this.cyanGlow = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x7dd3fc,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.amberCore = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.75,
        roughness: 0.16,
        metalness: 0.2,
      }),
    );
    this.flameCyan = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.88,
      }),
    );
    this.flameGold = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.shadowMat = this.regMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
      }),
    );

    // Enemy shared PBR palette
    this.enemyCrimson = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xdc2626,
        roughness: 0.28,
        metalness: 0.45,
        clearcoat: 0.62,
        clearcoatRoughness: 0.18,
      }),
    );
    this.enemyEliteGold = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xea580c,
        roughness: 0.24,
        metalness: 0.58,
        clearcoat: 0.7,
        clearcoatRoughness: 0.15,
      }),
    );
    this.enemyArmorSlate = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x991b1b,
        roughness: 0.32,
        metalness: 0.55,
        clearcoat: 0.5,
        clearcoatRoughness: 0.22,
      }),
    );
    this.enemyShieldDark = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        roughness: 0.26,
        metalness: 0.8,
        clearcoat: 0.55,
        clearcoatRoughness: 0.18,
      }),
    );
    this.enemyAmberEye = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf97316,
        emissiveIntensity: 1.75,
        roughness: 0.14,
        metalness: 0.1,
      }),
    );
    this.enemyEmerald = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x059669,
        roughness: 0.24,
        metalness: 0.42,
        clearcoat: 0.65,
        clearcoatRoughness: 0.16,
      }),
    );
    this.enemyEmeraldGlow = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0x6ee7b7,
        emissive: 0x10b981,
        emissiveIntensity: 1.5,
        roughness: 0.16,
        metalness: 0.2,
      }),
    );
    this.enemyAmethyst = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x6d28d9,
        roughness: 0.25,
        metalness: 0.55,
        clearcoat: 0.68,
        clearcoatRoughness: 0.15,
      }),
    );
    this.enemyMagentaGlow = this.regMat(
      new THREE.MeshStandardMaterial({
        color: 0xf0abfc,
        emissive: 0xd946ef,
        emissiveIntensity: 1.65,
        roughness: 0.14,
        metalness: 0.18,
      }),
    );
    this.enemyBarrelOrange = this.regMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xea580c,
        roughness: 0.34,
        metalness: 0.52,
        clearcoat: 0.45,
        clearcoatRoughness: 0.25,
      }),
    );
    this.warnLaneMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      }),
    );
    this.healBeamMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    // --- Pre-build Shared Squad Geometries ---
    this.sqShadowGeo = this.regGeo(new THREE.CircleGeometry(0.64, 14).rotateX(-Math.PI / 2));
    this.sqLegGeo = this.regGeo(new THREE.CapsuleGeometry(0.095, 0.16, 4, 8));
    this.sqBootGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.22, 0.16, 0.06), 0.28, 0.025, 0.025, 1));
    const sqLathePts = [
      new THREE.Vector2(0.01, -0.26),
      new THREE.Vector2(0.24, -0.22),
      new THREE.Vector2(0.32, -0.02),
      new THREE.Vector2(0.28, 0.22),
      new THREE.Vector2(0.18, 0.28),
      new THREE.Vector2(0.01, 0.29),
    ];
    this.sqTorsoGeo = this.regGeo(new THREE.LatheGeometry(sqLathePts, 14));
    this.sqChestBadgeGeo = this.regGeo(makeExtruded(makeHexShape(0.16, 0.15), 0.08, 0.02, 0.02, 1));
    this.sqHeadGeo = this.regGeo(new THREE.SphereGeometry(0.33, 14, 12));
    const sqCrestShape = new THREE.Shape();
    sqCrestShape.moveTo(-0.24, 0);
    sqCrestShape.lineTo(0.22, 0);
    sqCrestShape.lineTo(0.3, 0.14);
    sqCrestShape.lineTo(-0.08, 0.18);
    sqCrestShape.closePath();
    this.sqCrestGeo = this.regGeo(makeExtruded(sqCrestShape, 0.08, 0.018, 0.018, 1).rotateY(Math.PI / 2));
    this.sqVisorGeo = this.regGeo(new THREE.CylinderGeometry(0.335, 0.335, 0.14, 12, 1, true, Math.PI * 0.72, Math.PI * 0.56));
    this.sqEyeGeo = this.regGeo(new THREE.SphereGeometry(0.055, 8, 8));
    this.sqGunGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.14, 0.16, 0.04), 0.66, 0.02, 0.02, 1));
    this.sqGunMuzzleGeo = this.regGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.14, 8).rotateX(Math.PI / 2));
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0.06);
    wingShape.lineTo(0.46, 0.24);
    wingShape.lineTo(0.38, -0.06);
    wingShape.lineTo(0, -0.1);
    wingShape.closePath();
    this.sqWingGeo = this.regGeo(makeExtruded(wingShape, 0.05, 0.015, 0.015, 1));
    this.sqCrownGeo = this.regGeo(new THREE.CylinderGeometry(0.16, 0.11, 0.14, 6));

    // --- Pre-build Shared Enemy Geometries ---
    this.enShadowGeo = this.regGeo(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2));

    // Swarmer (Crimson Assault Striker Mech)
    this.swCarapaceGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.78, 0.5, 0.64), 0.44, 0.06, 0.06, 2));
    this.swHeadGeo = this.regGeo(new THREE.SphereGeometry(0.32, 12, 10));
    this.swHornGeo = this.regGeo(new THREE.ConeGeometry(0.085, 0.34, 6));
    this.swLegGeo = this.regGeo(new THREE.CapsuleGeometry(0.1, 0.24, 4, 8));
    this.swShoulderGeo = this.regGeo(new THREE.OctahedronGeometry(0.22, 1));
    this.swClawGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.16, 0.16, 0.04), 0.58, 0.02, 0.02, 1));

    // Shield (Heavy Aegis Bulwark Golem)
    this.shTorsoGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(1.06, 0.72, 1.05), 0.64, 0.07, 0.07, 2));
    this.shTowerShieldGeo = this.regGeo(makeExtruded(makeHexShape(0.76, 0.92), 0.14, 0.045, 0.045, 2));
    this.shShieldCoreGeo = this.regGeo(makeExtruded(makeHexShape(0.28, 0.34), 0.08, 0.025, 0.025, 1));
    this.shLegGeo = this.regGeo(new THREE.CylinderGeometry(0.17, 0.22, 0.54, 10));

    // Repair (Emerald Nanite Med-Drone)
    const repPts = [
      new THREE.Vector2(0.01, -0.34),
      new THREE.Vector2(0.22, -0.26),
      new THREE.Vector2(0.54, -0.04),
      new THREE.Vector2(0.48, 0.16),
      new THREE.Vector2(0.24, 0.34),
      new THREE.Vector2(0.01, 0.38),
    ];
    this.repHullGeo = this.regGeo(new THREE.LatheGeometry(repPts, 14));
    this.repPodGeo = this.regGeo(new THREE.OctahedronGeometry(0.14, 0));
    this.repRingGeo = this.regGeo(new THREE.TorusGeometry(0.82, 0.065, 8, 22));
    this.repBeamGeo = this.regGeo(new THREE.ConeGeometry(0.76, 1.32, 14, 1, true));

    // Relay (Amethyst Warp Spire)
    const relPts = [
      new THREE.Vector2(0.01, -0.92),
      new THREE.Vector2(0.46, -0.18),
      new THREE.Vector2(0.56, 0.18),
      new THREE.Vector2(0.28, 0.72),
      new THREE.Vector2(0.01, 1.1),
    ];
    this.relObeliskGeo = this.regGeo(new THREE.LatheGeometry(relPts, 6));
    const finShape = new THREE.Shape();
    finShape.moveTo(0, -0.45);
    finShape.lineTo(0.32, 0.05);
    finShape.lineTo(0.14, 0.55);
    finShape.lineTo(0, 0.35);
    finShape.closePath();
    this.relFinGeo = this.regGeo(makeExtruded(finShape, 0.06, 0.018, 0.018, 1));
    this.relRingOuterGeo = this.regGeo(new THREE.TorusGeometry(0.92, 0.065, 8, 20));
    this.relRingInnerGeo = this.regGeo(new THREE.TorusGeometry(0.66, 0.05, 8, 16));

    // Charger (Crimson Ram-Bull Juggernaut)
    this.chgHullGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.86, 0.62, 0.16), 1.24, 0.06, 0.06, 2));
    const plowShape = new THREE.Shape();
    plowShape.moveTo(-0.74, -0.34);
    plowShape.lineTo(0.74, -0.34);
    plowShape.lineTo(0.56, 0.34);
    plowShape.lineTo(0, 0.48);
    plowShape.lineTo(-0.56, 0.34);
    plowShape.closePath();
    this.chgPlowGeo = this.regGeo(makeExtruded(plowShape, 0.24, 0.045, 0.045, 2));
    this.chgHornGeo = this.regGeo(new THREE.ConeGeometry(0.12, 0.88, 8).rotateX(Math.PI * 0.44));
    this.chgTreadGeo = this.regGeo(new THREE.CapsuleGeometry(0.18, 0.76, 4, 8).rotateX(Math.PI / 2));
    this.chgNozzleGeo = this.regGeo(new THREE.ConeGeometry(0.18, 0.55, 8).rotateX(-Math.PI / 2));
    this.chgWarnGeo = this.regGeo(new THREE.PlaneGeometry(1.5, 34).rotateX(-Math.PI / 2));

    // Barrel (Volatile Plasma Fuel Pod)
    const barPts = [
      new THREE.Vector2(0.01, 0),
      new THREE.Vector2(0.52, 0),
      new THREE.Vector2(0.58, 0.14),
      new THREE.Vector2(0.46, 0.24),
      new THREE.Vector2(0.46, 0.98),
      new THREE.Vector2(0.58, 1.08),
      new THREE.Vector2(0.52, 1.24),
      new THREE.Vector2(0.32, 1.32),
      new THREE.Vector2(0.01, 1.32),
    ];
    this.barCanisterGeo = this.regGeo(new THREE.LatheGeometry(barPts, 14));
    this.barCoreGeo = this.regGeo(new THREE.CylinderGeometry(0.485, 0.485, 0.66, 14));
    this.barCollarGeo = this.regGeo(new THREE.TorusGeometry(0.56, 0.065, 8, 16).rotateX(Math.PI / 2));
    this.barValveGeo = this.regGeo(new THREE.TorusGeometry(0.22, 0.04, 6, 12).rotateX(Math.PI / 2));

    // Sleek Tapered Plasma Bolt Projectile
    const boltPts = [
      new THREE.Vector2(0.008, -0.78),
      new THREE.Vector2(0.095, -0.22),
      new THREE.Vector2(0.135, 0.22),
      new THREE.Vector2(0.085, 0.56),
      new THREE.Vector2(0.008, 0.76),
    ];
    this.projBoltGeo = this.regGeo(new THREE.LatheGeometry(boltPts, 8).rotateX(Math.PI / 2));

    // Pickups (Clash-Royale Legendary Boss Chest + Star Core)
    this.chestBaseGeo = this.regGeo(makeExtruded(makeRoundedRectShape(1.56, 0.76, 0.12), 1.08, 0.05, 0.05, 2));
    const lidShape = new THREE.Shape();
    lidShape.moveTo(-0.56, 0);
    lidShape.lineTo(0.56, 0);
    lidShape.quadraticCurveTo(0.54, 0.52, 0, 0.58);
    lidShape.quadraticCurveTo(-0.54, 0.52, -0.56, 0);
    lidShape.closePath();
    this.chestLidGeo = this.regGeo(makeExtruded(lidShape, 1.56, 0.05, 0.05, 2).rotateY(Math.PI / 2));
    this.chestStrapGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.22, 0.84, 0.04), 1.18, 0.025, 0.025, 1));
    this.chestRimGeo = this.regGeo(makeExtruded(makeRoundedRectShape(1.68, 0.16, 0.04), 1.2, 0.025, 0.025, 1));
    this.chestLockGeo = this.regGeo(makeExtruded(makeHexShape(0.22, 0.26), 0.12, 0.03, 0.03, 1));
    this.chestPillarGeo = this.regGeo(new THREE.CylinderGeometry(0.82, 1.15, 7.2, 14, 1, true));
    this.chestPillarMat = this.regMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.2,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.starCrystalGeo = this.regGeo(new THREE.OctahedronGeometry(0.56, 0));
    this.starRingGeo = this.regGeo(new THREE.TorusGeometry(0.84, 0.055, 8, 22));

    // Pre-cached Gate Portal Arch Geometries (reused across every gate!)
    this.gateBaseGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.54, 0.34, 0.08), 0.62, 0.04, 0.04, 1));
    this.gateStanchionGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.32, 3.22, 0.06), 0.42, 0.04, 0.04, 1));
    this.gateCapGeo = this.regGeo(makeExtruded(makeHexShape(0.28, 0.24), 0.48, 0.04, 0.04, 1));
    this.gateEmitterGeo = this.regGeo(new THREE.CylinderGeometry(0.065, 0.065, 2.9, 8));
    this.gateCrownGeo = this.regGeo(makeExtruded(makeHexShape(0.42, 0.26), 0.36, 0.04, 0.04, 1));
  }

  private regGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  private regMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  public getProjectileGeo(): THREE.BufferGeometry {
    return this.projBoltGeo;
  }

  // =========================================================================
  // 1. HERO CAPTAIN — Royal-Tech Mecha Captain (matches Clash-Royale key art)
  // =========================================================================
  public createCaptainModel(meBadgeTex: THREE.Texture): CaptainRig {
    const g = new THREE.Group();

    const shGeo = this.regGeo(new THREE.CircleGeometry(1.02, 22).rotateX(-Math.PI / 2));
    const shadow = new THREE.Mesh(shGeo, this.shadowMat);
    shadow.position.y = 0.02;
    g.add(shadow);

    const outerRingGeo = this.regGeo(new THREE.RingGeometry(0.78, 0.92, 30).rotateX(-Math.PI / 2));
    const innerRingGeo = this.regGeo(new THREE.RingGeometry(0.62, 0.68, 26).rotateX(-Math.PI / 2));
    const ringMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.82, depthWrite: false }),
    );
    const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
    outerRing.position.y = 0.035;
    const innerRing = new THREE.Mesh(innerRingGeo, this.cyanGlow);
    innerRing.position.y = 0.038;
    g.add(outerRing, innerRing);

    const thighGeo = this.regGeo(new THREE.CapsuleGeometry(0.13, 0.16, 4, 10));
    const kneeGeo = this.regGeo(makeExtruded(makeHexShape(0.14, 0.13), 0.1, 0.02, 0.02, 1));
    const greavePts = [
      new THREE.Vector2(0.15, 0),
      new THREE.Vector2(0.18, 0.14),
      new THREE.Vector2(0.14, 0.32),
      new THREE.Vector2(0.12, 0.36),
    ];
    const greaveGeo = this.regGeo(new THREE.LatheGeometry(greavePts, 10));
    const bootGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.3, 0.18, 0.07), 0.44, 0.03, 0.03, 2));
    const soleGeo = this.regGeo(new THREE.BoxGeometry(0.32, 0.07, 0.46));

    const buildLeg = (side: number): THREE.Group => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.25, 0.56, 0);

      const thigh = new THREE.Mesh(thighGeo, this.gunmetalMatte);
      thigh.position.set(0, -0.1, 0);

      const greave = new THREE.Mesh(greaveGeo, this.royalBlue);
      greave.position.set(0, -0.44, 0);
      greave.castShadow = true;

      const knee = new THREE.Mesh(kneeGeo, this.royalGold);
      knee.position.set(0, -0.18, -0.14);

      const boot = new THREE.Mesh(bootGeo, this.royalGold);
      boot.position.set(0, -0.46, -0.05);
      boot.castShadow = true;

      const sole = new THREE.Mesh(soleGeo, this.obsidianDark);
      sole.position.set(0, -0.53, -0.05);

      leg.add(thigh, greave, knee, boot, sole);
      return leg;
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    g.add(leftLeg, rightLeg);

    const torsoGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.88, 0.58, 0.68), 0.44, 0.06, 0.06, 2));
    const torso = new THREE.Mesh(torsoGeo, this.royalBlue);
    torso.position.set(0, 0.92, 0);
    torso.castShadow = true;

    const beltGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.68, 0.16, 0.05), 0.48, 0.03, 0.03, 1));
    const belt = new THREE.Mesh(beltGeo, this.gunmetalMatte);
    belt.position.set(0, 0.6, 0);
    const buckle = new THREE.Mesh(
      this.regGeo(makeExtruded(makeHexShape(0.14, 0.12), 0.1, 0.02, 0.02, 1)),
      this.royalGold,
    );
    buckle.position.set(0, 0.6, -0.24);

    const chestPlateGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.7, 0.42, 0.38), 0.16, 0.035, 0.035, 2));
    const chestFront = new THREE.Mesh(chestPlateGeo, this.royalGold);
    chestFront.position.set(0, 0.96, -0.24);
    const chestCore = new THREE.Mesh(
      this.regGeo(makeExtruded(makeHexShape(0.14, 0.15), 0.08, 0.02, 0.02, 1)),
      this.cyanVisor,
    );
    chestCore.position.set(0, 0.96, -0.32);

    const packGeo = this.regGeo(makeExtruded(makeVTaperTorsoShape(0.68, 0.48, 0.56), 0.26, 0.05, 0.05, 2));
    const pack = new THREE.Mesh(packGeo, this.gunmetalMatte);
    pack.position.set(0, 0.96, 0.34);

    const packShield = new THREE.Mesh(
      this.regGeo(makeExtruded(makeHexShape(0.24, 0.26), 0.08, 0.025, 0.025, 1)),
      this.royalGold,
    );
    packShield.position.set(0, 1.0, 0.48);

    const packCore = new THREE.Mesh(
      this.regGeo(new THREE.OctahedronGeometry(0.11, 0)),
      this.cyanVisor,
    );
    packCore.position.set(0, 1.0, 0.53);

    const packWingShape = new THREE.Shape();
    packWingShape.moveTo(0, 0.1);
    packWingShape.lineTo(0.36, 0.26);
    packWingShape.lineTo(0.28, -0.08);
    packWingShape.lineTo(0, -0.14);
    packWingShape.closePath();
    const packWingGeo = this.regGeo(makeExtruded(packWingShape, 0.055, 0.015, 0.015, 1));
    const packWingR = new THREE.Mesh(packWingGeo, this.royalGold);
    packWingR.position.set(0.36, 1.08, 0.36);
    packWingR.rotation.y = -0.3;
    const packWingL = new THREE.Mesh(packWingGeo, this.royalGold);
    packWingL.scale.x = -1;
    packWingL.position.set(-0.36, 1.08, 0.36);
    packWingL.rotation.y = 0.3;

    const bellPts = [
      new THREE.Vector2(0.08, 0.18),
      new THREE.Vector2(0.11, 0.08),
      new THREE.Vector2(0.15, -0.12),
      new THREE.Vector2(0.12, -0.14),
    ];
    const bellGeo = this.regGeo(new THREE.LatheGeometry(bellPts, 12));
    const glowRimGeo = this.regGeo(new THREE.TorusGeometry(0.13, 0.024, 6, 12).rotateX(Math.PI / 2));
    const flameGeo = this.regGeo(new THREE.ConeGeometry(0.11, 0.46, 10).rotateX(Math.PI));
    const thrusterFlames: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const bell = new THREE.Mesh(bellGeo, this.obsidianDark);
      bell.position.set(side * 0.2, 0.72, 0.4);
      bell.rotation.x = 0.22;
      const glowRim = new THREE.Mesh(glowRimGeo, this.cyanVisor);
      glowRim.position.set(side * 0.2, 0.61, 0.43);
      glowRim.rotation.x = 0.22;
      const flame = new THREE.Mesh(flameGeo, this.flameCyan);
      flame.position.set(side * 0.2, 0.42, 0.47);
      flame.rotation.x = 0.22;
      thrusterFlames.push(flame);
      g.add(bell, glowRim, flame);
    }

    g.add(torso, belt, buckle, chestFront, chestCore, pack, packShield, packCore, packWingL, packWingR);

    const pauldronDomeGeo = this.regGeo(new THREE.SphereGeometry(0.28, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.68));
    const pauldronRimGeo = this.regGeo(new THREE.TorusGeometry(0.26, 0.055, 8, 16).rotateX(Math.PI / 2));
    const trimStudGeo = this.regGeo(new THREE.BoxGeometry(0.12, 0.14, 0.36));
    const armGeo = this.regGeo(new THREE.CapsuleGeometry(0.11, 0.24, 4, 8));
    for (const side of [-1, 1]) {
      const pGroup = new THREE.Group();
      pGroup.position.set(side * 0.56, 1.12, 0);
      pGroup.rotation.z = -side * 0.34;
      const dome = new THREE.Mesh(pauldronDomeGeo, this.royalBlue);
      dome.scale.set(1.08, 1.0, 1.16);
      dome.castShadow = true;
      const rim = new THREE.Mesh(pauldronRimGeo, this.royalGold);
      rim.position.y = -0.04;
      const trimStud = new THREE.Mesh(trimStudGeo, this.royalGold);
      trimStud.position.set(0, 0.16, 0);
      const upperArm = new THREE.Mesh(armGeo, this.gunmetalMatte);
      upperArm.position.set(0, -0.22, -0.06);
      pGroup.add(dome, rim, trimStud, upperArm);
      g.add(pGroup);
    }

    const helmetGroup = new THREE.Group();
    helmetGroup.position.set(0, 1.62, 0);

    const helmDome = new THREE.Mesh(this.regGeo(new THREE.SphereGeometry(0.47, 20, 16)), this.royalBlue);
    helmDome.scale.set(1.02, 0.98, 1.06);
    helmDome.castShadow = true;

    const crestShape = new THREE.Shape();
    crestShape.moveTo(-0.36, -0.02);
    crestShape.lineTo(0.32, -0.02);
    crestShape.lineTo(0.46, 0.24);
    crestShape.lineTo(0.1, 0.3);
    crestShape.lineTo(-0.28, 0.16);
    crestShape.closePath();
    const crestGeo = this.regGeo(makeExtruded(crestShape, 0.14, 0.03, 0.03, 2).rotateY(Math.PI / 2));
    const crest = new THREE.Mesh(crestGeo, this.royalGold);
    crest.position.set(0, 0.38, 0.06);

    const chinGuard = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.46, 0.22, 0.08), 0.24, 0.03, 0.03, 1)),
      this.royalGold,
    );
    chinGuard.position.set(0, -0.24, -0.34);

    const visorGeo = this.regGeo(
      new THREE.CylinderGeometry(0.485, 0.47, 0.22, 16, 1, true, Math.PI * 0.68, Math.PI * 0.64),
    );
    const visor = new THREE.Mesh(visorGeo, this.cyanVisor);
    visor.position.set(0, -0.02, 0);

    const earOuterGeo = this.regGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 12).rotateZ(Math.PI / 2));
    const earCoreGeo = this.regGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 10).rotateZ(Math.PI / 2));
    const earCapGeo = this.regGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.15, 10).rotateZ(Math.PI / 2));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earOuterGeo, this.gunmetalMatte);
      ear.position.set(side * 0.46, -0.02, 0.02);
      const earRing = new THREE.Mesh(earCoreGeo, this.cyanVisor);
      earRing.position.set(side * 0.47, -0.02, 0.02);
      const earCap = new THREE.Mesh(earCapGeo, this.royalGold);
      earCap.position.set(side * 0.45, -0.02, 0.02);
      helmetGroup.add(ear, earCap, earRing);
    }

    helmetGroup.add(helmDome, crest, chinGuard, visor);
    g.add(helmetGroup);

    const collar = new THREE.Mesh(
      this.regGeo(new THREE.TorusGeometry(0.39, 0.11, 8, 18).rotateX(Math.PI / 2)),
      this.crimsonCape,
    );
    collar.position.set(0, 1.24, 0.02);
    g.add(collar);

    const scarfSegs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const segW = 0.34 - i * 0.045;
      const segGeo = this.regGeo(makeExtruded(makeRoundedRectShape(segW, 0.075, 0.03), 0.38, 0.02, 0.02, 1));
      const seg = new THREE.Mesh(segGeo, this.crimsonCape);
      seg.position.set(0.16 + i * 0.13, 1.2 - i * 0.05, 0.38 + i * 0.34);
      g.add(seg);
      scarfSegs.push(seg);
    }

    const gunGroup = new THREE.Group();
    gunGroup.position.set(0.58, 0.9, -0.46);

    const receiver = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.24, 0.28, 0.06), 1.08, 0.03, 0.03, 2)),
      this.royalBlue,
    );
    const topRail = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.14, 0.09, 0.03), 0.96, 0.02, 0.02, 1)),
      this.royalGold,
    );
    topRail.position.set(0, 0.17, -0.04);

    const plasmaCoil = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.62, 10).rotateX(Math.PI / 2)),
      this.amberCore,
    );
    plasmaCoil.position.set(0, 0.02, -0.18);

    const ribGeo = this.regGeo(new THREE.BoxGeometry(0.3, 0.07, 0.06));
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(ribGeo, this.royalGold);
      rib.position.set(0, 0.02, -0.02 - r * 0.16);
      gunGroup.add(rib);
    }

    const mag = new THREE.Mesh(
      this.regGeo(makeExtruded(makeRoundedRectShape(0.14, 0.28, 0.03), 0.22, 0.02, 0.02, 1)),
      this.gunmetalMatte,
    );
    mag.position.set(0, -0.22, -0.08);
    mag.rotation.x = 0.22;

    const barrelShroud = new THREE.Mesh(
      this.regGeo(new THREE.CylinderGeometry(0.12, 0.14, 0.34, 10).rotateX(Math.PI / 2)),
      this.obsidianDark,
    );
    barrelShroud.position.set(0, 0.02, -0.68);
    const barrelRing = new THREE.Mesh(
      this.regGeo(new THREE.TorusGeometry(0.11, 0.024, 6, 12)),
      this.cyanVisor,
    );
    barrelRing.position.set(0, 0.02, -0.84);

    gunGroup.add(receiver, topRail, plasmaCoil, mag, barrelShroud, barrelRing);

    const muzzle = new THREE.Group();
    muzzle.position.set(0, 0.02, -1.04);
    const flashOuter = new THREE.Mesh(
      this.regGeo(new THREE.ConeGeometry(0.26, 0.72, 6).rotateX(-Math.PI / 2)),
      this.flameCyan,
    );
    const flashInner = new THREE.Mesh(
      this.regGeo(new THREE.ConeGeometry(0.14, 0.48, 6).rotateX(-Math.PI / 2)),
      this.flameGold,
    );
    muzzle.add(flashOuter, flashInner);
    muzzle.visible = false;
    gunGroup.add(muzzle);
    g.add(gunGroup);

    const haloMat = this.regMat(
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62 }),
    );
    const shieldHalo = new THREE.Mesh(
      this.regGeo(new THREE.TorusGeometry(1.02, 0.05, 8, 28).rotateX(Math.PI / 2)),
      haloMat,
    );
    shieldHalo.position.y = 0.94;
    shieldHalo.visible = false;
    g.add(shieldHalo);

    const meSpriteMat = this.regMat(new THREE.SpriteMaterial({ map: meBadgeTex, depthTest: false }));
    const meSprite = new THREE.Sprite(meSpriteMat);
    meSprite.scale.set(1.18, 0.72, 1);
    meSprite.position.set(0, 2.66, 0);
    g.add(meSprite);

    return {
      group: g,
      leftLeg,
      rightLeg,
      scarfSegs,
      thrusterFlames,
      muzzle,
      shieldHalo,
      gunGroup,
    };
  }

  // =========================================================================
  // 2. SQUAD TROOPER BOT — Adorable Chunky Chibi Mini-Mecha (Shared Pool!)
  // =========================================================================
  public createSquadUnitModel(): SquadRig {
    const group = new THREE.Group();

    const shadow = new THREE.Mesh(this.sqShadowGeo, this.shadowMat);
    shadow.position.y = 0.018;
    group.add(shadow);

    const buildMiniLeg = (side: number): THREE.Group => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.16, 0.34, 0);
      const shin = new THREE.Mesh(this.sqLegGeo, this.cobaltArmor);
      shin.position.y = -0.1;
      const boot = new THREE.Mesh(this.sqBootGeo, this.royalGold);
      boot.position.set(0, -0.24, -0.04);
      leg.add(shin, boot);
      return leg;
    };
    const leftLeg = buildMiniLeg(-1);
    const rightLeg = buildMiniLeg(1);

    const torso = new THREE.Mesh(this.sqTorsoGeo, this.titaniumWhite);
    torso.position.set(0, 0.62, 0);
    const goldTrim = new THREE.Mesh(this.sqChestBadgeGeo, this.royalGold);
    goldTrim.position.set(0, 0.65, -0.26);

    const miniPack = new THREE.Mesh(this.sqChestBadgeGeo, this.cobaltArmor);
    miniPack.scale.set(1.25, 1.3, 1.8);
    miniPack.position.set(0, 0.66, 0.25);
    const miniCore = new THREE.Mesh(this.sqEyeGeo, this.cyanVisor);
    miniCore.position.set(0, 0.66, 0.34);

    const head = new THREE.Mesh(this.sqHeadGeo, this.cobaltArmor);
    head.position.set(0, 1.14, 0);
    const crest = new THREE.Mesh(this.sqCrestGeo, this.royalGold);
    crest.position.set(0, 1.44, 0.03);
    const visor = new THREE.Mesh(this.sqVisorGeo, this.cyanVisor);
    visor.position.set(0, 1.12, 0);
    const eyeL = new THREE.Mesh(this.sqEyeGeo, this.flameGold);
    eyeL.position.set(-0.1, 1.13, -0.3);
    const eyeR = new THREE.Mesh(this.sqEyeGeo, this.flameGold);
    eyeR.position.set(0.1, 1.13, -0.3);

    const gun = new THREE.Mesh(this.sqGunGeo, this.gunmetalMatte);
    gun.position.set(0.37, 0.64, -0.3);
    const gunTip = new THREE.Mesh(this.sqGunMuzzleGeo, this.cyanVisor);
    gunTip.position.set(0.37, 0.64, -0.66);

    const rank2Fins = new THREE.Group();
    rank2Fins.position.set(0, 0.84, 0.28);
    const wingR = new THREE.Mesh(this.sqWingGeo, this.royalGold);
    wingR.position.set(0.14, 0, 0);
    wingR.rotation.y = -0.25;
    const wingL = new THREE.Mesh(this.sqWingGeo, this.royalGold);
    wingL.scale.x = -1;
    wingL.position.set(-0.14, 0, 0);
    wingL.rotation.y = 0.25;
    rank2Fins.add(wingL, wingR);
    rank2Fins.visible = false;

    const rank3Barrel = new THREE.Group();
    const leftCannon = new THREE.Mesh(this.sqGunGeo, this.royalGold);
    leftCannon.position.set(-0.37, 0.64, -0.3);
    const leftTip = new THREE.Mesh(this.sqGunMuzzleGeo, this.amberCore);
    leftTip.position.set(-0.37, 0.64, -0.66);
    const miniCrown = new THREE.Mesh(this.sqCrownGeo, this.royalGold);
    miniCrown.position.set(0, 1.56, 0);
    rank3Barrel.add(leftCannon, leftTip, miniCrown);
    rank3Barrel.visible = false;

    group.add(
      leftLeg,
      rightLeg,
      torso,
      goldTrim,
      miniPack,
      miniCore,
      head,
      crest,
      visor,
      eyeL,
      eyeR,
      gun,
      gunTip,
      rank2Fins,
      rank3Barrel,
    );

    return { group, leftLeg, rightLeg, goldTrim, rank2Fins, rank3Barrel };
  }

  // =========================================================================
  // 3. ALL 6 ENEMY ARCHETYPES — Sculpted Distinct Silhouettes
  // =========================================================================
  public createEnemyModel(enemy: EnemyEntity): THREE.Group {
    const g = new THREE.Group();

    const sh = new THREE.Mesh(this.enShadowGeo, this.shadowMat);
    sh.scale.setScalar(enemy.radius * 1.24);
    sh.position.y = 0.02;
    g.add(sh);

    const scale = enemy.isElite ? 1.32 : 1.0;
    const bodyGroup = new THREE.Group();
    bodyGroup.name = 'body';
    bodyGroup.scale.setScalar(scale);

    switch (enemy.archetype as EnemyArchetype) {
      case 'swarmer': {
        const primary = enemy.isElite ? this.enemyEliteGold : this.enemyCrimson;
        const trim = enemy.isElite ? this.royalGold : this.gunmetalMatte;

        const carapace = new THREE.Mesh(this.swCarapaceGeo, primary);
        carapace.position.set(0, 0.78, 0);
        carapace.castShadow = true;

        const chestCore = new THREE.Mesh(this.sqChestBadgeGeo, this.enemyAmberEye);
        chestCore.position.set(0, 0.78, 0.25);

        const head = new THREE.Mesh(this.swHeadGeo, this.obsidianDark);
        head.position.set(0, 1.24, 0.05);
        const visor = new THREE.Mesh(this.sqVisorGeo, this.enemyAmberEye);
        visor.scale.set(0.92, 0.85, 0.92);
        visor.rotation.y = Math.PI;
        visor.position.set(0, 1.24, 0.06);

        const hornL = new THREE.Mesh(this.swHornGeo, this.royalGold);
        hornL.position.set(-0.24, 1.48, 0.06);
        hornL.rotation.set(0.28, 0, 0.45);
        const hornR = new THREE.Mesh(this.swHornGeo, this.royalGold);
        hornR.position.set(0.24, 1.48, 0.06);
        hornR.rotation.set(0.28, 0, -0.45);

        const shL = new THREE.Mesh(this.swShoulderGeo, trim);
        shL.position.set(-0.46, 0.96, 0);
        const shR = new THREE.Mesh(this.swShoulderGeo, trim);
        shR.position.set(0.46, 0.96, 0);
        const claw = new THREE.Mesh(this.swClawGeo, this.gunmetalMatte);
        claw.position.set(-0.46, 0.7, 0.3);
        const clawTip = new THREE.Mesh(this.sqEyeGeo, this.enemyAmberEye);
        clawTip.position.set(-0.46, 0.7, 0.62);

        const leftLeg = new THREE.Mesh(this.swLegGeo, this.gunmetalMatte);
        leftLeg.position.set(-0.21, 0.26, 0);
        leftLeg.name = 'leftLeg';
        const rightLeg = new THREE.Mesh(this.swLegGeo, this.gunmetalMatte);
        rightLeg.position.set(0.21, 0.26, 0);
        rightLeg.name = 'rightLeg';

        bodyGroup.add(carapace, chestCore, head, visor, hornL, hornR, shL, shR, claw, clawTip, leftLeg, rightLeg);
        break;
      }

      case 'shield': {
        const torso = new THREE.Mesh(this.shTorsoGeo, this.enemyArmorSlate);
        torso.position.set(0, 0.94, -0.06);
        torso.castShadow = true;

        const head = new THREE.Mesh(this.swHeadGeo, this.obsidianDark);
        head.position.set(0, 1.54, 0.02);
        const visor = new THREE.Mesh(this.sqVisorGeo, this.enemyAmberEye);
        visor.rotation.y = Math.PI;
        visor.position.set(0, 1.54, 0.04);
        const crest = new THREE.Mesh(this.sqCrestGeo, this.royalGold);
        crest.position.set(0, 1.84, 0);

        const legL = new THREE.Mesh(this.shLegGeo, this.gunmetalMatte);
        legL.position.set(-0.28, 0.27, -0.05);
        const legR = new THREE.Mesh(this.shLegGeo, this.gunmetalMatte);
        legR.position.set(0.28, 0.27, -0.05);

        const pauldronL = new THREE.Mesh(this.swShoulderGeo, this.royalGold);
        pauldronL.scale.setScalar(1.35);
        pauldronL.position.set(-0.62, 1.24, -0.04);
        const pauldronR = new THREE.Mesh(this.swShoulderGeo, this.royalGold);
        pauldronR.scale.setScalar(1.35);
        pauldronR.position.set(0.62, 1.24, -0.04);

        const shieldPlate = new THREE.Mesh(this.shTowerShieldGeo, this.enemyShieldDark);
        shieldPlate.position.set(0, 0.96, 0.56);
        shieldPlate.castShadow = true;
        const shieldFrame = new THREE.Mesh(this.shTowerShieldGeo, this.royalGold);
        shieldFrame.scale.set(1.06, 1.05, 0.65);
        shieldFrame.position.set(0, 0.96, 0.51);
        const shieldCore = new THREE.Mesh(this.shShieldCoreGeo, this.enemyAmberEye);
        shieldCore.position.set(0, 0.98, 0.65);

        bodyGroup.add(torso, head, visor, crest, legL, legR, pauldronL, pauldronR, shieldFrame, shieldPlate, shieldCore);
        break;
      }

      case 'repair': {
        const hull = new THREE.Mesh(this.repHullGeo, this.titaniumWhite);
        hull.position.y = 1.42;
        const coreBelt = new THREE.Mesh(this.repRingGeo, this.enemyEmerald);
        coreBelt.scale.setScalar(0.66);
        coreBelt.rotation.x = Math.PI / 2;
        coreBelt.position.y = 1.42;
        const eyeCore = new THREE.Mesh(this.swHeadGeo, this.enemyEmeraldGlow);
        eyeCore.scale.setScalar(0.76);
        eyeCore.position.set(0, 1.42, 0.24);

        const spinGroup = new THREE.Group();
        spinGroup.position.y = 1.42;
        spinGroup.name = 'spin';
        const ring = new THREE.Mesh(this.repRingGeo, this.enemyEmeraldGlow);
        ring.rotation.x = Math.PI / 2;
        spinGroup.add(ring);
        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const pod = new THREE.Mesh(this.repPodGeo, this.royalGold);
          pod.position.set(Math.cos(ang) * 0.86, 0, Math.sin(ang) * 0.86);
          spinGroup.add(pod);
        }

        const healBeam = new THREE.Mesh(this.repBeamGeo, this.healBeamMat);
        healBeam.position.y = 0.68;

        bodyGroup.add(hull, coreBelt, eyeCore, spinGroup, healBeam);
        break;
      }

      case 'relay': {
        const obelisk = new THREE.Mesh(this.relObeliskGeo, this.enemyAmethyst);
        obelisk.position.y = 1.38;
        obelisk.castShadow = true;

        const spireCore = new THREE.Mesh(this.starCrystalGeo, this.enemyMagentaGlow);
        spireCore.scale.setScalar(0.55);
        spireCore.position.y = 2.55;

        for (let i = 0; i < 3; i++) {
          const ang = (i * Math.PI * 2) / 3;
          const fin = new THREE.Mesh(this.relFinGeo, this.royalGold);
          fin.position.set(Math.cos(ang) * 0.45, 1.32, Math.sin(ang) * 0.45);
          fin.rotation.y = -ang;
          bodyGroup.add(fin);
        }

        const spinOuter = new THREE.Mesh(this.relRingOuterGeo, this.enemyMagentaGlow);
        spinOuter.position.y = 1.56;
        spinOuter.rotation.x = 0.72;
        spinOuter.name = 'spin';

        const spinInner = new THREE.Mesh(this.relRingInnerGeo, this.cyanVisor);
        spinInner.position.y = 1.56;
        spinInner.rotation.y = 0.95;
        spinInner.name = 'spin2';

        bodyGroup.add(obelisk, spireCore, spinOuter, spinInner);
        break;
      }

      case 'charger': {
        const chassis = new THREE.Mesh(this.chgHullGeo, this.enemyCrimson);
        chassis.position.set(0, 0.72, -0.08);
        chassis.castShadow = true;

        const plow = new THREE.Mesh(this.chgPlowGeo, this.enemyShieldDark);
        plow.position.set(0, 0.64, 0.62);
        plow.rotation.x = -0.26;
        const plowTrim = new THREE.Mesh(this.chgPlowGeo, this.royalGold);
        plowTrim.scale.set(1.06, 0.25, 0.95);
        plowTrim.position.set(0, 0.96, 0.54);

        const hornL = new THREE.Mesh(this.chgHornGeo, this.royalGold);
        hornL.position.set(-0.56, 0.94, 0.52);
        hornL.rotation.z = 0.34;
        const hornR = new THREE.Mesh(this.chgHornGeo, this.royalGold);
        hornR.position.set(0.56, 0.94, 0.52);
        hornR.rotation.z = -0.34;

        const eyeL = new THREE.Mesh(this.sqEyeGeo, this.enemyAmberEye);
        eyeL.scale.setScalar(1.35);
        eyeL.position.set(-0.22, 0.86, 0.68);
        const eyeR = new THREE.Mesh(this.sqEyeGeo, this.enemyAmberEye);
        eyeR.scale.setScalar(1.35);
        eyeR.position.set(0.22, 0.86, 0.68);

        const treadL = new THREE.Mesh(this.chgTreadGeo, this.obsidianDark);
        treadL.position.set(-0.56, 0.32, -0.05);
        const treadR = new THREE.Mesh(this.chgTreadGeo, this.obsidianDark);
        treadR.position.set(0.56, 0.32, -0.05);

        const thrL = new THREE.Mesh(this.chgNozzleGeo, this.flameGold);
        thrL.position.set(-0.26, 0.72, -0.92);
        const thrR = new THREE.Mesh(this.chgNozzleGeo, this.flameGold);
        thrR.position.set(0.26, 0.72, -0.92);

        const warnLane = new THREE.Mesh(this.chgWarnGeo, this.warnLaneMat);
        warnLane.position.set(0, 0.05, 17);
        warnLane.visible = false;
        warnLane.name = 'telegraph';

        bodyGroup.add(chassis, plow, plowTrim, hornL, hornR, eyeL, eyeR, treadL, treadR, thrL, thrR, warnLane);
        break;
      }

      case 'barrel': {
        const canister = new THREE.Mesh(this.barCanisterGeo, this.enemyBarrelOrange);
        canister.castShadow = true;
        const innerCore = new THREE.Mesh(this.barCoreGeo, this.amberCore);
        innerCore.position.y = 0.62;
        const collarTop = new THREE.Mesh(this.barCollarGeo, this.obsidianDark);
        collarTop.position.y = 1.02;
        const collarBot = new THREE.Mesh(this.barCollarGeo, this.obsidianDark);
        collarBot.position.y = 0.22;
        const valve = new THREE.Mesh(this.barValveGeo, this.royalGold);
        valve.position.y = 1.38;

        const dangerRing = new THREE.Mesh(this.enShadowGeo, this.warnLaneMat);
        dangerRing.scale.setScalar(0.92);
        dangerRing.position.y = 0.035;

        bodyGroup.add(canister, innerCore, collarTop, collarBot, valve, dangerRing);
        break;
      }
    }

    g.add(bodyGroup);
    return g;
  }

  // =========================================================================
  // 4. ALL 4 COLOSSAL BOSSES — Archetype-Distinct Horned Supercell Titans
  // =========================================================================
  public createBossModel(boss: BossEntity): BossRig {
    const group = new THREE.Group();
    const palette: Record<BossEntity['archetype'], { primary: number; trim: number; core: number }> = {
      titan: { primary: 0xc81e1e, trim: 0xfbbf24, core: 0xfde047 },
      pyro: { primary: 0xc2410c, trim: 0xfacc15, core: 0xffedd5 },
      aegis: { primary: 0x1e40af, trim: 0x38bdf8, core: 0x22d3ee },
      hyperion: { primary: 0x6b21a8, trim: 0xfbbf24, core: 0xe879f9 },
    };
    const pal = palette[boss.archetype];

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: pal.primary,
      roughness: 0.28,
      metalness: 0.56,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });
    const trimMat = new THREE.MeshPhysicalMaterial({
      color: pal.trim,
      roughness: 0.22,
      metalness: 0.78,
      clearcoat: 0.65,
      clearcoatRoughness: 0.15,
    });
    const coreMat = new THREE.MeshStandardMaterial({
      color: pal.core,
      emissive: pal.core,
      emissiveIntensity: 0.8,
      roughness: 0.12,
      metalness: 0.18,
    });

    const sh = new THREE.Mesh(this.enShadowGeo, this.shadowMat);
    sh.scale.setScalar(4.1);
    sh.position.y = 0.03;
    group.add(sh);

    const legThighGeo = new THREE.CylinderGeometry(0.55, 0.46, 1.3, 10);
    const legGreaveGeo = makeExtruded(makeVTaperTorsoShape(1.18, 1.38, 1.2), 1.15, 0.1, 0.1, 2);
    const kneeGeo = makeExtruded(makeHexShape(0.48, 0.44), 0.24, 0.05, 0.05, 1);
    const footGeo = makeExtruded(makeRoundedRectShape(1.5, 0.52, 0.18), 1.85, 0.08, 0.08, 2);
    const toeCapGeo = makeExtruded(makeRoundedRectShape(1.2, 0.34, 0.12), 0.6, 0.05, 0.05, 1);
    for (const side of [-1, 1]) {
      const thigh = new THREE.Mesh(legThighGeo, this.gunmetalMatte);
      thigh.position.set(side * 1.38, 2.05, 0);
      const greave = new THREE.Mesh(legGreaveGeo, bodyMat);
      greave.position.set(side * 1.42, 1.08, 0);
      greave.castShadow = true;
      const knee = new THREE.Mesh(kneeGeo, trimMat);
      knee.position.set(side * 1.42, 1.65, 0.68);
      const foot = new THREE.Mesh(footGeo, this.obsidianDark);
      foot.position.set(side * 1.42, 0.3, 0.22);
      const toeCap = new THREE.Mesh(toeCapGeo, trimMat);
      toeCap.position.set(side * 1.42, 0.32, 0.96);
      group.add(thigh, greave, knee, foot, toeCap);
    }

    const pelvis = new THREE.Mesh(
      makeExtruded(makeVTaperTorsoShape(2.9, 1.9, 1.05), 1.75, 0.12, 0.12, 2),
      this.gunmetalMatte,
    );
    pelvis.position.set(0, 2.25, 0);

    const chest = new THREE.Mesh(
      makeExtruded(makeVTaperTorsoShape(4.65, 2.95, 2.75), 2.1, 0.18, 0.18, 2),
      bodyMat,
    );
    chest.position.set(0, 3.85, 0);
    chest.castShadow = true;

    const collarArc = new THREE.Mesh(
      makeExtruded(makeRoundedRectShape(3.6, 0.52, 0.18), 2.25, 0.08, 0.08, 2),
      trimMat,
    );
    collarArc.position.set(0, 5.15, 0.08);
    group.add(pelvis, chest, collarArc);

    const headGroup = new THREE.Group();
    headGroup.position.set(0, 5.72, 0.24);
    const helm = new THREE.Mesh(
      makeExtruded(makeHexShape(0.92, 0.78), 1.25, 0.12, 0.12, 2),
      bodyMat,
    );
    const crownCrest = new THREE.Mesh(
      makeExtruded(makeHexShape(0.55, 0.42), 0.32, 0.05, 0.05, 1),
      trimMat,
    );
    crownCrest.position.set(0, 0.64, 0.42);
    const visor = new THREE.Mesh(
      makeExtruded(makeRoundedRectShape(1.42, 0.28, 0.09), 0.24, 0.03, 0.03, 1),
      coreMat,
    );
    visor.position.set(0, 0.06, 0.68);
    const jaw = new THREE.Mesh(
      makeExtruded(makeRoundedRectShape(1.05, 0.32, 0.08), 0.92, 0.06, 0.06, 1),
      this.obsidianDark,
    );
    jaw.position.set(0, -0.46, 0.16);
    headGroup.add(helm, crownCrest, visor, jaw);

    const hornGeo = new THREE.ConeGeometry(0.28, 1.55, 8);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(hornGeo, trimMat);
      horn.position.set(side * 1.12, 0.64, 0.15);
      horn.rotation.set(0.22, 0, -side * 0.62);
      headGroup.add(horn);
    }
    group.add(headGroup);

    const podGeo = makeExtruded(makeHexShape(1.02, 0.96), 1.65, 0.12, 0.12, 2);
    const podCapGeo = makeExtruded(makeRoundedRectShape(1.65, 0.38, 0.1), 1.8, 0.06, 0.06, 1);
    const warheadGeo = new THREE.SphereGeometry(0.16, 8, 8);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, bodyMat);
      pod.position.set(side * 2.95, 4.95, -0.1);
      pod.castShadow = true;
      const cap = new THREE.Mesh(podCapGeo, trimMat);
      cap.position.set(side * 2.95, 5.75, -0.1);
      group.add(pod, cap);

      for (let m = 0; m < 3; m++) {
        const tip = new THREE.Mesh(warheadGeo, coreMat);
        tip.position.set(side * (2.6 + m * 0.34), 5.05, 0.78);
        group.add(tip);
      }
    }

    let crownSpin: THREE.Object3D | null = null;
    if (boss.archetype === 'pyro') {
      const stackGeo = new THREE.CylinderGeometry(0.36, 0.48, 1.8, 10);
      const ventGeo = new THREE.TorusGeometry(0.38, 0.09, 6, 12).rotateX(Math.PI / 2);
      for (const side of [-1, 1]) {
        const stack = new THREE.Mesh(stackGeo, this.obsidianDark);
        stack.position.set(side * 1.55, 6.15, -0.78);
        stack.rotation.z = -side * 0.18;
        const vent = new THREE.Mesh(ventGeo, coreMat);
        vent.position.set(side * 1.68, 7.0, -0.78);
        group.add(stack, vent);
      }
    } else if (boss.archetype === 'aegis') {
      const wingShieldGeo = makeExtruded(makeHexShape(1.25, 1.65), 0.16, 0.05, 0.05, 1);
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(wingShieldGeo, trimMat);
        wing.position.set(side * 3.95, 4.75, 0.35);
        wing.rotation.y = -side * 0.38;
        group.add(wing);
      }
    } else if (boss.archetype === 'hyperion') {
      const haloGroup = new THREE.Group();
      haloGroup.position.set(0, 5.85, -0.65);
      const haloRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.13, 8, 28), trimMat);
      haloGroup.add(haloRing);
      const shardGeo = new THREE.OctahedronGeometry(0.34, 0);
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI * 2) / 6;
        const shard = new THREE.Mesh(shardGeo, coreMat);
        shard.position.set(Math.cos(ang) * 2.45, Math.sin(ang) * 2.45, 0);
        haloGroup.add(shard);
      }
      group.add(haloGroup);
      crownSpin = haloGroup;
    }

    const reactorBezel = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.2, 8, 20), this.obsidianDark);
    reactorBezel.position.set(0, 3.65, 1.18);
    const coreRing = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.09, 8, 6), trimMat);
    coreRing.position.set(0, 3.65, 1.32);
    const coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.92, 1), coreMat);
    coreMesh.position.set(0, 3.65, 1.38);
    group.add(reactorBezel, coreRing, coreMesh);

    const bicepGeo = makeExtruded(makeRoundedRectShape(1.05, 1.75, 0.2), 1.08, 0.1, 0.1, 2);
    const cuffGeo = new THREE.CylinderGeometry(0.56, 0.62, 0.55, 10).rotateX(Math.PI / 2);
    const barrelGeo = new THREE.CylinderGeometry(0.18, 0.22, 2.25, 10).rotateX(Math.PI / 2);
    const muzzleRingGeo = new THREE.TorusGeometry(0.19, 0.045, 6, 12);

    const buildArm = (side: number): THREE.Group => {
      const arm = new THREE.Group();
      arm.position.set(side * 3.15, 3.45, 0.35);
      const bicep = new THREE.Mesh(bicepGeo, bodyMat);
      const cuff = new THREE.Mesh(cuffGeo, trimMat);
      cuff.position.set(0, -0.55, 0.65);

      for (const offset of [-0.22, 0.22]) {
        const barrel = new THREE.Mesh(barrelGeo, this.obsidianDark);
        barrel.position.set(offset, -0.55, 1.65);
        const muzzleRing = new THREE.Mesh(muzzleRingGeo, coreMat);
        muzzleRing.position.set(offset, -0.55, 2.75);
        arm.add(barrel, muzzleRing);
      }

      arm.add(bicep, cuff);
      return arm;
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    group.add(leftArm, rightArm);

    return {
      group,
      coreMesh,
      coreRing,
      coreMat,
      leftArm,
      rightArm,
      crownSpin,
      bodyMat,
      dangerMeshes: new Map(),
    };
  }

  // =========================================================================
  // 5. SUPPORT STARFIGHTER JET — Swept-Wing Royal-Tech Orbital Striker
  // =========================================================================
  public createSupportJetModel(): THREE.Group {
    const g = new THREE.Group();

    const fusePts = [
      new THREE.Vector2(0.01, -2.5),
      new THREE.Vector2(0.45, -1.2),
      new THREE.Vector2(0.76, 0.2),
      new THREE.Vector2(0.66, 1.85),
      new THREE.Vector2(0.42, 2.35),
      new THREE.Vector2(0.01, 2.4),
    ];
    const fuselage = new THREE.Mesh(
      this.regGeo(new THREE.LatheGeometry(fusePts, 14).rotateX(Math.PI / 2)),
      this.royalBlue,
    );

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, -0.8);
    wingShape.lineTo(3.85, 1.05);
    wingShape.lineTo(3.55, 1.85);
    wingShape.lineTo(0, 1.35);
    wingShape.lineTo(-3.55, 1.85);
    wingShape.lineTo(-3.85, 1.05);
    wingShape.closePath();
    const wings = new THREE.Mesh(
      this.regGeo(makeExtruded(wingShape, 0.16, 0.05, 0.05, 2).rotateX(Math.PI / 2)),
      this.royalGold,
    );
    wings.position.set(0, -0.05, 0.25);

    const tailShape = new THREE.Shape();
    tailShape.moveTo(0, 0);
    tailShape.lineTo(0.85, 1.1);
    tailShape.lineTo(0.25, 1.25);
    tailShape.lineTo(-0.45, 0);
    tailShape.closePath();
    const tailGeo = this.regGeo(makeExtruded(tailShape, 0.1, 0.025, 0.025, 1).rotateY(Math.PI / 2));
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(tailGeo, this.royalBlue);
      fin.position.set(side * 0.72, 0.42, 1.65);
      fin.rotation.z = -side * 0.35;
      g.add(fin);
    }

    const canopy = new THREE.Mesh(
      this.regGeo(new THREE.SphereGeometry(0.54, 14, 10)),
      this.cyanVisor,
    );
    canopy.scale.set(0.85, 0.65, 2.05);
    canopy.position.set(0, 0.45, -0.45);

    const nacGeo = this.regGeo(new THREE.CylinderGeometry(0.34, 0.38, 1.7, 10).rotateX(Math.PI / 2));
    const afterGeo = this.regGeo(new THREE.ConeGeometry(0.3, 1.45, 10).rotateX(Math.PI / 2));
    for (const side of [-1, 1]) {
      const nac = new THREE.Mesh(nacGeo, this.gunmetalMatte);
      nac.position.set(side * 0.92, -0.02, 1.15);
      const flame = new THREE.Mesh(afterGeo, this.flameCyan);
      flame.position.set(side * 0.92, -0.02, 2.65);
      g.add(nac, flame);
    }

    g.add(fuselage, wings, canopy);
    return g;
  }

  // =========================================================================
  // 6. HOLOGRAPHIC ROYAL PORTAL GATE FRAME — Chamfered Arch + Emitter Rails
  // =========================================================================
  public buildGateArchFrame(
    group: THREE.Group,
    width: number,
    pillarMat: THREE.MeshStandardMaterial,
  ): void {
    const halfW = width * 0.48;

    for (const side of [-1, 1]) {
      const base = new THREE.Mesh(this.gateBaseGeo, this.gunmetalMatte);
      base.position.set(side * halfW, 0.17, 0);
      const stanchion = new THREE.Mesh(this.gateStanchionGeo, this.gunmetalMatte);
      stanchion.position.set(side * halfW, 1.72, 0);
      const cap = new THREE.Mesh(this.gateCapGeo, this.royalGold);
      cap.position.set(side * halfW, 3.36, 0);
      const emitter = new THREE.Mesh(this.gateEmitterGeo, pillarMat);
      emitter.position.set(side * (halfW - side * 0.17), 1.66, 0.04);
      group.add(base, stanchion, cap, emitter);
    }

    const widthKey = Math.round(width * 10);
    let cachedTop = this.gateTopBarCache.get(widthKey);
    if (!cachedTop) {
      cachedTop = {
        bar: this.regGeo(makeExtruded(makeRoundedRectShape(width + 0.28, 0.28, 0.07), 0.46, 0.04, 0.04, 1)),
        glow: this.regGeo(new THREE.BoxGeometry(width - 0.18, 0.1, 0.48)),
      };
      this.gateTopBarCache.set(widthKey, cachedTop);
    }

    const topBar = new THREE.Mesh(cachedTop.bar, this.gunmetalMatte);
    topBar.position.set(0, 3.34, 0);
    const topGlowStrip = new THREE.Mesh(cachedTop.glow, pillarMat);
    topGlowStrip.position.set(0, 3.34, 0.02);
    const crownCrest = new THREE.Mesh(this.gateCrownGeo, this.royalGold);
    crownCrest.position.set(0, 3.56, 0);

    group.add(topBar, topGlowStrip, crownCrest);
  }

  // =========================================================================
  // 7. PICKUPS — Clash-Royale Legendary Gold Boss Chest & Star Core
  // =========================================================================
  public createPickupModel(pk: PickupEntity): THREE.Group {
    const g = new THREE.Group();

    const sh = new THREE.Mesh(this.enShadowGeo, this.shadowMat);
    sh.scale.setScalar(pk.kind === 'boss_chest' ? 1.55 : 0.95);
    sh.position.y = 0.02;
    g.add(sh);

    if (pk.kind === 'boss_chest') {
      const base = new THREE.Mesh(this.chestBaseGeo, this.royalBlue);
      base.position.y = 0.56;
      const lid = new THREE.Mesh(this.chestLidGeo, this.cobaltArmor);
      lid.position.y = 1.18;

      for (const sx of [-0.52, 0.52]) {
        const strap = new THREE.Mesh(this.chestStrapGeo, this.royalGold);
        strap.position.set(sx, 0.72, 0);
        g.add(strap);
      }
      const rimBand = new THREE.Mesh(this.chestRimGeo, this.royalGold);
      rimBand.position.y = 0.95;

      const lockF = new THREE.Mesh(this.chestLockGeo, this.cyanVisor);
      lockF.position.set(0, 0.95, 0.62);
      const lockB = new THREE.Mesh(this.chestLockGeo, this.cyanVisor);
      lockB.position.set(0, 0.95, -0.62);

      const pillar = new THREE.Mesh(this.chestPillarGeo, this.chestPillarMat);
      pillar.position.y = 3.6;

      const beaconRing = new THREE.Mesh(this.starRingGeo, this.amberCore);
      beaconRing.scale.setScalar(1.65);
      beaconRing.rotation.x = Math.PI / 2;
      beaconRing.position.y = 0.08;

      g.add(base, lid, rimBand, lockF, lockB, pillar, beaconRing);
    } else {
      const core = new THREE.Mesh(this.starCrystalGeo, this.amberCore);
      core.position.y = 1.18;
      const ringA = new THREE.Mesh(this.starRingGeo, this.cyanVisor);
      ringA.position.y = 1.18;
      ringA.rotation.x = 0.65;
      ringA.name = 'spin';
      const ringB = new THREE.Mesh(this.starRingGeo, this.royalGold);
      ringB.scale.setScalar(0.76);
      ringB.position.y = 1.18;
      ringB.rotation.y = 0.9;
      ringB.name = 'spin2';
      g.add(core, ringA, ringB);
    }

    return g;
  }

  public disposeBossRig(rig: BossRig): void {
    const sharedGeoSet = new Set(this.geos);
    const sharedMatSet = new Set(this.mats);
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    rig.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !sharedGeoSet.has(obj.geometry) && !disposedGeos.has(obj.geometry)) {
          obj.geometry.dispose();
          disposedGeos.add(obj.geometry);
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !sharedMatSet.has(m) && !disposedMats.has(m)) {
            m.dispose();
            disposedMats.add(m);
          }
        }
      }
    });
  }

  // =========================================================================
  // 8. SKY-ARENA BRIDGE ARCH PYLONS — Royal-Tech Floating Energy Beacons
  // =========================================================================
  public createBridgePylons(roadHalfWidth: number, railAccentMat: THREE.MeshStandardMaterial): THREE.Group {
    const group = new THREE.Group();

    const pylonShape = new THREE.Shape();
    pylonShape.moveTo(-0.28, 0);
    pylonShape.lineTo(0.32, 0);
    pylonShape.lineTo(0.46, 2.35);
    pylonShape.lineTo(0.18, 3.65);
    pylonShape.lineTo(-0.22, 3.45);
    pylonShape.lineTo(-0.34, 1.85);
    pylonShape.closePath();

    const pylonGeo = this.regGeo(makeExtruded(pylonShape, 0.56, 0.06, 0.06, 1));
    const goldBracketGeo = this.regGeo(makeExtruded(makeRoundedRectShape(0.62, 0.34, 0.08), 0.72, 0.04, 0.04, 1));
    const crystalGeo = this.regGeo(new THREE.OctahedronGeometry(0.34, 0));

    const count = 8;
    const spacing = 19;
    for (let i = 0; i < count; i++) {
      const z = 4 - i * spacing;
      for (const side of [-1, 1]) {
        const x = side * (roadHalfWidth + 0.95);
        const pylon = new THREE.Mesh(pylonGeo, this.cobaltArmor);
        pylon.position.set(x, 1.55, z);
        pylon.scale.x = side;

        const baseCap = new THREE.Mesh(goldBracketGeo, this.royalGold);
        baseCap.position.set(x, 0.45, z);

        const topCap = new THREE.Mesh(goldBracketGeo, this.royalGold);
        topCap.scale.set(0.85, 0.75, 0.85);
        topCap.position.set(x - side * 0.08, 3.42, z);

        const crystal = new THREE.Mesh(crystalGeo, railAccentMat);
        crystal.scale.set(0.85, 1.55, 0.85);
        crystal.position.set(x - side * 0.14, 4.18, z);

        group.add(pylon, baseCap, topCap, crystal);
      }
    }

    return group;
  }

  public dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos = [];
    this.mats = [];
  }
}
