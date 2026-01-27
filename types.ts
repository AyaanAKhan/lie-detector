export type QuestionPhase = 'calibrate' | 'test';
export type AnswerLabel = 'truth' | 'lie' | 'unknown';
export type Answer = 'yes' | 'no';
export type InputMethod = 'mouse' | 'keyboard';
export type FirstHoverTarget = 'yes' | 'no' | 'none';

export interface Question {
  id: string;
  text: string;
  phase: QuestionPhase;
  label?: AnswerLabel;
  instruction?: string;
  correctAnswer?: Answer; // For calibration questions: the honest answer
}

export interface MousePoint {
  x: number;
  y: number;
  t: number; // timestamp
}

export interface Response {
  qid: string;
  tsStart: number;
  tsEnd: number;
  latencyMs: number; // total latency (for backward compatibility)
  readDelayMs: number; // minimum reading delay applied
  decisionLatencyMs: number; // actual decision time from button enable to click
  answer: Answer;
  phase: QuestionPhase;
  label?: AnswerLabel;
  inputMethod: InputMethod;
  questionTextLength?: number; // Store for bucket determination
  // Mouse tracking
  mousePoints?: MousePoint[];
  pathLengthPx?: number;
  meanSpeedPxPerS?: number;
  jitterScore?: number;
  // Hover tracking
  firstHoverTarget?: FirstHoverTarget;
  hoverYesMs?: number;
  hoverNoMs?: number;
  hoverSwitchCount?: number;
}

export interface LogisticModelParams {
  weights: number[]; // Feature weights (bias + 8 features)
  featureStats: FeatureStats; // Normalization stats from calibration truth samples
  trainedAt: number;
  calibrationQuality?: 'weak' | 'ok' | 'strong';
}

export type TextLengthBucket = 'short' | 'medium' | 'long';

export interface FeatureStats {
  decisionLatency: { median: number; mad: number };
  decisionLatencyByBucket: {
    short: { median: number; mad: number } | null;
    medium: { median: number; mad: number } | null;
    long: { median: number; mad: number } | null;
  };
  pathLength: { median: number; mad: number };
  jitterScore: { median: number; mad: number };
  hoverSwitchCount: { median: number; mad: number };
  hoverYesMinusNo: { median: number; mad: number };
}

export interface SignalContribution {
  name: string;
  value: number;
  contribution: number; // |w_i * x_i|
}
