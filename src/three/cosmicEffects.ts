import * as THREE from 'three';
import type { CelestialId } from '../data/portfolioData';

export interface CelestialCollider {
  id: CelestialId;
  pos: THREE.Vector3;
  radius: number;
  color: string;
  isStar: boolean;
}

export interface AsteroidHitResult {
  instanceId: number;
  worldPos: THREE.Vector3;
}

export type ImpactCallback = (
  colliderId: CelestialId,
  impactPos: THREE.Vector3,
  impactVelocity: THREE.Vector3
) => void;

export interface CosmicEffectsSystem {
  group: THREE.Group;
  setBeltDisturbance: (worldPoint: THREE.Vector3 | null) => void;
  setHoveredAsteroid: (instanceId: number | null) => void;
  findAsteroidNearRay: (
    ray: THREE.Ray,
    maxSnapRadius?: number
  ) => AsteroidHitResult | null;
  catchAsteroid: (instanceId: number, initialWorldPos: THREE.Vector3) => void;
  updateHeldAsteroid: (worldPos: THREE.Vector3) => void;
  launchHeldAsteroid: (instanceId: number, velocity: THREE.Vector3) => void;
  cancelHeldAsteroid: (instanceId: number) => void;
  triggerDirectImpact: (
    instanceId: number | null,
    collider: CelestialCollider,
    impactPos: THREE.Vector3,
    impactVelocity: THREE.Vector3,
    onImpact?: ImpactCallback
  ) => void;
  update: (
    delta: number,
    elapsed: number,
    motionFactor: number,
    colliders?: CelestialCollider[],
    onImpact?: ImpactCallback
  ) => void;
  disposables: Array<{ dispose: () => void }>;
}

interface ShootingStar {
  group: THREE.Group;
  lineMat: THREE.LineBasicMaterial;
  headMat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  cooldown: number;
  startPos: THREE.Vector3;
  velocity: THREE.Vector3;
}

interface ThrownProjectile {
  active: boolean;
  group: THREE.Group;
  trailLine: THREE.Line;
  trailPositions: Float32Array;
  trailMat: THREE.LineBasicMaterial;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
  age: number;
  maxAge: number;
  sourceInstanceId: number | null;
}

interface ImpactBurst {
  active: boolean;
  age: number;
  duration: number;
  origin: THREE.Vector3;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  outerRingMesh: THREE.Mesh;
  outerRingMat: THREE.MeshBasicMaterial;
  flashSprite: THREE.Sprite;
  flashMat: THREE.SpriteMaterial;
  flashLight: THREE.PointLight;
  debrisPoints: THREE.Points;
  debrisPositions: Float32Array;
  debrisVelocities: Float32Array;
  debrisMat: THREE.PointsMaterial;
  isStar: boolean;
}

const _cometPos = new THREE.Vector3();
const _tailDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _starDir = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _invBeltMatrix = new THREE.Matrix4();
const _localCursor = new THREE.Vector3();
const _tmpWorld = new THREE.Vector3();
const _tmpNormal = new THREE.Vector3();
const _tmpToTarget = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _hoverHighlightColor = new THREE.Color('#93C5FD');

function createSoftParticleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.28, 'rgba(191, 219, 254, 0.55)');
    grad.addColorStop(0.65, 'rgba(91, 140, 255, 0.14)');
    grad.addColorStop(1, 'rgba(15, 17, 21, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCosmicEffects(): CosmicEffectsSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const particleTex = createSoftParticleTexture();
  disposables.push(particleTex);

  // 1. Instanced Asteroid Belt with Spring-Return Hover Disturbance + Catch/Respawn
  const asteroidCount = 280;
  const baseRockGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const posAttr = baseRockGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const warp =
      0.84 + 0.32 * Math.abs(Math.sin(vx * 13.7 + vy * 7.3 + vz * 5.1));
    posAttr.setXYZ(i, vx * warp, vy * (warp * 0.78), vz * warp);
  }
  baseRockGeo.computeVertexNormals();

  const rockMat = new THREE.MeshStandardMaterial({
    color: '#94A3B8',
    roughness: 0.88,
    metalness: 0.18,
    flatShading: true,
  });

  const asteroidBelt = new THREE.InstancedMesh(
    baseRockGeo,
    rockMat,
    asteroidCount
  );
  asteroidBelt.frustumCulled = false;

  const basePos = new Float32Array(asteroidCount * 3);
  const curOffset = new Float32Array(asteroidCount * 3);
  const velOffset = new Float32Array(asteroidCount * 3);
  const baseRot = new Float32Array(asteroidCount * 3);
  const baseScale = new Float32Array(asteroidCount * 3);
  const baseColors: THREE.Color[] = [];
  const beltScaleFactor = new Float32Array(asteroidCount);
  const beltCaptured = new Uint8Array(asteroidCount);
  const beltRespawnTimer = new Float32Array(asteroidCount);

  const rockPalette = [
    new THREE.Color('#64748B'),
    new THREE.Color('#94A3B8'),
    new THREE.Color('#78716C'),
    new THREE.Color('#88A9FF'),
  ];

  for (let i = 0; i < asteroidCount; i++) {
    const angle = (i / asteroidCount) * Math.PI * 2 + Math.sin(i * 3.17) * 0.15;
    const radius = 14.05 + (((i * 37) % 100) / 100) * 1.45;
    const yOffset = Math.sin(i * 11.43) * 0.5 * 0.75;

    const px = Math.cos(angle) * radius;
    const py = yOffset;
    const pz = Math.sin(angle) * radius;

    const rx = (i * 0.73) % Math.PI;
    const ry = (i * 1.31) % Math.PI;
    const rz = (i * 0.41) % Math.PI;

    const s = 0.45 + (((i * 53) % 100) / 100) * 1.15;
    const sx = s;
    const sy = s * 0.82;
    const sz = s * 1.1;

    basePos[i * 3] = px;
    basePos[i * 3 + 1] = py;
    basePos[i * 3 + 2] = pz;

    baseRot[i * 3] = rx;
    baseRot[i * 3 + 1] = ry;
    baseRot[i * 3 + 2] = rz;

    baseScale[i * 3] = sx;
    baseScale[i * 3 + 1] = sy;
    baseScale[i * 3 + 2] = sz;
    beltScaleFactor[i] = 1;

    const col = rockPalette[i % rockPalette.length];
    baseColors.push(col);

    _dummy.position.set(px, py, pz);
    _dummy.rotation.set(rx, ry, rz);
    _dummy.scale.set(sx, sy, sz);
    _dummy.updateMatrix();
    asteroidBelt.setMatrixAt(i, _dummy.matrix);
    asteroidBelt.setColorAt(i, col);
  }
  asteroidBelt.instanceMatrix.needsUpdate = true;
  if (asteroidBelt.instanceColor) {
    asteroidBelt.instanceColor.needsUpdate = true;
  }
  asteroidBelt.computeBoundingSphere();
  group.add(asteroidBelt);
  disposables.push(baseRockGeo, rockMat);

  // 2. Ecliptic Cosmic Nebula Dust Cloud
  const dustCount = 420;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const cCobalt = new THREE.Color('#5B8CFF');
  const cIndigo = new THREE.Color('#6366F1');
  const cWarmCore = new THREE.Color('#F59E0B');

  for (let i = 0; i < dustCount; i++) {
    const t = i / dustCount;
    const arm = i % 2;
    const angle = t * Math.PI * 6 + arm * Math.PI;
    const radius = 3.5 + t * 24.5 + Math.sin(i * 5.7) * 1.8;
    const height = Math.cos(i * 9.13) * 0.5 * (1.4 + t * 2.2);

    dustPositions[i * 3] = Math.cos(angle) * radius;
    dustPositions[i * 3 + 1] = height;
    dustPositions[i * 3 + 2] = Math.sin(angle) * radius;

    const col = radius < 7 ? cWarmCore : i % 3 === 0 ? cIndigo : cCobalt;
    dustColors[i * 3] = col.r;
    dustColors[i * 3 + 1] = col.g;
    dustColors[i * 3 + 2] = col.b;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
  const dustMat = new THREE.PointsMaterial({
    map: particleTex,
    size: 1.85,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const nebulaDust = new THREE.Points(dustGeo, dustMat);
  group.add(nebulaDust);
  disposables.push(dustGeo, dustMat);

  // 3. Solar Plasma Ember Ring
  const emberCount = 72;
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    const a = (i / emberCount) * Math.PI * 2;
    const r = 2.85 + Math.sin(i * 4.3) * 0.45;
    emberPos[i * 3] = Math.cos(a) * r;
    emberPos[i * 3 + 1] = Math.sin(i * 7.1) * 0.55;
    emberPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    map: particleTex,
    color: '#FDE68A',
    size: 0.42,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const solarEmbers = new THREE.Points(emberGeo, emberMat);
  group.add(solarEmbers);
  disposables.push(emberGeo, emberMat);

  // 4. Sweeping Elliptical Comet with Luminous Ion Tail
  const cometGroup = new THREE.Group();
  const cometCoreGeo = new THREE.SphereGeometry(0.22, 16, 16);
  const cometCoreMat = new THREE.MeshBasicMaterial({
    color: '#E0F2FE',
  });
  const cometCore = new THREE.Mesh(cometCoreGeo, cometCoreMat);
  cometGroup.add(cometCore);

  const cometComaMat = new THREE.SpriteMaterial({
    map: particleTex,
    color: '#38BDF8',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cometComa = new THREE.Sprite(cometComaMat);
  cometComa.scale.set(1.5, 1.5, 1);
  cometGroup.add(cometComa);

  const tailGeo = new THREE.ConeGeometry(0.26, 3.2, 14, 1, true);
  tailGeo.translate(0, 1.6, 0);
  const tailMat = new THREE.MeshBasicMaterial({
    color: '#5B8CFF',
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const cometTail = new THREE.Mesh(tailGeo, tailMat);
  cometGroup.add(cometTail);
  group.add(cometGroup);
  disposables.push(cometCoreGeo, cometCoreMat, cometComaMat, tailGeo, tailMat);

  // 5. Shooting Stars Pool
  const shootingStars: ShootingStar[] = [];
  const headGeo = new THREE.SphereGeometry(0.11, 8, 8);
  disposables.push(headGeo);

  const streakGeo = new THREE.BufferGeometry();
  streakGeo.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array([0, 0, 0, -4.2, 0, 0]), 3)
  );
  disposables.push(streakGeo);

  for (let i = 0; i < 6; i++) {
    const sGroup = new THREE.Group();
    sGroup.visible = false;

    const headMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? '#EDEFF2' : '#93C5FD',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const headMesh = new THREE.Mesh(headGeo, headMat);
    sGroup.add(headMesh);

    const lineMat = new THREE.LineBasicMaterial({
      color: i % 2 === 0 ? '#88A9FF' : '#38BDF8',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const streakLine = new THREE.Line(streakGeo, lineMat);
    sGroup.add(streakLine);

    group.add(sGroup);
    disposables.push(headMat, lineMat);

    shootingStars.push({
      group: sGroup,
      lineMat,
      headMat,
      active: false,
      age: 0,
      duration: 1.1,
      cooldown: 0.8 + i * 1.4,
      startPos: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
    });
  }

  // 6. Held Asteroid Visual (clean rock + subtle glow, no target icon or aim line)
  const heldGroup = new THREE.Group();
  heldGroup.visible = false;

  const heldRockMat = new THREE.MeshStandardMaterial({
    color: '#CBD5E1',
    emissive: '#5B8CFF',
    emissiveIntensity: 0.45,
    roughness: 0.65,
    metalness: 0.35,
    flatShading: true,
  });
  const heldRockMesh = new THREE.Mesh(baseRockGeo, heldRockMat);
  heldRockMesh.scale.setScalar(2.1);
  heldGroup.add(heldRockMesh);

  const heldGlowMat = new THREE.SpriteMaterial({
    map: particleTex,
    color: '#93C5FD',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const heldGlow = new THREE.Sprite(heldGlowMat);
  heldGlow.scale.set(1.35, 1.35, 1);
  heldGroup.add(heldGlow);
  group.add(heldGroup);
  disposables.push(heldRockMat, heldGlowMat);

  // 7. Thrown Asteroid Projectile Pool
  const projectiles: ThrownProjectile[] = [];
  const projRockMat = new THREE.MeshStandardMaterial({
    color: '#E2E8F0',
    emissive: '#F59E0B',
    emissiveIntensity: 0.65,
    roughness: 0.55,
    metalness: 0.3,
    flatShading: true,
  });
  const projFlareMat = new THREE.SpriteMaterial({
    map: particleTex,
    color: '#F59E0B',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(projRockMat, projFlareMat);

  for (let i = 0; i < 6; i++) {
    const pGroup = new THREE.Group();
    pGroup.visible = false;

    const rock = new THREE.Mesh(baseRockGeo, projRockMat);
    rock.scale.setScalar(2.0);
    pGroup.add(rock);

    const flare = new THREE.Sprite(projFlareMat);
    flare.scale.set(1.4, 1.4, 1);
    pGroup.add(flare);
    group.add(pGroup);

    const trailPositions = new Float32Array(2 * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(trailPositions, 3)
    );
    const trailMat = new THREE.LineBasicMaterial({
      color: '#FBBF24',
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    trailLine.visible = false;
    trailLine.frustumCulled = false;
    group.add(trailLine);
    disposables.push(trailGeo, trailMat);

    projectiles.push({
      active: false,
      group: pGroup,
      trailLine,
      trailPositions,
      trailMat,
      velocity: new THREE.Vector3(),
      spin: new THREE.Vector3(),
      age: 0,
      maxAge: 3.5,
      sourceInstanceId: null,
    });
  }

  // 8. Impact Shockwaves, Debris Bursts & Pooled Flash Lights
  const impactBursts: ImpactBurst[] = [];
  const debrisCount = 32;
  const shockRingGeo = new THREE.RingGeometry(0.45, 0.72, 36);
  const outerRingGeo = new THREE.TorusGeometry(0.55, 0.045, 8, 40);
  disposables.push(shockRingGeo, outerRingGeo);

  for (let i = 0; i < 4; i++) {
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#FDE68A',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(shockRingGeo, ringMat);
    ringMesh.visible = false;
    group.add(ringMesh);

    const outerRingMat = new THREE.MeshBasicMaterial({
      color: '#5B8CFF',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRingMesh.visible = false;
    group.add(outerRingMesh);

    const flashMat = new THREE.SpriteMaterial({
      map: particleTex,
      color: '#FEF3C7',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flashSprite = new THREE.Sprite(flashMat);
    flashSprite.visible = false;
    group.add(flashSprite);

    const flashLight = new THREE.PointLight('#FDE68A', 0, 18, 1.5);
    group.add(flashLight);

    const debrisPositions = new Float32Array(debrisCount * 3);
    const debrisVelocities = new Float32Array(debrisCount * 3);
    const debrisGeo = new THREE.BufferGeometry();
    debrisGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(debrisPositions, 3)
    );
    const debrisMat = new THREE.PointsMaterial({
      map: particleTex,
      color: '#FBBF24',
      size: 0.45,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const debrisPoints = new THREE.Points(debrisGeo, debrisMat);
    debrisPoints.visible = false;
    debrisPoints.frustumCulled = false;
    group.add(debrisPoints);

    disposables.push(
      ringMat,
      outerRingMat,
      flashMat,
      debrisGeo,
      debrisMat
    );

    impactBursts.push({
      active: false,
      age: 0,
      duration: 1.05,
      origin: new THREE.Vector3(),
      ringMesh,
      ringMat,
      outerRingMesh,
      outerRingMat,
      flashSprite,
      flashMat,
      flashLight,
      debrisPoints,
      debrisPositions,
      debrisVelocities,
      debrisMat,
      isStar: false,
    });
  }

  let cometAngle = 0.8;
  let beltCursorActive = false;
  const beltCursorWorld = new THREE.Vector3();
  let beltNeedsSync = false;
  let hoveredInstanceId: number | null = null;
  let colorsDirty = false;

  const syncSingleInstance = (i: number) => {
    const idx = i * 3;
    const scaleMult = beltCaptured[i] ? 0 : beltScaleFactor[i];
    const hoverMult = i === hoveredInstanceId && !beltCaptured[i] ? 1.65 : 1;
    const s = scaleMult * hoverMult;

    _dummy.position.set(
      basePos[idx] + curOffset[idx],
      basePos[idx + 1] + curOffset[idx + 1],
      basePos[idx + 2] + curOffset[idx + 2]
    );
    _dummy.rotation.set(
      baseRot[idx] + curOffset[idx] * 0.9,
      baseRot[idx + 1] + curOffset[idx + 2] * 0.9,
      baseRot[idx + 2] + curOffset[idx + 1] * 0.9
    );
    _dummy.scale.set(
      baseScale[idx] * s,
      baseScale[idx + 1] * s,
      baseScale[idx + 2] * s
    );
    _dummy.updateMatrix();
    asteroidBelt.setMatrixAt(i, _dummy.matrix);
  };

  const spawnImpactEffect = (
    impactPos: THREE.Vector3,
    planetPos: THREE.Vector3,
    colorHex: string,
    isStar: boolean
  ) => {
    const slot =
      impactBursts.find((b) => !b.active) ??
      impactBursts.reduce((oldest, cur) =>
        cur.age > oldest.age ? cur : oldest
      );

    slot.active = true;
    slot.age = 0;
    slot.duration = isStar ? 1.2 : 1.0;
    slot.isStar = isStar;
    slot.origin.copy(impactPos);

    _tmpNormal.subVectors(impactPos, planetPos);
    if (_tmpNormal.lengthSq() < 0.001) {
      _tmpNormal.set(0, 1, 0);
    } else {
      _tmpNormal.normalize();
    }

    _tmpColor.set(colorHex);

    // Orient primary shockwave tangent to the planet impact point
    _tmpQuat.setFromUnitVectors(_upAxis, _tmpNormal);
    slot.ringMesh.position.copy(impactPos);
    slot.ringMesh.quaternion.copy(_tmpQuat);
    slot.ringMesh.rotateX(Math.PI / 2);
    slot.ringMesh.scale.setScalar(0.3);
    slot.ringMesh.visible = true;
    slot.ringMat.color.copy(isStar ? cWarmCore : _tmpColor);
    slot.ringMat.opacity = 1;

    slot.outerRingMesh.position.copy(impactPos);
    slot.outerRingMesh.rotation.set(Math.PI / 2, 0, 0);
    slot.outerRingMesh.scale.setScalar(0.4);
    slot.outerRingMesh.visible = true;
    slot.outerRingMat.color.set(isStar ? '#FDE68A' : '#F59E0B');
    slot.outerRingMat.opacity = 0.9;

    slot.flashSprite.position.copy(impactPos);
    slot.flashSprite.scale.setScalar(isStar ? 4.4 : 3.2);
    slot.flashSprite.visible = true;
    slot.flashMat.color.set(isStar ? '#FEF3C7' : '#FDE68A');
    slot.flashMat.opacity = 1;

    slot.flashLight.position.copy(impactPos);
    slot.flashLight.color.set(isStar ? '#F59E0B' : colorHex);
    slot.flashLight.intensity = isStar ? 48 : 34;

    // Seed radial 3D debris particles outward from the impact surface
    for (let d = 0; d < debrisCount; d++) {
      const di = d * 3;
      slot.debrisPositions[di] = impactPos.x;
      slot.debrisPositions[di + 1] = impactPos.y;
      slot.debrisPositions[di + 2] = impactPos.z;

      const theta = (d / debrisCount) * Math.PI * 2 + Math.random() * 0.4;
      const spreadY = (Math.random() - 0.35) * 2.2;
      const speed = (isStar ? 4.2 : 3.2) + Math.random() * 5.2;

      const vx =
        (_tmpNormal.x * 0.65 + Math.cos(theta) * 0.85) * speed;
      const vy = (_tmpNormal.y * 0.55 + spreadY * 0.5) * speed;
      const vz =
        (_tmpNormal.z * 0.65 + Math.sin(theta) * 0.85) * speed;

      slot.debrisVelocities[di] = vx;
      slot.debrisVelocities[di + 1] = vy;
      slot.debrisVelocities[di + 2] = vz;
    }
    slot.debrisPoints.geometry.attributes.position.needsUpdate = true;
    slot.debrisPoints.visible = true;
    slot.debrisMat.color.set(isStar ? '#FDE68A' : colorHex);
    slot.debrisMat.opacity = 1;
  };

  const setBeltDisturbance = (worldPoint: THREE.Vector3 | null) => {
    if (worldPoint) {
      beltCursorActive = true;
      beltCursorWorld.copy(worldPoint);
    } else {
      beltCursorActive = false;
    }
  };

  const setHoveredAsteroid = (instanceId: number | null) => {
    if (hoveredInstanceId === instanceId) return;
    const prev = hoveredInstanceId;
    hoveredInstanceId = instanceId;

    if (prev !== null && prev >= 0 && prev < asteroidCount) {
      asteroidBelt.setColorAt(prev, baseColors[prev]);
      syncSingleInstance(prev);
      colorsDirty = true;
      beltNeedsSync = true;
    }
    if (instanceId !== null && instanceId >= 0 && instanceId < asteroidCount) {
      asteroidBelt.setColorAt(instanceId, _hoverHighlightColor);
      syncSingleInstance(instanceId);
      colorsDirty = true;
      beltNeedsSync = true;
    }
    if (colorsDirty && asteroidBelt.instanceColor) {
      asteroidBelt.instanceColor.needsUpdate = true;
      colorsDirty = false;
    }
    if (beltNeedsSync) {
      asteroidBelt.instanceMatrix.needsUpdate = true;
    }
  };

  const findAsteroidNearRay = (
    ray: THREE.Ray,
    maxSnapRadius = 0.65
  ): AsteroidHitResult | null => {
    asteroidBelt.updateMatrixWorld();
    const maxSq = maxSnapRadius * maxSnapRadius;
    let bestId = -1;
    let bestCamDistSq = Infinity;
    const bestPos = new THREE.Vector3();

    for (let i = 0; i < asteroidCount; i++) {
      if (beltCaptured[i]) continue;
      const idx = i * 3;
      _tmpWorld
        .set(
          basePos[idx] + curOffset[idx],
          basePos[idx + 1] + curOffset[idx + 1],
          basePos[idx + 2] + curOffset[idx + 2]
        )
        .applyMatrix4(asteroidBelt.matrixWorld);

      const rayDistSq = ray.distanceSqToPoint(_tmpWorld);
      if (rayDistSq <= maxSq) {
        const camDistSq = ray.origin.distanceToSquared(_tmpWorld);
        if (camDistSq < bestCamDistSq) {
          bestCamDistSq = camDistSq;
          bestId = i;
          bestPos.copy(_tmpWorld);
        }
      }
    }

    if (bestId === -1) return null;
    return { instanceId: bestId, worldPos: bestPos };
  };

  const catchAsteroid = (instanceId: number, initialWorldPos: THREE.Vector3) => {
    if (instanceId < 0 || instanceId >= asteroidCount) return;
    beltCaptured[instanceId] = 1;
    beltRespawnTimer[instanceId] = 0;
    beltScaleFactor[instanceId] = 0;
    if (hoveredInstanceId === instanceId) {
      asteroidBelt.setColorAt(instanceId, baseColors[instanceId]);
      if (asteroidBelt.instanceColor) {
        asteroidBelt.instanceColor.needsUpdate = true;
      }
      hoveredInstanceId = null;
    }
    syncSingleInstance(instanceId);
    asteroidBelt.instanceMatrix.needsUpdate = true;

    heldGroup.position.copy(initialWorldPos);
    heldGroup.position.y = Math.max(initialWorldPos.y, 0.35);
    heldGroup.visible = true;
  };

  const updateHeldAsteroid = (worldPos: THREE.Vector3) => {
    heldGroup.position.set(worldPos.x, Math.max(worldPos.y, 0.35), worldPos.z);
    heldGroup.visible = true;
  };

  const launchHeldAsteroid = (instanceId: number, velocity: THREE.Vector3) => {
    const startPos = heldGroup.position.clone();
    heldGroup.visible = false;

    const speed = velocity.length();
    if (speed < 1.6) {
      if (instanceId >= 0 && instanceId < asteroidCount) {
        beltRespawnTimer[instanceId] = 0.65;
      }
      return;
    }

    const slot =
      projectiles.find((p) => !p.active) ?? projectiles[0];
    if (slot.active && slot.sourceInstanceId !== null) {
      beltRespawnTimer[slot.sourceInstanceId] = 0.8;
    }

    slot.active = true;
    slot.age = 0;
    slot.maxAge = 3.8;
    slot.sourceInstanceId = instanceId;
    slot.group.position.copy(startPos);
    slot.group.visible = true;
    slot.velocity.copy(velocity);
    slot.spin.set(
      (Math.random() - 0.5) * 9,
      (Math.random() - 0.5) * 9,
      (Math.random() - 0.5) * 9
    );

    slot.trailPositions[0] = startPos.x;
    slot.trailPositions[1] = startPos.y;
    slot.trailPositions[2] = startPos.z;
    slot.trailPositions[3] = startPos.x;
    slot.trailPositions[4] = startPos.y;
    slot.trailPositions[5] = startPos.z;
    slot.trailLine.geometry.attributes.position.needsUpdate = true;
    slot.trailLine.visible = true;
  };

  const cancelHeldAsteroid = (instanceId: number) => {
    heldGroup.visible = false;
    if (instanceId >= 0 && instanceId < asteroidCount) {
      beltRespawnTimer[instanceId] = 0.5;
    }
  };

  const triggerDirectImpact = (
    instanceId: number | null,
    collider: CelestialCollider,
    impactPos: THREE.Vector3,
    impactVelocity: THREE.Vector3,
    onImpact?: ImpactCallback
  ) => {
    heldGroup.visible = false;
    if (instanceId !== null && instanceId >= 0 && instanceId < asteroidCount) {
      beltRespawnTimer[instanceId] = 1.9;
    }
    spawnImpactEffect(impactPos, collider.pos, collider.color, collider.isStar);
    onImpact?.(collider.id, impactPos, impactVelocity);
  };

  const update = (
    delta: number,
    elapsed: number,
    motionFactor: number,
    colliders?: CelestialCollider[],
    onImpact?: ImpactCallback
  ) => {
    const dt = delta * motionFactor;

    // Rotate asteroid belt & nebula gently
    asteroidBelt.rotation.y += dt * 0.032;
    nebulaDust.rotation.y += dt * 0.012;
    solarEmbers.rotation.y -= dt * 0.22;
    solarEmbers.rotation.z = Math.sin(elapsed * 0.35) * 0.12;

    if (heldGroup.visible) {
      heldRockMesh.rotation.y += delta * 2.8;
      heldRockMesh.rotation.x += delta * 1.9;
    }

    // Check if any captured asteroid is respawning
    let anyRespawning = false;
    for (let i = 0; i < asteroidCount; i++) {
      if (beltCaptured[i] && beltRespawnTimer[i] > 0) {
        beltRespawnTimer[i] -= delta;
        if (beltRespawnTimer[i] <= 0) {
          beltCaptured[i] = 0;
          beltRespawnTimer[i] = 0;
          beltScaleFactor[i] = 0.05;
        }
      }
      if (!beltCaptured[i] && beltScaleFactor[i] < 1) {
        beltScaleFactor[i] = Math.min(1, beltScaleFactor[i] + delta * 1.8);
        anyRespawning = true;
      }
    }

    // Asteroid belt hover disturbance + damped spring return + respawn scaling
    if (beltCursorActive || beltNeedsSync || anyRespawning) {
      if (beltCursorActive) {
        asteroidBelt.updateMatrixWorld();
        _invBeltMatrix.copy(asteroidBelt.matrixWorld).invert();
        _localCursor.copy(beltCursorWorld).applyMatrix4(_invBeltMatrix);
      }

      const influenceRadiusSq = 3.2 * 3.2;
      const stiffness = 24;
      const damping = 5.6;
      let anyActive = anyRespawning;

      for (let i = 0; i < asteroidCount; i++) {
        const idx = i * 3;
        const bx = basePos[idx];
        const by = basePos[idx + 1];
        const bz = basePos[idx + 2];

        let dx = curOffset[idx];
        let dy = curOffset[idx + 1];
        let dz = curOffset[idx + 2];

        let vx = velOffset[idx];
        let vy = velOffset[idx + 1];
        let vz = velOffset[idx + 2];

        if (beltCursorActive && !beltCaptured[i]) {
          const rx = bx + dx - _localCursor.x;
          const ry = by + dy - _localCursor.y;
          const rz = bz + dz - _localCursor.z;
          const distSq = rx * rx + ry * ry + rz * rz;
          if (distSq < influenceRadiusSq && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const falloff = 1 - dist / 3.2;
            const push = falloff * falloff * 28 * delta;
            vx += (rx / dist) * push;
            vy += (ry / dist + 0.55) * push * 0.75;
            vz += (rz / dist) * push;
          }
        }

        const ax = -stiffness * dx - damping * vx;
        const ay = -stiffness * dy - damping * vy;
        const az = -stiffness * dz - damping * vz;

        vx += ax * delta;
        vy += ay * delta;
        vz += az * delta;

        dx += vx * delta;
        dy += vy * delta;
        dz += vz * delta;

        const motionMag =
          Math.abs(dx) +
          Math.abs(dy) +
          Math.abs(dz) +
          Math.abs(vx) +
          Math.abs(vy) +
          Math.abs(vz);
        if (motionMag < 0.0015 && !beltCursorActive) {
          dx = 0;
          dy = 0;
          dz = 0;
          vx = 0;
          vy = 0;
          vz = 0;
        } else if (motionMag >= 0.0015) {
          anyActive = true;
        }

        curOffset[idx] = dx;
        curOffset[idx + 1] = dy;
        curOffset[idx + 2] = dz;
        velOffset[idx] = vx;
        velOffset[idx + 1] = vy;
        velOffset[idx + 2] = vz;

        syncSingleInstance(i);
      }

      asteroidBelt.instanceMatrix.needsUpdate = true;
      beltNeedsSync = anyActive || beltCursorActive || hoveredInstanceId !== null;
    }

    // Update Thrown Asteroid Projectiles & Planet Collisions
    for (let i = 0; i < projectiles.length; i++) {
      const p = projectiles[i];
      if (!p.active) continue;

      p.age += delta;
      // Subtle gravitational curve toward the central star
      const distSqToSun = p.group.position.lengthSq();
      if (distSqToSun > 1.5) {
        _tmpToTarget.copy(p.group.position).normalize();
        const grav = Math.min(18, 42 / distSqToSun);
        p.velocity.addScaledVector(_tmpToTarget, -grav * delta);
      }

      p.group.position.addScaledVector(p.velocity, delta);
      p.group.rotation.x += p.spin.x * delta;
      p.group.rotation.y += p.spin.y * delta;
      p.group.rotation.z += p.spin.z * delta;

      // Trailing glowing tail behind thrown rock
      p.trailPositions[0] = p.group.position.x;
      p.trailPositions[1] = p.group.position.y;
      p.trailPositions[2] = p.group.position.z;
      p.trailPositions[3] = p.group.position.x - p.velocity.x * 0.14;
      p.trailPositions[4] = p.group.position.y - p.velocity.y * 0.14;
      p.trailPositions[5] = p.group.position.z - p.velocity.z * 0.14;
      p.trailLine.geometry.attributes.position.needsUpdate = true;

      let collided = false;
      if (colliders) {
        for (let c = 0; c < colliders.length; c++) {
          const col = colliders[c];
          const hitDist = col.radius + 0.42;
          if (p.group.position.distanceToSquared(col.pos) <= hitDist * hitDist) {
            collided = true;
            _tmpNormal.subVectors(p.group.position, col.pos);
            if (_tmpNormal.lengthSq() > 0.0001) {
              _tmpNormal.normalize();
            } else {
              _tmpNormal.set(0, 1, 0);
            }
            _tmpWorld.copy(col.pos).addScaledVector(_tmpNormal, col.radius);
            spawnImpactEffect(_tmpWorld, col.pos, col.color, col.isStar);
            onImpact?.(col.id, _tmpWorld, p.velocity);
            break;
          }
        }
      }

      if (
        collided ||
        p.age >= p.maxAge ||
        p.group.position.lengthSq() > 46 * 46
      ) {
        p.active = false;
        p.group.visible = false;
        p.trailLine.visible = false;
        if (p.sourceInstanceId !== null && p.sourceInstanceId >= 0) {
          beltRespawnTimer[p.sourceInstanceId] = collided ? 1.8 : 0.7;
          p.sourceInstanceId = null;
        }
      }
    }

    // Update Impact Shockwaves & Debris Bursts
    for (let i = 0; i < impactBursts.length; i++) {
      const b = impactBursts[i];
      if (!b.active) continue;

      b.age += delta;
      const t = Math.min(1, b.age / b.duration);
      const easeOut = 1 - Math.pow(1 - t, 3);

      const maxScale = b.isStar ? 6.2 : 4.2;
      b.ringMesh.scale.setScalar(0.35 + easeOut * maxScale);
      b.ringMat.opacity = Math.max(0, (1 - t) * 0.92);

      b.outerRingMesh.scale.setScalar(0.45 + easeOut * (maxScale * 0.85));
      b.outerRingMat.opacity = Math.max(0, (1 - t) * 0.78);

      const flashFade = Math.max(0, 1 - t * 2.4);
      b.flashMat.opacity = flashFade;
      b.flashLight.intensity = (b.isStar ? 48 : 34) * flashFade * flashFade;

      for (let d = 0; d < debrisCount; d++) {
        const di = d * 3;
        b.debrisPositions[di] += b.debrisVelocities[di] * delta;
        b.debrisPositions[di + 1] += b.debrisVelocities[di + 1] * delta;
        b.debrisPositions[di + 2] += b.debrisVelocities[di + 2] * delta;

        b.debrisVelocities[di] *= 0.96;
        b.debrisVelocities[di + 1] *= 0.96;
        b.debrisVelocities[di + 2] *= 0.96;
      }
      b.debrisPoints.geometry.attributes.position.needsUpdate = true;
      b.debrisMat.opacity = Math.max(0, (1 - t) * 0.95);

      if (t >= 1) {
        b.active = false;
        b.ringMesh.visible = false;
        b.outerRingMesh.visible = false;
        b.flashSprite.visible = false;
        b.flashLight.intensity = 0;
        b.debrisPoints.visible = false;
      }
    }

    // Elliptical Comet orbit
    cometAngle += dt * 0.19;
    const cx = Math.cos(cometAngle) * 24.5 - 5.5;
    const cz = Math.sin(cometAngle) * 14.5;
    const cy = Math.sin(cometAngle * 2) * 3.2;
    _cometPos.set(cx, cy, cz);
    cometGroup.position.copy(_cometPos);

    _tailDir.copy(_cometPos).normalize();
    _tmpQuat.setFromUnitVectors(_upAxis, _tailDir);
    cometTail.quaternion.copy(_tmpQuat);

    // Shooting Stars Pool
    for (let i = 0; i < shootingStars.length; i++) {
      const star = shootingStars[i];
      if (!star.active) {
        star.cooldown -= delta;
        if (star.cooldown <= 0) {
          star.active = true;
          star.age = 0;
          star.duration = 0.85 + Math.random() * 0.65;

          const theta = Math.random() * Math.PI * 2;
          const phi = 0.25 + Math.random() * 1.15;
          const dist = 36 + Math.random() * 16;
          star.startPos.set(
            Math.cos(theta) * Math.sin(phi) * dist,
            Math.cos(phi) * dist * 0.75 + 6,
            Math.sin(theta) * Math.sin(phi) * dist
          );

          star.velocity.set(
            -Math.sin(theta) * (22 + Math.random() * 14),
            -(6 + Math.random() * 8),
            Math.cos(theta) * (22 + Math.random() * 14)
          );

          star.group.position.copy(star.startPos);
          _starDir.copy(star.velocity).normalize();
          star.group.quaternion.setFromUnitVectors(_xAxis, _starDir);
          star.group.visible = true;
        }
      } else {
        star.age += delta;
        const progress = star.age / star.duration;
        if (progress >= 1) {
          star.active = false;
          star.group.visible = false;
          star.cooldown = 2.2 + Math.random() * 4.5;
        } else {
          star.group.position.addScaledVector(star.velocity, delta);
          const fade = Math.sin(progress * Math.PI);
          star.headMat.opacity = fade * 0.95;
          star.lineMat.opacity = fade * 0.72;
        }
      }
    }
  };

  return {
    group,
    setBeltDisturbance,
    setHoveredAsteroid,
    findAsteroidNearRay,
    catchAsteroid,
    updateHeldAsteroid,
    launchHeldAsteroid,
    cancelHeldAsteroid,
    triggerDirectImpact,
    update,
    disposables,
  };
}
