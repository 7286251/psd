
export interface ImageRegion {
  label: string;
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] 0-1000 归一化坐标
}

export interface TextLayerInfo {
  text: string;
  box_2d: [number, number, number, number];
  color: string; // Hex color
  fontSize: number; // Estimated font size in px
}

export interface ImageAnalysis {
  title: string;
  title_en: string;
  description: string;
  description_en: string;
  suggestedLayerName: string;
  dominantColor: string;
  reversePrompt: string;      // 中文反推提示词
  reversePrompt_en: string;   // 英文反推提示词
  agentPrompt: string;        // 中文智能体设定
  agentPrompt_en: string;     // 英文智能体设定
  regions: ImageRegion[];     // 用于分层的区域坐标
  textLayers: TextLayerInfo[]; // 新增：可编辑文字层信息
}

export type ProcessingStepStatus = 'pending' | 'active' | 'completed' | 'error';

export interface ProcessingStep {
  id: string;
  label: string;
  status: ProcessingStepStatus;
}

export interface ProcessingState {
  isProcessing: boolean;
  error: string | null;
  progress: number;
  steps: ProcessingStep[];
}
