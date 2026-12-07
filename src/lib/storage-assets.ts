import type { SupabaseClient } from '@supabase/supabase-js';

export type StorageBucket = 'announcement-media' | 'educational-pdfs';

export const SIGNED_URL_EXPIRY_SECONDS = 60 * 60;

export function getStorageObjectPath(
  value: string | null,
  bucket: StorageBucket
): string | null {
  if (!value) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return value;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl || url.origin !== new URL(supabaseUrl).origin) {
    return null;
  }

  const match = url.pathname.match(
    /^\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/
  );
  if (!match || match[1] !== bucket) return null;

  return decodeURIComponent(match[2]);
}

export function normalizeStorageReference(
  value: string | null,
  bucket: StorageBucket
): string | null {
  return getStorageObjectPath(value, bucket) ?? value;
}

export async function signStorageReference(
  supabase: SupabaseClient,
  bucket: StorageBucket,
  value: string | null
): Promise<string | null> {
  const path = getStorageObjectPath(value, bucket);
  if (!path) return value;

  // announcement-media is a public bucket, so return its permanent public URL directly
  if (bucket === 'announcement-media') {
    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    return data.publicUrl;
  }

  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);

  if (error) {
    console.error(`Failed to create a signed ${bucket} URL: ${error.message}`);
    return null;
  }

  return data.signedUrl;
}