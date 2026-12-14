/**
 * Preparo de imagem NO NAVEGADOR antes do upload ao Storage: recorte (quadrado ou proporção
 * dada), redução e conversão para WebP. Redesenhar no canvas descarta metadados (EXIF/GPS).
 */
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_INPUT_BYTES = 15 * 1024 * 1024; // arquivo original
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // limite dos buckets

export function checkImageFile(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return "Use uma imagem JPG, PNG ou WebP.";
  if (file.size > MAX_INPUT_BYTES) return "Imagem muito grande (máximo de 15 MB).";
  return null;
}

export async function prepareImage(file: File, opts: { maxSide: number; aspect?: number }): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const aspect = opts.aspect ?? 1;
  let sw = bitmap.width;
  let sh = Math.round(sw / aspect);
  if (sh > bitmap.height) { sh = bitmap.height; sw = Math.round(sh * aspect); }
  const scale = Math.min(1, opts.maxSide / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, (bitmap.width - sw) / 2, (bitmap.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.85));
  if (!blob || blob.size > MAX_UPLOAD_BYTES) throw new Error("imagem");
  return blob;
}
