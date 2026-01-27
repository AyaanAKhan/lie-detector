import { Response, LogisticModelParams, FeatureStats, SignalContribution, TextLengthBucket } from '@/types';

const MAD_SCALE = 1.4826;
const EPSILON = 1e-6;
const LEARNING_RATE = 0.01;
const L2_REG = 0.01;
const MAX_ITERATIONS = 300; // Reduced from 1000
const EARLY_STOPPING_PATIENCE = 20;
const EARLY_STOPPING_THRESHOLD = 1e-5;
const FEATURE_COUNT = 9; // bias + 8 features

/**
 * Determine text length bucket
 */
export function getTextLengthBucket(textLength: number): TextLengthBucket {
  if (textLength < 60) return 'short';
  if (textLength <= 120) return 'medium';
  return 'long';
}

/**
 * Compute robust statistics (median and MAD) from samples
 */
function computeRobustStats(samples: number[]): { median: number; mad: number } {
  if (samples.length === 0) {
    return { median: 0, mad: EPSILON };
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];

  const deviations = sorted.map(x => Math.abs(x - median));
  deviations.sort((a, b) => a - b);
  const mad = deviations.length % 2 === 0
    ? (deviations[deviations.length / 2 - 1] + deviations[deviations.length / 2]) / 2
    : deviations[Math.floor(deviations.length / 2)];

  return {
    median,
    mad: Math.max(mad, EPSILON)
  };
}

/**
 * Normalize a value using robust stats: z = (x - median) / (MAD_SCALE * mad)
 */
function normalize(value: number, stats: { median: number; mad: number }): number {
  const denominator = MAD_SCALE * stats.mad + EPSILON;
  return (value - stats.median) / denominator;
}

/**
 * Extract feature vector from response
 */
function extractFeatures(response: Response, stats: FeatureStats): number[] {
  // Use bucket-specific stats if available, otherwise fall back to global
  const textLength = response.questionTextLength || 0;
  const bucket = getTextLengthBucket(textLength);
  const bucketStats = stats.decisionLatencyByBucket[bucket];
  const decisionLatencyStats = bucketStats || stats.decisionLatency;
  
  const zDecisionLatency = normalize(response.decisionLatencyMs || response.latencyMs, decisionLatencyStats);
  const zPathLength = normalize(response.pathLengthPx || 0, stats.pathLength);
  const zJitterScore = normalize(response.jitterScore || 0, stats.jitterScore);
  const zHoverSwitchCount = normalize(response.hoverSwitchCount || 0, stats.hoverSwitchCount);
  const hoverYesMinusNo = (response.hoverYesMs || 0) - (response.hoverNoMs || 0);
  const zHoverYesMinusNo = normalize(hoverYesMinusNo, stats.hoverYesMinusNo);
  
  const inputMethodKeyboardFlag = response.inputMethod === 'keyboard' ? 1 : 0;
  const firstHoverYesFlag = response.firstHoverTarget === 'yes' ? 1 : 0;
  const firstHoverNoFlag = response.firstHoverTarget === 'no' ? 1 : 0;

  return [
    1, // bias
    zDecisionLatency,
    zPathLength,
    zJitterScore,
    zHoverSwitchCount,
    zHoverYesMinusNo,
    inputMethodKeyboardFlag,
    firstHoverYesFlag,
    firstHoverNoFlag
  ];
}

/**
 * Get bucket for a response (for display purposes)
 */
export function getResponseBucket(response: Response): TextLengthBucket {
  const textLength = response.questionTextLength || 0;
  return getTextLengthBucket(textLength);
}

/**
 * Sigmoid function
 */
function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, x)))); // Clamp to prevent overflow
}

/**
 * Train logistic regression model with L2 regularization (async with progress callback)
 */
export async function trainModelAsync(
  responses: Response[],
  onProgress?: (step: number, total: number) => void
): Promise<LogisticModelParams> {
  return new Promise((resolve) => {
    // Start async training with periodic yields
    const train = async () => {
      const result = await trainModelSyncAsync(responses, onProgress);
      resolve(result);
    };
    train();
  });
}

/**
 * Train logistic regression model with L2 regularization (synchronous version)
 */
export function trainModel(responses: Response[]): LogisticModelParams {
  // For synchronous calls, use simplified version without async
  const truthResponses = responses.filter(r => r.label === 'truth');
  const lieResponses = responses.filter(r => r.label === 'lie');

  if (truthResponses.length === 0 || lieResponses.length === 0) {
    return {
      weights: new Array(FEATURE_COUNT).fill(0),
      featureStats: {
        decisionLatency: { median: 1000, mad: 200 },
        decisionLatencyByBucket: {
          short: null,
          medium: null,
          long: null
        },
        pathLength: { median: 500, mad: 200 },
        jitterScore: { median: 0.5, mad: 0.3 },
        hoverSwitchCount: { median: 0, mad: 1 },
        hoverYesMinusNo: { median: 0, mad: 500 }
      },
      trainedAt: Date.now()
    };
  }

  const truthByBucket: Record<TextLengthBucket, Response[]> = {
    short: [],
    medium: [],
    long: []
  };
  
  truthResponses.forEach(r => {
    const textLength = r.questionTextLength || 0;
    const bucket = getTextLengthBucket(textLength);
    truthByBucket[bucket].push(r);
  });

  const featureStats: FeatureStats = {
    decisionLatency: computeRobustStats(truthResponses.map(r => r.decisionLatencyMs || r.latencyMs)),
    decisionLatencyByBucket: {
      short: truthByBucket.short.length > 0
        ? computeRobustStats(truthByBucket.short.map(r => r.decisionLatencyMs || r.latencyMs))
        : null,
      medium: truthByBucket.medium.length > 0
        ? computeRobustStats(truthByBucket.medium.map(r => r.decisionLatencyMs || r.latencyMs))
        : null,
      long: truthByBucket.long.length > 0
        ? computeRobustStats(truthByBucket.long.map(r => r.decisionLatencyMs || r.latencyMs))
        : null,
    },
    pathLength: computeRobustStats(truthResponses.map(r => r.pathLengthPx || 0)),
    jitterScore: computeRobustStats(truthResponses.map(r => r.jitterScore || 0)),
    hoverSwitchCount: computeRobustStats(truthResponses.map(r => r.hoverSwitchCount || 0)),
    hoverYesMinusNo: computeRobustStats(
      truthResponses.map(r => (r.hoverYesMs || 0) - (r.hoverNoMs || 0))
    )
  };

  const allResponses = [...truthResponses, ...lieResponses];
  const X = allResponses.map(r => extractFeatures(r, featureStats));
  const y = allResponses.map(r => r.label === 'lie' ? 1 : 0);

  let weights = new Array(FEATURE_COUNT).fill(0);
  let bestLoss = Infinity;
  let noImprovementCount = 0;

  for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
    const gradients = new Array(FEATURE_COUNT).fill(0);
    let totalLoss = 0;

    for (let i = 0; i < X.length; i++) {
      const x = X[i];
      const y_true = y[i];
      const y_pred = sigmoid(weights.reduce((sum, w, j) => sum + w * x[j], 0));
      const error = y_pred - y_true;
      totalLoss += -(y_true * Math.log(y_pred + 1e-10) + (1 - y_true) * Math.log(1 - y_pred + 1e-10));

      for (let j = 0; j < FEATURE_COUNT; j++) {
        gradients[j] += error * x[j];
      }
    }

    const avgLoss = totalLoss / X.length;

    if (avgLoss < bestLoss - EARLY_STOPPING_THRESHOLD) {
      bestLoss = avgLoss;
      noImprovementCount = 0;
    } else {
      noImprovementCount++;
      if (noImprovementCount >= EARLY_STOPPING_PATIENCE) {
        break;
      }
    }

    for (let j = 0; j < FEATURE_COUNT; j++) {
      const gradient = gradients[j] / X.length;
      weights[j] = weights[j] - LEARNING_RATE * (gradient + L2_REG * weights[j]);
    }
  }

  for (let j = 0; j < FEATURE_COUNT; j++) {
    weights[j] = Math.max(-10, Math.min(10, weights[j]));
  }

  const calibrationQuality = computeCalibrationQuality(truthResponses, lieResponses, featureStats);

  return {
    weights,
    featureStats,
    trainedAt: Date.now(),
    calibrationQuality
  };
}

async function trainModelSyncAsync(
  responses: Response[],
  onProgress?: (step: number, total: number) => void
): Promise<LogisticModelParams> {
  const truthResponses = responses.filter(r => r.label === 'truth');
  const lieResponses = responses.filter(r => r.label === 'lie');

  if (truthResponses.length === 0 || lieResponses.length === 0) {
    // Fallback: return default model
    return {
      weights: new Array(FEATURE_COUNT).fill(0),
      featureStats: {
        decisionLatency: { median: 1000, mad: 200 },
        decisionLatencyByBucket: {
          short: null,
          medium: null,
          long: null
        },
        pathLength: { median: 500, mad: 200 },
        jitterScore: { median: 0.5, mad: 0.3 },
        hoverSwitchCount: { median: 0, mad: 1 },
        hoverYesMinusNo: { median: 0, mad: 500 }
      },
      trainedAt: Date.now()
    };
  }

  // Compute feature statistics from truth samples only
  // Compute bucket-specific stats for decision latency
  const truthByBucket: Record<TextLengthBucket, Response[]> = {
    short: [],
    medium: [],
    long: []
  };
  
  truthResponses.forEach(r => {
    const textLength = r.questionTextLength || 0;
    const bucket = getTextLengthBucket(textLength);
    truthByBucket[bucket].push(r);
  });

  const featureStats: FeatureStats = {
    decisionLatency: computeRobustStats(truthResponses.map(r => r.decisionLatencyMs || r.latencyMs)),
    decisionLatencyByBucket: {
      short: truthByBucket.short.length > 0
        ? computeRobustStats(truthByBucket.short.map(r => r.decisionLatencyMs || r.latencyMs))
        : null,
      medium: truthByBucket.medium.length > 0
        ? computeRobustStats(truthByBucket.medium.map(r => r.decisionLatencyMs || r.latencyMs))
        : null,
      long: truthByBucket.long.length > 0
        ? computeRobustStats(truthByBucket.long.map(r => r.decisionLatencyMs || r.latencyMs))
        : null,
    },
    pathLength: computeRobustStats(truthResponses.map(r => r.pathLengthPx || 0)),
    jitterScore: computeRobustStats(truthResponses.map(r => r.jitterScore || 0)),
    hoverSwitchCount: computeRobustStats(truthResponses.map(r => r.hoverSwitchCount || 0)),
    hoverYesMinusNo: computeRobustStats(
      truthResponses.map(r => (r.hoverYesMs || 0) - (r.hoverNoMs || 0))
    )
  };

  // Prepare training data
  const allResponses = [...truthResponses, ...lieResponses];
  const X = allResponses.map(r => extractFeatures(r, featureStats));
  const y = allResponses.map(r => r.label === 'lie' ? 1 : 0);

  // Initialize weights
  let weights = new Array(FEATURE_COUNT).fill(0);
  let bestLoss = Infinity;
  let noImprovementCount = 0;

  // Helper to yield control to UI
  const yieldToUI = (): Promise<void> => {
    return new Promise(resolve => setTimeout(resolve, 0));
  };

  // Gradient descent with early stopping and periodic yields
  for (let iter = 0; iter < MAX_ITERATIONS; iter++) {
    // Yield every 10 iterations to keep UI responsive
    if (iter % 10 === 0) {
      if (onProgress) {
        onProgress(iter, MAX_ITERATIONS);
      }
      await yieldToUI();
    }
    
    const gradients = new Array(FEATURE_COUNT).fill(0);
    let totalLoss = 0;

    // Compute gradients and loss
    for (let i = 0; i < X.length; i++) {
      const x = X[i];
      const y_true = y[i];
      const y_pred = sigmoid(weights.reduce((sum, w, j) => sum + w * x[j], 0));
      const error = y_pred - y_true;
      
      // Binary cross-entropy loss
      totalLoss += -(y_true * Math.log(y_pred + 1e-10) + (1 - y_true) * Math.log(1 - y_pred + 1e-10));

      for (let j = 0; j < FEATURE_COUNT; j++) {
        gradients[j] += error * x[j];
      }
    }

    const avgLoss = totalLoss / X.length;

    // Early stopping check
    if (avgLoss < bestLoss - EARLY_STOPPING_THRESHOLD) {
      bestLoss = avgLoss;
      noImprovementCount = 0;
    } else {
      noImprovementCount++;
      if (noImprovementCount >= EARLY_STOPPING_PATIENCE) {
        if (onProgress) {
          onProgress(iter, MAX_ITERATIONS);
        }
        break; // Early stop
      }
    }

    // Update weights with L2 regularization
    for (let j = 0; j < FEATURE_COUNT; j++) {
      const gradient = gradients[j] / X.length;
      weights[j] = weights[j] - LEARNING_RATE * (gradient + L2_REG * weights[j]);
    }
  }

  // Clamp weights to prevent extreme values
  for (let j = 0; j < FEATURE_COUNT; j++) {
    weights[j] = Math.max(-10, Math.min(10, weights[j]));
  }

  // Compute calibration quality
  const calibrationQuality = computeCalibrationQuality(truthResponses, lieResponses, featureStats);

  return {
    weights,
    featureStats,
    trainedAt: Date.now(),
    calibrationQuality
  };
}

/**
 * Compute calibration quality based on separation between truth and lie samples
 */
function computeCalibrationQuality(
  truthResponses: Response[],
  lieResponses: Response[],
  featureStats: FeatureStats
): 'weak' | 'ok' | 'strong' {
  if (truthResponses.length === 0 || lieResponses.length === 0) {
    return 'weak';
  }

  // Compute separation metrics
  const truthLatencies = truthResponses.map(r => r.decisionLatencyMs || r.latencyMs);
  const lieLatencies = lieResponses.map(r => r.decisionLatencyMs || r.latencyMs);

  const truthMedian = truthLatencies.sort((a, b) => a - b)[Math.floor(truthLatencies.length / 2)];
  const lieMedian = lieLatencies.sort((a, b) => a - b)[Math.floor(lieLatencies.length / 2)];

  // Compute AUC-like estimate: how well separated are the distributions?
  let correctOrder = 0;
  let totalPairs = 0;
  
  for (const truthLat of truthLatencies) {
    for (const lieLat of lieLatencies) {
      totalPairs++;
      if (lieLat > truthLat) {
        correctOrder++;
      }
    }
  }

  const aucEstimate = totalPairs > 0 ? correctOrder / totalPairs : 0.5;
  
  // Also check median separation relative to MAD
  const medianSeparation = Math.abs(lieMedian - truthMedian);
  const avgMad = (featureStats.decisionLatency.mad + EPSILON);
  const separationRatio = medianSeparation / avgMad;

  // Thresholds: AUC > 0.7 and separation > 1.5 MAD = strong
  // AUC > 0.65 and separation > 1.0 MAD = ok
  // Otherwise = weak
  if (aucEstimate > 0.7 && separationRatio > 1.5) {
    return 'strong';
  } else if (aucEstimate > 0.65 && separationRatio > 1.0) {
    return 'ok';
  } else {
    return 'weak';
  }
}

/**
 * Compute lie probability using logistic regression
 */
export function computeLieProbability(
  response: Response,
  params: LogisticModelParams
): number {
  const features = extractFeatures(response, params.featureStats);
  const logit = params.weights.reduce((sum, w, i) => sum + w * features[i], 0);
  return sigmoid(logit);
}

/**
 * Get top contributing signals
 */
export function getTopSignals(
  response: Response,
  params: LogisticModelParams
): SignalContribution[] {
  const features = extractFeatures(response, params.featureStats);
  const featureNames = [
    'Bias',
    'Decision latency',
    'Path length',
    'Jitter score',
    'Hover switches',
    'Hover conflict',
    'Keyboard input',
    'First hover YES',
    'First hover NO'
  ];

  const contributions: SignalContribution[] = featureNames.map((name, i) => ({
    name,
    value: features[i],
    contribution: Math.abs(params.weights[i] * features[i])
  }));

  // Sort by contribution (descending) and return top 5
  return contributions
    .sort((a, b) => b.contribution - a.contribution)
    .slice(0, 5)
    .filter(c => c.contribution > 0.01); // Filter out negligible contributions
}

/**
 * Compute confidence level from model output
 */
export function computeConfidence(
  lieProb: number,
  signals: SignalContribution[]
): { level: 'low' | 'medium' | 'high'; ambiguous: boolean } {
  // Margin: distance from 0.5 (uncertainty)
  const margin = Math.abs(lieProb - 0.5);
  
  // Signal strength: sum of absolute contributions (excluding bias)
  const signalStrength = signals
    .filter(s => s.name !== 'Bias')
    .reduce((sum, s) => sum + s.contribution, 0);

  // Thresholds
  const highMargin = 0.25; // >75% or <25% probability
  const mediumMargin = 0.15; // >65% or <35% probability
  const highSignal = 1.5;
  const mediumSignal = 0.8;

  let level: 'low' | 'medium' | 'high';
  if (margin > highMargin && signalStrength > highSignal) {
    level = 'high';
  } else if (margin > mediumMargin && signalStrength > mediumSignal) {
    level = 'medium';
  } else {
    level = 'low';
  }

  const ambiguous = level === 'low' || (margin < 0.1 && signalStrength < 0.5);

  return { level, ambiguous };
}

/**
 * Get interpretation text from top signals
 */
export function getInterpretation(signals: SignalContribution[]): string {
  if (signals.length === 0) return 'Normal response pattern';

  const topSignal = signals[0];
  const interpretations: Record<string, string> = {
    'Decision latency': 'High decision latency',
    'Path length': 'Extended cursor movement',
    'Jitter score': 'High cursor jitter',
    'Hover switches': 'Frequent hover switching',
    'Hover conflict': 'Hover conflict detected',
    'Keyboard input': 'Keyboard input used',
    'First hover YES': 'Initial hover on YES',
    'First hover NO': 'Initial hover on NO'
  };

  return interpretations[topSignal.name] || 'Unusual response pattern';
}

/**
 * Sanity check: verify model behavior
 */
export function testModelSanity(params: LogisticModelParams): boolean {
  // Create test responses with increasing suspicious features
  const testResponses: Response[] = [
    {
      qid: 'test-1',
      tsStart: 0,
      tsEnd: 1000,
      latencyMs: 500,
      readDelayMs: 900,
      decisionLatencyMs: 500,
      answer: 'yes',
      phase: 'test',
      inputMethod: 'mouse',
      pathLengthPx: 100,
      jitterScore: 0.1,
      hoverSwitchCount: 0,
      hoverYesMs: 200,
      hoverNoMs: 0,
      firstHoverTarget: 'yes'
    },
    {
      qid: 'test-2',
      tsStart: 0,
      tsEnd: 2000,
      latencyMs: 1500,
      readDelayMs: 900,
      decisionLatencyMs: 1500,
      answer: 'yes',
      phase: 'test',
      inputMethod: 'mouse',
      pathLengthPx: 500,
      jitterScore: 0.5,
      hoverSwitchCount: 3,
      hoverYesMs: 300,
      hoverNoMs: 200,
      firstHoverTarget: 'no'
    },
    {
      qid: 'test-3',
      tsStart: 0,
      tsEnd: 3000,
      latencyMs: 2500,
      readDelayMs: 900,
      decisionLatencyMs: 2500,
      answer: 'yes',
      phase: 'test',
      inputMethod: 'mouse',
      pathLengthPx: 1000,
      jitterScore: 1.0,
      hoverSwitchCount: 5,
      hoverYesMs: 400,
      hoverNoMs: 300,
      firstHoverTarget: 'no'
    }
  ];

  const probabilities = testResponses.map(r => computeLieProbability(r, params));
  
  // Check if probabilities generally increase
  let increasing = true;
  for (let i = 1; i < probabilities.length; i++) {
    if (probabilities[i] < probabilities[i - 1] - 0.05) {
      increasing = false;
      break;
    }
  }

  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
    console.log('Model sanity check:', {
      increasing,
      probabilities,
      testResponses: testResponses.map(r => ({
        decisionLatency: r.decisionLatencyMs,
        hoverSwitches: r.hoverSwitchCount,
        jitter: r.jitterScore
      }))
    });
  }

  return increasing;
}
