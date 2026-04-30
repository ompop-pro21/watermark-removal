"use client";

import { useEffect, useRef } from "react";

interface BrutalistLoaderProps {
  message?: string;
  subMessage?: string;
}

export default function BrutalistLoader({
  message = "PROCESSING",
  subMessage = "AI is analyzing your image...",
}: BrutalistLoaderProps) {
  const marqueRef = useRef<HTMLDivElement>(null);

  const marqueText = `${message} ◆ ERASING WATERMARK ◆ ${message} ◆ ERASING WATERMARK ◆ `;

  useEffect(() => {
    // GSAP-style vanilla animation for the progress bar
    const bar = document.getElementById("brutalist-progress-bar");
    if (!bar) return;
    let pos = 0;
    const interval = setInterval(() => {
      pos = (pos + 1.5) % 100;
      bar.style.background = `linear-gradient(90deg, #ffde59 ${pos}%, #ff5252 ${pos + 20}%, #ffde59 ${pos + 40}%)`;
    }, 40);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="flex flex-col gap-0 overflow-hidden card animate-slide-up">
      {/* Marquee progress bar */}
      <div
        ref={marqueRef}
        className="overflow-hidden border-b-3"
        style={{ borderBottom: "3px solid black", height: "44px" }}
      >
        <div className="marquee-track h-full flex items-center">
          {[...Array(4)].map((_, i) => (
            <span
              key={i}
              className="text-black font-black text-sm tracking-widest uppercase px-4 whitespace-nowrap"
              style={{ background: i % 2 === 0 ? "#ffde59" : "#f4f4f0", height: "100%", display: "flex", alignItems: "center" }}
            >
              {marqueText}
            </span>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="p-8 flex flex-col items-center gap-5">
        {/* Animated bracket loader */}
        <div className="flex items-center gap-3">
          <span className="text-5xl font-black glitch-text" style={{ color: "#ff5252" }}>[</span>
          <div className="flex gap-2">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="w-3 h-8 bg-black"
                style={{
                  animation: `brutalist-bar 0.8s ease-in-out ${i * 0.12}s infinite alternate`,
                }}
              />
            ))}
          </div>
          <span className="text-5xl font-black glitch-text" style={{ color: "#ff5252" }}>]</span>
        </div>

        <style>{`
          @keyframes brutalist-bar {
            from { transform: scaleY(0.3); background: #ffde59; }
            to { transform: scaleY(1); background: #0a0a0a; }
          }
        `}</style>

        <div className="text-center">
          <p className="text-2xl font-black tracking-tight uppercase">{message}</p>
          <p className="text-sm text-gray-600 font-medium mt-1">{subMessage}</p>
        </div>

        {/* Chunky progress bar */}
        <div className="w-full h-7 brutalist-border overflow-hidden">
          <div id="brutalist-progress-bar" className="h-full w-full transition-none" style={{ background: "#ffde59" }} />
        </div>

        <p className="text-xs font-medium text-gray-400 text-center">
          Powered by LaMa · Running on GPU · May take 10-30s
        </p>
      </div>
    </div>
  );
}
