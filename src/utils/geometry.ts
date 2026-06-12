import type { Point } from "@/types/editor";

const MIN_OUTPUT_EDGE = 80;

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function clampPoint(point: Point, bounds: { width: number; height: number }): Point {
  return {
    x: clamp(point.x, 0, bounds.width),
    y: clamp(point.y, 0, bounds.height),
  };
}

export function createInsetPoints(width: number, height: number, ratio = 0.08): [Point, Point, Point, Point] {
  const insetX = Math.max(24, width * ratio);
  const insetY = Math.max(24, height * ratio);

  return [
    { x: insetX, y: insetY },
    { x: width - insetX, y: insetY },
    { x: width - insetX, y: height - insetY },
    { x: insetX, y: height - insetY },
  ];
}

export function distance(a: Point, b: Point) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function orderQuadPoints(points: Point[]): [Point, Point, Point, Point] {
  if (points.length !== 4) {
    throw new Error("必须提供四个裁剪点");
  }

  const sums = points.map((point) => point.x + point.y);
  const diffs = points.map((point) => point.x - point.y);

  const topLeft = points[sums.indexOf(Math.min(...sums))];
  const bottomRight = points[sums.indexOf(Math.max(...sums))];
  const topRight = points[diffs.indexOf(Math.max(...diffs))];
  const bottomLeft = points[diffs.indexOf(Math.min(...diffs))];

  return [topLeft, topRight, bottomRight, bottomLeft].map((point) => ({ ...point })) as [Point, Point, Point, Point];
}

export function deriveOutputSize(points: Point[]) {
  const [topLeft, topRight, bottomRight, bottomLeft] = orderQuadPoints(points);
  const width = Math.max(distance(topLeft, topRight), distance(bottomLeft, bottomRight));
  const height = Math.max(distance(topLeft, bottomLeft), distance(topRight, bottomRight));

  return {
    width: Math.max(MIN_OUTPUT_EDGE, Math.round(width)),
    height: Math.max(MIN_OUTPUT_EDGE, Math.round(height)),
  };
}

export function getContainRect(
  imageWidth: number,
  imageHeight: number,
  canvasWidth: number,
  canvasHeight: number,
  padding = 28,
) {
  const availableWidth = Math.max(1, canvasWidth - padding * 2);
  const availableHeight = Math.max(1, canvasHeight - padding * 2);
  const scale = Math.min(availableWidth / imageWidth, availableHeight / imageHeight);
  const width = imageWidth * scale;
  const height = imageHeight * scale;

  return {
    x: (canvasWidth - width) / 2,
    y: (canvasHeight - height) / 2,
    width,
    height,
    scale,
  };
}

export function imageToCanvas(
  point: Point,
  imageSize: { width: number; height: number },
  rect: { x: number; y: number; width: number; height: number },
): Point {
  return {
    x: rect.x + (point.x / imageSize.width) * rect.width,
    y: rect.y + (point.y / imageSize.height) * rect.height,
  };
}

export function canvasToImage(
  point: Point,
  imageSize: { width: number; height: number },
  rect: { x: number; y: number; width: number; height: number },
): Point {
  return {
    x: ((point.x - rect.x) / rect.width) * imageSize.width,
    y: ((point.y - rect.y) / rect.height) * imageSize.height,
  };
}

export function isPointNear(a: Point, b: Point, radius: number) {
  return distance(a, b) <= radius;
}
