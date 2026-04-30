"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, AlertTriangle, Eye, Shield } from "lucide-react";

export default function DisclaimerBadge() {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className="card"
      style={{
        background: "#0a0a0a",
        color: "white",
        borderColor: "#ff5252",
        boxShadow: "5px 5px 0px 0px #ff5252",
      }}
    >
      <button
        className="w-full flex items-center justify-between gap-3 p-4 text-left"
        onClick={() => setExpanded((e) => !e)}
      >
        <div className="flex items-center gap-3">
          <AlertTriangle size={18} style={{ color: "#ffde59" }} />
          <div>
            <span
              className="text-xs font-black tracking-widest uppercase"
              style={{ color: "#ff5252" }}
            >
              Invisible Watermark Warning
            </span>
            <p className="text-sm font-medium text-gray-300 mt-0.5">
              Visual removal ≠ complete removal
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp size={18} style={{ color: "#ffde59" }} />
        ) : (
          <ChevronDown size={18} style={{ color: "#ffde59" }} />
        )}
      </button>

      {expanded && (
        <div
          className="px-4 pb-4 flex flex-col gap-4"
          style={{ borderTop: "2px solid #333" }}
        >
          <div className="flex flex-col gap-3 pt-4">
            <div className="flex gap-3">
              <Eye size={18} style={{ color: "#ffde59", flexShrink: 0, marginTop: 2 }} />
              <div>
                <p className="text-sm font-bold text-white">Visual Watermark</p>
                <p className="text-xs text-gray-400 mt-0.5 leading-relaxed">
                  The visible logo, text, or stamp is removed by LaMa inpainting.
                  The image will look clean to the human eye.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Shield size={18} style={{ color: "#ff5252", flexShrink: 0, marginTop: 2 }} />
              <div>
                <p className="text-sm font-bold" style={{ color: "#ff5252" }}>
                  Cryptographic Watermark (SynthID)
                </p>
                <p className="text-xs text-gray-400 mt-0.5 leading-relaxed">
                  Google&apos;s{" "}
                  <strong className="text-white">SynthID</strong> and similar
                  systems embed invisible signals in the pixel arrangement of
                  AI-generated images. These survive visual editing,
                  compression, and cropping. Running this image through an
                  AI-detection tool will{" "}
                  <strong style={{ color: "#ff5252" }}>still flag it</strong>{" "}
                  as AI-generated.
                </p>
              </div>
            </div>
          </div>

          <div
            className="text-xs font-bold text-center p-2"
            style={{
              background: "#ff5252",
              color: "white",
              letterSpacing: "0.05em",
              textTransform: "uppercase",
            }}
          >
            This tool removes visual watermarks only.
            <br />
            Cryptographic watermarks cannot be removed without re-generating the image.
          </div>
        </div>
      )}
    </div>
  );
}
