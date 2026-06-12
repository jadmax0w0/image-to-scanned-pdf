import { jsPDF } from "jspdf";
import type { ImageResult, PdfExportOptions, PdfLayoutMode, PdfOrientation, PdfPageImageFormat, PdfPaperSize } from "@/types/editor";
import { formatEstimatedSize } from "@/utils/imageExport";

const PAPER_DIMENSIONS_MM: Record<PdfPaperSize, { width: number; height: number; label: string }> = {
  a4: { width: 210, height: 297, label: "A4" },
  letter: { width: 215.9, height: 279.4, label: "美国信纸" },
  legal: { width: 215.9, height: 355.6, label: "Legal" },
  a5: { width: 148, height: 210, label: "A5" },
};

const PAGE_IMAGE_MIME: Record<PdfPageImageFormat, string> = {
  jpg: "image/jpeg",
  png: "image/png",
};

const DEFAULT_MARGIN_MM = 10;

function getPaperDimensions(paperSize: PdfPaperSize, orientation: PdfOrientation) {
  const paper = PAPER_DIMENSIONS_MM[paperSize];
  if (orientation === "landscape") {
    return { width: paper.height, height: paper.width };
  }
  return { width: paper.width, height: paper.height };
}

async function loadImage(result: ImageResult): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = result.imageDataUrl;

  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("结果图片加载失败，无法导出 PDF。"));
  });

  return image;
}

async function encodeCanvas(canvas: HTMLCanvasElement, options: PdfExportOptions) {
  const quality = options.enableCompression ? options.jpegQuality / 100 : 0.92;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => {
      if (!value) {
        reject(new Error("页面图像编码失败。"));
        return;
      }
      resolve(value);
    }, PAGE_IMAGE_MIME[options.pageImageFormat], options.pageImageFormat === "jpg" ? quality : undefined);
  });

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("页面图像读取失败。"));
    reader.readAsDataURL(blob);
  });

  return { blob, dataUrl };
}

async function renderPageImage(result: ImageResult, options: PdfExportOptions, boxAspect: number, layoutMode: PdfLayoutMode) {
  const image = await loadImage(result);
  const scale = options.enableCompression ? options.scalePercent / 100 : 1;
  const width = Math.max(1, Math.round(result.width * scale));
  const height = Math.max(1, Math.round(result.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("浏览器不支持当前 PDF 导出能力。");
  }

  if (options.pageImageFormat === "jpg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
  }

  context.drawImage(image, 0, 0, width, height);
  let finalCanvas = canvas;

  if (layoutMode === "fill") {
    const imageAspect = width / height;
    const cropCanvas = document.createElement("canvas");
    let sx = 0;
    let sy = 0;
    let sw = width;
    let sh = height;

    if (imageAspect > boxAspect) {
      sw = Math.max(1, Math.round(height * boxAspect));
      sx = Math.max(0, Math.round((width - sw) / 2));
    } else {
      sh = Math.max(1, Math.round(width / boxAspect));
      sy = Math.max(0, Math.round((height - sh) / 2));
    }

    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const cropContext = cropCanvas.getContext("2d");
    if (!cropContext) {
      throw new Error("浏览器不支持当前 PDF 导出能力。");
    }

    if (options.pageImageFormat === "jpg") {
      cropContext.fillStyle = "#ffffff";
      cropContext.fillRect(0, 0, sw, sh);
    }

    cropContext.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
    finalCanvas = cropCanvas;
  }

  const { blob, dataUrl } = await encodeCanvas(finalCanvas, options);

  return {
    blob,
    dataUrl,
    width: finalCanvas.width,
    height: finalCanvas.height,
  };
}

function getSafeMarginMm(options: PdfExportOptions, paper: { width: number; height: number }) {
  const maxMargin = Math.max(0, Math.min(paper.width, paper.height) / 2 - 1);
  return Math.min(Math.max(0, options.marginMm ?? DEFAULT_MARGIN_MM), maxMargin);
}

export async function createPdfDocument(result: ImageResult, options: PdfExportOptions) {
  const paper = getPaperDimensions(options.paperSize, options.orientation);
  const marginMm = getSafeMarginMm(options, paper);
  const availableWidth = Math.max(1, paper.width - marginMm * 2);
  const availableHeight = Math.max(1, paper.height - marginMm * 2);
  const boxAspect = availableWidth / availableHeight;
  const pageImage = await renderPageImage(result, options, boxAspect, options.layoutMode);
  const pdf = new jsPDF({
    orientation: options.orientation === "portrait" ? "p" : "l",
    unit: "mm",
    format: options.paperSize,
    compress: options.enableCompression,
  });

  const imageAspect = pageImage.width / pageImage.height;
  const isFill = options.layoutMode === "fill";
  let renderWidth = isFill ? availableWidth : availableWidth;
  let renderHeight = isFill ? availableHeight : availableHeight;

  if (!isFill) {
    if (imageAspect > boxAspect) {
      renderHeight = renderWidth / imageAspect;
    } else {
      renderWidth = renderHeight * imageAspect;
    }
  } else if (imageAspect > boxAspect) {
    renderWidth = renderHeight * imageAspect;
  } else {
    renderHeight = renderWidth / imageAspect;
  }

  const x = isFill ? marginMm : (paper.width - renderWidth) / 2;
  const y = isFill ? marginMm : (paper.height - renderHeight) / 2;

  pdf.addImage(
    pageImage.dataUrl,
    options.pageImageFormat === "jpg" ? "JPEG" : "PNG",
    x,
    y,
    renderWidth,
    renderHeight,
    undefined,
    options.pageImageFormat === "jpg" ? (options.enableCompression ? "MEDIUM" : "FAST") : "NONE",
  );

  const pdfBlob = pdf.output("blob");

  return {
    pdfBlob,
    embeddedImageBlob: pageImage.blob,
    embeddedImageWidth: pageImage.width,
    embeddedImageHeight: pageImage.height,
    paper,
    marginMm,
    availableWidth,
    availableHeight,
  };
}

export function formatPdfEstimate(sizeInBytes: number): string {
  return formatEstimatedSize(sizeInBytes);
}

export function getPaperLabel(paperSize: PdfPaperSize): string {
  return PAPER_DIMENSIONS_MM[paperSize].label;
}
