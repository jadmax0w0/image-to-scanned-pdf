import type { ImageResult, SaveImageFormat } from "@/types/editor";

export const SAVE_FORMATS: SaveImageFormat[] = ["jpg", "png", "webp"];

export const SAVE_FORMAT_LABELS: Record<SaveImageFormat, string> = {
  jpg: "JPG",
  png: "PNG",
  webp: "WEBP",
};

const SAVE_FORMAT_TO_MIME: Record<SaveImageFormat, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

async function loadResultImage(result: ImageResult): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = result.imageDataUrl;

  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("结果图片加载失败，无法导出。"));
  });

  return image;
}

async function renderResultToCanvas(result: ImageResult, format: SaveImageFormat): Promise<HTMLCanvasElement> {
  const image = await loadResultImage(result);
  const canvas = document.createElement("canvas");
  canvas.width = result.width;
  canvas.height = result.height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("浏览器不支持导出当前图片。");
  }

  if (format === "jpg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }

  context.drawImage(image, 0, 0, result.width, result.height);
  return canvas;
}

export async function renderResultToBlob(result: ImageResult, format: SaveImageFormat): Promise<Blob> {
  const canvas = await renderResultToCanvas(result, format);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => {
      if (!value) {
        reject(new Error("图片导出失败，请稍后重试。"));
        return;
      }
      resolve(value);
    }, SAVE_FORMAT_TO_MIME[format], format === "jpg" ? 0.92 : undefined);
  });
}

export async function downloadResultImage(result: ImageResult, format: SaveImageFormat, fileName: string): Promise<void> {
  const blob = await renderResultToBlob(result, format);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(objectUrl);
}

export function formatEstimatedSize(sizeInBytes: number): string {
  if (sizeInBytes < 1024) {
    return `${sizeInBytes} B`;
  }

  if (sizeInBytes < 1024 * 1024) {
    return `${(sizeInBytes / 1024).toFixed(1)} KB`;
  }

  return `${(sizeInBytes / (1024 * 1024)).toFixed(2)} MB`;
}
