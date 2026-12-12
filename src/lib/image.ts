/** Shrink an image so its long side is at most `maxSide` px and re-encode it as WebP (JPEG if unsupported). */
export const shrinkImage = async (file: File, maxSide = 1600, quality = 0.82): Promise<Blob> => {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await encode("image/webp");
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("Could not process image");
  return jpeg;
};

/** Path of a file inside a public Supabase Storage bucket, or null for any other URL. */
export const storagePath = (bucket: string, url: string | null | undefined) => {
  const marker = `/storage/v1/object/public/${bucket}/`;
  const i = url?.indexOf(marker) ?? -1;
  return i >= 0 ? decodeURIComponent(url!.slice(i + marker.length).split("?")[0]) : null;
};
