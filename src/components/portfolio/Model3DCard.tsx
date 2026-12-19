import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { Box, Eye, Heart, Loader2, Maximize2, Pause } from "lucide-react";
import { formatBytes, type PortfolioItem } from "@/lib/portfolio/catalog";

interface Model3DCardProps {
  item: PortfolioItem;
  saved: boolean;
  isArabic: boolean;
  previewActive: boolean;
  onTogglePreview: (id: string) => void;
  onOpen: () => void;
  onToggleSave: () => void;
}

function InlineGlbPreview({ url, onFail }: { url: string; onFail: () => void }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "default",
      });
    } catch {
      onFail();
      return;
    }

    const w = Math.max(container.clientWidth, 240);
    const h = Math.max(container.clientHeight, 180);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (!disposed) onFail();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x13161d);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.05, 80);
    camera.position.set(2.8, 1.9, 3.1);
    camera.lookAt(0, 0.65, 0);

    const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x1e222b, 0.9);
    const key = new THREE.DirectionalLight(0xfff4e6, 2.0);
    key.position.set(4, 6, 4);
    const rim = new THREE.DirectionalLight(0xf27d16, 0.85);
    rim.position.set(-4, 3, -3.5);
    scene.add(hemi, key, rim);

    const grid = new THREE.GridHelper(5, 12, 0x2f3545, 0x1d212b);
    scene.add(grid);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let loadedRoot: THREE.Object3D | null = null;
    const loader = new GLTFLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 2.0 / maxDim;
        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
        loadedRoot = root;
        pivot.add(root);
        camera.lookAt(0, Math.max((size.y * scale) / 2, 0.25), 0);
        setLoading(false);
      },
      undefined,
      () => {
        if (!disposed) onFail();
      },
    );

    let angle = 0;
    const animate = () => {
      if (disposed) return;
      angle += 0.008;
      pivot.rotation.y = angle;
      renderer.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      if (loadedRoot) {
        loadedRoot.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m?.dispose());
          }
        });
      }
      grid.geometry.dispose();
      const gm = Array.isArray(grid.material) ? grid.material : [grid.material];
      gm.forEach((m) => m.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [url, onFail]);

  return (
    <div className="relative h-full w-full">
      <div ref={mountRef} className="h-full w-full" />
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#13161d]/90 text-white/80">
          <Loader2 className="size-6 animate-spin text-[#F27D16]" />
          <span className="font-mono text-[10px]">Loading 3D...</span>
        </div>
      )}
    </div>
  );
}

export function Model3DCard({
  item,
  saved,
  isArabic,
  previewActive,
  onTogglePreview,
  onOpen,
  onToggleSave,
}: Model3DCardProps) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const canInlinePreview = item.isGlb && item.bytes > 0 && item.bytes <= 10 * 1024 * 1024;
  const showLive = previewActive && canInlinePreview && !previewFailed;

  const sizeLabel = formatBytes(item.bytes);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-[#111318] text-white transition-colors hover:border-[#F27D16]/75">
      {/* Stage Viewport */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#13161d]">
        {showLive ? (
          <InlineGlbPreview
            url={item.url}
            onFail={() => {
              setPreviewFailed(true);
              onTogglePreview(item.id);
            }}
          />
        ) : (
          <button
            type="button"
            onClick={onOpen}
            className="relative flex h-full w-full flex-col items-center justify-center p-5 text-center"
            aria-label={isArabic ? item.titleAr : item.titleEn}
          >
            {/* Subtle Architectural Blueprint Grid */}
            <svg
              viewBox="0 0 240 180"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-30 transition-opacity duration-200 group-hover:opacity-45"
              aria-hidden="true"
            >
              <defs>
                <pattern
                  id={`cad-${item.index}`}
                  width="20"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="#ffffff"
                    strokeOpacity="0.16"
                    strokeWidth="0.6"
                  />
                </pattern>
              </defs>
              <rect width="240" height="180" fill={`url(#cad-${item.index})`} />
              <line
                x1="120"
                y1="26"
                x2="120"
                y2="154"
                stroke="#F27D16"
                strokeOpacity="0.18"
                strokeDasharray="3 4"
              />
              <line
                x1="44"
                y1="90"
                x2="196"
                y2="90"
                stroke="#F27D16"
                strokeOpacity="0.18"
                strokeDasharray="3 4"
              />
            </svg>

            {/* Studio Rim Pedestal Glow */}
            <div
              className="pointer-events-none absolute bottom-0 h-24 w-44 rounded-full bg-[#F27D16]/12 blur-2xl"
              aria-hidden="true"
            />

            <div className="relative z-10 grid size-16 place-items-center rounded-2xl border border-[#F27D16]/45 bg-[#191d27] text-[#F27D16] transition-transform duration-200 group-hover:scale-105">
              <Box className="size-8 stroke-[1.5]" />
            </div>

            <div className="relative z-10 mt-3 flex items-center gap-1.5 font-mono text-[11px] text-white/75">
              <span className="text-[#F27D16] uppercase">{item.ext}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{sizeLabel}</span>
            </div>
          </button>
        )}

        {/* Top-End Save Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave();
          }}
          aria-label={
            saved
              ? isArabic
                ? "إزالة من اختياراتي"
                : "Remove from shortlist"
              : isArabic
                ? "إضافة إلى اختياراتي"
                : "Add to shortlist"
          }
          aria-pressed={saved}
          className={`absolute end-2.5 top-2.5 z-10 grid size-9 place-items-center rounded-full border transition-colors ${
            saved
              ? "border-[#F27D16] bg-[#F27D16] text-[#111318]"
              : "border-white/15 bg-[#111318]/85 text-white/85 hover:border-[#F27D16] hover:text-white"
          }`}
        >
          <Heart className={`size-4 ${saved ? "fill-current" : ""}`} />
        </button>

        {/* Bottom-Start Inline Live Preview Toggle (1 active context at a time) */}
        {canInlinePreview && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreviewFailed(false);
              onTogglePreview(item.id);
            }}
            className={`absolute bottom-2.5 start-2.5 z-10 inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              showLive
                ? "border-[#F27D16] bg-[#F27D16] text-[#111318]"
                : "border-white/15 bg-[#111318]/90 text-white/90 hover:border-[#F27D16] hover:text-[#F27D16]"
            }`}
          >
            {showLive ? <Pause className="size-3.5" /> : <Eye className="size-3.5" />}
            <span>
              {showLive
                ? isArabic
                  ? "إيقاف المعاينة"
                  : "Stop"
                : isArabic
                  ? "معاينة حية"
                  : "Live 3D"}
            </span>
          </button>
        )}
      </div>

      {/* Clean Unboxed Metadata Footer */}
      <div className="flex flex-1 items-center justify-between gap-3 border-t border-white/10 bg-[#0D0F14] px-4 py-3">
        <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-start">
          <p
            className="truncate font-mono text-sm font-bold text-white transition-colors group-hover:text-[#F27D16]"
            dir="ltr"
          >
            {item.code}
          </p>
          <p className="mt-0.5 truncate text-[11px] text-white/60" dir="ltr">
            {item.folder}
            {item.modelSeries ? ` · ${item.modelSeries}` : ""}
          </p>
        </button>

        <button
          type="button"
          onClick={onOpen}
          aria-label={isArabic ? "فتح استوديو 3D الكامل" : "Open full 3D Studio"}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white transition-colors hover:border-[#F27D16] hover:bg-[#F27D16] hover:text-[#111318] whitespace-nowrap"
        >
          <Maximize2 className="size-3.5" />
          <span>{isArabic ? "فحص" : "Studio"}</span>
        </button>
      </div>
    </article>
  );
}
