import { NextRequest, NextResponse } from "next/server";
import Replicate from "replicate";
import sharp from "sharp";
import { getSupabaseClient, BUCKET_NAME } from "@/lib/supabase";

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN!,
});

export async function POST(req: NextRequest) {
  try {
    const supabase = getSupabaseClient();
    const { imageUrl } = await req.json();

    if (!imageUrl) {
      return NextResponse.json({ error: "imageUrl is required" }, { status: 400 });
    }

    // Step 1: Run OWLv2 zero-shot detection for watermarks
    const detectionOutput = await replicate.run(
      "adirik/owl-vit:340ae1d8e2c7c40da2e1e23eed0c2e35e87e9bf0c5f0d1d50b8c8a8e6e2e2b8",
      {
        input: {
          image: imageUrl,
          query: "watermark, logo, text overlay, stamp, copyright symbol, brand mark",
          threshold: 0.05,
        },
      }
    ) as { boxes: number[][], scores: number[], labels: string[] } | null;

    if (!detectionOutput || !detectionOutput.boxes || detectionOutput.boxes.length === 0) {
      return NextResponse.json(
        {
          error: "No watermark detected automatically. Please use manual mode.",
          autoDetectFailed: true,
        },
        { status: 200 }
      );
    }

    // Step 2: Fetch original image dimensions
    const imgResponse = await fetch(imageUrl);
    const imgBuffer = await imgResponse.arrayBuffer();
    const imgSharp = sharp(Buffer.from(imgBuffer));
    const metadata = await imgSharp.metadata();
    const width = metadata.width!;
    const height = metadata.height!;

    // Step 3: Generate mask using sharp - black bg with white rectangles at detected boxes
    // Boxes are normalized [x_min, y_min, x_max, y_max] in 0-1 range
    const svgRects = detectionOutput.boxes
      .map((box: number[]) => {
        const x = Math.floor(box[0] * width);
        const y = Math.floor(box[1] * height);
        const w = Math.ceil((box[2] - box[0]) * width);
        const h = Math.ceil((box[3] - box[1]) * height);
        // Add 15% padding for better inpainting
        const padX = Math.floor(w * 0.15);
        const padY = Math.floor(h * 0.15);
        return `<rect x="${Math.max(0, x - padX)}" y="${Math.max(0, y - padY)}" width="${Math.min(width - x, w + 2 * padX)}" height="${Math.min(height - y, h + 2 * padY)}" fill="white"/>`;
      })
      .join("");

    const svgMask = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
      <rect width="${width}" height="${height}" fill="black"/>
      ${svgRects}
    </svg>`;

    const maskBuffer = await sharp(Buffer.from(svgMask))
      .png()
      .toBuffer();

    // Step 4: Upload mask to Supabase
    const maskFileName = `masks/auto-mask-${Date.now()}.png`;
    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(maskFileName, maskBuffer, {
        contentType: "image/png",
        upsert: true,
      });

    if (uploadError) {
      throw new Error(`Mask upload failed: ${uploadError.message}`);
    }

    const { data: maskUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(maskFileName);

    return NextResponse.json({
      success: true,
      maskUrl: maskUrlData.publicUrl,
      detectedBoxes: detectionOutput.boxes,
      width,
      height,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("[detect] Error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
