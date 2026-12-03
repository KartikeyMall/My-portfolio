import * as THREE from 'three';
import type { CelestialBodyMeta, CelestialId } from '../data/portfolioData';
import {
  createGlowSpriteTexture,
  createPlanetTexture,
  createRingTexture,
  createSolarSurfaceTexture,
} from './proceduralTextures';

export interface CelestialRig {
  meta: CelestialBodyMeta;
  pivotGroup: THREE.Group;
  bodyGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  orbitLine?: THREE.LineLoop;
  orbitMaterial?: THREE.LineBasicMaterial;
  haloMesh?: THREE.Mesh;
  satelliteOrbit?: THREE.Group;
  angle: number;
  baseScale: number;
  currentScale: number;
  worldPos: THREE.Vector3;
  recoilOffset: THREE.Vector3;
  recoilVel: THREE.Vector3;
  wobbleRot: THREE.Vector2;
  wobbleVel: THREE.Vector2;
}

export interface SolarSystemBuild {
  root: THREE.Group;
  rigs: Map<CelestialId, CelestialRig>;
  hitProxies: THREE.Mesh[];
  starfield: THREE.Points;
  disposables: Array<{ dispose: () => void }>;
}

function makeOrbitRing(radius: number, inclination: number, colorHex: string) {
  const segments = 128;
  const positions = new Float32Array(segments * 3);
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    positions[i * 3] = Math.cos(theta) * radius;
    positions[i * 3 + 1] = Math.sin(theta) * Math.sin(inclination) * radius * 0.25;
    positions[i * 3 + 2] = Math.sin(theta) * radius;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color: new THREE.Color(colorHex),
    transparent: true,
    opacity: 0.24,
  });
  const loop = new THREE.LineLoop(geometry, material);
  return { loop, geometry, material };
}

export function buildSolarSystem(
  bodies: CelestialBodyMeta[],
  maxAnisotropy: number
): SolarSystemBuild {
  const root = new THREE.Group();
  const rigs = new Map<CelestialId, CelestialRig>();
  const hitProxies: THREE.Mesh[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const glowTex = createGlowSpriteTexture();
  disposables.push(glowTex);

  // Deep-space starfield
  const starCount = 1200;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const cCool = new THREE.Color('#C7D7FE');
  const cWarm = new THREE.Color('#FDE68A');
  const cNeutral = new THREE.Color('#EDEFF2');

  for (let i = 0; i < starCount; i++) {
    const u = Math.sin(i * 19.31) * 0.5 + 0.5;
    const v = Math.cos(i * 43.17) * 0.5 + 0.5;
    const theta = u * Math.PI * 2;
    const phi = Math.acos(2 * v - 1);
    const dist = 48 + (i % 55) * 1.1;

    starPositions[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = dist * Math.cos(phi);
    starPositions[i * 3 + 2] = dist * Math.sin(phi) * Math.sin(theta);

    const pick = i % 5 === 0 ? cWarm : i % 3 === 0 ? cCool : cNeutral;
    starColors[i * 3] = pick.r;
    starColors[i * 3 + 1] = pick.g;
    starColors[i * 3 + 2] = pick.b;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.42,
    sizeAttenuation: true,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const starfield = new THREE.Points(starGeo, starMat);
  root.add(starfield);
  disposables.push(starGeo, starMat);

  // Build each celestial assembly
  for (const meta of bodies) {
    const pivotGroup = new THREE.Group();
    const bodyGroup = new THREE.Group();
    pivotGroup.add(bodyGroup);
    root.add(pivotGroup);

    const primaryCol = new THREE.Color(meta.primaryColor);
    const secondaryCol = new THREE.Color(meta.secondaryColor);

    let haloMesh: THREE.Mesh | undefined;
    let satelliteOrbit: THREE.Group | undefined;
    let orbitLine: THREE.LineLoop | undefined;
    let orbitMaterial: THREE.LineBasicMaterial | undefined;

    if (meta.kind === 'star') {
      // 1. Photosphere Core
      const solarTex = createSolarSurfaceTexture(
        meta.primaryColor,
        meta.secondaryColor,
        maxAnisotropy
      );
      const coreGeo = new THREE.SphereGeometry(meta.bodyRadius, 48, 48);
      const coreMat = new THREE.MeshStandardMaterial({
        map: solarTex,
        emissive: new THREE.Color('#F59E0B'),
        emissiveMap: solarTex,
        emissiveIntensity: 1.45,
        roughness: 0.4,
        metalness: 0.1,
      });
      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      bodyGroup.add(coreMesh);
      disposables.push(solarTex, coreGeo, coreMat);

      // 2. Outer Corona Halo Shell
      const haloGeo = new THREE.SphereGeometry(meta.bodyRadius * 1.24, 32, 32);
      const haloMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color('#5B8CFF'),
        transparent: true,
        opacity: 0.18,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      haloMesh = new THREE.Mesh(haloGeo, haloMat);
      bodyGroup.add(haloMesh);
      disposables.push(haloGeo, haloMat);

      // 3. Soft Corona Glow Sprite
      const spriteMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: new THREE.Color('#93C5FD'),
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(spriteMat);
      sprite.scale.set(meta.bodyRadius * 4.4, meta.bodyRadius * 4.4, 1);
      bodyGroup.add(sprite);
      disposables.push(spriteMat);

      // 4. Equatorial Magnetic Gyro Ring & 5. Tilted Polar Arc Ring
      const gyroGeo1 = new THREE.TorusGeometry(meta.bodyRadius * 1.48, 0.035, 16, 96);
      const gyroMat1 = new THREE.MeshStandardMaterial({
        color: '#88A9FF',
        emissive: '#5B8CFF',
        emissiveIntensity: 0.6,
        roughness: 0.25,
        metalness: 0.85,
      });
      const gyro1 = new THREE.Mesh(gyroGeo1, gyroMat1);
      gyro1.rotation.x = Math.PI * 0.42;
      bodyGroup.add(gyro1);

      const gyroGeo2 = new THREE.TorusGeometry(meta.bodyRadius * 1.66, 0.024, 12, 96);
      const gyroMat2 = new THREE.MeshStandardMaterial({
        color: '#FCD34D',
        emissive: '#F59E0B',
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.8,
      });
      const gyro2 = new THREE.Mesh(gyroGeo2, gyroMat2);
      gyro2.rotation.y = Math.PI * 0.35;
      gyro2.rotation.x = -Math.PI * 0.28;
      bodyGroup.add(gyro2);
      disposables.push(gyroGeo1, gyroMat1, gyroGeo2, gyroMat2);
    } else {
      // Orbit track around origin
      const orbit = makeOrbitRing(
        meta.orbitRadius,
        meta.orbitInclination,
        meta.primaryColor
      );
      orbitLine = orbit.loop;
      orbitMaterial = orbit.material;
      root.add(orbit.loop);
      disposables.push(orbit.geometry, orbit.material);

      // 1. Primary Textured Planetary Body
      const textureVariant =
        meta.ringType === 'project-system' ? 'telemetry' : meta.ringType;
      const planetTex = createPlanetTexture(
        textureVariant,
        meta.primaryColor,
        meta.secondaryColor,
        maxAnisotropy
      );
      const sphereGeo = new THREE.SphereGeometry(meta.bodyRadius, 40, 40);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: planetTex,
        roughness: meta.ringType === 'project-system' ? 0.36 : 0.58,
        metalness: meta.ringType === 'project-system' || meta.ringType === 'beacon' ? 0.45 : 0.18,
        emissive: primaryCol,
        emissiveIntensity: 0.14,
      });
      const planetMesh = new THREE.Mesh(sphereGeo, sphereMat);
      bodyGroup.add(planetMesh);
      disposables.push(planetTex, sphereGeo, sphereMat);

      // 2. Atmospheric Rim Halo Shell
      const atmoGeo = new THREE.SphereGeometry(meta.bodyRadius * 1.15, 28, 28);
      const atmoMat = new THREE.MeshBasicMaterial({
        color: primaryCol,
        transparent: true,
        opacity: 0.2,
        side: THREE.BackSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      haloMesh = new THREE.Mesh(atmoGeo, atmoMat);
      bodyGroup.add(haloMesh);
      disposables.push(atmoGeo, atmoMat);

      // 3. Equatorial Metallic Collar
      const collarGeo = new THREE.TorusGeometry(meta.bodyRadius * 1.03, 0.025, 12, 64);
      const collarMat = new THREE.MeshStandardMaterial({
        color: secondaryCol,
        metalness: 0.85,
        roughness: 0.2,
        emissive: secondaryCol,
        emissiveIntensity: 0.25,
      });
      const collar = new THREE.Mesh(collarGeo, collarMat);
      collar.rotation.x = Math.PI / 2;
      bodyGroup.add(collar);
      disposables.push(collarGeo, collarMat);

      // 4+. Variant-specific rings
      if (meta.ringType === 'project-system' || meta.ringType === 'multi-ring') {
        const ringTex = createRingTexture(
          meta.primaryColor,
          meta.secondaryColor,
          maxAnisotropy
        );
        const ringGeo = new THREE.RingGeometry(
          meta.bodyRadius * 1.38,
          meta.bodyRadius * 2.05,
          64
        );
        const ringMat = new THREE.MeshStandardMaterial({
          map: ringTex,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
          roughness: 0.45,
          metalness: 0.4,
          depthWrite: false,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI * 0.42;
        ringMesh.rotation.y = 0.25;
        bodyGroup.add(ringMesh);
        disposables.push(ringTex, ringGeo, ringMat);

        if (meta.ringType === 'multi-ring') {
          const outerTorusGeo = new THREE.TorusGeometry(
            meta.bodyRadius * 2.25,
            0.022,
            10,
            80
          );
          const outerTorusMat = new THREE.MeshStandardMaterial({
            color: '#5B8CFF',
            metalness: 0.9,
            roughness: 0.18,
            emissive: '#5B8CFF',
            emissiveIntensity: 0.35,
          });
          const outerTorus = new THREE.Mesh(outerTorusGeo, outerTorusMat);
          outerTorus.rotation.x = -Math.PI * 0.36;
          bodyGroup.add(outerTorus);
          disposables.push(outerTorusGeo, outerTorusMat);
        }
      }

      // Orbiting moonlets / project satellites
      satelliteOrbit = new THREE.Group();
      const projectColors = ['#F59E0B', '#5B8CFF', '#34D399'];
      const satCount =
        meta.ringType === 'project-system' || meta.ringType === 'satellites' ? 3 : 1;

      for (let s = 0; s < satCount; s++) {
        const satGroup = new THREE.Group();
        const angleOffset = (s / satCount) * Math.PI * 2;
        const satDist =
          meta.bodyRadius * (meta.ringType === 'project-system' ? 2.25 : 1.82);
        satGroup.position.set(
          Math.cos(angleOffset) * satDist,
          (s - 1) * 0.22,
          Math.sin(angleOffset) * satDist
        );

        const satColor =
          meta.ringType === 'project-system'
            ? new THREE.Color(projectColors[s])
            : s === 0
              ? secondaryCol
              : new THREE.Color('#EDEFF2');

        const satCoreGeo =
          meta.ringType === 'project-system' && s === 2
            ? new THREE.OctahedronGeometry(meta.bodyRadius * 0.2, 0)
            : meta.ringType === 'beacon'
              ? new THREE.OctahedronGeometry(meta.bodyRadius * 0.22, 0)
              : new THREE.SphereGeometry(meta.bodyRadius * 0.19, 18, 18);

        const satCoreMat = new THREE.MeshStandardMaterial({
          color: satColor,
          roughness: 0.28,
          metalness: 0.65,
          emissive: satColor,
          emissiveIntensity: 0.42,
        });
        const satCore = new THREE.Mesh(satCoreGeo, satCoreMat);
        satGroup.add(satCore);
        disposables.push(satCoreGeo, satCoreMat);

        const projectSatelliteIds = ['twacha', 'interactup', 'pipeline-digital-twin'] as const;
        if (meta.ringType === 'project-system' || meta.ringType === 'beacon') {
          const ringletGeo = new THREE.TorusGeometry(
            meta.bodyRadius * 0.3,
            0.015,
            8,
            32
          );
          const ringletMat = new THREE.MeshStandardMaterial({
            color: satColor,
            metalness: 0.85,
            roughness: 0.2,
          });
          const ringlet = new THREE.Mesh(ringletGeo, ringletMat);
          ringlet.rotation.x = Math.PI * 0.4;
          satGroup.add(ringlet);
          disposables.push(ringletGeo, ringletMat);
        }

        if (meta.ringType === 'project-system' && projectSatelliteIds[s]) {
          const satHitGeo = new THREE.SphereGeometry(meta.bodyRadius * 0.48, 12, 12);
          const satHitMat = new THREE.MeshBasicMaterial({
            transparent: true,
            opacity: 0,
            depthWrite: false,
          });
          const satHit = new THREE.Mesh(satHitGeo, satHitMat);
          satHit.layers.set(1);
          satHit.userData.celestialId = meta.id;
          satHit.userData.projectId = projectSatelliteIds[s];
          satGroup.add(satHit);
          hitProxies.push(satHit);
          disposables.push(satHitGeo, satHitMat);
        }

        satelliteOrbit.add(satGroup);
      }
      bodyGroup.add(satelliteOrbit);

      // Position planet at initial orbital coordinates
      const x = Math.cos(meta.initialAngle) * meta.orbitRadius;
      const y =
        Math.sin(meta.initialAngle) *
        Math.sin(meta.orbitInclination) *
        meta.orbitRadius *
        0.25;
      const z = Math.sin(meta.initialAngle) * meta.orbitRadius;
      pivotGroup.position.set(x, y, z);
    }

    // Invisible slightly larger raycast hit-proxy sphere on Layer 1
    const hitGeo = new THREE.SphereGeometry(
      meta.kind === 'star' ? meta.bodyRadius * 1.45 : meta.bodyRadius * 1.8,
      16,
      16
    );
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const hitProxy = new THREE.Mesh(hitGeo, hitMat);
    hitProxy.layers.set(1);
    hitProxy.userData.celestialId = meta.id;
    bodyGroup.add(hitProxy);
    hitProxies.push(hitProxy);
    disposables.push(hitGeo, hitMat);

    rigs.set(meta.id, {
      meta,
      pivotGroup,
      bodyGroup,
      hitProxy,
      orbitLine,
      orbitMaterial,
      haloMesh,
      satelliteOrbit,
      angle: meta.initialAngle,
      baseScale: 1,
      currentScale: 1,
      worldPos: pivotGroup.position.clone(),
      recoilOffset: new THREE.Vector3(),
      recoilVel: new THREE.Vector3(),
      wobbleRot: new THREE.Vector2(),
      wobbleVel: new THREE.Vector2(),
    });
  }

  return { root, rigs, hitProxies, starfield, disposables };
}
