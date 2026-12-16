"use client";

/**
 * Photorealistic 3D render — parameterized.
 *
 * Default (no `boxes` prop): the reference build, exactly like before.
 * With `boxes`: the scene is re-built from the supplied schematic layout
 * (Assembly Studio) without remounting the renderer.
 *
 * Honesty contract (standing rules): this is a SIMULATED 3D visualization.
 * The geometry is illustrative/schematic; Materials, lighting and shadows
 * are illustrative. It is NOT a CAD kernel, NOT a physics engine, NOT
 * measured geometry. No sensor data.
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
  const prefix = id.split("-")[0];
  const base = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0.35,
  });
  switch (prefix) {
    case "chassis":
      base.roughness = 0.32;
      base.metalness = 0.72;
      break;
    case "battery":
    case "power":
      base.roughness = 0.48;
      base.metalness = 0.18;
      break;
    case "esp32":
    case "board":
      base.roughness = 0.42;
      base.metalness = 0.28;
      break;
    case "motors":
    case "motor":
      base.roughness = 0.38;
      base.metalness = 0.62;
      break;
    case "wheel":
    case "mobility":
      base.roughness = 0.92;
      base.metalness = 0.02;
      break;
    case "camera":
      base.roughness = 0.16;
      base.metalness = 0.55;
      break;
    case "driver":
      base.roughness = 0.4;
      base.metalness = 0.55;
      break;
    case "sensor":
      base.roughness = 0.2;
      base.metalness = 0.6;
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

function disposeBoxMesh(mesh: THREE.Mesh) {
  mesh.geometry.dispose();
  const m = mesh.material as THREE.Material | THREE.Material[];
  if (Array.isArray(m)) m.forEach((x) => x.dispose());
  else m?.dispose();
}

interface SceneCtx {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  boxesGroup: THREE.Group;
  cleanup: () => void;
}

/** Builds and starts the scene. On any failure returns null (whole scene disposed). */
function buildScene(container: HTMLDivElement, autoRotate: boolean): (SceneCtx & { rebuildBoxes: (boxes: Box[]) => void }) | null {
  let disposed = false;
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let controls: OrbitControls | null = null;
  let observer: ResizeObserver | null = null;
  let raf = 0;
  const boxesGroup = new THREE.Group();

  const cleanup = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(raf);
    observer?.disconnect();
    controls?.dispose();
    boxesGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) disposeBoxMesh(o);
    });
    scene?.traverse((o) => {
      if (o instanceof THREE.Mesh && o.parent !== boxesGroup) {
        // dispose non-box meshes (ground, shadow) — boxes already handled above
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

  scene.add(boxesGroup);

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
  controls.maxPolarAngle = 1.48;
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

  const rebuildBoxes = (boxes: Box[]) => {
    if (disposed) return;
    // dispose + remove previous boxes
    for (const child of [...boxesGroup.children]) {
      boxesGroup.remove(child);
      if (child instanceof THREE.Mesh) disposeBoxMesh(child);
    }
    for (const box of boxes) {
      boxesGroup.add(createBoxMesh(box));
    }
  };

  return { renderer, scene, camera, controls, boxesGroup, rebuildBoxes, cleanup };
}

export default function PhotoSimView({
  boxes = REFERENCE_ASSEMBLY_3D.boxes,
  ariaLabel,
  autoRotate = true,
  onWebGLFailure,
}: {
  boxes?: Box[];
  ariaLabel?: string;
  autoRotate?: boolean;
  onWebGLFailure?: () => void;
}) {
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [autoRotateEnabled, setAutoRotateEnabled] = useState(autoRotate);
  const [failed, setFailed] = useState(false);
  const autoRef = useRef(autoRotateEnabled);
  autoRef.current = autoRotateEnabled;
  const ctxRef = useRef<(SceneCtx & { rebuildBoxes: (boxes: Box[]) => void }) | null>(null);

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

  useEffect(() => {
    const ctx = ctxRef.current;
    if (ctx) ctx.rebuildBoxes(boxes);
  }, [boxes]);

  useEffect(() => {
    const ctx = ctxRef.current;
    if (ctx) ctx.controls.autoRotate = autoRotateEnabled;
  }, [autoRotateEnabled]);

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
        aria-label={ariaLabel ?? t("sim3d.render")}
      />
      <div className="photo-sim-controls">
        {PRESET_VIEWS.map((p, i) => (
          <button key={p.key} type="button" onClick={() => preset(i)}>
            {t(`sim3d.preset.${p.key}`)}
          </button>
        ))}
        <button type="button" aria-pressed={autoRotateEnabled} onClick={() => setAutoRotateEnabled((v) => !v)}>
          {autoRotateEnabled ? t("sim3d.stop") : t("sim3d.autoRotate")}
        </button>
        <button type="button" onClick={reset} aria-label={t("sim3d.reset")}>
          {t("sim3d.reset")}
        </button>
      </div>
    </div>
  );
}
