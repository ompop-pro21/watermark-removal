"use client";

import { useEffect, useRef, useState, useCallback, DragEvent } from "react";
import { Upload, Wand2, Brush, RotateCcw, Zap, AlertCircle } from "lucide-react";
import MaskCanvas from "@/components/MaskCanvas";
import BrutalistLoader from "@/components/BrutalistLoader";
import ResultView from "@/components/ResultView";
import DisclaimerBadge from "@/components/DisclaimerBadge";
import { uploadToSupabase } from "@/lib/supabase";

type AppMode = "auto" | "manual";
type AppStage = "upload" | "detecting" | "inpainting" | "result" | "manual-brush";

interface DetectionResult {
  maskUrl: string;
  detectedBoxes?: number[][];
  width: number;
  height: number;
  autoDetectFailed?: boolean;
}

export default function Home() {
  const [mode, setMode] = useState<AppMode>("auto");
  const [stage, setStage] = useState<AppStage>("upload");
  const [originalFile, setOriginalFile] = useState<File | null>(null);
  const [originalUrl, setOriginalUrl] = useState<string>("");   // Supabase public URL
  const [resultUrl, setResultUrl] = useState<string>("");
  const [detection, setDetection] = useState<DetectionResult | null>(null);
  const [error, setError] = useState<string>("");
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const heroRef = useRef<HTMLHeadingElement>(null);

  // Vanilla GSAP-like entrance animation using CSS
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    el.style.opacity = "0";
    el.style.transform = "translateY(32px)";
    const raf = requestAnimationFrame(() => {
      setTimeout(() => {
        el.style.transition = "opacity 0.7s ease, transform 0.7s ease";
        el.style.opacity = "1";
        el.style.transform = "translateY(0)";
      }, 100);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  // Upload to Supabase client-side (bypasses Netlify 6MB limit entirely)
  const handleFile = useCallback(async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Please upload an image file (JPEG, PNG, WEBP).");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError("Image must be under 15MB.");
      return;
    }

    setError("");
    setOriginalFile(file);

    try {
      const fileName = `originals/${Date.now()}-${file.name.replace(/\s+/g, "-")}`;
      const publicUrl = await uploadToSupabase(file, fileName);
      setOriginalUrl(publicUrl);

      if (mode === "auto") {
        await runAutoDetect(publicUrl);
      } else {
        // Show local preview for manual mode
        const localUrl = URL.createObjectURL(file);
        setOriginalUrl(localUrl);
        setDetection({ maskUrl: "", width: 0, height: 0 });
        setStage("manual-brush");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed";
      setError(msg);
    }
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const runAutoDetect = async (imgUrl: string) => {
    setStage("detecting");
    try {
      const res = await fetch("/api/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: imgUrl }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Detection failed.");

      if (data.autoDetectFailed) {
        // Fall back gracefully to manual mode
        setError("Auto-detection couldn't find a watermark. Switching to manual mode.");
        setMode("manual");
        setStage("manual-brush");
        return;
      }

      setDetection(data);
      await runInpainting(imgUrl, data.maskUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Detection error";
      setError(msg);
      setStage("upload");
    }
  };

  const runInpainting = async (imgUrl: string, maskUrl: string) => {
    setStage("inpainting");
    try {
      const res = await fetch("/api/inpaint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl: imgUrl, maskUrl }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "Inpainting failed.");

      setResultUrl(data.resultUrl);
      setStage("result");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Inpainting error";
      setError(msg);
      setStage("manual-brush");
    }
  };

  const handleMaskReady = async (maskBlob: Blob) => {
    if (!originalFile && !originalUrl) return;
    setError("");

    try {
      // Upload mask to Supabase
      const maskFileName = `masks/manual-mask-${Date.now()}.png`;
      const maskUrl = await uploadToSupabase(maskBlob, maskFileName);

      // If we don't have a Supabase URL for original yet, upload it now
      let imgUrl = originalUrl;
      if (originalFile && !imgUrl.includes("supabase")) {
        const originalFileName = `originals/${Date.now()}-${originalFile.name.replace(/\s+/g, "-")}`;
        imgUrl = await uploadToSupabase(originalFile, originalFileName);
        setOriginalUrl(imgUrl);
      }

      await runInpainting(imgUrl, maskUrl);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Mask upload failed";
      setError(msg);
    }
  };

  const reset = () => {
    setStage("upload");
    setOriginalFile(null);
    setOriginalUrl("");
    setResultUrl("");
    setDetection(null);
    setError("");
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  return (
    <main className="min-h-screen" style={{ background: "var(--bg-base)" }}>
      {/* ===================== HEADER ===================== */}
      <header
        className="border-b-4 border-black px-6 py-4 flex items-center justify-between flex-wrap gap-4"
        style={{ background: "var(--bg-white)" }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center font-black text-white text-xl"
            style={{ background: "#0a0a0a", transform: "rotate(-3deg)" }}
          >
            E
          </div>
          <div>
            <span className="font-black text-xl tracking-tight" style={{ letterSpacing: "-0.04em" }}>
              EraseMark
            </span>
            <p className="text-xs font-medium text-gray-500">SOTA AI Watermark Remover</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="section-tag" style={{ background: "#06d6a0", color: "black" }}>
            ⚡ LaMa · OWLv2
          </span>
          <span className="section-tag">v1.0</span>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-12 flex flex-col gap-10">
        {/* ===================== HERO ===================== */}
        <section className="flex flex-col gap-4 text-center">
          <div className="flex justify-center">
            <span className="section-tag">AI-powered · Free · Instant</span>
          </div>
          <h1
            ref={heroRef}
            className="text-5xl md:text-7xl font-black tracking-tighter leading-none"
            style={{ letterSpacing: "-0.04em" }}
          >
            Remove Any
            <span
              className="inline-block ml-3"
              style={{
                background: "var(--accent-yellow)",
                border: "4px solid black",
                padding: "0 12px",
                boxShadow: "var(--shadow-md)",
                transform: "rotate(-1.5deg)",
                display: "inline-block",
              }}
            >
              Watermark
            </span>
            <br />
            Instantly.
          </h1>
          <p className="text-base md:text-lg text-gray-600 font-medium max-w-2xl mx-auto mt-2">
            Powered by <strong>LaMa inpainting</strong> + <strong>OWLv2</strong> auto-detection.
            Supports logos, text, stamps, and copyright symbols. Auto & manual modes.
          </p>
        </section>

        {/* ===================== MODE TOGGLE ===================== */}
        {(stage === "upload" || stage === "manual-brush") && (
          <div className="flex gap-0 card w-fit mx-auto" style={{ overflow: "visible" }}>
            <button
              id="mode-auto"
              onClick={() => setMode("auto")}
              className={mode === "auto" ? "btn-yellow" : "btn-black"}
              style={{ borderRadius: 0, padding: "10px 24px", display: "flex", alignItems: "center", gap: "8px" }}
            >
              <Wand2 size={16} />
              Auto Mode
            </button>
            <button
              id="mode-manual"
              onClick={() => setMode("manual")}
              className={mode === "manual" ? "btn-yellow" : "btn-black"}
              style={{ borderRadius: 0, padding: "10px 24px", display: "flex", alignItems: "center", gap: "8px", borderLeft: "none" }}
            >
              <Brush size={16} />
              Manual Brush
            </button>
          </div>
        )}

        {/* ===================== ERROR NOTICE ===================== */}
        {error && (
          <div
            className="card animate-slide-up flex items-start gap-3 p-4"
            style={{ borderColor: "#ff5252", background: "#fff5f5" }}
          >
            <AlertCircle size={18} style={{ color: "#ff5252", flexShrink: 0, marginTop: 2 }} />
            <div>
              <p className="font-bold text-sm" style={{ color: "#ff5252" }}>Error</p>
              <p className="text-sm text-gray-700">{error}</p>
            </div>
          </div>
        )}

        {/* ===================== STAGE: UPLOAD ===================== */}
        {stage === "upload" && (
          <div className="flex flex-col gap-6 animate-slide-up">
            <div
              id="upload-zone"
              className={`upload-zone ${isDragOver ? "drag-active" : ""} rounded-none flex flex-col items-center justify-center gap-6 p-12 md:p-20 cursor-pointer transition-all`}
              style={{ minHeight: "320px" }}
              onClick={() => fileInputRef.current?.click()}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={() => setIsDragOver(false)}
            >
              <div
                className="w-20 h-20 flex items-center justify-center"
                style={{
                  background: isDragOver ? "#0a0a0a" : "var(--accent-yellow)",
                  border: "4px solid black",
                  boxShadow: "var(--shadow-md)",
                  transition: "all 0.15s ease",
                }}
              >
                <Upload size={36} color={isDragOver ? "white" : "black"} />
              </div>
              <div className="text-center">
                <p className="text-xl font-black tracking-tight">
                  {isDragOver ? "Drop it!" : "Drop image here"}
                </p>
                <p className="text-sm text-gray-500 font-medium mt-1">
                  or <span className="underline font-bold">click to browse</span> · JPEG, PNG, WEBP · max 15MB
                </p>
              </div>

              {mode === "auto" && (
                <div className="flex items-center gap-2 px-4 py-2 card" style={{ background: "#f4f4f0" }}>
                  <Zap size={14} style={{ color: "#ffde59" }} />
                  <p className="text-xs font-bold uppercase tracking-wider">
                    Auto Mode: OWLv2 will detect & mask the watermark
                  </p>
                </div>
              )}
              {mode === "manual" && (
                <div className="flex items-center gap-2 px-4 py-2 card" style={{ background: "#f4f4f0" }}>
                  <Brush size={14} />
                  <p className="text-xs font-bold uppercase tracking-wider">
                    Manual Mode: You paint the mask over the watermark
                  </p>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
          </div>
        )}

        {/* ===================== STAGE: DETECTING ===================== */}
        {stage === "detecting" && (
          <BrutalistLoader
            message="DETECTING"
            subMessage="OWLv2 is scanning for watermarks, logos & text overlays..."
          />
        )}

        {/* ===================== STAGE: INPAINTING ===================== */}
        {stage === "inpainting" && (
          <BrutalistLoader
            message="INPAINTING"
            subMessage="LaMa is reconstructing pixels and removing the watermark..."
          />
        )}

        {/* ===================== STAGE: MANUAL BRUSH ===================== */}
        {stage === "manual-brush" && originalUrl && (
          <div className="flex flex-col gap-6 animate-slide-up">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <span className="section-tag">Step 2</span>
                <h2 className="text-2xl font-black mt-1 tracking-tight">Paint over the watermark</h2>
              </div>
              <button onClick={reset} className="btn-red px-4 py-2 text-sm flex items-center gap-2" style={{ borderRadius: 0 }}>
                <RotateCcw size={14} />
                Start Over
              </button>
            </div>

            <MaskCanvas
              imageUrl={originalUrl}
              onMaskReady={handleMaskReady}
              detectedBoxes={detection?.detectedBoxes}
              imageDimensions={
                detection?.width ? { width: detection.width, height: detection.height } : undefined
              }
            />
          </div>
        )}

        {/* ===================== STAGE: RESULT ===================== */}
        {stage === "result" && resultUrl && originalUrl && (
          <div className="flex flex-col gap-6 animate-slide-up">
            <ResultView originalUrl={originalUrl} resultUrl={resultUrl} />

            <div className="flex flex-wrap gap-3 justify-center">
              <button
                onClick={() => {
                  setStage("manual-brush");
                  setResultUrl("");
                  setError("");
                }}
                className="btn-black flex items-center gap-2 px-5 py-2.5 text-sm"
                style={{ borderRadius: 0 }}
              >
                <Brush size={14} />
                Refine with Manual Brush
              </button>
              <button
                onClick={reset}
                className="btn-yellow flex items-center gap-2 px-5 py-2.5 text-sm"
                style={{ borderRadius: 0 }}
              >
                <RotateCcw size={14} />
                Remove Another
              </button>
            </div>
          </div>
        )}

        {/* ===================== DISCLAIMER ===================== */}
        <DisclaimerBadge />

        {/* ===================== HOW IT WORKS ===================== */}
        {stage === "upload" && (
          <section className="flex flex-col gap-6">
            <div className="text-center">
              <span className="section-tag">How It Works</span>
              <h2 className="text-3xl font-black mt-2 tracking-tight">3 steps. Zero friction.</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-4">
              {[
                {
                  step: "01",
                  title: "Upload",
                  body: "Drop your image. It goes straight to secure cloud storage. No size limit headaches.",
                  color: "#ffde59",
                },
                {
                  step: "02",
                  title: "Detect & Mask",
                  body: "OWLv2 scans for logos, stamps & text. A precision mask is generated automatically (or you paint it).",
                  color: "#4361ee",
                },
                {
                  step: "03",
                  title: "Inpaint",
                  body: "LaMa fills the masked area using surrounding pixel context. Result: a clean, natural-looking image.",
                  color: "#06d6a0",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="card card-hover p-6 flex flex-col gap-3"
                >
                  <span
                    className="text-4xl font-black"
                    style={{ color: item.color, WebkitTextStroke: "2px black" }}
                  >
                    {item.step}
                  </span>
                  <h3 className="text-xl font-black tracking-tight">{item.title}</h3>
                  <p className="text-sm text-gray-600 font-medium leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* ===================== FOOTER ===================== */}
      <footer
        className="border-t-4 border-black mt-8 px-6 py-6 flex flex-wrap items-center justify-between gap-4"
        style={{ background: "#0a0a0a", color: "white" }}
      >
        <div className="flex items-center gap-3">
          <span className="font-black text-sm">EraseMark</span>
          <span className="text-gray-500 text-xs">·</span>
          <span className="text-gray-400 text-xs">SOTA AI Watermark Remover</span>
        </div>
        <div className="flex gap-3 flex-wrap">
          <span className="text-xs text-gray-500 font-medium">Powered by LaMa · OWLv2 · Replicate · Supabase</span>
        </div>
      </footer>
    </main>
  );
}
