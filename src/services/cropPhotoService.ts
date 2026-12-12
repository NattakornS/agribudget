import { supabase } from "@/lib/supabaseClient";
import { requireUserId } from "@/lib/session";
import { shrinkImage, storagePath } from "@/lib/image";
import { updateCrop } from "@/services/cropService";
import type { Crop } from "@/types";

const BUCKET = "crop-photos";
const MAX_INPUT_BYTES = 15 * 1024 * 1024;

export class CropPhotoError extends Error {
  code: "notImage" | "tooLarge";
  constructor(code: "notImage" | "tooLarge") {
    super(code);
    this.code = code;
  }
}

/** Photo to show for a crop: the user's own photo, else the crop type's picture. */
export const cropImage = (crop: Pick<Crop, "image_url" | "crop_type">) =>
  crop.image_url || crop.crop_type?.image || null;

/** Best-effort cleanup of the previous photo; only files in the user's own folder can be removed. */
const removeOld = async (url: string | null | undefined) => {
  const path = storagePath(BUCKET, url);
  if (path) await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
};

/** Upload a new photo for a crop, save its URL on the crop and delete the previous one. */
export const uploadCropPhoto = async (crop: Pick<Crop, "id" | "image_url">, file: File) => {
  if (!file.type.startsWith("image/")) throw new CropPhotoError("notImage");
  if (file.size > MAX_INPUT_BYTES) throw new CropPhotoError("tooLarge");

  const [userId, blob] = await Promise.all([requireUserId(), shrinkImage(file)]);
  const ext = blob.type === "image/webp" ? "webp" : "jpg";
  const path = `${userId}/${crop.id}-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: "31536000", upsert: false });
  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  try {
    await updateCrop(crop.id, { image_url: data.publicUrl });
  } catch (err) {
    await supabase.storage.from(BUCKET).remove([path]).catch(() => undefined);
    throw err;
  }
  await removeOld(crop.image_url);
  return data.publicUrl;
};

/** Clear a crop's own photo (it falls back to the crop type picture). */
export const removeCropPhoto = async (crop: Pick<Crop, "id" | "image_url">) => {
  await updateCrop(crop.id, { image_url: null });
  await removeOld(crop.image_url);
};
