import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CELESTIAL_BODIES,
  type CelestialId,
  type ProjectItem,
} from '../data/portfolioData';
import { buildSolarSystem } from '../three/celestialFactory';
import {
  buildCosmicEffects,
  type CelestialCollider,
} from '../three/cosmicEffects';

export interface HoverScreenInfo {
  id: CelestialId;
  projectId?: ProjectItem['id'];
  x: number;
  y: number;
}

interface SolarSystemCanvasProps {
  selectedId: CelestialId | null;
  hoveredId: CelestialId | null;
  isOrbiting: boolean;
  orbitSpeed: number;
  resetSignal: number;
  onSelectBody: (id: CelestialId, projectId?: ProjectItem['id']) => void;
  onHoverChange: (info: HoverScreenInfo | null) => void;
  onAsteroidCatch?: () => void;
  onAsteroidImpact?: (id: CelestialId) => void;
}

const OVERVIEW_CAM_POS = new THREE.Vector3(0, 18.5, 35);
const OVERVIEW_TARGET = new THREE.Vector3(0, 0, 0);

const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpRight = new THREE.Vector3();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _projVec = new THREE.Vector3();
const _satWorldPos = new THREE.Vector3();
const _eclipticPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _eclipticHit = new THREE.Vector3();
const _grabTargetPos = new THREE.Vector3();
const _aimVec = new THREE.Vector3();
const _toColVec = new THREE.Vector3();
const _impactPoint = new THREE.Vector3();
const _instVel = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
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

export function SolarSystemCanvas({
  selectedId,
  hoveredId,
  isOrbiting,
  orbitSpeed,
  resetSignal,
  onSelectBody,
  onHoverChange,
  onAsteroidCatch,
  onAsteroidImpact,
}: SolarSystemCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  // Mutable refs so React state updates never tear down or reset the WebGL scene
  const selectedIdRef = useRef<CelestialId | null>(selectedId);
  const hoveredIdRef = useRef<CelestialId | null>(hoveredId);
  const isOrbitingRef = useRef<boolean>(isOrbiting);
  const orbitSpeedRef = useRef<number>(orbitSpeed);
  const onSelectRef = useRef(onSelectBody);
  const onHoverRef = useRef(onHoverChange);
  const onAsteroidCatchRef = useRef(onAsteroidCatch);
  const onAsteroidImpactRef = useRef(onAsteroidImpact);

  const cameraFlightRef = useRef<boolean>(false);
  const desiredCamPosRef = useRef<THREE.Vector3>(OVERVIEW_CAM_POS.clone());
  const desiredTargetRef = useRef<THREE.Vector3>(OVERVIEW_TARGET.clone());
  const computeFocusGoalRef = useRef<((id: CelestialId | null) => void) | null>(
    null
  );

  useEffect(() => {
    selectedIdRef.current = selectedId;
    if (computeFocusGoalRef.current) {
      computeFocusGoalRef.current(selectedId);
      cameraFlightRef.current = true;
    }
  }, [selectedId]);

  useEffect(() => {
    if (resetSignal > 0 && computeFocusGoalRef.current) {
      computeFocusGoalRef.current(selectedIdRef.current);
      cameraFlightRef.current = true;
    }
  }, [resetSignal]);

  useEffect(() => {
    hoveredIdRef.current = hoveredId;
  }, [hoveredId]);

  useEffect(() => {
    isOrbitingRef.current = isOrbiting;
  }, [isOrbiting]);

  useEffect(() => {
    orbitSpeedRef.current = orbitSpeed;
  }, [orbitSpeed]);

  useEffect(() => {
    onSelectRef.current = onSelectBody;
  }, [onSelectBody]);

  useEffect(() => {
    onHoverRef.current = onHoverChange;
  }, [onHoverChange]);

  useEffect(() => {
    onAsteroidCatchRef.current = onAsteroidCatch;
  }, [onAsteroidCatch]);

  useEffect(() => {
    onAsteroidImpactRef.current = onAsteroidImpact;
  }, [onAsteroidImpact]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0F1115');
    scene.fog = new THREE.FogExp2('#0F1115', 0.0075);

    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 220);
    camera.position.copy(OVERVIEW_CAM_POS);

    // Procedural Studio Environment reflections for metallic rings and probes
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Lighting Rig: Central Solar Point Light + Cool Hemisphere Fill + Rim Light
    const solarLight = new THREE.PointLight('#FFF3D6', 140, 120, 1.45);
    solarLight.position.set(0, 0, 0);
    scene.add(solarLight);

    const hemiLight = new THREE.HemisphereLight('#88A9FF', '#121620', 0.85);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight('#5B8CFF', 0.9);
    rimLight.position.set(-22, 16, -24);
    scene.add(rimLight);

    // Build Solar System & Cosmic Effects
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const solarBuild = buildSolarSystem(CELESTIAL_BODIES, maxAniso);
    scene.add(solarBuild.root);

    const cosmicEffects = buildCosmicEffects();
    scene.add(cosmicEffects.group);

    // Pre-allocated collider snapshots for asteroid impacts
    const colliders: CelestialCollider[] = CELESTIAL_BODIES.map((meta) => ({
      id: meta.id,
      pos: new THREE.Vector3(),
      radius: meta.bodyRadius,
      color: meta.primaryColor,
      isStar: meta.kind === 'star',
    }));

    const syncColliders = () => {
      for (let i = 0; i < colliders.length; i++) {
        const col = colliders[i];
        const rig = solarBuild.rigs.get(col.id);
        if (rig) {
          col.pos.copy(rig.pivotGroup.position);
          col.radius = rig.meta.bodyRadius * rig.currentScale;
        }
      }
    };
    syncColliders();

    const handleAsteroidImpact = (
      colliderId: CelestialId,
      impactPos: THREE.Vector3,
      impactVelocity: THREE.Vector3
    ) => {
      const rig = solarBuild.rigs.get(colliderId);
      if (rig) {
        _tmpVecA.copy(impactVelocity);
        if (_tmpVecA.lengthSq() < 0.01) {
          _tmpVecA.subVectors(rig.pivotGroup.position, impactPos);
        }
        if (_tmpVecA.lengthSq() > 0.0001) {
          _tmpVecA.normalize();
        } else {
          _tmpVecA.set(1, 0, 0);
        }
        const recoilStrength = rig.meta.kind === 'star' ? 1.4 : 4.8;
        rig.recoilVel.addScaledVector(_tmpVecA, recoilStrength);
        rig.recoilVel.y += (Math.random() - 0.5) * 1.2;

        rig.wobbleVel.x += (Math.random() - 0.5) * 4.2;
        rig.wobbleVel.y += (Math.random() - 0.5) * 4.2;
      }
      onAsteroidImpactRef.current?.(colliderId);
    };

    // OrbitControls: Scroll zooms depth, drag orbits freely
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.enableZoom = true;
    controls.zoomSpeed = 0.95;
    controls.enableRotate = true;
    controls.rotateSpeed = 0.72;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 62;
    controls.minPolarAngle = Math.PI * 0.12;
    controls.maxPolarAngle = Math.PI * 0.86;
    controls.target.copy(OVERVIEW_TARGET);
    controls.update();

    // Yield scripted camera flight immediately when user manually drags or scrolls
    const onControlsStart = () => {
      cameraFlightRef.current = false;
    };
    controls.addEventListener('start', onControlsStart);

    // Pre-warm shaders on hardware GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const computeFocusGoal = (id: CelestialId | null) => {
      if (!id) {
        desiredTargetRef.current.copy(OVERVIEW_TARGET);
        desiredCamPosRef.current.copy(OVERVIEW_CAM_POS);
        return;
      }

      const rig = solarBuild.rigs.get(id);
      if (!rig) return;

      const worldPos = rig.pivotGroup.position;
      const dist = rig.meta.bodyRadius * 4.1 + 2.6;
      const isDesktop = (container.clientWidth || window.innerWidth) >= 1024;

      if (rig.meta.kind === 'star') {
        _tmpVecA.set(0.35, 0.38, 0.86).normalize();
      } else {
        _tmpVecA.copy(worldPos).normalize();
        if (_tmpVecA.lengthSq() < 0.001) _tmpVecA.set(0, 0, 1);
        const cosA = Math.cos(0.55);
        const sinA = Math.sin(0.55);
        const rx = _tmpVecA.x * cosA - _tmpVecA.z * sinA;
        const rz = _tmpVecA.x * sinA + _tmpVecA.z * cosA;
        _tmpVecA.set(rx, 0.42, rz).normalize();
      }

      desiredCamPosRef.current
        .copy(worldPos)
        .addScaledVector(_tmpVecA, dist);

      if (isDesktop) {
        _tmpVecB.subVectors(worldPos, desiredCamPosRef.current).normalize();
        _tmpRight.crossVectors(_tmpVecB, _tmpUp).normalize();
        desiredTargetRef.current
          .copy(worldPos)
          .addScaledVector(_tmpRight, dist * 0.25);
        desiredCamPosRef.current.addScaledVector(_tmpRight, dist * 0.25);
      } else {
        desiredTargetRef.current.copy(worldPos);
      }
    };
    computeFocusGoalRef.current = computeFocusGoal;

    // Raycasting for Hover, Click & Asteroid Catch/Throw
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;
    let activeHoverId: CelestialId | null = null;
    let activeHoverProjectId: ProjectItem['id'] | undefined;
    let activeHoverObj: THREE.Object3D | null = null;

    let hoveredAsteroidId: number | null = null;
    let grabbedAsteroidId: number | null = null;
    const grabPos = new THREE.Vector3();
    const grabPrevPos = new THREE.Vector3();
    const grabVel = new THREE.Vector3();
    let lastGrabMoveTime = 0;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const projectPointerToDragPlane = (out: THREE.Vector3): boolean => {
      if (raycaster.ray.intersectPlane(_eclipticPlane, out)) {
        const lenSq = out.x * out.x + out.z * out.z;
        if (lenSq > 32 * 32) {
          const scale = 32 / Math.sqrt(lenSq);
          out.x *= scale;
          out.z *= scale;
        }
        return true;
      }
      // Fallback if camera is looking nearly parallel to ecliptic
      out.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, 26);
      out.y = 0.2;
      return true;
    };

    const findBestAimTarget = (
      origin: THREE.Vector3,
      dir: THREE.Vector3
    ): CelestialCollider | null => {
      if (dir.lengthSq() < 0.04) return null;
      _aimVec.copy(dir).normalize();
      let bestCol: CelestialCollider | null = null;
      let bestScore = 0.88; // ~28 deg assist cone

      for (let i = 0; i < colliders.length; i++) {
        const col = colliders[i];
        _toColVec.subVectors(col.pos, origin);
        const dist = _toColVec.length();
        if (dist < 0.01 || dist > 38) continue;
        _toColVec.divideScalar(dist);
        const dot = _aimVec.dot(_toColVec);
        if (dot > bestScore) {
          bestScore = dot;
          bestCol = col;
        }
      }
      return bestCol;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();

      // Active asteroid dragging & aiming
      if (grabbedAsteroidId !== null) {
        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        projectPointerToDragPlane(_grabTargetPos);

        const dtMove = Math.max((now - lastGrabMoveTime) / 1000, 0.008);
        _instVel.subVectors(_grabTargetPos, grabPrevPos).divideScalar(dtMove);
        // Clamp extreme spikes & blend smoothly for responsive flick feel
        if (_instVel.length() > 42) {
          _instVel.setLength(42);
        }
        grabVel.lerp(_instVel, 0.45);
        grabPrevPos.copy(grabPos);
        grabPos.copy(_grabTargetPos);
        lastGrabMoveTime = now;

        syncColliders();

        // Check immediate direct smash if dragged directly onto any planet or star
        for (let i = 0; i < colliders.length; i++) {
          const col = colliders[i];
          const hitDist = col.radius + 0.48;
          if (grabPos.distanceToSquared(col.pos) <= hitDist * hitDist) {
            _tmpVecA.subVectors(grabPos, col.pos);
            if (_tmpVecA.lengthSq() > 0.0001) {
              _tmpVecA.normalize();
            } else {
              _tmpVecA.set(0, 1, 0);
            }
            _impactPoint.copy(col.pos).addScaledVector(_tmpVecA, col.radius);
            const smashVel =
              grabVel.lengthSq() > 1
                ? grabVel.clone()
                : _tmpVecA.clone().multiplyScalar(-12);

            const caughtId = grabbedAsteroidId;
            grabbedAsteroidId = null;
            hoveredAsteroidId = null;
            controls.enabled = true;
            renderer.domElement.style.cursor = 'default';
            onHoverRef.current(null);

            cosmicEffects.triggerDirectImpact(
              caughtId,
              col,
              _impactPoint,
              smashVel,
              handleAsteroidImpact
            );
            return;
          }
        }

        cosmicEffects.updateHeldAsteroid(grabPos);
        onHoverRef.current(null);
        return;
      }

      if (now - lastHoverCheck < 28) return;
      lastHoverCheck = now;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(solarBuild.hitProxies, false);

      if (hits.length > 0) {
        if (hoveredAsteroidId !== null) {
          hoveredAsteroidId = null;
          cosmicEffects.setHoveredAsteroid(null);
        }

        const satHit = hits.find((h) => h.object.userData.projectId);
        const primaryHit = satHit ?? hits[0];
        const hitId = primaryHit.object.userData.celestialId as CelestialId;
        const projId = primaryHit.object.userData.projectId as
          | ProjectItem['id']
          | undefined;

        if (hitId !== activeHoverId || projId !== activeHoverProjectId) {
          activeHoverId = hitId;
          activeHoverProjectId = projId;
          activeHoverObj = primaryHit.object;
          renderer.domElement.style.cursor = 'pointer';
        }

        const rect = renderer.domElement.getBoundingClientRect();
        if (projId && activeHoverObj) {
          activeHoverObj.getWorldPosition(_satWorldPos);
          _projVec.copy(_satWorldPos);
          _projVec.y += 0.55;
        } else {
          const rig = solarBuild.rigs.get(hitId);
          if (!rig) return;
          _projVec.copy(rig.pivotGroup.position);
          _projVec.y += rig.meta.bodyRadius * rig.currentScale + 0.45;
        }
        _projVec.project(camera);
        onHoverRef.current({
          id: hitId,
          projectId: projId,
          x: ((_projVec.x + 1) * 0.5) * rect.width,
          y: ((-_projVec.y + 1) * 0.5) * rect.height,
        });
        cosmicEffects.setBeltDisturbance(null);
      } else {
        if (activeHoverId !== null) {
          activeHoverId = null;
          activeHoverProjectId = undefined;
          activeHoverObj = null;
          renderer.domElement.style.cursor = 'default';
          onHoverRef.current(null);
        }

        // Check catchable belt asteroid under cursor (subtle 3D highlight, no icon/tooltip)
        const astHit = cosmicEffects.findAsteroidNearRay(raycaster.ray, 0.72);
        if (astHit) {
          hoveredAsteroidId = astHit.instanceId;
          cosmicEffects.setHoveredAsteroid(astHit.instanceId);
          cosmicEffects.setBeltDisturbance(astHit.worldPos);
        } else {
          if (hoveredAsteroidId !== null) {
            hoveredAsteroidId = null;
            cosmicEffects.setHoveredAsteroid(null);
          }

          // Check pointer intersection with ecliptic plane around the asteroid belt (r = 12.6..16.8)
          if (raycaster.ray.intersectPlane(_eclipticPlane, _eclipticHit)) {
            const distFromOriginSq =
              _eclipticHit.x * _eclipticHit.x + _eclipticHit.z * _eclipticHit.z;
            if (distFromOriginSq >= 158 && distFromOriginSq <= 282) {
              cosmicEffects.setBeltDisturbance(_eclipticHit);
            } else {
              cosmicEffects.setBeltDisturbance(null);
            }
          } else {
            cosmicEffects.setBeltDisturbance(null);
          }
        }
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const planetHits = raycaster.intersectObjects(
        solarBuild.hitProxies,
        false
      );

      // Only catch an asteroid if pointer isn't clicking a planet/star
      if (planetHits.length === 0) {
        const astHit = cosmicEffects.findAsteroidNearRay(raycaster.ray, 0.78);
        if (astHit) {
          grabbedAsteroidId = astHit.instanceId;
          hoveredAsteroidId = null;
          controls.enabled = false;
          cameraFlightRef.current = false;

          cosmicEffects.catchAsteroid(astHit.instanceId, astHit.worldPos);
          grabPos.copy(astHit.worldPos);
          grabPrevPos.copy(astHit.worldPos);
          grabVel.set(0, 0, 0);
          lastGrabMoveTime = performance.now();

          onHoverRef.current(null);
          onAsteroidCatchRef.current?.();
          return;
        }
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (grabbedAsteroidId !== null) {
        const now = performance.now();
        controls.enabled = true;
        renderer.domElement.style.cursor = 'default';
        onHoverRef.current(null);

        // If user paused before releasing, decay throw velocity
        if (now - lastGrabMoveTime > 125) {
          grabVel.multiplyScalar(0.15);
        } else {
          grabVel.multiplyScalar(1.3);
        }

        if (grabVel.length() > 36) {
          grabVel.setLength(36);
        }

        // Subtle gravitational aim assist if flung toward a planet or star
        syncColliders();
        const aimTarget = findBestAimTarget(grabPos, grabVel);
        if (aimTarget && grabVel.length() > 2.2) {
          const speed = Math.max(grabVel.length(), 14);
          _toColVec.subVectors(aimTarget.pos, grabPos).normalize();
          _aimVec
            .copy(grabVel)
            .normalize()
            .lerp(_toColVec, 0.55)
            .normalize()
            .multiplyScalar(speed);
          grabVel.copy(_aimVec);
        }

        cosmicEffects.launchHeldAsteroid(grabbedAsteroidId, grabVel);
        grabbedAsteroidId = null;
        return;
      }

      renderer.domElement.style.cursor = activeHoverId ? 'pointer' : 'default';
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (dx * dx + dy * dy < 36) {
        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(solarBuild.hitProxies, false);
        if (hits.length > 0) {
          const satHit = hits.find((h) => h.object.userData.projectId);
          const primaryHit = satHit ?? hits[0];
          const hitId = primaryHit.object.userData.celestialId as CelestialId;
          const projId = primaryHit.object.userData.projectId as
            | ProjectItem['id']
            | undefined;
          onSelectRef.current(hitId, projId);
        }
      }
    };

    const handlePointerLeave = () => {
      if (grabbedAsteroidId !== null) {
        cosmicEffects.cancelHeldAsteroid(grabbedAsteroidId);
        grabbedAsteroidId = null;
        controls.enabled = true;
      }
      if (hoveredAsteroidId !== null) {
        hoveredAsteroidId = null;
        cosmicEffects.setHoveredAsteroid(null);
      }
      activeHoverId = null;
      activeHoverProjectId = undefined;
      activeHoverObj = null;
      renderer.domElement.style.cursor = 'default';
      cosmicEffects.setBeltDisturbance(null);
      onHoverRef.current(null);
    };

    renderer.domElement.style.cursor = 'default';
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('pointercancel', handlePointerLeave);

    // WebGL Context Loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      onContextRestored
    );

    // Resize listener
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (selectedIdRef.current && cameraFlightRef.current) {
        computeFocusGoal(selectedIdRef.current);
      }
    };
    window.addEventListener('resize', handleResize);

    // Animation Loop with Software-WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    let prevTime = performance.now();
    const startTime = prevTime;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const delta = Math.min((now - prevTime) / 1000, 0.08);
      const elapsed = (now - startTime) / 1000;
      prevTime = now;

      const currentSelected = selectedIdRef.current;
      const currentHovered = hoveredIdRef.current;
      const motionFactor = prefersReducedMotion ? 0.15 : 1;

      // Update starfield (with subtle warp boost during focus flight)
      const warpBoost = cameraFlightRef.current ? 3.5 : 1;
      solarBuild.starfield.rotation.y +=
        delta * 0.008 * warpBoost * motionFactor;

      // Update each celestial body + kinetic impact recoil spring
      solarBuild.rigs.forEach((rig) => {
        const isSel = currentSelected === rig.meta.id;
        const isHov = currentHovered === rig.meta.id;

        // Damped spring return for impact recoil & wobble
        const recoilStiff = 28;
        const recoilDamp = 6.2;
        rig.recoilVel.x +=
          (-recoilStiff * rig.recoilOffset.x - recoilDamp * rig.recoilVel.x) *
          delta;
        rig.recoilVel.y +=
          (-recoilStiff * rig.recoilOffset.y - recoilDamp * rig.recoilVel.y) *
          delta;
        rig.recoilVel.z +=
          (-recoilStiff * rig.recoilOffset.z - recoilDamp * rig.recoilVel.z) *
          delta;
        rig.recoilOffset.addScaledVector(rig.recoilVel, delta);

        const wobStiff = 34;
        const wobDamp = 5.4;
        rig.wobbleVel.x +=
          (-wobStiff * rig.wobbleRot.x - wobDamp * rig.wobbleVel.x) * delta;
        rig.wobbleVel.y +=
          (-wobStiff * rig.wobbleRot.y - wobDamp * rig.wobbleVel.y) * delta;
        rig.wobbleRot.x += rig.wobbleVel.x * delta;
        rig.wobbleRot.y += rig.wobbleVel.y * delta;

        // Axial spin & satellite motion
        rig.bodyGroup.rotation.y +=
          delta * (rig.meta.kind === 'star' ? 0.14 : 0.25) * motionFactor;
        rig.bodyGroup.rotation.x = rig.wobbleRot.x;
        rig.bodyGroup.rotation.z = rig.wobbleRot.y;

        if (rig.satelliteOrbit) {
          rig.satelliteOrbit.rotation.y += delta * 0.72 * motionFactor;
        }

        // Orbital progression (pauses when inspecting any body; slows gently on hover)
        if (
          rig.meta.orbitRadius > 0 &&
          isOrbitingRef.current &&
          !currentSelected
        ) {
          const hoverBrake = currentHovered ? 0.22 : 1;
          rig.angle +=
            delta *
            rig.meta.orbitSpeed *
            orbitSpeedRef.current *
            hoverBrake *
            motionFactor;
        }

        if (rig.meta.orbitRadius > 0) {
          rig.pivotGroup.position.set(
            Math.cos(rig.angle) * rig.meta.orbitRadius + rig.recoilOffset.x,
            Math.sin(rig.angle) *
              Math.sin(rig.meta.orbitInclination) *
              rig.meta.orbitRadius *
              0.25 +
              rig.recoilOffset.y,
            Math.sin(rig.angle) * rig.meta.orbitRadius + rig.recoilOffset.z
          );
        } else {
          rig.pivotGroup.position.copy(rig.recoilOffset);
        }

        // Smooth scale expansion on hover or click-focus
        const targetScale = isSel ? 1.28 : isHov ? 1.15 : 1.0;
        rig.currentScale = THREE.MathUtils.damp(
          rig.currentScale,
          targetScale,
          8,
          delta
        );
        rig.bodyGroup.scale.setScalar(rig.currentScale);

        if (rig.orbitMaterial) {
          const targetOpacity = isSel ? 0.72 : isHov ? 0.55 : 0.22;
          rig.orbitMaterial.opacity = THREE.MathUtils.damp(
            rig.orbitMaterial.opacity,
            targetOpacity,
            9,
            delta
          );
        }
        if (rig.haloMesh) {
          const mat = rig.haloMesh.material as THREE.MeshBasicMaterial;
          const targetHalo = isSel ? 0.34 : isHov ? 0.3 : 0.18;
          mat.opacity = THREE.MathUtils.damp(mat.opacity, targetHalo, 9, delta);
        }
      });

      // Sync colliders and update cosmic effects + projectile impacts
      syncColliders();
      cosmicEffects.update(
        delta,
        elapsed,
        motionFactor,
        colliders,
        handleAsteroidImpact
      );

      // Keep hovered planet label anchored cleanly as scene moves
      if (activeHoverId && grabbedAsteroidId === null) {
        const rect = renderer.domElement.getBoundingClientRect();
        if (activeHoverProjectId && activeHoverObj) {
          activeHoverObj.getWorldPosition(_satWorldPos);
          _projVec.copy(_satWorldPos);
          _projVec.y += 0.55;
          _projVec.project(camera);
          if (_projVec.z < 1) {
            onHoverRef.current({
              id: activeHoverId,
              projectId: activeHoverProjectId,
              x: ((_projVec.x + 1) * 0.5) * rect.width,
              y: ((-_projVec.y + 1) * 0.5) * rect.height,
            });
          }
        } else {
          const hovRig = solarBuild.rigs.get(activeHoverId);
          if (hovRig) {
            _projVec.copy(hovRig.pivotGroup.position);
            _projVec.y += hovRig.meta.bodyRadius * hovRig.currentScale + 0.45;
            _projVec.project(camera);
            if (_projVec.z < 1) {
              onHoverRef.current({
                id: activeHoverId,
                x: ((_projVec.x + 1) * 0.5) * rect.width,
                y: ((-_projVec.y + 1) * 0.5) * rect.height,
              });
            }
          }
        }
      }

      // Smooth damped camera flight toward focus goal
      if (cameraFlightRef.current) {
        const lambda = 5.5;
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          desiredCamPosRef.current.x,
          lambda,
          delta
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          desiredCamPosRef.current.y,
          lambda,
          delta
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          desiredCamPosRef.current.z,
          lambda,
          delta
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          desiredTargetRef.current.x,
          lambda,
          delta
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          desiredTargetRef.current.y,
          lambda,
          delta
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          desiredTargetRef.current.z,
          lambda,
          delta
        );

        const posDist = camera.position.distanceTo(desiredCamPosRef.current);
        const tgtDist = controls.target.distanceTo(desiredTargetRef.current);
        if (posDist < 0.03 && tgtDist < 0.03) {
          cameraFlightRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlsStart);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener(
        'pointerleave',
        handlePointerLeave
      );
      renderer.domElement.removeEventListener(
        'pointercancel',
        handlePointerLeave
      );
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        onContextRestored
      );

      controls.dispose();
      solarBuild.disposables.forEach((d) => d.dispose());
      cosmicEffects.disposables.forEach((d) => d.dispose());
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-surface p-6">
        <div className="max-w-md rounded-lg border border-outline bg-surface-container p-6 text-center flex flex-col gap-3">
          <h2 className="font-headline text-headline-sm text-on-surface">
            3D Observatory View Unavailable
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            WebGL rendering is disabled in this browser context. Use the
            navigation bar above or bottom control dock to explore all projects,
            skills, experience, and contact details.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      aria-label="Interactive 3D solar system portfolio canvas"
      className="absolute inset-0 w-full h-full overflow-hidden select-none"
    />
  );
}
