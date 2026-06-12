import { ArrowLeft, FileArchive, FileDown, FileText, ImageIcon, Maximize, Minimize, RotateCw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useEditorStore } from "@/store/editorStore";
import type { PdfExportOptions, PdfLayoutMode, PdfOrientation, PdfPageImageFormat, PdfPaperSize } from "@/types/editor";
import { formatPdfEstimate, createPdfDocument, getPaperLabel } from "@/utils/pdfExport";

const PAPER_OPTIONS: Array<{ value: PdfPaperSize; label: string }> = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "美国信纸" },
  { value: "legal", label: "Legal" },
  { value: "a5", label: "A5" },
];

const ORIENTATION_OPTIONS: Array<{ value: PdfOrientation; label: string }> = [
  { value: "portrait", label: "纵向" },
  { value: "landscape", label: "横向" },
];

const IMAGE_FORMAT_OPTIONS: Array<{ value: PdfPageImageFormat; label: string }> = [
  { value: "jpg", label: "JPG 页面图像" },
  { value: "png", label: "PNG 页面图像" },
];

const LAYOUT_OPTIONS: Array<{ value: PdfLayoutMode; label: string; description: string; icon: typeof Minimize }> = [
  { value: "fit", label: "完整适配页面", description: "完整显示整张图像，必要时在留白区域保留空白。", icon: Minimize },
  { value: "fill", label: "铺满页面", description: "尽量铺满可用页面区域，必要时对图像进行居中裁切。", icon: Maximize },
];

const DEFAULT_OPTIONS: PdfExportOptions = {
  paperSize: "a4",
  orientation: "portrait",
  pageImageFormat: "jpg",
  layoutMode: "fit",
  marginMm: 10,
  enableCompression: true,
  jpegQuality: 82,
  scalePercent: 85,
};

type PdfEstimate = {
  pdfSizeLabel: string;
  imageSizeLabel: string;
  imageWidth: number;
  imageHeight: number;
};

type PdfFormatEstimateMap = Partial<Record<PdfPageImageFormat, string>>;

export default function PdfExport() {
  const cropResult = useEditorStore((state) => state.cropResult);
  const scanResult = useEditorStore((state) => state.scanResult);
  const setStatus = useEditorStore((state) => state.setStatus);
  const setError = useEditorStore((state) => state.setError);
  const [options, setOptions] = useState<PdfExportOptions>(DEFAULT_OPTIONS);
  const [estimate, setEstimate] = useState<PdfEstimate | null>(null);
  const [formatEstimates, setFormatEstimates] = useState<PdfFormatEstimateMap>({});
  const [isEstimating, setIsEstimating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const sourceResult = scanResult ?? cropResult;
  const sourceLabel = scanResult ? "第二步扫描增强结果" : cropResult ? "第一步透视裁剪结果" : null;

  useEffect(() => {
    if (!sourceResult) {
      setEstimate(null);
      setFormatEstimates({});
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setIsEstimating(true);
      try {
        const documents = await Promise.all(
          IMAGE_FORMAT_OPTIONS.map(async (option) => {
            const nextOptions = { ...options, pageImageFormat: option.value };
            const pdfDocument = await createPdfDocument(sourceResult, nextOptions);
            return [option.value, pdfDocument] as const;
          }),
        );
        if (cancelled) {
          return;
        }

        const estimateMap = Object.fromEntries(
          documents.map(([format, pdfDocument]) => [format, formatPdfEstimate(pdfDocument.pdfBlob.size)]),
        ) as PdfFormatEstimateMap;
        const selectedDocument = documents.find(([format]) => format === options.pageImageFormat)?.[1];

        setFormatEstimates(estimateMap);
        setEstimate(
          selectedDocument
            ? {
                pdfSizeLabel: formatPdfEstimate(selectedDocument.pdfBlob.size),
                imageSizeLabel: formatPdfEstimate(selectedDocument.embeddedImageBlob.size),
                imageWidth: selectedDocument.embeddedImageWidth,
                imageHeight: selectedDocument.embeddedImageHeight,
              }
            : null,
        );
      } catch {
        if (!cancelled) {
          setEstimate(null);
          setFormatEstimates({});
        }
      } finally {
        if (!cancelled) {
          setIsEstimating(false);
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [options, sourceResult]);

  const summaryText = useMemo(() => {
    const parts = [
      getPaperLabel(options.paperSize),
      options.orientation === "portrait" ? "纵向" : "横向",
      options.pageImageFormat.toUpperCase(),
      options.layoutMode === "fit" ? "完整适配" : "铺满页面",
      `边距 ${options.marginMm} mm`,
    ];

    if (options.enableCompression) {
      parts.push(`压缩 ${options.scalePercent}%`);
      if (options.pageImageFormat === "jpg") {
        parts.push(`质量 ${options.jpegQuality}`);
      }
    } else {
      parts.push("无二次压缩");
    }

    return parts.join(" / ");
  }, [options]);

  const handleExport = async () => {
    if (!sourceResult) {
      setError("请先回到工作台，完成至少一步图像处理后再导出 PDF。");
      return;
    }

    setIsExporting(true);
    try {
      const pdfDocument = await createPdfDocument(sourceResult, options);
      const objectUrl = URL.createObjectURL(pdfDocument.pdfBlob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = `document-export-${options.paperSize}-${options.orientation}.pdf`;
      link.click();
      URL.revokeObjectURL(objectUrl);
      setStatus("第三步完成，PDF 已开始下载。");
    } catch (exportError) {
      setError(exportError instanceof Error ? exportError.message : "PDF 导出失败，请稍后重试。");
    } finally {
      setIsExporting(false);
    }
  };

  if (!sourceResult || !sourceLabel) {
    return (
      <main className="min-h-screen px-4 py-6 text-slate-100 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto flex max-w-5xl flex-col gap-6">
          <section className="glass-panel p-6 sm:p-8">
            <p className="section-label">第三步</p>
            <h1 className="mt-2 text-3xl font-semibold text-white">导出 PDF</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300">
              当前还没有可用于导出的处理结果。请先回到工作台，完成透视裁剪或扫描增强，再进入此页面导出 PDF。
            </p>
            <Link
              to="/"
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-emerald-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200"
            >
              <ArrowLeft className="h-4 w-4" />
              返回工作台
            </Link>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-4 py-6 text-slate-100 sm:px-6 lg:px-10 lg:py-10">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
        <section className="glass-panel overflow-hidden px-6 py-6 sm:px-8 sm:py-8">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.28em] text-emerald-200/90">
                <FileText className="h-4 w-4" />
                Step 3 PDF Export
              </div>
              <h1 className="mt-5 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">第三步导出 PDF</h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                独立设置纸张规格、方向、排版模式、打印留白边距、PDF 页面图像格式以及二次压缩参数，生成更适合打印、归档或分享的 PDF 文档。
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-slate-100 transition hover:bg-white/10"
                >
                  <ArrowLeft className="h-4 w-4" />
                  返回前两步工作台
                </Link>
              </div>
            </div>

            <div className="grid gap-3 rounded-[28px] border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-3">
              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-4">
                <ImageIcon className="h-5 w-5 text-emerald-200" />
                <p className="mt-4 text-xs uppercase tracking-[0.22em] text-slate-400">来源结果</p>
                <p className="mt-2 text-sm font-medium text-white">{sourceLabel}</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-4">
                <RotateCw className="h-5 w-5 text-emerald-200" />
                <p className="mt-4 text-xs uppercase tracking-[0.22em] text-slate-400">当前配置</p>
                <p className="mt-2 text-sm font-medium text-white">{summaryText}</p>
              </div>
              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-4">
                <FileArchive className="h-5 w-5 text-emerald-200" />
                <p className="mt-4 text-xs uppercase tracking-[0.22em] text-slate-400">预计 PDF</p>
                <p className="mt-2 text-sm font-medium text-white">{isEstimating ? "估算中..." : estimate?.pdfSizeLabel ?? "待估算"}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_420px]">
          <section className="glass-panel flex flex-col p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <p className="section-label">PDF 预览来源</p>
                <h2 className="mt-1 text-lg font-semibold text-white">{sourceLabel}</h2>
              </div>
              <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-emerald-200">
                <FileText className="h-5 w-5" />
              </div>
            </div>

            <div className="grid-surface flex min-h-[420px] flex-1 items-center justify-center rounded-[28px] border border-white/10 p-6">
              <img
                src={sourceResult.imageDataUrl}
                alt={sourceLabel}
                className="max-h-[620px] w-auto rounded-2xl border border-slate-200/70 bg-white object-contain shadow-[0_30px_60px_rgba(2,12,20,0.35)]"
              />
            </div>
          </section>

          <aside className="glass-panel flex h-full flex-col gap-5 p-5 sm:p-6">
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="inline-flex w-full items-center justify-center gap-3 rounded-[24px] bg-emerald-300 px-5 py-4 text-base font-semibold text-slate-950 shadow-[0_18px_40px_rgba(72,227,192,0.2)] transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FileDown className="h-5 w-5" />
              {isExporting ? "正在导出 PDF..." : "导出 PDF"}
            </button>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-sm font-medium text-slate-200">纸张设置</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">纸张大小</span>
                  <select
                    value={options.paperSize}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-300"
                    onChange={(event) => setOptions((current) => ({ ...current, paperSize: event.target.value as PdfPaperSize }))}
                  >
                    {PAPER_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">方向</span>
                  <select
                    value={options.orientation}
                    className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-300"
                    onChange={(event) => setOptions((current) => ({ ...current, orientation: event.target.value as PdfOrientation }))}
                  >
                    {ORIENTATION_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="mt-4 block space-y-2">
                <span className="text-xs uppercase tracking-[0.24em] text-slate-400">打印留白边距 {options.marginMm} mm</span>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={options.marginMm}
                  className="w-full accent-emerald-300"
                  onChange={(event) => setOptions((current) => ({ ...current, marginMm: Number(event.target.value) }))}
                />
              </label>
              <p className="mt-3 text-xs leading-6 text-slate-400">边距越大，页面四周留白越多，更适合打印装订或手写批注。</p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-sm font-medium text-slate-200">页面排版模式</p>
              <div className="mt-4 grid gap-3">
                {LAYOUT_OPTIONS.map((option) => {
                  const selected = options.layoutMode === option.value;
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className={`rounded-2xl border px-4 py-3 text-left transition ${selected ? "border-emerald-300/60 bg-emerald-300/10 text-white" : "border-white/10 bg-slate-950/40 text-slate-300 hover:bg-white/5"}`}
                      onClick={() => setOptions((current) => ({ ...current, layoutMode: option.value }))}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <Icon className="h-4 w-4" />
                        {option.label}
                      </span>
                      <span className="mt-1 block text-xs leading-6 text-slate-400">{option.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-sm font-medium text-slate-200">PDF 页面图像</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {IMAGE_FORMAT_OPTIONS.map((option) => {
                  const selected = options.pageImageFormat === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      className={`rounded-2xl border px-4 py-3 text-left transition ${selected ? "border-emerald-300/60 bg-emerald-300/10 text-white" : "border-white/10 bg-slate-950/40 text-slate-300 hover:bg-white/5"}`}
                      onClick={() => setOptions((current) => ({ ...current, pageImageFormat: option.value }))}
                    >
                      <span className="block font-medium">{option.label}</span>
                      <span className="mt-1 block text-xs text-slate-400">{isEstimating ? "估算中..." : formatEstimates[option.value] ?? "待估算"}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-3 text-xs leading-6 text-slate-400">JPG 往往更小，适合文档照片；PNG 更适合对无损边缘保真有要求的场景。</p>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-slate-200">二次压缩</p>
                <button
                  type="button"
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${options.enableCompression ? "bg-emerald-300 text-slate-950" : "border border-white/10 bg-white/5 text-slate-300"}`}
                  onClick={() => setOptions((current) => ({ ...current, enableCompression: !current.enableCompression }))}
                >
                  {options.enableCompression ? "已开启" : "已关闭"}
                </button>
              </div>

              <div className={`mt-4 space-y-4 ${options.enableCompression ? "" : "opacity-60"}`}>
                <label className="block space-y-2">
                  <span className="text-xs uppercase tracking-[0.24em] text-slate-400">缩放比例 {options.scalePercent}%</span>
                  <input
                    type="range"
                    min={40}
                    max={100}
                    step={5}
                    value={options.scalePercent}
                    disabled={!options.enableCompression}
                    className="w-full accent-emerald-300"
                    onChange={(event) => setOptions((current) => ({ ...current, scalePercent: Number(event.target.value) }))}
                  />
                </label>

                {options.pageImageFormat === "jpg" ? (
                  <label className="block space-y-2">
                    <span className="text-xs uppercase tracking-[0.24em] text-slate-400">JPG 质量 {options.jpegQuality}</span>
                    <input
                      type="range"
                      min={35}
                      max={95}
                      step={5}
                      value={options.jpegQuality}
                      disabled={!options.enableCompression}
                      className="w-full accent-amber-300"
                      onChange={(event) => setOptions((current) => ({ ...current, jpegQuality: Number(event.target.value) }))}
                    />
                  </label>
                ) : null}
              </div>

              <p className="mt-3 text-xs leading-6 text-slate-400">
                开启后会先缩放页面图像，再按所选格式重新编码，从而减小 PDF 体积。下方显示的是基于当前参数实时估算出的最终大小。
              </p>
            </div>

            <div className="rounded-3xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-100">
              <p className="font-medium">导出估算</p>
              <div className="mt-3 space-y-2">
                <p>页面图像尺寸：{estimate ? `${estimate.imageWidth} × ${estimate.imageHeight} px` : "估算中..."}</p>
                <p>页面图像体积：{isEstimating ? "估算中..." : estimate?.imageSizeLabel ?? "待估算"}</p>
                <p>最终 PDF 体积：{isEstimating ? "估算中..." : estimate?.pdfSizeLabel ?? "待估算"}</p>
                <p>排版模式：{options.layoutMode === "fit" ? "完整适配页面" : "铺满页面"}</p>
                <p>打印边距：{options.marginMm} mm</p>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
