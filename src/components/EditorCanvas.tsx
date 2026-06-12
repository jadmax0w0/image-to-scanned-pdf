import { useEffect, useMemo, useRef, useState } from "react";
import type { EditorImage, Point } from "@/types/editor";
import { canvasToImage, getContainRect, imageToCanvas, isPointNear } from "@/utils/geometry";

type EditorCanvasProps = {
  image: EditorImage | null;
  points: Point[];
  outputWidth: number;
  outputHeight: number;
  onPointChange: (index: number, point: Point) => void;
};

const HANDLE_RADIUS = 11;
const OUTPUT_PREVIEW_GAP = 18;
const OUTPUT_PREVIEW_PADDING = 26;

function clampValue(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function getOutputPreviewRect(
  canvasSize: { width: number; height: number },
  containRect: { x: number; y: number; width: number; height: number },
  outputWidth: number,
  outputHeight: number,
) {
  if (outputWidth <= 0 || outputHeight <= 0) {
    return null;
  }

  const rightSpace = canvasSize.width - (containRect.x + containRect.width) - OUTPUT_PREVIEW_PADDING;
  if (rightSpace < 96) {
    return null;
  }

  const maxWidth = Math.min(180, canvasSize.width * 0.24, rightSpace - 8);
  const maxHeight = Math.max(88, Math.min(260, containRect.height * 0.66, canvasSize.height - OUTPUT_PREVIEW_PADDING * 3 - 34));

  if (maxWidth < 48 || maxHeight < 48) {
    return null;
  }

  const aspectRatio = outputWidth / outputHeight;
  let width = maxWidth;
  let height = width / aspectRatio;

  if (height > maxHeight) {
    height = maxHeight;
    width = height * aspectRatio;
  }

  const x = containRect.x + containRect.width + Math.max(10, (rightSpace - width) / 2);
  const y = clampValue(containRect.y + (containRect.height - height) / 2, OUTPUT_PREVIEW_PADDING + 18, canvasSize.height - OUTPUT_PREVIEW_PADDING - height);

  return { x, y, width, height };
}

function drawBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#071019";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(72, 227, 192, 0.09)";
  ctx.lineWidth = 1;

  for (let x = 0; x <= width; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  for (let y = 0; y <= height; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
}

export default function EditorCanvas({ image, points, outputWidth, outputHeight, onPointChange }: EditorCanvasProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activePointRef = useRef<number | null>(null);
  const [canvasSize, setCanvasSize] = useState({ width: 920, height: 640 });
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    const element = frameRef.current;
    if (!element) {
      return undefined;
    }

    const updateSize = () => {
      const nextWidth = Math.max(320, Math.floor(element.clientWidth));
      const nextHeight = Math.max(420, Math.min(760, Math.floor(nextWidth * 0.72)));
      setCanvasSize({ width: nextWidth, height: nextHeight });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(element);

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!image) {
      setLoadedImage(null);
      return undefined;
    }

    const nextImage = new Image();
    nextImage.src = image.objectUrl;
    nextImage.onload = () => setLoadedImage(nextImage);

    return () => {
      nextImage.onload = null;
    };
  }, [image]);

  const containRect = useMemo(() => {
    if (!image) {
      return null;
    }

    return getContainRect(image.width, image.height, canvasSize.width, canvasSize.height);
  }, [canvasSize.height, canvasSize.width, image]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(canvasSize.width * ratio);
    canvas.height = Math.floor(canvasSize.height * ratio);
    canvas.style.width = `${canvasSize.width}px`;
    canvas.style.height = `${canvasSize.height}px`;

    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawBackdrop(context, canvasSize.width, canvasSize.height);

    if (!image || !loadedImage || !containRect) {
      context.fillStyle = "rgba(233, 244, 255, 0.8)";
      context.font = '600 16px "Avenir Next", "PingFang SC", sans-serif';
      context.fillText("上传图片后，这里会出现可拖拽的透视裁剪工作区。", 34, canvasSize.height / 2);
      return;
    }

    context.save();
    context.shadowColor = "rgba(0, 0, 0, 0.38)";
    context.shadowBlur = 34;
    context.drawImage(loadedImage, containRect.x, containRect.y, containRect.width, containRect.height);
    context.restore();

    context.fillStyle = "rgba(2, 12, 20, 0.62)";
    context.fillRect(containRect.x, containRect.y, containRect.width, containRect.height);

    const outputPreviewRect = getOutputPreviewRect(canvasSize, containRect, outputWidth, outputHeight);
    if (outputPreviewRect) {
      context.save();
      context.fillStyle = "rgba(72, 227, 192, 0.08)";
      context.strokeStyle = "rgba(155, 244, 225, 0.72)";
      context.lineWidth = 1.5;
      context.shadowColor = "rgba(72, 227, 192, 0.18)";
      context.shadowBlur = 18;
      context.fillRect(outputPreviewRect.x, outputPreviewRect.y, outputPreviewRect.width, outputPreviewRect.height);
      context.setLineDash([8, 7]);
      context.strokeRect(outputPreviewRect.x, outputPreviewRect.y, outputPreviewRect.width, outputPreviewRect.height);
      context.setLineDash([]);
      context.restore();

      context.save();
      context.fillStyle = "rgba(233, 244, 255, 0.88)";
      context.font = '600 12px "Avenir Next", "PingFang SC", sans-serif';
      context.fillText("输出尺寸预览", outputPreviewRect.x, outputPreviewRect.y - 12);
      context.fillStyle = "rgba(176, 199, 224, 0.88)";
      context.font = '500 11px "Avenir Next", "PingFang SC", sans-serif';
      context.fillText(`${outputWidth} × ${outputHeight}`, outputPreviewRect.x, outputPreviewRect.y + outputPreviewRect.height + OUTPUT_PREVIEW_GAP);
      context.restore();
    }

    const canvasPoints = points.map((point) => imageToCanvas(point, image, containRect));

    context.save();
    context.beginPath();
    canvasPoints.forEach((point, index) => {
      if (index === 0) {
        context.moveTo(point.x, point.y);
      } else {
        context.lineTo(point.x, point.y);
      }
    });
    context.closePath();
    context.clip();
    context.drawImage(loadedImage, containRect.x, containRect.y, containRect.width, containRect.height);
    context.restore();

    context.beginPath();
    canvasPoints.forEach((point, index) => {
      if (index === 0) {
        context.moveTo(point.x, point.y);
      } else {
        context.lineTo(point.x, point.y);
      }
    });
    context.closePath();
    context.lineWidth = 2.5;
    context.strokeStyle = "#48e3c0";
    context.stroke();

    context.setLineDash([6, 8]);
    context.strokeStyle = "rgba(245, 250, 255, 0.45)";
    context.strokeRect(containRect.x, containRect.y, containRect.width, containRect.height);
    context.setLineDash([]);

    const labels = ["A", "B", "C", "D"];
    canvasPoints.forEach((point, index) => {
      context.beginPath();
      context.fillStyle = "#071019";
      context.strokeStyle = "#48e3c0";
      context.lineWidth = 4;
      context.arc(point.x, point.y, HANDLE_RADIUS, 0, Math.PI * 2);
      context.fill();
      context.stroke();

      context.fillStyle = "#f4fbff";
      context.font = '700 12px "Avenir Next", "PingFang SC", sans-serif';
      context.fillText(labels[index], point.x - 4, point.y + 4);
    });
  }, [canvasSize, containRect, image, loadedImage, outputHeight, outputWidth, points]);

  const getPointerPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return null;
    }

    const bounds = canvas.getBoundingClientRect();
    return {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!image || !containRect) {
      return;
    }

    const pointerPoint = getPointerPoint(event);
    if (!pointerPoint) {
      return;
    }

    const canvasPoints = points.map((point) => imageToCanvas(point, image, containRect));
    const targetIndex = canvasPoints.findIndex((point) => isPointNear(point, pointerPoint, 18));

    if (targetIndex === -1) {
      return;
    }

    activePointRef.current = targetIndex;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!image || !containRect || activePointRef.current === null) {
      return;
    }

    const pointerPoint = getPointerPoint(event);
    if (!pointerPoint) {
      return;
    }

    const imagePoint = canvasToImage(pointerPoint, image, containRect);
    onPointChange(activePointRef.current, imagePoint);
  };

  const releasePointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    activePointRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <div className="glass-panel overflow-hidden p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="section-label">原图编辑画布</p>
          <h2 className="mt-1 text-lg font-semibold text-white">拖拽四个角点，圈定待矫正的四边形</h2>
        </div>
        <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
          鼠标或触控拖拽均可
        </span>
      </div>

      <div ref={frameRef} className="grid-surface rounded-[26px] border border-white/10 bg-[#030b12] p-2 sm:p-3">
        <canvas
          ref={canvasRef}
          className="block w-full touch-none rounded-[22px]"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={releasePointer}
          onPointerCancel={releasePointer}
          aria-label="图片透视裁剪编辑画布"
        />
      </div>
    </div>
  );
}
