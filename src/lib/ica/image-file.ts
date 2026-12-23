export const QUESTION_IMAGE_MAX_BYTES = 1024 * 1024;
export const QUESTION_IMAGE_INPUT_MAX_BYTES = 15 * 1024 * 1024;
export const QUESTION_IMAGE_ACCEPT =
  "image/png,image/jpeg,image/jpg,image/gif,image/webp,image/heic,image/heif,.png,.jpg,.jpeg,.gif,.webp,.heic,.heif";

const STORED_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp"]);
const HEIC_TYPES = new Set(["image/heic", "image/heif", "image/heic-sequence", "image/heif-sequence"]);
const EXT_TO_MIME: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

const MAX_SIDE = 1600;
const MIN_SIDE = 1024;
const START_QUALITY = 0.85;
const MIN_QUALITY = 0.6;
const QUALITY_STEP = 0.05;

export const QUESTION_IMAGE_FORMAT_ERROR = "Use uma imagem PNG, JPG, GIF ou WEBP.";
export const QUESTION_IMAGE_GIF_ERROR = "GIF acima de 1 MB não é aceito. Use PNG ou JPG.";
export const QUESTION_IMAGE_HEIC_ERROR = "Não foi possível ler essa foto. Salve como JPG e tente de novo.";
export const QUESTION_IMAGE_PASTE_ERROR =
  "Não foi possível colar essa imagem. Salve a imagem no computador e use o botão Inserir imagem.";
export const QUESTION_IMAGE_DROP_ERROR = "Arraste um arquivo de imagem (PNG, JPG, GIF ou WEBP).";
export const QUESTION_IMAGE_COMPRESS_ERROR = "Não foi possível reduzir a imagem para 1 MB. Use uma imagem menor.";

export class QuestionImageError extends Error {}

type ResolvedImage = {
  mime: string;
  heic: boolean;
};

/** Lê a imagem como data-URL (o backend envia ao MinIO). Converte HEIC e comprime quando precisa. */
export async function readQuestionImage(file: File): Promise<string> {
  if (file.size > QUESTION_IMAGE_INPUT_MAX_BYTES) {
    throw new QuestionImageError("A imagem deve ter no máximo 15 MB.");
  }

  const resolved = resolveImage(file);
  if (!resolved) throw new QuestionImageError(QUESTION_IMAGE_FORMAT_ERROR);

  let working = file;
  let mime = resolved.mime;

  if (resolved.heic) {
    working = await convertHeic(file);
    mime = "image/jpeg";
  }

  if (mime === "image/gif" && working.size > QUESTION_IMAGE_MAX_BYTES) {
    throw new QuestionImageError(QUESTION_IMAGE_GIF_ERROR);
  }

  if (!resolved.heic && STORED_TYPES.has(mime) && working.size <= QUESTION_IMAGE_MAX_BYTES) {
    return readAsDataUrl(working, mime);
  }

  if (working.size <= QUESTION_IMAGE_MAX_BYTES && mime === "image/jpeg") {
    return readAsDataUrl(working, "image/jpeg");
  }

  const compressed = await compressToJpeg(working, mime);
  if (compressed.size > QUESTION_IMAGE_MAX_BYTES) {
    throw new QuestionImageError(QUESTION_IMAGE_COMPRESS_ERROR);
  }
  return readAsDataUrl(compressed, "image/jpeg");
}

/** Processa um data-URL colado com as mesmas regras do arquivo. */
export async function readQuestionImageDataUrl(dataUrl: string): Promise<string> {
  const file = dataUrlToFile(dataUrl);
  if (!file) throw new QuestionImageError(QUESTION_IMAGE_PASTE_ERROR);
  return readQuestionImage(file);
}

export function isImageFile(file: File) {
  const type = file.type.trim().toLowerCase();
  if (type.startsWith("image/")) return true;
  return Boolean(extensionMime(file.name));
}

export function clipboardImageFiles(data: DataTransfer | null): File[] {
  if (!data) return [];
  const found: File[] = [];
  const seen = new Set<string>();

  const remember = (file: File | null) => {
    if (!file || !isImageFile(file)) return;
    const key = `${file.name}:${file.size}:${file.type}:${file.lastModified}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push(file);
  };

  Array.from(data.files ?? []).forEach(remember);
  Array.from(data.items ?? []).forEach((item) => {
    if (item.kind !== "file") return;
    const type = item.type.trim().toLowerCase();
    if (type && !type.startsWith("image/")) return;
    remember(item.getAsFile());
  });

  return found;
}

function resolveImage(file: File): ResolvedImage | null {
  const type = file.type.trim().toLowerCase();
  const fromType = normalizeMime(type);
  const fromExt = extensionMime(file.name);
  const mime = fromType || fromExt;
  if (!mime) return null;
  if (HEIC_TYPES.has(mime) || mime === "image/heic" || mime === "image/heif") {
    return { mime, heic: true };
  }
  if (STORED_TYPES.has(mime)) return { mime, heic: false };
  return null;
}

function normalizeMime(type: string) {
  if (!type) return "";
  if (type === "image/jpg" || type === "image/pjpeg") return "image/jpeg";
  if (type === "image/x-png") return "image/png";
  return type;
}

function extensionMime(name: string) {
  const match = /\.([a-z0-9]+)$/i.exec(name.trim());
  if (!match) return "";
  return EXT_TO_MIME[match[1].toLowerCase()] ?? "";
}

async function convertHeic(file: File): Promise<File> {
  try {
    const heic2any = (await import("heic2any")).default;
    const converted = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    if (!blob) throw new Error("empty");
    return new File([blob], replaceExtension(file.name, "jpg"), { type: "image/jpeg" });
  } catch {
    throw new QuestionImageError(QUESTION_IMAGE_HEIC_ERROR);
  }
}

async function compressToJpeg(source: Blob, mime: string): Promise<Blob> {
  const decoded = await decodeImage(source);
  try {
    const sides = [MAX_SIDE, MIN_SIDE];
    for (const side of sides) {
      const canvas = drawForJpeg(decoded.image, side, mime === "image/png");
      for (let quality = START_QUALITY; quality >= MIN_QUALITY - 0.001; quality = roundQuality(quality - QUALITY_STEP)) {
        const blob = await canvasToJpeg(canvas, quality);
        if (blob.size <= QUESTION_IMAGE_MAX_BYTES) return blob;
      }
    }
    throw new QuestionImageError(QUESTION_IMAGE_COMPRESS_ERROR);
  } finally {
    decoded.release();
  }
}

function drawForJpeg(image: ImageBitmap | HTMLImageElement, maxSide: number, png: boolean) {
  const sourceWidth = "naturalWidth" in image ? image.naturalWidth || image.width : image.width;
  const sourceHeight = "naturalHeight" in image ? image.naturalHeight || image.height : image.height;
  const { width, height } = fitInside(sourceWidth, sourceHeight, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new QuestionImageError("Não foi possível ler a imagem.");

  context.drawImage(image, 0, 0, width, height);
  if (png && hasTransparency(context, width, height)) {
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";
  } else if (!png) {
    // JPEG não tem transparência; o fundo branco evita preto onde o original era transparente.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";
  }
  return canvas;
}

function hasTransparency(context: CanvasRenderingContext2D, width: number, height: number) {
  const pixels = context.getImageData(0, 0, width, height).data;
  for (let index = 3; index < pixels.length; index += 4) {
    if (pixels[index] < 255) return true;
  }
  return false;
}

function fitInside(width: number, height: number, maxSide: number) {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width: Math.max(1, width), height: Math.max(1, height) };
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new QuestionImageError("Não foi possível ler a imagem."));
        else resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

async function decodeImage(blob: Blob): Promise<{ image: ImageBitmap | HTMLImageElement; release: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const image = await createImageBitmap(blob);
      return { image, release: () => image.close() };
    } catch {
      /* tenta o elemento Image */
    }
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { image, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new QuestionImageError("Não foi possível ler a imagem.");
  }
}

function readAsDataUrl(blob: Blob, mime: string) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const comma = result.indexOf(",");
      if (comma < 0) {
        reject(new QuestionImageError("Não foi possível ler a imagem."));
        return;
      }
      resolve(`data:${mime};base64,${result.slice(comma + 1)}`);
    };
    reader.onerror = () => reject(new QuestionImageError("Não foi possível ler a imagem."));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToFile(dataUrl: string): File | null {
  const match = /^data:(image\/[a-z0-9.+-]+);base64,([a-z0-9+/=\s]+)$/i.exec(dataUrl.trim());
  if (!match) return null;
  const mime = normalizeMime(match[1].toLowerCase());
  try {
    const binary = atob(match[2].replace(/\s/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    const extension = mime === "image/jpeg" ? "jpg" : mime.split("/")[1] || "png";
    return new File([bytes], `colada.${extension}`, { type: mime });
  } catch {
    return null;
  }
}

function replaceExtension(name: string, extension: string) {
  const base = name.replace(/\.[a-z0-9]+$/i, "").trim() || "foto";
  return `${base}.${extension}`;
}

function roundQuality(value: number) {
  return Math.round(value * 100) / 100;
}
