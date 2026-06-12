import { Aperture, FileText, Focus, MoveDiagonal2, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import ControlPanel from "@/components/ControlPanel";
import EditorCanvas from "@/components/EditorCanvas";
import ResultPanel from "@/components/ResultPanel";
import { useEditorStore } from "@/store/editorStore";
import type { EditorImage, SaveImageFormat } from "@/types/editor";
import { applyScanEffect, transformPerspective } from "@/utils/api";
import { downloadResultImage } from "@/utils/imageExport";
import { deriveOutputSize, orderQuadPoints } from "@/utils/geometry";

async function loadImageMetadata(file: File, objectUrl: string): Promise<EditorImage> {
  const image = new Image();
  image.src = objectUrl;

  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("图片读取失败，请尝试其他文件。"));
  });

  return {
    file,
    fileName: file.name,
    fileType: file.type,
    width: image.naturalWidth,
    height: image.naturalHeight,
    objectUrl,
  };
}

async function dataUrlToFile(dataUrl: string, fileName: string) {
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  return new File([blob], fileName, { type: blob.type || "image/png" });
}

export default function Home() {
  const navigate = useNavigate();
  const image = useEditorStore((state) => state.image);
  const points = useEditorStore((state) => state.points);
  const outputWidth = useEditorStore((state) => state.outputWidth);
  const outputHeight = useEditorStore((state) => state.outputHeight);
  const blurSize = useEditorStore((state) => state.blurSize);
  const cropResult = useEditorStore((state) => state.cropResult);
  const scanResult = useEditorStore((state) => state.scanResult);
  const activeStep = useEditorStore((state) => state.activeStep);
  const status = useEditorStore((state) => state.status);
  const error = useEditorStore((state) => state.error);
  const isProcessing = useEditorStore((state) => state.isProcessing);
  const setImage = useEditorStore((state) => state.setImage);
  const updatePoint = useEditorStore((state) => state.updatePoint);
  const resetPoints = useEditorStore((state) => state.resetPoints);
  const applySuggestedSize = useEditorStore((state) => state.applySuggestedSize);
  const setOutputWidth = useEditorStore((state) => state.setOutputWidth);
  const setOutputHeight = useEditorStore((state) => state.setOutputHeight);
  const setBlurSize = useEditorStore((state) => state.setBlurSize);
  const setCropResult = useEditorStore((state) => state.setCropResult);
  const setScanResult = useEditorStore((state) => state.setScanResult);
  const setActiveStep = useEditorStore((state) => state.setActiveStep);
  const setStatus = useEditorStore((state) => state.setStatus);
  const setError = useEditorStore((state) => state.setError);
  const startProcessing = useEditorStore((state) => state.startProcessing);
  const finishProcessing = useEditorStore((state) => state.finishProcessing);
  const clearImage = useEditorStore((state) => state.clearImage);

  const imageObjectUrl = image?.objectUrl;

  const recommendedSize = useMemo(() => {
    if (points.length !== 4) {
      return null;
    }

    return deriveOutputSize(points);
  }, [points]);

  const hasPdfSource = !!(scanResult ?? cropResult);

  const runCrop = async (options?: { startMessage?: string; finishMessage?: string }) => {
    if (!image || points.length !== 4) {
      throw new Error("请先上传图片并确认四个裁剪点。");
    }

    const orderedPoints = orderQuadPoints(points);
    const suggestedSize = deriveOutputSize(orderedPoints);
    setActiveStep("crop");
    startProcessing(options?.startMessage ?? "正在执行第一步：透视裁剪...");

    const response = await transformPerspective(image.file, {
      points: orderedPoints,
      outputWidth: outputWidth || suggestedSize.width,
      outputHeight: outputHeight || suggestedSize.height,
    });

    setCropResult(response);
    finishProcessing(options?.finishMessage ?? `第一步完成，已生成 ${response.width} × ${response.height} px 的透视裁剪结果。`);
    return response;
  };

  const runScan = async (sourceDataUrl: string, options?: { startMessage?: string; finishMessage?: string }) => {
    setActiveStep("scan");
    startProcessing(options?.startMessage ?? "正在执行第二步：转扫描件...");

    const cropFile = await dataUrlToFile(sourceDataUrl, "perspective-crop.jpg");
    const response = await applyScanEffect(cropFile, { blurSize });
    setScanResult(response);
    finishProcessing(options?.finishMessage ?? `第二步完成，已生成 ${response.width} × ${response.height} px 的扫描件结果。`);
    return response;
  };

  const handleSelectFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("请选择图片文件后再继续。");
      return;
    }

    const objectUrl = URL.createObjectURL(file);

    try {
      setStatus("正在读取图片并初始化裁剪点...");
      const nextImage = await loadImageMetadata(file, objectUrl);
      const previousObjectUrl = image?.objectUrl;
      setImage(nextImage);
      if (previousObjectUrl && previousObjectUrl !== objectUrl) {
        URL.revokeObjectURL(previousObjectUrl);
      }
    } catch (uploadError) {
      URL.revokeObjectURL(objectUrl);
      setError(uploadError instanceof Error ? uploadError.message : "图片加载失败，请稍后重试。");
    }
  };

  const handleTransform = async () => {
    try {
      await runCrop();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "透视裁剪失败，请稍后重试。");
    }
  };

  const handleApplyScan = async () => {
    if (!cropResult) {
      setError("请先完成第一步透视裁剪。");
      return;
    }

    try {
      await runScan(cropResult.imageDataUrl);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "扫描件增强失败，请稍后重试。");
    }
  };

  const handleRunFullWorkflow = async () => {
    try {
      const cropResponse = await runCrop({
        startMessage: "正在执行完整流程：第一步透视裁剪...",
        finishMessage: "第一步完成，正在衔接第二步扫描增强...",
      });
      await runScan(cropResponse.imageDataUrl, {
        startMessage: "正在执行完整流程：第二步扫描增强...",
        finishMessage: "完整流程完成，已生成透视裁剪结果与扫描件结果。",
      });
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "一键执行失败，请稍后重试。");
    }
  };

  const handleClearWorkspace = () => {
    if (imageObjectUrl) {
      URL.revokeObjectURL(imageObjectUrl);
    }
    clearImage();
  };

  const handleDownloadCrop = async (format: SaveImageFormat) => {
    if (!cropResult) {
      return;
    }

    try {
      await downloadResultImage(cropResult, format, `perspective-crop.${format}`);
      setStatus(`已按 ${format.toUpperCase()} 导出第一步结果。传给第二步的内部图片仍保持 JPG。`);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "第一步结果导出失败，请稍后重试。");
    }
  };

  const handleDownloadScan = async (format: SaveImageFormat) => {
    if (!scanResult) {
      return;
    }

    try {
      await downloadResultImage(scanResult, format, `scanned-document.${format}`);
      setStatus(`已按 ${format.toUpperCase()} 导出第二步结果。`);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : "第二步结果导出失败，请稍后重试。");
    }
  };

  return (
    <main className="min-h-screen px-4 py-6 text-slate-100 sm:px-6 lg:px-10 lg:py-10">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-6">
        <section className="glass-panel overflow-hidden px-6 py-6 sm:px-8 sm:py-8">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/80 to-transparent" />
          <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs uppercase tracking-[0.28em] text-emerald-200/90">
                <Aperture className="h-4 w-4" />
                Perspective Crop Studio
              </div>
              <h1 className="mt-5 max-w-3xl text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                第一步透视裁剪，
                <span className="bg-gradient-to-r from-emerald-200 via-cyan-200 to-white bg-clip-text text-transparent"> 第二步转扫描件，第三步导出 PDF</span>
              </h1>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-slate-300 sm:text-base">
                先对不规则四边形区域做透视矫正，再使用 Python + OpenCV 复刻“高斯模糊 + 划分混合”流程生成扫描件，最后进入独立页面导出 PDF。
              </p>
            </div>

            <div className="grid gap-3 rounded-[28px] border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-4">
              {[
                { icon: Focus, label: "第一步", value: cropResult ? "裁剪完成" : "透视裁剪" },
                { icon: MoveDiagonal2, label: "输出尺寸", value: recommendedSize ? `${recommendedSize.width} × ${recommendedSize.height}` : "等待图片" },
                { icon: Sparkles, label: "第二步", value: scanResult ? "扫描完成" : isProcessing && activeStep === "scan" ? "增强中" : "待执行" },
                { icon: FileText, label: "第三步", value: hasPdfSource ? "可导出 PDF" : "等待结果" },
              ].map((item) => (
                <div key={item.label} className="rounded-3xl border border-white/10 bg-slate-950/40 p-4">
                  <item.icon className="h-5 w-5 text-emerald-200" />
                  <p className="mt-4 text-xs uppercase tracking-[0.22em] text-slate-400">{item.label}</p>
                  <p className="mt-2 text-sm font-medium text-white">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.35fr)_400px]">
          <EditorCanvas image={image} points={points} outputWidth={outputWidth} outputHeight={outputHeight} onPointChange={updatePoint} />
          <ControlPanel
            image={image}
            outputWidth={outputWidth}
            outputHeight={outputHeight}
            blurSize={blurSize}
            activeStep={activeStep}
            hasCropResult={!!cropResult}
            isProcessing={isProcessing}
            status={status}
            error={error}
            onSelectFile={handleSelectFile}
            onOutputWidthChange={setOutputWidth}
            onOutputHeightChange={setOutputHeight}
            onBlurSizeChange={setBlurSize}
            onResetPoints={resetPoints}
            onSuggestedSize={applySuggestedSize}
            onRunFullWorkflow={handleRunFullWorkflow}
            onTransform={handleTransform}
            onApplyScan={handleApplyScan}
            onClearWorkspace={handleClearWorkspace}
          />
        </section>

        <section className="grid gap-6">
          <ResultPanel
            cropResult={cropResult}
            scanResult={scanResult}
            isCropProcessing={isProcessing && activeStep === "crop"}
            isScanProcessing={isProcessing && activeStep === "scan"}
            onDownloadCrop={handleDownloadCrop}
            onDownloadScan={handleDownloadScan}
          />
          <div className="glass-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="section-label">第三步</p>
              <h2 className="mt-1 text-lg font-semibold text-white">进入独立 PDF 导出页面</h2>
              <p className="mt-2 text-sm leading-7 text-slate-300">
                在新页面中设置纸张大小、方向、页面图像格式和二次压缩参数，并查看最终 PDF 文件大小估算。
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/pdf-export")}
              disabled={!hasPdfSource}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileText className="h-4 w-4" />
              进入第三步 PDF 导出
            </button>
          </div>
          <div className="glass-panel p-5 sm:p-6">
            <p className="section-label">使用提示</p>
            <h2 className="mt-1 text-lg font-semibold text-white">三步工作流的最佳实践</h2>
            <div className="mt-5 grid gap-4 text-sm leading-7 text-slate-300 lg:grid-cols-4">
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                第一步时让四个角点尽量贴近纸张边缘，可减少透视拉伸后的空白边与失真。
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                第二步的高斯模糊核越大，越能抹平大范围阴影；若页面本身很干净，可适当减小数值保留更多细节。
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                你可以先下载第一步结果用于普通矫正，也可以继续执行第二步，得到更接近打印扫描件的高对比效果。
              </div>
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
                第三步导出 PDF 时，建议优先使用第二步扫描件作为来源图像；若更注重无损细节，可尝试 PNG 页面图像并关闭二次压缩。
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
