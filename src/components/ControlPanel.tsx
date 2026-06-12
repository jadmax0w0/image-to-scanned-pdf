import { ChevronDown, ChevronUp, Gauge, Info, RefreshCcw, Ruler, ScanLine, Sparkles, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { EditorImage, WorkflowStep } from "@/types/editor";

type ControlPanelProps = {
  image: EditorImage | null;
  outputWidth: number;
  outputHeight: number;
  blurSize: number;
  activeStep: WorkflowStep;
  hasCropResult: boolean;
  isProcessing: boolean;
  status: string;
  error: string;
  onSelectFile: (file: File) => void;
  onOutputWidthChange: (value: number) => void;
  onOutputHeightChange: (value: number) => void;
  onBlurSizeChange: (value: number) => void;
  onResetPoints: () => void;
  onSuggestedSize: () => void;
  onRunFullWorkflow: () => void;
  onTransform: () => void;
  onApplyScan: () => void;
  onClearWorkspace: () => void;
};

export default function ControlPanel({
  image,
  outputWidth,
  outputHeight,
  blurSize,
  activeStep,
  hasCropResult,
  isProcessing,
  status,
  error,
  onSelectFile,
  onOutputWidthChange,
  onOutputHeightChange,
  onBlurSizeChange,
  onResetPoints,
  onSuggestedSize,
  onRunFullWorkflow,
  onTransform,
  onApplyScan,
  onClearWorkspace,
}: ControlPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showStepActions, setShowStepActions] = useState(false);
  const [widthDraft, setWidthDraft] = useState(outputWidth ? String(outputWidth) : "");
  const [heightDraft, setHeightDraft] = useState(outputHeight ? String(outputHeight) : "");
  const [blurDraft, setBlurDraft] = useState(String(blurSize));

  useEffect(() => {
    setWidthDraft(outputWidth ? String(outputWidth) : "");
  }, [outputWidth]);

  useEffect(() => {
    setHeightDraft(outputHeight ? String(outputHeight) : "");
  }, [outputHeight]);

  useEffect(() => {
    setBlurDraft(String(blurSize));
  }, [blurSize]);

  const commitDraftValue = ({
    draft,
    min,
    fallback,
    applyValue,
    syncDraft,
  }: {
    draft: string;
    min: number;
    fallback: number;
    applyValue: (value: number) => void;
    syncDraft: (value: string) => void;
  }) => {
    const trimmed = draft.trim();
    if (!trimmed) {
      syncDraft(String(fallback));
      return;
    }

    const numericValue = Number(trimmed);
    if (!Number.isFinite(numericValue)) {
      syncDraft(String(fallback));
      return;
    }

    const nextValue = Math.max(min, Math.round(numericValue));
    applyValue(nextValue);
    syncDraft(String(nextValue));
  };

  const handleInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.currentTarget.blur();
    }
  };

  return (
    <aside className="glass-panel flex h-full flex-col gap-5 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="section-label">前两步工作流</p>
          <h2 className="mt-1 text-lg font-semibold text-white">先透视裁剪与扫描增强，再进入第三步导出 PDF</h2>
        </div>
        <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-3 text-emerald-200">
          <Gauge className="h-5 w-5" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 text-sm">
        {[
          { step: "crop", label: "第一步", title: "透视裁剪" },
          { step: "scan", label: "第二步", title: "扫描增强" },
        ].map((item) => {
          const isActive = activeStep === item.step;
          const isReady = item.step === "crop" || hasCropResult;
          return (
            <div
              key={item.step}
              className={`rounded-3xl border p-4 ${isActive ? "border-emerald-300/60 bg-emerald-300/10 text-white" : "border-white/10 bg-white/[0.03] text-slate-300"} ${!isReady ? "opacity-60" : ""}`}
            >
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">{item.label}</p>
              <p className="mt-2 font-medium">{item.title}</p>
            </div>
          );
        })}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/jpg,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) {
            onSelectFile(file);
          }
          event.currentTarget.value = "";
        }}
      />

      <button
        type="button"
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200"
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="h-4 w-4" />
        上传图片
      </button>

      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
          <Info className="h-4 w-4 text-emerald-300" />
          当前文件
        </div>
        <div className="mt-3 space-y-2 text-sm text-slate-300">
          <p>{image ? image.fileName : "尚未上传图片"}</p>
          <p>{image ? `${image.width} × ${image.height} px` : "支持 PNG / JPG / WEBP"}</p>
        </div>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
          <Ruler className="h-4 w-4 text-cyan-300" />
          第一步输出尺寸
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <label className="space-y-2">
            <span className="text-xs uppercase tracking-[0.24em] text-slate-400">宽度</span>
            <input
              type="number"
              min={80}
              value={widthDraft}
              className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-300"
              onChange={(event) => setWidthDraft(event.target.value)}
              onBlur={() =>
                commitDraftValue({
                  draft: widthDraft,
                  min: 80,
                  fallback: outputWidth || 80,
                  applyValue: onOutputWidthChange,
                  syncDraft: setWidthDraft,
                })
              }
              onKeyDown={handleInputKeyDown}
            />
          </label>
          <label className="space-y-2">
            <span className="text-xs uppercase tracking-[0.24em] text-slate-400">高度</span>
            <input
              type="number"
              min={80}
              value={heightDraft}
              className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-emerald-300"
              onChange={(event) => setHeightDraft(event.target.value)}
              onBlur={() =>
                commitDraftValue({
                  draft: heightDraft,
                  min: 80,
                  fallback: outputHeight || 80,
                  applyValue: onOutputHeightChange,
                  syncDraft: setHeightDraft,
                })
              }
              onKeyDown={handleInputKeyDown}
            />
          </label>
        </div>
        <button
          type="button"
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-slate-200 transition hover:bg-white/10"
          onClick={onSuggestedSize}
          disabled={!image}
        >
          <Ruler className="h-4 w-4" />
          根据当前四边自动估算
        </button>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
          <Sparkles className="h-4 w-4 text-amber-300" />
          第二步扫描参数
        </div>
        <label className="mt-4 block space-y-2">
          <span className="text-xs uppercase tracking-[0.24em] text-slate-400">高斯模糊核尺寸</span>
          <input
            type="number"
            min={3}
            step={2}
            value={blurDraft}
            className="w-full rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-amber-300"
            onChange={(event) => setBlurDraft(event.target.value)}
            onBlur={() =>
              commitDraftValue({
                draft: blurDraft,
                min: 3,
                fallback: blurSize || 3,
                applyValue: onBlurSizeChange,
                syncDraft: setBlurDraft,
              })
            }
            onKeyDown={handleInputKeyDown}
          />
        </label>
        <p className="mt-3 text-xs leading-6 text-slate-400">数值越大，局部光照估计范围越大，更适合去除较明显的阴影与纸张渐变。</p>
      </div>

      <div className="grid gap-3">
        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={onRunFullWorkflow}
          disabled={!image || isProcessing}
        >
          <Sparkles className="h-4 w-4" />
          {isProcessing ? "处理中..." : "一键完成透视裁剪与扫描增强"}
        </button>
        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-slate-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={() => setShowStepActions((value) => !value)}
          disabled={isProcessing}
        >
          {showStepActions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          {showStepActions ? "收起分步操作" : "展开分步操作"}
        </button>
        {showStepActions ? (
          <>
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-slate-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={onResetPoints}
              disabled={!image || isProcessing}
            >
              <RefreshCcw className="h-4 w-4" />
              重置裁剪点
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-cyan-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={onTransform}
              disabled={!image || isProcessing}
            >
              <ScanLine className="h-4 w-4" />
              {isProcessing && activeStep === "crop" ? "裁剪中..." : "仅执行第一步透视裁剪"}
            </button>
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={onApplyScan}
              disabled={!hasCropResult || isProcessing}
            >
              <Sparkles className="h-4 w-4" />
              {isProcessing && activeStep === "scan" ? "增强中..." : "仅执行第二步转扫描件"}
            </button>
          </>
        ) : null}
        <button
          type="button"
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 bg-transparent px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.03]"
          onClick={onClearWorkspace}
          disabled={isProcessing}
        >
          清空工作台
        </button>
      </div>

      <div className={`rounded-3xl border p-4 text-sm ${error ? "border-rose-400/30 bg-rose-400/10 text-rose-100" : "border-emerald-400/20 bg-emerald-400/10 text-emerald-100"}`}>
        <p className="font-medium">状态</p>
        <p className="mt-2 leading-6">{status}</p>
      </div>
    </aside>
  );
}
