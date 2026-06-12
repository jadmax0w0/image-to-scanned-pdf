import { Download, Minus, Plus, RefreshCcw, ScanLine, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ImageResult, SaveImageFormat } from "@/types/editor";
import { formatEstimatedSize, renderResultToBlob, SAVE_FORMAT_LABELS, SAVE_FORMATS } from "@/utils/imageExport";

type ResultCardProps = {
  title: string;
  description: string;
  icon: "crop" | "scan";
  result: ImageResult | null;
  isProcessing: boolean;
  emptyText: string;
  onDownload: (format: SaveImageFormat) => void;
  onPreview: (result: ImageResult, description: string) => void;
  note: string;
};

function ResultCard({ title, description, icon, result, isProcessing, emptyText, onDownload, onPreview, note }: ResultCardProps) {
  const Icon = icon === "crop" ? ScanLine : Sparkles;
  const accentClass = icon === "crop" ? "border-cyan-300/20 bg-cyan-300/10 text-cyan-100" : "border-amber-300/20 bg-amber-300/10 text-amber-100";
  const [estimatedSizes, setEstimatedSizes] = useState<Partial<Record<SaveImageFormat, string>>>({});

  useEffect(() => {
    let cancelled = false;

    async function estimateSizes() {
      if (!result) {
        setEstimatedSizes({});
        return;
      }

      const entries = await Promise.all(
        SAVE_FORMATS.map(async (format) => {
          try {
            const blob = await renderResultToBlob(result, format);
            return [format, formatEstimatedSize(blob.size)] as const;
          } catch {
            return [format, "估算失败"] as const;
          }
        }),
      );

      if (!cancelled) {
        setEstimatedSizes(Object.fromEntries(entries));
      }
    }

    void estimateSizes();

    return () => {
      cancelled = true;
    };
  }, [result]);

  return (
    <section className="glass-panel flex h-full flex-col p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <p className="section-label">{title}</p>
          <h2 className="mt-1 text-lg font-semibold text-white">{description}</h2>
        </div>
        <div className={`rounded-2xl border p-3 ${accentClass}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <div className="grid-surface flex min-h-[280px] flex-1 items-center justify-center rounded-[28px] border border-white/10 p-5">
        {result ? (
          <button
            type="button"
            onClick={() => onPreview(result, description)}
            className="group relative cursor-zoom-in rounded-2xl outline-none transition focus-visible:ring-2 focus-visible:ring-emerald-300/80"
            aria-label={`放大预览${description}`}
          >
            <img
              src={result.imageDataUrl}
              alt={description}
              className="max-h-[360px] w-auto rounded-2xl border border-slate-200/70 bg-white object-contain shadow-[0_30px_60px_rgba(2,12,20,0.35)] transition group-hover:scale-[1.01]"
            />
            <span className="pointer-events-none absolute inset-x-3 bottom-3 rounded-xl bg-slate-950/70 px-3 py-2 text-xs text-slate-100 opacity-0 transition group-hover:opacity-100">
              点击放大预览
            </span>
          </button>
        ) : (
          <div className="max-w-sm text-center text-sm leading-7 text-slate-300">
            {isProcessing ? "后端正在处理图像，请稍候。" : emptyText}
          </div>
        )}
      </div>

      <div className="mt-5 rounded-3xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-300">
        <div>
          <p className="font-medium text-white">输出信息</p>
          <p className="mt-1">{result ? `${result.width} × ${result.height} px` : "等待生成结果"}</p>
          <p className="mt-2 text-xs leading-6 text-slate-400">{note}</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {SAVE_FORMATS.map((format) => (
            <button
              key={format}
              type="button"
              onClick={() => onDownload(format)}
              className={`rounded-2xl border px-4 py-3 text-left transition ${result ? "border-white/10 bg-white/5 text-slate-100 hover:border-white/20 hover:bg-white/10" : "pointer-events-none border-white/10 bg-white/5 text-slate-500"}`}
              disabled={!result}
            >
              <span className="flex items-center gap-2 font-medium">
                <Download className="h-4 w-4" />
                下载 {SAVE_FORMAT_LABELS[format]}
              </span>
              <span className="mt-2 block text-xs text-slate-400">{result ? estimatedSizes[format] ?? "估算中..." : "等待结果"}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

type ResultPanelProps = {
  cropResult: ImageResult | null;
  scanResult: ImageResult | null;
  isCropProcessing: boolean;
  isScanProcessing: boolean;
  onDownloadCrop: (format: SaveImageFormat) => void;
  onDownloadScan: (format: SaveImageFormat) => void;
};

const MIN_PREVIEW_ZOOM = 0.5;
const MAX_PREVIEW_ZOOM = 5;

function clampZoom(value: number) {
  return Math.min(MAX_PREVIEW_ZOOM, Math.max(MIN_PREVIEW_ZOOM, value));
}

export default function ResultPanel({
  cropResult,
  scanResult,
  isCropProcessing,
  isScanProcessing,
  onDownloadCrop,
  onDownloadScan,
}: ResultPanelProps) {
  const [preview, setPreview] = useState<{ result: ImageResult; title: string } | null>(null);
  const [previewZoom, setPreviewZoom] = useState(1);
  const [previewOffset, setPreviewOffset] = useState({ x: 0, y: 0 });
  const [isDraggingPreview, setIsDraggingPreview] = useState(false);
  const dragStateRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);

  const closePreview = () => {
    setPreview(null);
    setPreviewZoom(1);
    setPreviewOffset({ x: 0, y: 0 });
    setIsDraggingPreview(false);
    dragStateRef.current = null;
  };

  useEffect(() => {
    if (!preview) {
      return undefined;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePreview();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [preview]);

  useEffect(() => {
    if (!preview) {
      return;
    }

    setPreviewZoom(1);
    setPreviewOffset({ x: 0, y: 0 });
    setIsDraggingPreview(false);
    dragStateRef.current = null;
  }, [preview]);

  const adjustPreviewZoom = (delta: number) => {
    setPreviewZoom((current) => clampZoom(current + delta));
  };

  const resetPreviewView = () => {
    setPreviewZoom(1);
    setPreviewOffset({ x: 0, y: 0 });
  };

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-2">
        <ResultCard
          title="第一步结果"
          description="透视裁剪后的标准矩形"
          icon="crop"
          result={cropResult}
          isProcessing={isCropProcessing}
          emptyText="这里会显示透视裁剪结果，作为第二步扫描增强的输入图像。"
          onDownload={onDownloadCrop}
          onPreview={(result, title) => setPreview({ result, title })}
          note="这里的下载格式只影响保存到本地的文件；第一步传给第二步的内部图片始终保持 JPG。"
        />
        <ResultCard
          title="第二步结果"
          description="扫描件增强后的文档图像"
          icon="scan"
          result={scanResult}
          isProcessing={isScanProcessing}
          emptyText="完成第一步后，可继续执行扫描件增强，去除阴影并提升纸张亮度。"
          onDownload={onDownloadScan}
          onPreview={(result, title) => setPreview({ result, title })}
          note="扫描件结果可直接按不同格式保存，按钮下方显示的是基于当前结果换算出的预估体积。"
        />
      </div>

      {preview ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/88 px-4 py-6 backdrop-blur-sm"
          onClick={closePreview}
          role="dialog"
          aria-modal="true"
          aria-label={preview.title}
        >
          <div
            className="relative flex max-h-full w-full max-w-6xl flex-col rounded-[28px] border border-white/10 bg-slate-950/96 p-4 shadow-[0_30px_90px_rgba(2,12,20,0.55)] sm:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="section-label">放大预览</p>
                <h3 className="mt-1 text-lg font-semibold text-white">{preview.title}</h3>
                <p className="mt-1 text-sm text-slate-400">{preview.result.width} × {preview.result.height} px</p>
                <p className="mt-2 text-xs text-slate-500">滚轮或按钮可缩放，按住拖动画面可平移。</p>
              </div>
              <div className="flex items-center gap-2">
                <div className="hidden rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-2 text-sm text-slate-300 sm:block">
                  缩放 {Math.round(previewZoom * 100)}%
                </div>
                <button
                  type="button"
                  onClick={() => adjustPreviewZoom(-0.25)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10"
                  aria-label="缩小预览"
                >
                  <Minus className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustPreviewZoom(0.25)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10"
                  aria-label="放大预览"
                >
                  <Plus className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={resetPreviewView}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10"
                  aria-label="重置预览位置与缩放"
                >
                  <RefreshCcw className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={closePreview}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-slate-100 transition hover:bg-white/10"
                  aria-label="关闭放大预览"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div
              className={`grid-surface relative flex min-h-[320px] flex-1 items-center justify-center overflow-hidden rounded-[24px] border border-white/10 p-4 sm:p-6 ${isDraggingPreview ? "cursor-grabbing" : "cursor-grab"}`}
              onWheel={(event) => {
                event.preventDefault();
                adjustPreviewZoom(event.deltaY > 0 ? -0.2 : 0.2);
              }}
              onPointerDown={(event) => {
                dragStateRef.current = {
                  startX: event.clientX,
                  startY: event.clientY,
                  originX: previewOffset.x,
                  originY: previewOffset.y,
                };
                setIsDraggingPreview(true);
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!dragStateRef.current) {
                  return;
                }

                const deltaX = event.clientX - dragStateRef.current.startX;
                const deltaY = event.clientY - dragStateRef.current.startY;
                setPreviewOffset({
                  x: dragStateRef.current.originX + deltaX,
                  y: dragStateRef.current.originY + deltaY,
                });
              }}
              onPointerUp={(event) => {
                dragStateRef.current = null;
                setIsDraggingPreview(false);
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  event.currentTarget.releasePointerCapture(event.pointerId);
                }
              }}
              onPointerCancel={(event) => {
                dragStateRef.current = null;
                setIsDraggingPreview(false);
                if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                  event.currentTarget.releasePointerCapture(event.pointerId);
                }
              }}
            >
              <img
                src={preview.result.imageDataUrl}
                alt={preview.title}
                draggable={false}
                className="max-h-full max-w-full select-none rounded-2xl border border-slate-200/70 bg-white object-contain shadow-[0_24px_60px_rgba(2,12,20,0.38)]"
                style={{
                  transform: `translate(${previewOffset.x}px, ${previewOffset.y}px) scale(${previewZoom})`,
                  transformOrigin: "center center",
                  transition: isDraggingPreview ? "none" : "transform 120ms ease-out",
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
