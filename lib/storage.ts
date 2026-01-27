import { Response, LogisticModelParams } from '@/types';

const RESPONSES_KEY = 'lie-detector-responses';
const MODEL_PARAMS_KEY = 'lie-detector-model-params';

/**
 * Compress mouse points for storage
 */
function compressMousePoints(points: Array<{ x: number; y: number; t: number }>): Array<{ x: number; y: number; t: number }> {
  if (!points || points.length === 0) return [];
  
  // Downsample to max 80 points
  const maxPoints = 80;
  if (points.length <= maxPoints) {
    return points.map(p => ({
      x: Math.round(p.x),
      y: Math.round(p.y),
      t: p.t
    }));
  }
  
  const step = Math.ceil(points.length / maxPoints);
  const compressed = [];
  let lastTime = points[0].t;
  
  for (let i = 0; i < points.length; i += step) {
    const p = points[i];
    compressed.push({
      x: Math.round(p.x),
      y: Math.round(p.y),
      t: p.t
    });
    lastTime = p.t;
  }
  
  return compressed;
}

export function saveResponse(response: Response): void {
  const responses = getResponses();
  
  // Compress mouse points before saving
  const compressedResponse = {
    ...response,
    mousePoints: response.mousePoints ? compressMousePoints(response.mousePoints) : undefined
  };
  
  responses.push(compressedResponse);
  localStorage.setItem(RESPONSES_KEY, JSON.stringify(responses));
}

export function getResponses(): Response[] {
  const stored = localStorage.getItem(RESPONSES_KEY);
  return stored ? JSON.parse(stored) : [];
}

export function getCalibrationResponses(): Response[] {
  return getResponses().filter(r => r.phase === 'calibrate');
}

export function getTestResponses(): Response[] {
  return getResponses().filter(r => r.phase === 'test');
}

export function saveModelParams(params: LogisticModelParams): void {
  localStorage.setItem(MODEL_PARAMS_KEY, JSON.stringify(params));
}

export function getModelParams(): LogisticModelParams | null {
  const stored = localStorage.getItem(MODEL_PARAMS_KEY);
  return stored ? JSON.parse(stored) : null;
}

export function clearAllData(): void {
  localStorage.removeItem(RESPONSES_KEY);
  localStorage.removeItem(MODEL_PARAMS_KEY);
}

export function resetSession() {
  if (typeof window === "undefined") return;
  localStorage.clear();
}
