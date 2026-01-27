'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { Question, Answer, MousePoint, InputMethod, FirstHoverTarget } from '@/types';
import GhostTrace from './GhostTrace';

interface QuestionCardProps {
  question: Question;
  onAnswer: (data: {
    answer: Answer;
    readDelayMs: number;
    decisionLatencyMs: number;
    inputMethod: InputMethod;
    mousePoints: MousePoint[];
    pathLengthPx: number;
    meanSpeedPxPerS: number;
    jitterScore: number;
    firstHoverTarget: FirstHoverTarget;
    hoverYesMs: number;
    hoverNoMs: number;
    hoverSwitchCount: number;
  }) => void;
  showResults?: boolean;
  decisionLatencyMs?: number;
  lieProb?: number;
  signals?: Array<{ name: string; value: number; contribution: number }>;
  interpretation?: string;
  mousePoints?: MousePoint[];
  inputMethod?: InputMethod;
  onNext?: () => void;
  autoAdvance?: boolean;
  currentResult?: {
    hoverSwitchCount: number;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function computeMinReadMs(textLength: number): number {
  return clamp(900 + textLength * 8, 900, 2200);
}

export default function QuestionCard({
  question,
  onAnswer,
  showResults = false,
  decisionLatencyMs,
  lieProb,
  signals,
  interpretation,
  mousePoints: externalMousePoints,
  inputMethod: externalInputMethod,
  onNext,
  autoAdvance = false,
  currentResult,
}: QuestionCardProps) {
  const [savedMousePoints, setSavedMousePoints] = useState<MousePoint[]>([]);
  const [savedInputMethod, setSavedInputMethod] = useState<InputMethod>('mouse');
  const [buttonsEnabled, setButtonsEnabled] = useState(false);
  const [decisionStartTime, setDecisionStartTime] = useState<number | null>(null);
  const [answered, setAnswered] = useState(false);
  const [readDelayMs, setReadDelayMs] = useState(0);
  
  // Mouse tracking
  const [mousePoints, setMousePoints] = useState<MousePoint[]>([]);
  const mouseThrottleRef = useRef<number | null>(null);
  const lastMouseTimeRef = useRef<number>(0);
  
  // Hover tracking
  const [hoverState, setHoverState] = useState<FirstHoverTarget>('none');
  const [firstHoverTarget, setFirstHoverTarget] = useState<FirstHoverTarget>('none');
  const [hoverYesStart, setHoverYesStart] = useState<number | null>(null);
  const [hoverNoStart, setHoverNoStart] = useState<number | null>(null);
  const [hoverYesMs, setHoverYesMs] = useState(0);
  const [hoverNoMs, setHoverNoMs] = useState(0);
  const [hoverSwitchCount, setHoverSwitchCount] = useState(0);
  const lastHoverStateRef = useRef<FirstHoverTarget>('none');
  
  const questionRef = useRef<HTMLDivElement>(null);
  const yesButtonRef = useRef<HTMLButtonElement>(null);
  const noButtonRef = useRef<HTMLButtonElement>(null);
  const questionRenderTimeRef = useRef<number>(0);

  // Reset when question changes (but preserve saved points for reveal)
  useEffect(() => {
    if (!showResults) {
      setAnswered(false);
      setButtonsEnabled(false);
      setDecisionStartTime(null);
      // Clear mouse points when starting NEW question
      setMousePoints([]);
      setHoverState('none');
      setFirstHoverTarget('none');
      setHoverYesStart(null);
      setHoverNoStart(null);
      setHoverYesMs(0);
      setHoverNoMs(0);
      setHoverSwitchCount(0);
      lastHoverStateRef.current = 'none';
      lastMouseTimeRef.current = 0;
      setSavedMousePoints([]);
      setSavedInputMethod('mouse');
    }
    
    // Record render time
    requestAnimationFrame(() => {
      questionRenderTimeRef.current = performance.now();
      
      if (!showResults) {
        // Calculate and apply reading delay
        const minRead = computeMinReadMs(question.text.length);
        setReadDelayMs(minRead);
        
        // Enable buttons after reading delay
        setTimeout(() => {
          setButtonsEnabled(true);
          setDecisionStartTime(performance.now());
        }, minRead);
      }
    });
  }, [question.id, question.text.length, showResults]);

  // Pointer/mouse move tracking (throttled to ~30-60Hz)
  // Capture from question render, not just when buttons enabled
  const handlePointerMove = useCallback((e: MouseEvent | PointerEvent) => {
    if (answered || showResults) return;
    
    const now = performance.now();
    const timeSinceLast = now - lastMouseTimeRef.current;
    
    // Throttle to ~30-60Hz (16-33ms intervals)
    if (timeSinceLast < 16) return;
    
    lastMouseTimeRef.current = now;
    
    setMousePoints(prev => {
      const newPoint: MousePoint = { 
        x: e.clientX, 
        y: e.clientY, 
        t: now 
      };
      // Keep max 200 points in memory (will be compressed on save)
      const updated = [...prev, newPoint];
      return updated.length > 200 ? updated.slice(-200) : updated;
    });
  }, [answered, showResults]);

  // Attach to card wrapper, capture from start
  useEffect(() => {
    if (showResults || answered) return;
    
    const card = questionRef.current;
    if (!card) return;
    
    // Use pointer events with fallback to mouse events
    const handleMove = (e: MouseEvent | PointerEvent) => handlePointerMove(e);
    
    card.addEventListener('pointermove', handleMove);
    card.addEventListener('mousemove', handleMove);
    
    return () => {
      card.removeEventListener('pointermove', handleMove);
      card.removeEventListener('mousemove', handleMove);
    };
  }, [showResults, answered, handlePointerMove]);

  // Hover tracking (works even during reading delay)
  const handleHoverYes = () => {
    if (answered || showResults) return;
    const now = performance.now();
    if (hoverState !== 'yes') {
      if (firstHoverTarget === 'none') {
        setFirstHoverTarget('yes');
      }
      if (lastHoverStateRef.current !== 'yes' && lastHoverStateRef.current !== 'none') {
        setHoverSwitchCount(prev => prev + 1);
      }
      setHoverState('yes');
      lastHoverStateRef.current = 'yes';
      setHoverYesStart(now);
      if (hoverNoStart) {
        setHoverNoMs(prev => prev + (now - hoverNoStart));
        setHoverNoStart(null);
      }
    }
  };

  const handleHoverNo = () => {
    if (answered || showResults) return;
    const now = performance.now();
    if (hoverState !== 'no') {
      if (firstHoverTarget === 'none') {
        setFirstHoverTarget('no');
      }
      if (lastHoverStateRef.current !== 'no' && lastHoverStateRef.current !== 'none') {
        setHoverSwitchCount(prev => prev + 1);
      }
      setHoverState('no');
      lastHoverStateRef.current = 'no';
      setHoverNoStart(now);
      if (hoverYesStart) {
        setHoverYesMs(prev => prev + (now - hoverYesStart));
        setHoverYesStart(null);
      }
    }
  };

  const handleHoverLeave = () => {
    if (answered || showResults) return;
    const now = performance.now();
    if (hoverYesStart) {
      setHoverYesMs(prev => prev + (now - hoverYesStart));
      setHoverYesStart(null);
    }
    if (hoverNoStart) {
      setHoverNoMs(prev => prev + (now - hoverNoStart));
      setHoverNoStart(null);
    }
    setHoverState('none');
  };

  // Compute motion features
  const computeFeatures = (points: MousePoint[]): {
    pathLengthPx: number;
    meanSpeedPxPerS: number;
    jitterScore: number;
  } => {
    if (points.length < 2) {
      return { pathLengthPx: 0, meanSpeedPxPerS: 0, jitterScore: 0 };
    }

    let pathLength = 0;
    const speeds: number[] = [];
    const angles: number[] = [];

    for (let i = 1; i < points.length; i++) {
      const dx = points[i].x - points[i - 1].x;
      const dy = points[i].y - points[i - 1].y;
      const dt = (points[i].t - points[i - 1].t) / 1000; // seconds
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      pathLength += distance;
      
      if (dt > 0) {
        speeds.push(distance / dt);
        const angle = Math.atan2(dy, dx);
        if (i > 1) {
          const angleDiff = Math.abs(angle - angles[angles.length - 1]);
          angles.push(Math.min(angleDiff, 2 * Math.PI - angleDiff));
        } else {
          angles.push(angle);
        }
      }
    }

    const meanSpeed = speeds.length > 0
      ? speeds.reduce((sum, s) => sum + s, 0) / speeds.length
      : 0;

    // Jitter score: sum of absolute angle changes normalized by path length
    const angleChanges = angles.slice(1).map((a, i) => Math.abs(a - angles[i]));
    const jitterScore = pathLength > 0
      ? angleChanges.reduce((sum, d) => sum + d, 0) / pathLength
      : 0;

    return {
      pathLengthPx: pathLength,
      meanSpeedPxPerS: meanSpeed,
      jitterScore
    };
  };

  // Keyboard support
  useEffect(() => {
    if (showResults || answered || !buttonsEnabled) return;

    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'y' || e.key === 'Y') {
        handleAnswer('yes', 'keyboard');
      } else if (e.key === 'n' || e.key === 'N') {
        handleAnswer('no', 'keyboard');
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [answered, showResults, buttonsEnabled]);

  const handleAnswer = (answer: Answer, inputMethod: InputMethod = 'mouse') => {
    if (answered || !decisionStartTime || !buttonsEnabled) return;

    setAnswered(true);
    const decisionEndTime = performance.now();
    const decisionLatency = decisionEndTime - decisionStartTime;

    // Finalize hover times
    const finalHoverYes = hoverYesMs + (hoverYesStart ? decisionEndTime - hoverYesStart : 0);
    const finalHoverNo = hoverNoMs + (hoverNoStart ? decisionEndTime - hoverNoStart : 0);

    // Freeze current mouse points before computing features
    const frozenMousePoints = [...mousePoints];
    const features = computeFeatures(frozenMousePoints);
    
    // Save mouse points and input method for reveal (don't clear until Next is clicked)
    setSavedMousePoints(frozenMousePoints);
    setSavedInputMethod(inputMethod);

    onAnswer({
      answer,
      readDelayMs,
      decisionLatencyMs: decisionLatency,
      inputMethod,
      mousePoints: frozenMousePoints, // Pass frozen copy
      pathLengthPx: features.pathLengthPx,
      meanSpeedPxPerS: features.meanSpeedPxPerS,
      jitterScore: features.jitterScore,
      firstHoverTarget: firstHoverTarget || 'none',
      hoverYesMs: finalHoverYes,
      hoverNoMs: finalHoverNo,
      hoverSwitchCount
    });
  };

  // Helper to format top factors
  const formatTopFactors = (signals?: Array<{ name: string; value: number; contribution: number }>): string => {
    if (!signals || signals.length === 0) return 'low signal; uncertain';
    
    const significantSignals = signals.filter(s => s.contribution > 0.1 && s.name !== 'Bias');
    if (significantSignals.length === 0) return 'low signal; uncertain';
    
    const factorNames: Record<string, string> = {
      'Decision latency': 'decision hesitation',
      'Path length': 'cursor movement',
      'Jitter score': 'cursor jitter',
      'Hover switches': 'hover switching',
      'Hover conflict': 'hover conflict',
      'Keyboard input': 'keyboard input',
      'First hover YES': 'initial hover YES',
      'First hover NO': 'initial hover NO'
    };
    
    const top2 = significantSignals.slice(0, 2).map(s => {
      const name = factorNames[s.name] || s.name.toLowerCase();
      const direction = s.value > 0 ? '↑' : s.value < 0 ? '↓' : '';
      return `${name} ${direction}`.trim();
    });
    
    return top2.join(', ');
  };

  // Auto-advance effect
  useEffect(() => {
    if (showResults && autoAdvance && onNext) {
      const timer = setTimeout(() => {
        onNext();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [showResults, autoAdvance, onNext]);

  // Keyboard support for Next button
  useEffect(() => {
    if (!showResults || !onNext) return;

    const handleKeyPress = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        onNext();
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [showResults, onNext]);

  if (showResults && decisionLatencyMs !== undefined) {
    const topFactors = formatTopFactors(signals);
    const displayMousePoints = externalMousePoints || savedMousePoints;
    const displayInputMethod = externalInputMethod || savedInputMethod;
    
    return (
      <div className="border border-slate-700/50 rounded-xl p-6 bg-slate-800/40 backdrop-blur-sm shadow-lg transition-all duration-300">
        <div className="mb-6">
          <h2 className="text-xl font-semibold mb-2 text-slate-100">{question.text}</h2>
          {question.instruction && (
            <p className="text-sm text-violet-400 italic mb-2">{question.instruction}</p>
          )}
        </div>
        
        <div className="space-y-4">
          {lieProb !== undefined && (
            <div className="space-y-3">
              <div className="flex items-baseline gap-3">
                <div className="flex-1">
                  <div className="text-xs text-slate-400 uppercase tracking-wide mb-1">Lie Probability</div>
                  <div className="text-4xl font-bold text-violet-300 tabular-nums transition-all duration-300">
                    {(lieProb * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
              <div
                className="w-full bg-slate-700/50 rounded-full h-2.5 overflow-hidden transition-all duration-300"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(lieProb * 100)}
                aria-label="Lie probability"
              >
                <div
                  className="h-2.5 rounded-full transition-all duration-700 ease-out bg-gradient-to-r from-violet-500 to-violet-400"
                  style={{ width: `${lieProb * 100}%` }}
                />
              </div>
              <div className="text-xs text-slate-400 mt-2 transition-opacity duration-300">
                Top factors: {topFactors}
              </div>
            </div>
          )}
          
          {interpretation && (
            <div className="mt-4 p-3 bg-slate-700/30 rounded-lg text-sm text-slate-300 transition-all duration-300">
              {interpretation}
            </div>
          )}
          
          {(displayInputMethod === 'mouse' || displayMousePoints.length > 0) && (
            <GhostTrace
              mousePoints={displayMousePoints}
              inputMethod={displayInputMethod || 'mouse'}
            />
          )}
          
          {process.env.NODE_ENV === 'development' && (
            <div className="mt-2 text-xs text-slate-500 font-mono">
              points: {displayMousePoints.length} | hoverSwitch: {currentResult?.hoverSwitchCount ?? 'N/A'} | input: {displayInputMethod}
            </div>
          )}
          
          {onNext && (
            <div className="mt-6 pt-4 border-t border-slate-700/50">
              <button
                onClick={onNext}
                className="w-full bg-violet-600 hover:bg-violet-500 text-white py-3 rounded-lg font-semibold transition-colors"
              >
                Next (Enter)
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={questionRef} className="border border-slate-700/50 rounded-xl p-6 bg-slate-800/40 backdrop-blur-sm shadow-lg">
      <div className="mb-6">
        <h2 className="text-2xl font-semibold mb-2 text-slate-100">{question.text}</h2>
        {question.instruction && (
          <p className="text-sm text-violet-400 italic font-medium">
            {question.instruction}
          </p>
        )}
        {!buttonsEnabled && (
          <p className="text-xs text-slate-400 mt-2">Reading question...</p>
        )}
      </div>
      
      <div className="flex gap-4 justify-center">
        <button
          ref={yesButtonRef}
          onClick={() => handleAnswer('yes', 'mouse')}
          onPointerEnter={handleHoverYes}
          onPointerLeave={handleHoverLeave}
          onMouseEnter={handleHoverYes}
          onMouseLeave={handleHoverLeave}
          disabled={answered || !buttonsEnabled}
          className="px-8 py-3 bg-emerald-600/80 hover:bg-emerald-500 text-white rounded-lg font-semibold disabled:opacity-30 disabled:cursor-not-allowed transition-all backdrop-blur-sm"
        >
          YES (Y)
        </button>
        <button
          ref={noButtonRef}
          onClick={() => handleAnswer('no', 'mouse')}
          onPointerEnter={handleHoverNo}
          onPointerLeave={handleHoverLeave}
          onMouseEnter={handleHoverNo}
          onMouseLeave={handleHoverLeave}
          disabled={answered || !buttonsEnabled}
          className="px-8 py-3 bg-rose-600/80 hover:bg-rose-500 text-white rounded-lg font-semibold disabled:opacity-30 disabled:cursor-not-allowed transition-all backdrop-blur-sm"
        >
          NO (N)
        </button>
      </div>
      
    </div>
  );
}
