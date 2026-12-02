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
import { buildCosmicEffects } from '../three/cosmicEffects';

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

  const cameraFlightRef = useRef<boolean>(false);
  const desiredCamPosRef = useRef<THREE.Vector3>(OVERVIEW_CAM_POS.clone());
  const desiredTargetRef = useRef<THREE.Vector3>(OVERVIEW_TARGET.clone());
  const computeFocusGoalRef = useRef<((id: CelestialId | null) => void) | null>(null);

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
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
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

    // Build Solar System & Cosmic Effects (asteroid belt, shooting stars, comet, nebula)
    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    const solarBuild = buildSolarSystem(CELESTIAL_BODIES, maxAniso);
    scene.add(solarBuild.root);

    const cosmicEffects = buildCosmicEffects();
    scene.add(cosmicEffects.group);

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
        // Approach from sunlit side slightly elevated
        _tmpVecA.copy(worldPos).normalize();
        if (_tmpVecA.lengthSq() < 0.001) _tmpVecA.set(0, 0, 1);
        // Rotate direction slightly around Y so star illuminates planet at an attractive 3/4 phase
        const cosA = Math.cos(0.55);
        const sinA = Math.sin(0.55);
        const rx = _tmpVecA.x * cosA - _tmpVecA.z * sinA;
        const rz = _tmpVecA.x * sinA + _tmpVecA.z * cosA;
        _tmpVecA.set(rx, 0.42, rz).normalize();
      }

      desiredCamPosRef.current
        .copy(worldPos)
        .addScaledVector(_tmpVecA, dist);

      // Offset controls target slightly right on desktop so the zoomed star sits on the left beside the expanded panel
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

    // Raycasting for Hover & Click (Layer 1 only)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;
    let activeHoverId: CelestialId | null = null;
    let activeHoverProjectId: ProjectItem['id'] | undefined;
    let activeHoverObj: THREE.Object3D | null = null;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 28) return;
      lastHoverCheck = now;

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
          renderer.domElement.style.cursor = 'grab';
          onHoverRef.current(null);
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
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
      if (!activeHoverId) {
        renderer.domElement.style.cursor = 'grabbing';
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      renderer.domElement.style.cursor = activeHoverId ? 'pointer' : 'grab';
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      // Only trigger click selection if pointer didn't drag the orbit camera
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
      activeHoverId = null;
      activeHoverProjectId = undefined;
      activeHoverObj = null;
      renderer.domElement.style.cursor = 'default';
      cosmicEffects.setBeltDisturbance(null);
      onHoverRef.current(null);
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);

    // WebGL Context Loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglUnavailable(true);
    };
    const onContextRestored = () => {
      setWebglUnavailable(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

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

      // Update starfield (with subtle warp boost during focus flight) & cosmic effects
      const warpBoost = cameraFlightRef.current ? 3.5 : 1;
      solarBuild.starfield.rotation.y += delta * 0.008 * warpBoost * motionFactor;
      cosmicEffects.update(delta, elapsed, motionFactor);

      // Update each celestial body
      solarBuild.rigs.forEach((rig) => {
        const isSel = currentSelected === rig.meta.id;
        const isHov = currentHovered === rig.meta.id;

        // Axial spin & satellite motion
        rig.bodyGroup.rotation.y += delta * (rig.meta.kind === 'star' ? 0.14 : 0.25) * motionFactor;
        if (rig.satelliteOrbit) {
          rig.satelliteOrbit.rotation.y += delta * 0.72 * motionFactor;
        }

        // Orbital progression (pauses when inspecting any body so focus stays locked; slows gently on hover)
        if (rig.meta.orbitRadius > 0 && isOrbitingRef.current && !currentSelected) {
          const hoverBrake = currentHovered ? 0.22 : 1;
          rig.angle +=
            delta *
            rig.meta.orbitSpeed *
            orbitSpeedRef.current *
            hoverBrake *
            motionFactor;
          rig.pivotGroup.position.set(
            Math.cos(rig.angle) * rig.meta.orbitRadius,
            Math.sin(rig.angle) *
              Math.sin(rig.meta.orbitInclination) *
              rig.meta.orbitRadius *
              0.25,
            Math.sin(rig.angle) * rig.meta.orbitRadius
          );
        }

        // Smooth scale expansion on hover or click-focus ("star expands")
        const targetScale = isSel ? 1.28 : isHov ? 1.15 : 1.0;
        rig.currentScale = THREE.MathUtils.damp(
          rig.currentScale,
          targetScale,
          8,
          delta
        );
        rig.bodyGroup.scale.setScalar(rig.currentScale);

        // Brighten orbit line & halo on hover/select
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

      // Keep hovered label anchored cleanly as scene moves
      if (activeHoverId) {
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
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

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
