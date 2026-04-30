"use client";

import { useEffect, useRef, useState, useCallback } from "react";

interface ResultViewProps {
  originalUrl: string;
  resultUrl: string;
}

export default function ResultView({ originalUrl, resultUrl }: ResultViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [sliderPos, setSliderPos] = useState(50); // percentage
  const [isDragging, setIsDragging] = useState(false);

  const updateSlider = useCallback((clientX: number) => {
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const pct = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    setSliderPos(pct);
  }, []);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) updateSlider(e.clientX);
    };
    const handleMouseUp = () => setIsDragging(false);
    const handleTouchMove = (e: TouchEvent) => {
      if (isDragging) { e.preventDefault(); updateSlider(e.touches[0].clientX); }
    };
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchmove", handleTouchMove, { passive: false });
    window.addEventListener("touchend", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleMouseUp);
    };
  }, [isDragging, updateSlider]);

  const handleDownload = async () => {
    const response = await fetch(resultUrl);
    const blob = await response.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `erasemark-result-${Date.now()}.png`;
    a.click();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <span className="section-tag">Result</span>
          <h3 className="text-xl font-bold mt-1">Drag the slider to compare</h3>
        </div>
        <div className="flex gap-3">
          <button onClick={handleDownload} className="btn-yellow px-5 py-2.5 text-sm" style={{ borderRadius: 0 }}>
            ↓ Download Clean Image
          </button>
        </div>
      </div>

      {/* Comparison Slider */}
      <div
        ref={containerRef}
        className="compare-container card w-full"
        style={{ cursor: isDragging ? "ew-resize" : "default", userSelect: "none" }}
      >
        {/* Result (clean) - full width */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={resultUrl} alt="Cleaned image" className="block w-full" draggable={false} />

        {/* Original overlay clipped from left */}
        <div
          className="absolute top-0 left-0 h-full overflow-hidden"
          style={{ width: `${sliderPos}%` }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={originalUrl}
            alt="Original image"
            className="block h-full"
            style={{ width: `${(100 / sliderPos) * 100}%`, maxWidth: "none" }}
            draggable={false}
          />
        </div>

        {/* Labels */}
        <div className="absolute top-3 left-3 px-2 py-0.5 bg-black text-white text-xs font-bold uppercase">
          Original
        </div>
        <div className="absolute top-3 right-3 px-2 py-0.5 bg-green-500 text-white text-xs font-bold uppercase">
          Cleaned ✓
        </div>

        {/* Slider Handle */}
        <div
          className="compare-slider"
          style={{ left: `${sliderPos}%`, transform: "translateX(-50%)" }}
          onMouseDown={() => setIsDragging(true)}
          onTouchStart={() => setIsDragging(true)}
        />
      </div>

      <p className="text-xs text-gray-500 font-medium text-center">
        Not satisfied? Switch to Manual Mode to repaint specific areas.
      </p>
    </div>
  );
}
