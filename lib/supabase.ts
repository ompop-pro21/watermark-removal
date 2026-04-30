import { createClient } from "@supabase/supabase-js";

export function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are not set.");
  return createClient(url, key);
}

export const BUCKET_NAME =
  process.env.NEXT_PUBLIC_SUPABASE_BUCKET || "watermark-removal";

/**
 * Upload a File/Blob to Supabase Storage and return its public URL.
 */
export async function uploadToSupabase(
  file: File | Blob,
  fileName: string
): Promise<string> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(fileName, file, {
      cacheControl: "3600",
      upsert: true,
    });

  if (error) throw new Error(`Supabase upload failed: ${error.message}`);

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(fileName);
  return data.publicUrl;
}
