import type { ImageResult, Point } from "@/types/editor";

const RAW_API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, "");
const API_BASE = RAW_API_BASE ?? "http://localhost:5000";

type TransformPayload = {
  points: [Point, Point, Point, Point];
  outputWidth?: number;
  outputHeight?: number;
};

type ScanPayload = {
  blurSize?: number;
};

function buildApiUrl(path: string) {
  if (!API_BASE) {
    return path;
  }

  return `${API_BASE}${path}`;
}

async function parseImageResponse(response: Response): Promise<ImageResult> {
  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json") ? await response.json() : await response.text();

  if (!response.ok) {
    const message = typeof body === "string" ? body : body.error;
    throw new Error(message || "图像处理请求失败");
  }

  return body as ImageResult;
}

export async function transformPerspective(imageFile: File, payload: TransformPayload): Promise<ImageResult> {
  const formData = new FormData();
  formData.set("image", imageFile);
  formData.set("payload", JSON.stringify(payload));

  const response = await fetch(buildApiUrl("/api/transform"), {
    method: "POST",
    body: formData,
  });

  return parseImageResponse(response);
}

export async function applyScanEffect(imageFile: File, payload: ScanPayload): Promise<ImageResult> {
  const formData = new FormData();
  formData.set("image", imageFile);
  formData.set("payload", JSON.stringify(payload));

  const response = await fetch(buildApiUrl("/api/scan"), {
    method: "POST",
    body: formData,
  });

  return parseImageResponse(response);
}
