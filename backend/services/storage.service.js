import supabase from "../config/supabase.js";
import { env } from "../config/env.js";

/**
 * Stores a file buffer at `storagePath` in the configured private Supabase
 * Storage bucket. `upsert` is disabled so a UUID collision never overwrites
 * an existing object.
 */
export async function putObject(storagePath, buffer, contentType) {
  const { error } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }
}

/**
 * Downloads an object from the private Supabase Storage bucket as a Buffer.
 */
export async function getObject(storagePath) {
  const { data, error } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .download(storagePath);

  if (error) {
    throw new Error(`Storage download failed: ${error.message}`);
  }

  return Buffer.from(await data.arrayBuffer());
}

/**
 * Deletes an object from the private Supabase Storage bucket.
 */
export async function deleteObject(storagePath) {
  const { error } = await supabase.storage
    .from(env.SUPABASE_STORAGE_BUCKET)
    .remove([storagePath]);

  if (error) {
    throw new Error(`Storage delete failed: ${error.message}`);
  }
}

export const storageService = {
  putObject,
  getObject,
  deleteObject,
};
