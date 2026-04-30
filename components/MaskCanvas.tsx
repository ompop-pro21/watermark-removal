"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, Paintbrush, RotateCcw, Minus, Plus } from "lucide-react";

interface MaskCanvasProps {
  imageUrl: string;
  onMaskReady: (maskBlob: Blob) => void;
  detectedBoxes?: number[][];
  imageDimensions?: { width: number; height: number };
}

export default function MaskCanvas({
  imageUrl,
  onMaskReady,
  detectedBoxes,
  imageDimensions,
}: MaskCanvasProps) {
  const imageCanvasRef = useRef<HTMLCanvasElement>(null);
  const drawCanvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(30);
  const [isEraser, setIsEraser] = useState(false);
  const [canvasSize, setCanvasSize] = useState({ w: 800, h: 600 });
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  // Compute display canvas size maintaining aspect ratio
  useEffect(() => {
    if (!containerRef.current || !imageDimensions) return;
    const containerW = containerRef.current.clientWidth || 800;
    const ratio = imageDimensions.height / imageDimensions.width;
    const displayH = Math.min(containerW * ratio, 600);
    const displayW = displayH / ratio;
    setCanvasSize({ w: Math.floor(displayW), h: Math.floor(displayH) });
  }, [imageDimensions]);

  // Draw image on base canvas
  useEffect(() => {
    const canvas = imageCanvasRef.current;
    if (!canvas) return;
    canvas.width = canvasSize.w;
    canvas.height = canvasSize.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = imageUrl;
    img.onload = () => {
      ctx.drawImage(img, 0, 0, canvasSize.w, canvasSize.h);

      // Draw auto-detected boxes if any
      if (detectedBoxes && imageDimensions) {
        detectedBoxes.forEach((box) => {
          const x = box[0] * canvasSize.w;
          const y = box[1] * canvasSize.h;
          const w = (box[2] - box[0]) * canvasSize.w;
          const h = (box[3] - box[1]) * canvasSize.h;
          ctx.strokeStyle = "#ff5252";
          ctx.lineWidth = 3;
          ctx.setLineDash([8, 4]);
          ctx.strokeRect(x, y, w, h);
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(255, 82, 82, 0.15)";
          ctx.fillRect(x, y, w, h);
        });
      }
    };
  }, [imageUrl, canvasSize, detectedBoxes, imageDimensions]);

  // Reset draw canvas
  useEffect(() => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    canvas.width = canvasSize.w;
    canvas.height = canvasSize.h;
  }, [canvasSize]);

  const getPos = (e: MouseEvent | TouchEvent): { x: number; y: number } | null => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if (e instanceof TouchEvent) {
      const touch = e.touches[0];
      return {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const draw = (pos: { x: number; y: number }) => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = isEraser ? "destination-out" : "source-over";
    ctx.beginPath();
    if (lastPos.current) {
      ctx.moveTo(lastPos.current.x, lastPos.current.y);
      ctx.lineTo(pos.x, pos.y);
    } else {
      ctx.arc(pos.x, pos.y, brushSize / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.strokeStyle = isEraser ? "rgba(0,0,0,1)" : "rgba(255, 222, 89, 0.85)";
    ctx.lineWidth = brushSize;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
    lastPos.current = pos;
  };

  const handleStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsDrawing(true);
    const pos = getPos(e.nativeEvent as MouseEvent | TouchEvent);
    if (pos) { lastPos.current = pos; draw(pos); }
  };

  const handleMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    e.preventDefault();
    const pos = getPos(e.nativeEvent as MouseEvent | TouchEvent);
    if (pos) draw(pos);
  };

  const handleEnd = () => {
    setIsDrawing(false);
    lastPos.current = null;
  };

  const clearCanvas = () => {
    const canvas = drawCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    ctx?.clearRect(0, 0, canvas.width, canvas.height);
  };

  const generateMask = () => {
    const drawCanvas = drawCanvasRef.current;
    if (!drawCanvas) return;

    // Create output mask: black bg, white where user drew
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = imageDimensions?.width || drawCanvas.width;
    maskCanvas.height = imageDimensions?.height || drawCanvas.height;
    const ctx = maskCanvas.getContext("2d");
    if (!ctx) return;

    // Fill black
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);

    // Scale + draw user strokes in white
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#ffffff";

    // Use temp canvas to extract alpha channel
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = drawCanvas.width;
    tempCanvas.height = drawCanvas.height;
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return;
    tempCtx.drawImage(drawCanvas, 0, 0);

    // Scale drawing to original image dimensions for accurate mask
    ctx.drawImage(tempCanvas, 0, 0, maskCanvas.width, maskCanvas.height);

    // Convert drawn pixels to pure white
    const imgData = ctx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] > 10) {
        d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = 255;
      } else {
        d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; d[i + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);

    maskCanvas.toBlob((blob) => {
      if (blob) onMaskReady(blob);
    }, "image/png");
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 p-3 card">
        <span className="section-tag">Manual Brush</span>

        <button
          onClick={() => setIsEraser(false)}
          className={`btn-${isEraser ? "black" : "yellow"} flex items-center gap-2 px-4 py-2 text-sm`}
          style={{ borderRadius: 0 }}
        >
          <Paintbrush size={14} />
          Brush
        </button>

        <button
          onClick={() => setIsEraser(true)}
          className={`btn-${isEraser ? "yellow" : "black"} flex items-center gap-2 px-4 py-2 text-sm`}
          style={{ borderRadius: 0 }}
        >
          <Eraser size={14} />
          Erase
        </button>

        <div className="flex items-center gap-2 border-3 border-black px-3 py-1.5" style={{ border: "3px solid black" }}>
          <button onClick={() => setBrushSize((s) => Math.max(5, s - 10))} className="hover:text-red-500 transition-colors">
            <Minus size={14} />
          </button>
          <span className="font-bold text-sm w-8 text-center">{brushSize}</span>
          <button onClick={() => setBrushSize((s) => Math.min(120, s + 10))} className="hover:text-green-600 transition-colors">
            <Plus size={14} />
          </button>
          <span className="text-xs font-medium ml-1">px</span>
        </div>

        <button
          onClick={clearCanvas}
          className="btn-red flex items-center gap-2 px-4 py-2 text-sm"
          style={{ borderRadius: 0 }}
        >
          <RotateCcw size={14} />
          Clear
        </button>

        <button
          onClick={generateMask}
          className="btn-yellow flex items-center gap-2 px-5 py-2 text-sm ml-auto"
          style={{ borderRadius: 0 }}
        >
          ✓ Generate Mask & Remove
        </button>
      </div>

      {/* Canvas Area */}
      <div ref={containerRef} className="relative w-full overflow-hidden card" style={{ background: "#111" }}>
        {/* Image layer */}
        <canvas
          ref={imageCanvasRef}
          className="block w-full"
          style={{ display: "block" }}
        />
        {/* Draw layer */}
        <canvas
          ref={drawCanvasRef}
          className="draw-canvas absolute top-0 left-0 w-full h-full"
          style={{ mixBlendMode: "multiply" }}
          onMouseDown={handleStart}
          onMouseMove={handleMove}
          onMouseUp={handleEnd}
          onMouseLeave={handleEnd}
          onTouchStart={handleStart}
          onTouchMove={handleMove}
          onTouchEnd={handleEnd}
        />
      </div>

      <p className="text-xs font-medium text-gray-500 text-center">
        Paint over the area to remove → click <strong>Generate Mask & Remove</strong>
      </p>
    </div>
  );
}
