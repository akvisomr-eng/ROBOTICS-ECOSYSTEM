"use client";

/**
 * Photorealistic 3D render of the reference build.
 *
 * Honesty contract (standing rules): this is a SIMULATED 3D visualization.
 * The geometry and layout come from the reference build's wireframe spec
 * (packages/lab-sim); materials, lighting and shadows are illustrative.
 * It is NOT a CAD kernel, NOT a physics engine, NOT measured geometry.
 * No sensor data — every value stays in synthetic, seeded-sim territory.
 *
 * Rendering stack: Three.js (open source, MIT). Client-only, no SSR, no
 * network assets (the environment map is generated procedurally).
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { REFERENCE_ASSEMBLY_3D, type Box } from "@robotics/lab-sim";
import { useI18n } from "@robotics/i18n/client";

const PRESET_VIEWS = [
  { key: "persp", pos: [4.9, 3.4, 5.9] as const },
  { key: "front", pos: [0, 1.4, 7.0] as const },
  { key: "side", pos: [7.0, 1.4, 0] as const },
  { key: "top", pos: [0.02, 8.2, 0.02] as const },
] as const;

const DEFAULT_POS = { x: 4.9, y: 3.4, z: 5.9 } as const;

function materialFor(id: string, color: string): THREE.MeshStandardMaterial {
  const base = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.35,
  });
  switch (id) {
    case "chassis":
      base.roughness = 0.32;
      base.metalness = 0.72;
      break;
    case "battery":
      base.roughness = 0.48;
      base.metalness = 0.18;
      break;
    case "esp32":
      base.roughness = 0.42;
      base.metalness = 0.28;
      break;
    case "motors":
      base.roughness = 0.38;
      base.metalness = 0.62;
      break;
    case "wheel-left":
    case "wheel-right":
      base.roughness = 0.92;
      base.metalness = 0.02;
      break;
    case "camera":
      base.roughness = 0.16;
      base.metalness = 0.55;
      break;
    default:
      break;
  }
  return base;
}

function createBoxMesh(box: Box): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new RoundedBoxGeometry(box.size.x, box.size.y, box.size.z, 3, 0.09),
    materialFor(box.id, box.color),
  );
  mesh.position.set(box.center.x, box.center.y, box.center.z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

interface SceneCtx {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  cleanup: () => void;
}

/** Builds and starts the scene. On any failure returns null (whole scene disposed). */
function buildScene(container: HTMLDivElement, autoRotate: boolean): SceneCtx | null {
  let disposed = false;
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let controls: OrbitControls | null = null;
  let observer: ResizeObserver | null = null;
  let raf = 0;

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    observer?.disconnect();
    controls?.dispose();
    scene?.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        const m = o.material as THREE.Material | THREE.Material[];
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m?.dispose();
      }
    });
    scene?.environment?.dispose();
    renderer?.dispose();
    if (renderer?.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  };

  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    cleanup();
    return null;
  }

  renderer.setClearColor(0x0b1424, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.width = "100%";
  renderer.domElement.style.height = "100%";
  renderer.domElement.style.display = "block";
  renderer.domElement.setAttribute("aria-hidden", "true");
  container.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1424);
  scene.fog = new THREE.Fog(0x0b1424, 16, 42);

  // environment reflections are optional — never fatal
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  } catch {
    // keep the scene usable without env map
  }

  const key = new THREE.DirectionalLight(0xfff4e0, 2.6);
  key.position.set(6.5, 9.5, 7.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -9;
  key.shadow.camera.right = 9;
  key.shadow.camera.top = 9;
  key.shadow.camera.bottom = -9;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xbfe3ff, 1.05);
  rim.position.set(-7, 4.5, -6);
  scene.add(rim);

  const hemi = new THREE.HemisphereLight(0xd6ecff, 0x16233a, 0.55);
  scene.add(hemi);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(16, 64),
    new THREE.MeshStandardMaterial({ color: 0x0e1726, roughness: 0.92, metalness: 0.08 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.42;
  ground.receiveShadow = true;
  scene.add(ground);

  const contactShadow = new THREE.Mesh(
    new THREE.CircleGeometry(3.6, 48),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32 }),
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = -1.4;
  scene.add(contactShadow);

  for (const box of REFERENCE_ASSEMBLY_3D.boxes) {
    scene.add(createBoxMesh(box));
  }

  try {
    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    camera.position.set(DEFAULT_POS.x, DEFAULT_POS.y, DEFAULT_POS.z);
    controls = new OrbitControls(camera, renderer.domElement);
  } catch {
    cleanup();
    return null;
  }
  controls.target.set(0, -0.1, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 4.2;
  controls.maxDistance = 24;
  controls.maxPolarAngle = 1.48; // never under the floor
  controls.autoRotate = autoRotate;
  controls.autoRotateSpeed = 1.35;

  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (w === 0 || h === 0 || !camera || !renderer) return;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  };
  resize();
  try {
    observer = new ResizeObserver(resize);
    observer.observe(container);
  } catch {
    observer = null;
  }

  const animate = () => {
    if (disposed) return;
    raf = requestAnimationFrame(animate);
    controls?.update();
    if (renderer && scene && camera) renderer.render(scene, camera);
  };
  animate();

  return { renderer, scene, camera, controls, cleanup };
}

export default function PhotoSimView({
  onWebGLFailure,
}: {
  onWebGLFailure?: () => void;
}) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [failed, setFailed] = useState(false);
  const autoRef = useRef(autoRotate);
  autoRef.current = autoRotate;
  const ctxRef = useRef<SceneCtx | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ctx = buildScene(container, autoRef.current);
    if (!ctx) {
      setFailed(true);
      onWebGLFailure?.();
      return;
    }
    ctxRef.current = ctx;
    return () => ctx.cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // keep autoRotate in sync (no remount)
  useEffect(() => {
    const ctx = ctxRef.current;
    if (ctx) ctx.controls.autoRotate = autoRotate;
  }, [autoRotate]);

  if (failed) return null;

  const preset = (i: number) => {
    const c = ctxRef.current;
    if (!c) return;
    const p = PRESET_VIEWS[i];
    c.camera.position.set(p.pos[0], p.pos[1], p.pos[2]);
    c.controls.target.set(0, -0.1, 0);
    c.controls.update();
  };

  const reset = () => {
    const c = ctxRef.current;
    if (!c) return;
    c.camera.position.set(DEFAULT_POS.x, DEFAULT_POS.y, DEFAULT_POS.z);
    c.controls.target.set(0, -0.1, 0);
    c.controls.update();
  };

  return (
    <div className="photo-sim">
      <div
        ref={containerRef}
        className="photo-sim-canvas"
        role="img"
        aria-label={t("sim3d.render")}
      />
      <div className="photo-sim-controls">
        {PRESET_VIEWS.map((p, i) => (
          <button key={p.key} type="button" onClick={() => preset(i)}>
            {t(`sim3d.preset.${p.key}`)}
          </button>
        ))}
        <button type="button" aria-pressed={autoRotate} onClick={() => setAutoRotate((v) => !v)}>
          {autoRotate ? t("sim3d.stop") : t("sim3d.autoRotate")}
        </button>
        <button type="button" onClick={reset} aria-label={t("sim3d.reset")}>
          {t("sim3d.reset")}
        </button>
      </div>
    </div>
  );
}
