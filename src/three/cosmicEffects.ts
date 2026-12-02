import * as THREE from 'three';

export interface CosmicEffectsSystem {
  group: THREE.Group;
  setBeltDisturbance: (worldPoint: THREE.Vector3 | null) => void;
  update: (delta: number, elapsed: number, motionFactor: number) => void;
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

const _cometPos = new THREE.Vector3();
const _tailDir = new THREE.Vector3();
const _upAxis = new THREE.Vector3(0, 1, 0);
const _xAxis = new THREE.Vector3(1, 0, 0);
const _starDir = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _invBeltMatrix = new THREE.Matrix4();
const _localCursor = new THREE.Vector3();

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

  // 1. Instanced Asteroid Belt with Spring-Return Hover Disturbance
  const asteroidCount = 280;
  const baseRockGeo = new THREE.DodecahedronGeometry(0.14, 0);
  const posAttr = baseRockGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const vz = posAttr.getZ(i);
    const warp = 0.84 + 0.32 * Math.abs(Math.sin(vx * 13.7 + vy * 7.3 + vz * 5.1));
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

  const rockPalette = [
    new THREE.Color('#64748B'),
    new THREE.Color('#94A3B8'),
    new THREE.Color('#78716C'),
    new THREE.Color('#88A9FF'),
  ];

  for (let i = 0; i < asteroidCount; i++) {
    const angle = (i / asteroidCount) * Math.PI * 2 + Math.sin(i * 3.17) * 0.15;
    const radius = 14.05 + ((i * 37) % 100) / 100 * 1.45;
    const yOffset = Math.sin(i * 11.43) * 0.5 * 0.75;

    const px = Math.cos(angle) * radius;
    const py = yOffset;
    const pz = Math.sin(angle) * radius;

    const rx = (i * 0.73) % Math.PI;
    const ry = (i * 1.31) % Math.PI;
    const rz = (i * 0.41) % Math.PI;

    const s = 0.45 + ((i * 53) % 100) / 100 * 1.15;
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

    _dummy.position.set(px, py, pz);
    _dummy.rotation.set(rx, ry, rz);
    _dummy.scale.set(sx, sy, sz);
    _dummy.updateMatrix();
    asteroidBelt.setMatrixAt(i, _dummy.matrix);
    asteroidBelt.setColorAt(i, rockPalette[i % rockPalette.length]);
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

    const col =
      radius < 7 ? cWarmCore : i % 3 === 0 ? cIndigo : cCobalt;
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

  let cometAngle = 0.8;
  let beltCursorActive = false;
  const beltCursorWorld = new THREE.Vector3();
  let beltNeedsSync = false;

  const setBeltDisturbance = (worldPoint: THREE.Vector3 | null) => {
    if (worldPoint) {
      beltCursorActive = true;
      beltCursorWorld.copy(worldPoint);
    } else {
      beltCursorActive = false;
    }
  };

  const update = (delta: number, elapsed: number, motionFactor: number) => {
    const dt = delta * motionFactor;

    // Rotate asteroid belt & nebula gently
    asteroidBelt.rotation.y += dt * 0.032;
    nebulaDust.rotation.y += dt * 0.012;
    solarEmbers.rotation.y -= dt * 0.22;
    solarEmbers.rotation.z = Math.sin(elapsed * 0.35) * 0.12;

    // Asteroid belt hover disturbance + damped spring return
    if (beltCursorActive || beltNeedsSync) {
      if (beltCursorActive) {
        asteroidBelt.updateMatrixWorld();
        _invBeltMatrix.copy(asteroidBelt.matrixWorld).invert();
        _localCursor.copy(beltCursorWorld).applyMatrix4(_invBeltMatrix);
      }

      const influenceRadiusSq = 3.2 * 3.2;
      const stiffness = 24;
      const damping = 5.6;
      let anyActive = false;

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

        // Repel gently away from hovered pointer
        if (beltCursorActive) {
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

        // Spring back to original orbital position (dx=0, dy=0, dz=0)
        const ax = -stiffness * dx - damping * vx;
        const ay = -stiffness * dy - damping * vy;
        const az = -stiffness * dz - damping * vz;

        vx += ax * delta;
        vy += ay * delta;
        vz += az * delta;

        dx += vx * delta;
        dy += vy * delta;
        dz += vz * delta;

        // Snap cleanly to rest once settled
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

        _dummy.position.set(bx + dx, by + dy, bz + dz);
        _dummy.rotation.set(
          baseRot[idx] + dx * 0.9,
          baseRot[idx + 1] + dz * 0.9,
          baseRot[idx + 2] + dy * 0.9
        );
        _dummy.scale.set(
          baseScale[idx],
          baseScale[idx + 1],
          baseScale[idx + 2]
        );
        _dummy.updateMatrix();
        asteroidBelt.setMatrixAt(i, _dummy.matrix);
      }

      asteroidBelt.instanceMatrix.needsUpdate = true;
      beltNeedsSync = anyActive || beltCursorActive;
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

  return { group, setBeltDisturbance, update, disposables };
}
