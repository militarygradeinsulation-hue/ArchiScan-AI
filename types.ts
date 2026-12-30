export enum AppState {
  UPLOAD = 'UPLOAD',
  PREVIEW = 'PREVIEW',
  PROCESSING = 'PROCESSING',
  RESULT = 'RESULT',
  ERROR = 'ERROR'
}

export enum ProcessMode {
  RENDER = 'RENDER',
  EDIT = 'EDIT',
  ANALYZE = 'ANALYZE'
}

export type AspectRatio = '1:1' | '3:4' | '4:3' | '9:16' | '16:9' | '1:4' | '4:1';
export type ImageResolution = '512px' | '1K' | '2K' | '4K';
export type RenderStyle = 'photorealistic' | 'blueprint' | 'watercolor' | 'sketch' | 'minimalist';

export interface RenderSettings {
  style: RenderStyle;
  aspectRatio: AspectRatio;
  resolution: ImageResolution;
  prompt?: string;
  variations?: number;
}

export interface EditSettings {
  prompt: string;
}

export interface AnalysisResult {
  text: string;
  groundingMetadata?: any;
}

export interface AppResult {
  images: string[];
  analysis?: AnalysisResult;
}

export interface GeneratedImage {
  original: string;
  processed: string[];
  mode: ProcessMode;
  timestamp: number;
}

declare global {
  interface Window {
    aistudio: {
      hasSelectedApiKey: () => Promise<boolean>;
      openSelectKey: () => Promise<void>;
    };
  }
}

export {};