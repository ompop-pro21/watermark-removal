import { NextRequest, NextResponse } from "next/server";
import Replicate from "replicate";

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN!,
});

export async function POST(req: NextRequest) {
  try {
    const { imageUrl, maskUrl } = await req.json();

    if (!imageUrl || !maskUrl) {
      return NextResponse.json(
        { error: "imageUrl and maskUrl are required" },
        { status: 400 }
      );
    }

    // Run LaMa inpainting via Replicate
    // lucataco/lama: Resolution-robust Large Mask Inpainting
    const output = await replicate.run(
      "lucataco/lama:a3bffd01ef2975e6a2e13c88ef32b3e86af8a4f61bb1d5e7e1ccc87d3756d74",
      {
        input: {
          image: imageUrl,
          mask: maskUrl,
        },
      }
    );

    if (!output) {
      throw new Error("Inpainting model returned no output.");
    }

    // Replicate returns either a URL string or an array
    const resultUrl = Array.isArray(output) ? output[0] : output;

    return NextResponse.json({ success: true, resultUrl });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[inpaint] Error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
