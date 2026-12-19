import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  Box,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Grid3X3,
  Heart,
  Layers,
  Loader2,
  MessageCircle,
  RotateCcw,
  RotateCw,
  Sun,
  Moon,
  Sparkles,
  X,
} from "lucide-react";
import { buildWhatsAppUrl, formatBytes, type PortfolioItem } from "@/lib/portfolio/catalog";
import { useLang } from "@/lib/i18n";

type StudioLighting = "daylight" | "warm" | "dark";
type CameraPreset = "iso" | "front" | "side" | "top";

interface Model3DViewerProps {
  item: PortfolioItem;
  isShortlisted: boolean;
  onToggleShortlist: (id: string) => void;
  onClose?: () => void;
  embedded?: boolean;
}

interface ModelMetrics {
  meshes: number;
  triangles: number;
  materials: number;
}

const LIGHTING_CONFIG: Record<
  StudioLighting,
  {
    bg: number;
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    keyColor: number;
    keyIntensity: number;
    rimColor: number;
    rimIntensity: number;
    gridMain: number;
    gridSub: number;
    exposure: number;
  }
> = {
  daylight: {
    bg: 0xf4f3ef,
    hemiSky: 0xffffff,
    hemiGround: 0xd9d4c8,
    hemiIntensity: 1.05,
    keyColor: 0xfff8ee,
    keyIntensity: 1.75,
    rimColor: 0xdbeafe,
    rimIntensity: 0.55,
    gridMain: 0xd4d0c7,
    gridSub: 0xe6e3dc,
    exposure: 1.05,
  },
  warm: {
    bg: 0xebe5da,
    hemiSky: 0xfff3df,
    hemiGround: 0xc2b39c,
    hemiIntensity: 0.95,
    keyColor: 0xffd7a8,
    keyIntensity: 2.0,
    rimColor: 0xffe4c4,
    rimIntensity: 0.6,
    gridMain: 0xc7bba8,
    gridSub: 0xdcd4c6,
    exposure: 1.08,
  },
  dark: {
    bg: 0x111318,
    hemiSky: 0x94a3b8,
    hemiGround: 0x1e222b,
    hemiIntensity: 0.65,
    keyColor: 0xfff3e0,
    keyIntensity: 2.1,
    rimColor: 0xf27d16,
    rimIntensity: 0.95,
    gridMain: 0x2a2f3b,
    gridSub: 0x1d212b,
    exposure: 1.12,
  },
};

const CAMERA_VIEWS: Record<
  CameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  iso: { pos: [3.2, 2.2, 3.6], target: [0, 0.9, 0] },
  front: { pos: [0, 1.15, 4.4], target: [0, 0.9, 0] },
  side: { pos: [4.4, 1.15, 0], target: [0, 0.9, 0] },
  top: { pos: [0.01, 4.9, 0.01], target: [0, 0.4, 0] },
};

function disposeObject3D(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        for (const value of Object.values(mat)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export function Model3DViewer({
  item,
  isShortlisted,
  onToggleShortlist,
  onClose,
  embedded = false,
}: Model3DViewerProps) {
  const { lang } = useLang();
  const isArabic = lang === "ar";

  const mountRef = useRef<HTMLDivElement>(null);
  const controlsApiRef = useRef<{
    setCamera: (preset: CameraPreset) => void;
    setWireframe: (enabled: boolean) => void;
    setAutoRotate: (enabled: boolean) => void;
    setLighting: (preset: StudioLighting) => void;
    reset: () => void;
  } | null>(null);

  const [loading, setLoading] = useState(item.isGlb);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<ModelMetrics | null>(null);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [lighting, setLighting] = useState<StudioLighting>("dark");
  const [activePreset, setActivePreset] = useState<CameraPreset>("iso");
  const [hudCollapsed, setHudCollapsed] = useState(false);

  // Keyboard shortcut 'H' to toggle HUD collapse and 'Escape' to close modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && onClose) {
        e.preventDefault();
        onClose();
      } else if (
        (e.key === "h" || e.key === "H") &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        setHudCollapsed((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (!item.isGlb) {
      setLoading(false);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    let renderScheduled = false;
    let continuousLoop = false;

    setLoading(true);
    setProgress(5);
    setError(null);
    setMetrics(null);
    setWireframe(false);
    setActivePreset("iso");

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setLoading(false);
      setError(
        isArabic
          ? "المتصفح لا يدعم WebGL لعرض المجسمات ثلاثية الأبعاد."
          : "WebGL is unavailable in this browser to render 3D models.",
      );
      return;
    }

    const gl = renderer.getContext();
    const glRenderer = String(gl.getParameter(gl.RENDERER) ?? "");
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(glRenderer);

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = LIGHTING_CONFIG.dark.exposure;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) {
        setLoading(false);
        setError(
          isArabic
            ? "توقف سياق الرسوميات مؤقتًا. أعد فتح النموذج للمتابعة."
            : "3D graphics context was interrupted. Reopen this model to continue.",
        );
      }
    };
    const handleContextRestored = () => {
      if (!disposed) {
        setError(null);
        requestRender();
      }
    };
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost);
    renderer.domElement.addEventListener("webglcontextrestored", handleContextRestored);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(LIGHTING_CONFIG.dark.bg);

    // PBR Environment reflections via RoomEnvironment
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.05, 120);
    camera.position.set(...CAMERA_VIEWS.iso.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.minDistance = 0.8;
    controls.maxDistance = 14;
    controls.target.set(...CAMERA_VIEWS.iso.target);
    controls.autoRotate = false;
    controls.autoRotateSpeed = 1.4;
    controls.update();

    // Studio 3-point lighting
    const hemiLight = new THREE.HemisphereLight(
      LIGHTING_CONFIG.dark.hemiSky,
      LIGHTING_CONFIG.dark.hemiGround,
      LIGHTING_CONFIG.dark.hemiIntensity,
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.dark.keyColor,
      LIGHTING_CONFIG.dark.keyIntensity,
    );
    keyLight.position.set(4.5, 7.5, 5.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 22;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 4;
      keyLight.shadow.camera.bottom = -4;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      LIGHTING_CONFIG.dark.rimColor,
      LIGHTING_CONFIG.dark.rimIntensity,
    );
    rimLight.position.set(-5, 4, -4.5);
    scene.add(rimLight);

    // Subtle grounded architectural studio floor & shadow catcher
    const shadowPlaneGeo = new THREE.CircleGeometry(4.5, 48);
    const shadowPlaneMat = new THREE.ShadowMaterial({ opacity: 0.24 });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.001;
    shadowPlane.receiveShadow = !isSoftwareGl;
    scene.add(shadowPlane);

    let floorGrid = new THREE.GridHelper(
      7,
      18,
      LIGHTING_CONFIG.dark.gridMain,
      LIGHTING_CONFIG.dark.gridSub,
    );
    floorGrid.position.y = 0;
    scene.add(floorGrid);

    // Render scheduling — coalesced on-demand rendering + software GL fence sync
    const afterDraw = () => {
      if (isSoftwareGl) gl.finish();
    };

    const drawFrame = () => {
      renderScheduled = false;
      if (disposed) return;
      controls.update();
      renderer.render(scene, camera);
      afterDraw();
      if (continuousLoop && !disposed) {
        renderScheduled = true;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const requestRender = () => {
      if (disposed || renderScheduled) return;
      renderScheduled = true;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const onControlsChange = () => requestRender();
    controls.addEventListener("change", onControlsChange);

    // Apply initial lighting cleanly
    const applyLighting = (preset: StudioLighting) => {
      const cfg = LIGHTING_CONFIG[preset];
      scene.background = new THREE.Color(cfg.bg);
      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      keyLight.color.setHex(cfg.keyColor);
      keyLight.intensity = cfg.keyIntensity;
      rimLight.color.setHex(cfg.rimColor);
      rimLight.intensity = cfg.rimIntensity;
      renderer.toneMappingExposure = cfg.exposure;

      scene.remove(floorGrid);
      floorGrid.geometry.dispose();
      const oldMats = Array.isArray(floorGrid.material) ? floorGrid.material : [floorGrid.material];
      oldMats.forEach((m) => m.dispose());

      floorGrid = new THREE.GridHelper(7, 18, cfg.gridMain, cfg.gridSub);
      floorGrid.position.y = 0;
      scene.add(floorGrid);
      requestRender();
    };

    let loadedRoot: THREE.Object3D | null = null;
    let modelCenterY = 0.9;

    const applyCameraPreset = (preset: CameraPreset) => {
      const view = CAMERA_VIEWS[preset];
      camera.position.set(view.pos[0], view.pos[1] - 0.9 + modelCenterY, view.pos[2]);
      controls.target.set(view.target[0], modelCenterY, view.target[2]);
      controls.update();
      requestRender();
    };

    const applyWireframe = (enabled: boolean) => {
      if (!loadedRoot) return;
      loadedRoot.traverse((obj) => {
        if (obj instanceof THREE.Mesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if ("wireframe" in mat) {
              (mat as THREE.MeshStandardMaterial).wireframe = enabled;
            }
          }
        }
      });
      requestRender();
    };

    const applyAutoRotate = (enabled: boolean) => {
      const effective = enabled && !isSoftwareGl;
      controls.autoRotate = effective;
      continuousLoop = effective;
      if (effective) {
        requestRender();
      }
    };

    controlsApiRef.current = {
      setCamera: (preset) => {
        setActivePreset(preset);
        applyCameraPreset(preset);
      },
      setWireframe: (enabled) => {
        setWireframe(enabled);
        applyWireframe(enabled);
      },
      setAutoRotate: (enabled) => {
        setAutoRotate(enabled);
        applyAutoRotate(enabled);
      },
      setLighting: (preset) => {
        setLighting(preset);
        applyLighting(preset);
      },
      reset: () => {
        setActivePreset("iso");
        setWireframe(false);
        applyWireframe(false);
        applyCameraPreset("iso");
      },
    };

    // ResizeObserver for crisp viewport adaptation
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || disposed) return;
      const w = Math.max(Math.floor(entry.contentRect.width), 200);
      const h = Math.max(Math.floor(entry.contentRect.height), 200);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    resizeObserver.observe(container);

    // Load GLB from Cloudinary
    THREE.Cache.enabled = true;
    const loader = new GLTFLoader();
    loader.setCrossOrigin("anonymous");

    loader.load(
      item.url,
      (gltf) => {
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        const root = gltf.scene;
        let meshCount = 0;
        let triangleCount = 0;
        const materialSet = new Set<THREE.Material>();

        root.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            meshCount += 1;
            child.castShadow = !isSoftwareGl;
            child.receiveShadow = !isSoftwareGl;
            if (child.geometry) {
              const indexAttr = child.geometry.getIndex();
              const posAttr = child.geometry.getAttribute("position");
              if (indexAttr) {
                triangleCount += Math.floor(indexAttr.count / 3);
              } else if (posAttr) {
                triangleCount += Math.floor(posAttr.count / 3);
              }
            }
            if (child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              for (const mat of mats) {
                materialSet.add(mat);
                if (mat instanceof THREE.MeshStandardMaterial) {
                  mat.envMapIntensity = 0.9;
                }
              }
            }
          }
        });

        // Normalize bounding box to fit studio stage cleanly and rest on y=0
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const targetExtent = 2.6;
        const scale = targetExtent / maxDim;

        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        modelCenterY = Math.max((size.y * scale) / 2, 0.35);

        loadedRoot = root;
        scene.add(root);

        applyCameraPreset("iso");
        setMetrics({
          meshes: meshCount,
          triangles: triangleCount,
          materials: materialSet.size,
        });
        setProgress(100);
        setLoading(false);
        requestRender();
      },
      (event) => {
        if (disposed) return;
        if (event.lengthComputable && event.total > 0) {
          setProgress(Math.min(98, Math.round((event.loaded / event.total) * 100)));
        }
      },
      () => {
        if (disposed) return;
        setLoading(false);
        setError(
          isArabic
            ? "تعذر تحميل ملف المجسم ثلاثي الأبعاد حاليًا. يمكنك تحميل الملف مباشرة أو المحاولة مجددًا."
            : "Could not load this 3D model right now. You can download the raw file directly.",
        );
      },
    );

    requestRender();

    return () => {
      disposed = true;
      continuousLoop = false;
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.removeEventListener("change", onControlsChange);
      controls.dispose();
      controlsApiRef.current = null;

      if (loadedRoot) {
        scene.remove(loadedRoot);
        disposeObject3D(loadedRoot);
      }
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      floorGrid.geometry.dispose();
      const gridMats = Array.isArray(floorGrid.material)
        ? floorGrid.material
        : [floorGrid.material];
      gridMats.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", handleContextRestored);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [item.url, item.isGlb, isArabic]);

  // Graceful architectural spec card for non-GLB 3D formats (e.g. .3ds)
  if (!item.isGlb) {
    return (
      <div className="relative flex h-full min-h-[420px] flex-col items-center justify-center bg-[#111318] p-8 text-center text-white">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isArabic ? "إغلاق" : "Close"}
            className="absolute end-4 top-4 grid size-10 place-items-center rounded-lg border border-white/15 bg-[#1a1d26] text-white hover:border-[#F27D16] hover:text-[#F27D16]"
          >
            <X className="size-5" />
          </button>
        )}
        <div className="grid size-20 place-items-center rounded-2xl border border-[#F27D16]/40 bg-[#F27D16]/10 text-[#F27D16]">
          <Box className="size-10" />
        </div>
        <p className="mt-5 font-mono text-xs uppercase tracking-widest text-[#F27D16]">
          CAD · {item.ext.toUpperCase()}
        </p>
        <h3 className="mt-2 font-display text-2xl font-bold text-white">{item.code}</h3>
        <p className="mt-2 max-w-md text-sm leading-6 text-white/75">
          {isArabic
            ? "هذا النموذج بصيغة Autodesk 3DS المخصصة لبرامج الهندسة (3ds Max / AutoCAD). يمكنك تحميل الملف مباشرة أو طلب نسخة مهيأة لمشروعك."
            : "This asset is in Autodesk 3DS engineering format (3ds Max / AutoCAD). Download the source file or request an adapted CAD version."}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <a
            href={item.url}
            download={item.filename}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#F27D16] px-5 text-sm font-bold text-[#111318] hover:bg-[#ff8e2b]"
          >
            <Download className="size-4" />
            <span>{isArabic ? "تحميل ملف 3DS" : "Download 3DS File"}</span>
          </a>
          <a
            href={buildWhatsAppUrl([item], isArabic)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/20 bg-[#1a1d26] px-5 text-sm font-semibold text-white hover:border-[#F27D16]"
          >
            <MessageCircle className="size-4 text-[#F27D16]" />
            <span>{isArabic ? "استفسر عبر واتساب" : "Inquire via WhatsApp"}</span>
          </a>
        </div>
      </div>
    );
  }

  const isLightStage = lighting !== "dark";

  return (
    <div
      className={`relative w-full overflow-hidden select-none ${
        embedded ? "h-[460px] rounded-2xl border border-border" : "h-full min-h-[520px]"
      } ${isLightStage ? "bg-[#f4f3ef]" : "bg-[#111318]"}`}
    >
      {/* Dedicated isolated WebGL canvas container — zero React children inside */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Header Bar (opaque surface, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex items-start justify-between gap-3">
        <div
          className={`pointer-events-auto rounded-xl border px-3.5 py-2.5 shadow-sm ${
            isLightStage
              ? "border-black/10 bg-white text-[#111318]"
              : "border-white/15 bg-[#151820] text-white"
          }`}
        >
          <div className="flex items-center gap-2">
            <Box className="size-4 text-[#F27D16]" aria-hidden="true" />
            <span className="font-mono text-sm font-bold tracking-tight" dir="ltr">
              {item.code}
            </span>
            <span className="text-xs opacity-50">·</span>
            <span className="text-xs opacity-75" dir="ltr">
              {item.folder} · {formatBytes(item.bytes)}
            </span>
          </div>
          {metrics && (
            <div className="mt-1 flex items-center gap-2 font-mono text-[11px] tabular-nums opacity-65">
              <span>
                {metrics.meshes} {isArabic ? "قطعة" : "meshes"}
              </span>
              <span>·</span>
              <span>
                {metrics.triangles.toLocaleString()} {isArabic ? "مثلث" : "tris"}
              </span>
              <span>·</span>
              <span>
                {metrics.materials} {isArabic ? "خامة" : "mats"}
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleShortlist(item.id)}
            aria-label={isArabic ? "إضافة لقائمة اختياراتي" : "Toggle shortlist"}
            className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors ${
              isShortlisted
                ? "border-[#F27D16] bg-[#F27D16] text-[#111318]"
                : isLightStage
                  ? "border-black/10 bg-white text-[#111318] hover:border-[#F27D16]"
                  : "border-white/15 bg-[#151820] text-white hover:border-[#F27D16]"
            }`}
          >
            <Heart className={`size-4 ${isShortlisted ? "fill-current" : ""}`} />
            <span className="hidden sm:inline">
              {isShortlisted ? (isArabic ? "في اختياراتي" : "Saved") : isArabic ? "حفظ" : "Save"}
            </span>
          </button>

          <a
            href={buildWhatsAppUrl([item], isArabic)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#F27D16] px-3.5 text-xs font-bold text-[#111318] transition-colors hover:bg-[#ff8e2b] whitespace-nowrap"
          >
            <MessageCircle className="size-4" />
            <span className="hidden sm:inline">{isArabic ? "اطلب هذا النموذج" : "Inquire"}</span>
          </a>

          <a
            href={item.url}
            download={item.filename}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={isArabic ? "تحميل ملف GLB" : "Download GLB"}
            className={`grid size-10 place-items-center rounded-lg border transition-colors ${
              isLightStage
                ? "border-black/10 bg-white text-[#111318] hover:border-[#F27D16]"
                : "border-white/15 bg-[#151820] text-white hover:border-[#F27D16]"
            }`}
          >
            <Download className="size-4" />
          </a>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={isArabic ? "إغلاق استوديو 3D" : "Close 3D Studio"}
              className={`grid size-10 place-items-center rounded-lg border transition-colors ${
                isLightStage
                  ? "border-black/10 bg-white text-[#111318] hover:border-[#F27D16]"
                  : "border-white/15 bg-[#151820] text-white hover:border-[#F27D16]"
              }`}
            >
              <X className="size-5" />
            </button>
          )}
        </div>
      </div>

      {/* Loading Progress Overlay */}
      {loading && (
        <div
          className={`absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 ${
            isLightStage ? "bg-[#f4f3ef]/95 text-[#111318]" : "bg-[#111318]/95 text-white"
          }`}
        >
          <Loader2 className="size-9 animate-spin text-[#F27D16]" />
          <div className="text-center">
            <p className="font-display text-sm font-bold">
              {isArabic ? "جارٍ تجهيز المجسم ثلاثي الأبعاد..." : "Loading 3D studio model..."}
            </p>
            <p className="mt-1 font-mono text-xs tabular-nums opacity-70" dir="ltr">
              {item.code} · {progress}%
            </p>
          </div>
          <div className="h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full bg-[#F27D16] transition-all duration-150"
              style={{ width: `${Math.max(progress, 8)}%` }}
            />
          </div>
        </div>
      )}

      {/* Error State Overlay */}
      {error && !loading && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-4 bg-[#111318] p-6 text-center text-white">
          <Box className="size-10 text-[#F27D16]" />
          <p className="max-w-sm text-sm leading-6 text-white/80">{error}</p>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#F27D16] px-4 text-xs font-bold text-[#111318]"
          >
            <ExternalLink className="size-4" />
            <span>{isArabic ? "فتح الملف مباشرة" : "Open Raw GLB"}</span>
          </a>
        </div>
      )}

      {/* Collapsible Bottom Control Dock (solid opaque surface, zero backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute inset-x-4 bottom-4 z-10 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={() => setHudCollapsed((v) => !v)}
          className={`pointer-events-auto inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[11px] font-medium transition-colors ${
            isLightStage
              ? "border-black/10 bg-white text-[#111318] hover:border-[#F27D16]"
              : "border-white/15 bg-[#151820] text-white/80 hover:text-white"
          }`}
        >
          {hudCollapsed ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
          <span>
            {hudCollapsed
              ? isArabic
                ? "إظهار أدوات الاستوديو"
                : "Show Studio Controls"
              : isArabic
                ? "إخفاء الأدوات (H)"
                : "Hide Controls (H)"}
          </span>
        </button>

        {!hudCollapsed && (
          <div
            className={`pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border px-3 py-2 shadow-md ${
              isLightStage
                ? "border-black/10 bg-white text-[#111318]"
                : "border-white/15 bg-[#151820] text-white"
            }`}
          >
            {/* Camera Angle Presets */}
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "iso", ar: "منظور", en: "3/4" },
                  { id: "front", ar: "أمامي", en: "Front" },
                  { id: "side", ar: "جانبي", en: "Side" },
                  { id: "top", ar: "علوي", en: "Top" },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => controlsApiRef.current?.setCamera(cam.id)}
                  className={`h-8 rounded-md px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    activePreset === cam.id
                      ? "bg-[#F27D16] font-bold text-[#111318]"
                      : isLightStage
                        ? "hover:bg-black/5"
                        : "text-white/80 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {isArabic ? cam.ar : cam.en}
                </button>
              ))}
            </div>

            <span
              className={`hidden sm:inline-block h-5 w-px ${isLightStage ? "bg-black/10" : "bg-white/15"}`}
              aria-hidden="true"
            />

            {/* Lighting Presets */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => controlsApiRef.current?.setLighting("daylight")}
                title={isArabic ? "إضاءة نهارية" : "Daylight Studio"}
                className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                  lighting === "daylight"
                    ? "bg-[#F27D16] font-bold text-[#111318]"
                    : isLightStage
                      ? "hover:bg-black/5"
                      : "text-white/80 hover:bg-white/10"
                }`}
              >
                <Sun className="size-3.5" />
                <span className="hidden md:inline">{isArabic ? "نهاري" : "Day"}</span>
              </button>
              <button
                type="button"
                onClick={() => controlsApiRef.current?.setLighting("warm")}
                title={isArabic ? "إضاءة دافئة" : "Warm Studio"}
                className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                  lighting === "warm"
                    ? "bg-[#F27D16] font-bold text-[#111318]"
                    : isLightStage
                      ? "hover:bg-black/5"
                      : "text-white/80 hover:bg-white/10"
                }`}
              >
                <Sparkles className="size-3.5" />
                <span className="hidden md:inline">{isArabic ? "دافئ" : "Warm"}</span>
              </button>
              <button
                type="button"
                onClick={() => controlsApiRef.current?.setLighting("dark")}
                title={isArabic ? "استوديو داكن" : "Dark Studio"}
                className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                  lighting === "dark"
                    ? "bg-[#F27D16] font-bold text-[#111318]"
                    : isLightStage
                      ? "hover:bg-black/5"
                      : "text-white/80 hover:bg-white/10"
                }`}
              >
                <Moon className="size-3.5" />
                <span className="hidden md:inline">{isArabic ? "داكن" : "Dark"}</span>
              </button>
            </div>

            <span
              className={`hidden sm:inline-block h-5 w-px ${isLightStage ? "bg-black/10" : "bg-white/15"}`}
              aria-hidden="true"
            />

            {/* Inspection Tools */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => controlsApiRef.current?.setWireframe(!wireframe)}
                title={isArabic ? "عرض الشبكة الهندسية" : "Wireframe"}
                className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                  wireframe
                    ? "bg-[#F27D16] font-bold text-[#111318]"
                    : isLightStage
                      ? "hover:bg-black/5"
                      : "text-white/80 hover:bg-white/10"
                }`}
              >
                <Grid3X3 className="size-3.5" />
                <span className="hidden lg:inline">{isArabic ? "شبكي" : "Wire"}</span>
              </button>
              <button
                type="button"
                onClick={() => controlsApiRef.current?.setAutoRotate(!autoRotate)}
                title={isArabic ? "دوران تلقائي" : "Auto-rotate"}
                className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                  autoRotate
                    ? "bg-[#F27D16] font-bold text-[#111318]"
                    : isLightStage
                      ? "hover:bg-black/5"
                      : "text-white/80 hover:bg-white/10"
                }`}
              >
                <RotateCw className="size-3.5" />
                <span className="hidden lg:inline">{isArabic ? "تدوير" : "Spin"}</span>
              </button>
              <button
                type="button"
                onClick={() => controlsApiRef.current?.reset()}
                title={isArabic ? "إعادة ضبط الزاوية" : "Reset view"}
                className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium transition-colors ${
                  isLightStage ? "hover:bg-black/5" : "text-white/80 hover:bg-white/10"
                }`}
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden lg:inline">{isArabic ? "ضبط" : "Reset"}</span>
              </button>
            </div>
          </div>
        )}

        <p
          className={`hidden sm:flex items-center gap-1.5 text-[11px] ${
            isLightStage ? "text-black/50" : "text-white/45"
          }`}
        >
          <Layers className="size-3" />
          <span>
            {isArabic
              ? "اسحب للتدوير · عجلة الفأرة للتقريب · الزر الأيمن للتحريك"
              : "Drag to orbit · Scroll to zoom · Right-drag to pan"}
          </span>
        </p>
      </div>
    </div>
  );
}
