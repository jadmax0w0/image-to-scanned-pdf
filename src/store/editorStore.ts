import { create } from "zustand";
import type { EditorImage, ImageResult, Point, WorkflowStep } from "@/types/editor";
import { clampPoint, createInsetPoints, deriveOutputSize, orderQuadPoints } from "@/utils/geometry";

type EditorState = {
  image: EditorImage | null;
  points: Point[];
  outputWidth: number;
  outputHeight: number;
  blurSize: number;
  cropResult: ImageResult | null;
  scanResult: ImageResult | null;
  activeStep: WorkflowStep;
  status: string;
  error: string;
  isProcessing: boolean;
  setImage: (image: EditorImage) => void;
  updatePoint: (index: number, point: Point) => void;
  resetPoints: () => void;
  applySuggestedSize: () => void;
  setOutputWidth: (value: number) => void;
  setOutputHeight: (value: number) => void;
  setBlurSize: (value: number) => void;
  setCropResult: (result: ImageResult | null) => void;
  setScanResult: (result: ImageResult | null) => void;
  setActiveStep: (step: WorkflowStep) => void;
  setStatus: (status: string) => void;
  setError: (error: string) => void;
  startProcessing: (status?: string) => void;
  finishProcessing: (status: string) => void;
  clearImage: () => void;
};

export const useEditorStore = create<EditorState>((set, get) => ({
  image: null,
  points: [],
  outputWidth: 0,
  outputHeight: 0,
  blurSize: 100,
  cropResult: null,
  scanResult: null,
  activeStep: "crop",
  status: "上传一张图片后即可开始拖拽四个角点。",
  error: "",
  isProcessing: false,
  setImage: (image) => {
    const points = createInsetPoints(image.width, image.height);
    const suggestedSize = deriveOutputSize(points);

    set({
      image,
      points,
      outputWidth: suggestedSize.width,
      outputHeight: suggestedSize.height,
      blurSize: 100,
      cropResult: null,
      scanResult: null,
      activeStep: "crop",
      error: "",
      status: `已加载 ${image.fileName}，先完成第一步透视裁剪。`,
      isProcessing: false,
    });
  },
  updatePoint: (index, point) =>
    set((state) => {
      if (!state.image) {
        return state;
      }

      const nextPoints = state.points.map((item, currentIndex) =>
        currentIndex === index ? clampPoint(point, { width: state.image.width, height: state.image.height }) : item,
      );

      return {
        points: nextPoints,
        cropResult: null,
        scanResult: null,
        activeStep: "crop",
        error: "",
      };
    }),
  resetPoints: () => {
    const { image } = get();
    if (!image) {
      return;
    }

    const points = createInsetPoints(image.width, image.height);
    const suggestedSize = deriveOutputSize(points);

    set({
      points,
      outputWidth: suggestedSize.width,
      outputHeight: suggestedSize.height,
      cropResult: null,
      scanResult: null,
      activeStep: "crop",
      error: "",
      status: "已将裁剪点重置为默认矩形。",
    });
  },
  applySuggestedSize: () => {
    const { points } = get();
    if (!points.length) {
      return;
    }

    const suggestedSize = deriveOutputSize(orderQuadPoints(points));
    set({
      outputWidth: suggestedSize.width,
      outputHeight: suggestedSize.height,
      status: "已根据当前四边形估算输出矩形尺寸。",
    });
  },
  setOutputWidth: (value) =>
    set({
      outputWidth: value,
      cropResult: null,
      scanResult: null,
      activeStep: "crop",
    }),
  setOutputHeight: (value) =>
    set({
      outputHeight: value,
      cropResult: null,
      scanResult: null,
      activeStep: "crop",
    }),
  setBlurSize: (value) =>
    set({
      blurSize: value,
      scanResult: null,
      activeStep: "scan",
    }),
  setCropResult: (result) =>
    set({
      cropResult: result,
      scanResult: null,
      activeStep: result ? "scan" : "crop",
      error: "",
    }),
  setScanResult: (result) =>
    set({
      scanResult: result,
      activeStep: "scan",
      error: "",
    }),
  setActiveStep: (step) => set({ activeStep: step }),
  setStatus: (status) => set({ status }),
  setError: (error) =>
    set({
      error,
      status: error,
      isProcessing: false,
    }),
  startProcessing: (status = "正在处理图像...") =>
    set({
      isProcessing: true,
      error: "",
      status,
    }),
  finishProcessing: (status) =>
    set({
      isProcessing: false,
      status,
    }),
  clearImage: () =>
    set({
      image: null,
      points: [],
      outputWidth: 0,
      outputHeight: 0,
      blurSize: 100,
      cropResult: null,
      scanResult: null,
      activeStep: "crop",
      error: "",
      status: "工作台已清空，可以重新上传图片。",
      isProcessing: false,
    }),
}));
