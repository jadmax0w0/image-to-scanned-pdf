export type Point = {
  x: number;
  y: number;
};

export type EditorImage = {
  file: File;
  fileName: string;
  fileType: string;
  width: number;
  height: number;
  objectUrl: string;
};

export type ImageResult = {
  imageDataUrl: string;
  width: number;
  height: number;
};

export type WorkflowStep = "crop" | "scan";

export type SaveImageFormat = "jpg" | "png" | "webp";

export type PdfPaperSize = "a4" | "letter" | "legal" | "a5";

export type PdfOrientation = "portrait" | "landscape";

export type PdfPageImageFormat = "jpg" | "png";

export type PdfLayoutMode = "fit" | "fill";

export type PdfExportOptions = {
  paperSize: PdfPaperSize;
  orientation: PdfOrientation;
  pageImageFormat: PdfPageImageFormat;
  layoutMode: PdfLayoutMode;
  marginMm: number;
  enableCompression: boolean;
  jpegQuality: number;
  scalePercent: number;
};
