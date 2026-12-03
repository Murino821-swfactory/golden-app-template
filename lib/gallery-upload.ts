"use client";
/**
 * The gallery's upload (`lib/gallery.ts` `uploadPhotos`), in the browser: Firebase Storage, loaded
 * only when "Save this web" sends a page with photos — `save-web.tsx` imports this module at that
 * moment, so neither the landing nor the dialog downloads Storage for anybody else.
 *
 * The folder is the signed-in visitor's own (factory-web `storage.rules`,
 * `demos/{slug}/users/{uid}/uploads/{uploadId}/{name}`: written by its owner only, an image up to
 * 20 MB, never overwritten). Its files are read through their download addresses, which is how the
 * saved web — open to anyone who holds its link — shows them.
 */
import { getDownloadURL, getStorage, ref, uploadBytes } from "firebase/storage";
import { getAuthInstance, getFirebaseApp } from "@/lib/firebase";
import { uploadPhotos, type Gallery } from "@/lib/gallery";

/** 32 hex characters (`storage.rules`: `uploadId.matches('[a-f0-9]{32}')`). */
function newId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function put(path: string, blob: Blob): Promise<string> {
  const file = ref(getStorage(getFirebaseApp()), path);
  // A stored photo never changes: a changed one is a new upload.
  await uploadBytes(file, blob, { contentType: blob.type, cacheControl: "public, max-age=31536000, immutable" });
  return getDownloadURL(file);
}

/** Uploads the gallery's photos that live in this browser; answers their stored addresses by id. */
export async function uploadGallery(gallery: Gallery, slug: string): Promise<Map<string, string>> {
  const uid = getAuthInstance().currentUser?.uid;
  if (!uid) throw new Error("nobody is signed in");
  return uploadPhotos(gallery, { slug, uid, newId, put });
}
