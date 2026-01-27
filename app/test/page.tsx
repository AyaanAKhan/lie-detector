'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import QuestionCard from '@/components/QuestionCard';
import SignalPanel from '@/components/SignalPanel';
import { TEST_QUESTIONS } from '@/lib/questions';
import { saveResponse, getModelParams } from '@/lib/storage';
import { computeLieProbability, getTopSignals, getInterpretation, getResponseBucket, computeConfidence } from '@/lib/model';
import { Answer } from '@/types';

export default function TestPage() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<Array<{
    questionId: string;
    decisionLatencyMs: number;
    hoverSwitchCount: number;
    jitterScore: number;
    inputMethod: 'mouse' | 'keyboard';
    lieProb: number;
    confidence: { level: 'low' | 'medium' | 'high'; ambiguous: boolean };
    signals: Array<{ name: string; value: number; contribution: number }>;
    interpretation: string;
    bucket: 'short' | 'medium' | 'long';
    mousePoints: Array<{ x: number; y: number; t: number }>;
  }>>([]);
  const [completed, setCompleted] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [calibrationQuality, setCalibrationQuality] = useState<'weak' | 'ok' | 'strong' | null>(null);
  const [autoAdvance, setAutoAdvance] = useState(false);

  useEffect(() => {
    // Check if model is trained
    const params = getModelParams();
    if (params) {
      setModelReady(true);
      setCalibrationQuality(params.calibrationQuality || null);
    } else {
      alert('Please complete calibration first!');
      router.push('/calibrate');
    }
  }, [router]);

  const handleAnswer = (data: {
    answer: Answer;
    readDelayMs: number;
    decisionLatencyMs: number;
    inputMethod: 'mouse' | 'keyboard';
    mousePoints: Array<{ x: number; y: number; t: number }>;
    pathLengthPx: number;
    meanSpeedPxPerS: number;
    jitterScore: number;
    firstHoverTarget: 'yes' | 'no' | 'none';
    hoverYesMs: number;
    hoverNoMs: number;
    hoverSwitchCount: number;
  }) => {
    if (!modelReady) return;

    const question = TEST_QUESTIONS[currentIndex];
    const params = getModelParams()!;

    const response = {
      qid: question.id,
      tsStart: Date.now() - (data.readDelayMs + data.decisionLatencyMs),
      tsEnd: Date.now(),
      latencyMs: data.readDelayMs + data.decisionLatencyMs,
      readDelayMs: data.readDelayMs,
      decisionLatencyMs: data.decisionLatencyMs,
      answer: data.answer,
      phase: 'test' as const,
      label: 'unknown' as const,
      inputMethod: data.inputMethod,
      questionTextLength: question.text.length,
      mousePoints: data.mousePoints,
      pathLengthPx: data.pathLengthPx,
      meanSpeedPxPerS: data.meanSpeedPxPerS,
      jitterScore: data.jitterScore,
      firstHoverTarget: data.firstHoverTarget,
      hoverYesMs: data.hoverYesMs,
      hoverNoMs: data.hoverNoMs,
      hoverSwitchCount: data.hoverSwitchCount,
    };

    saveResponse(response);

    const lieProb = computeLieProbability(response, params);
    const signals = getTopSignals(response, params);
    const interpretation = getInterpretation(signals);
    const bucket = getResponseBucket(response);
    const confidence = computeConfidence(lieProb, signals);

    const result = {
      questionId: question.id,
      decisionLatencyMs: data.decisionLatencyMs,
      hoverSwitchCount: data.hoverSwitchCount,
      jitterScore: data.jitterScore,
      inputMethod: data.inputMethod,
      lieProb,
      confidence,
      signals,
      interpretation,
      bucket,
      mousePoints: data.mousePoints,
    };

    setResults([...results, result]);

    // Don't auto-advance - wait for Next button
  };

  const handleNext = () => {
    if (currentIndex < TEST_QUESTIONS.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      setCompleted(true);
    }
  };

  if (!modelReady) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-lg text-slate-300">Loading...</p>
        </div>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="min-h-screen bg-slate-900 p-4">
        <div className="max-w-3xl mx-auto">
          <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl shadow-xl p-8 mb-6 border border-slate-700/50">
            <h1 className="text-3xl font-bold text-center mb-4 text-slate-100">
              Test Complete!
            </h1>
            <p className="text-center text-slate-300 mb-8">
              All questions answered. View detailed results below.
            </p>
            <div className="space-y-4">
              <button
                onClick={() => router.push('/results')}
                className="w-full bg-violet-600 hover:bg-violet-500 text-white py-4 rounded-lg font-semibold transition-colors"
              >
                View Detailed Results
              </button>
              <button
                onClick={() => router.push('/')}
                className="w-full bg-slate-700 hover:bg-slate-600 text-white py-4 rounded-lg font-semibold transition-colors"
              >
                Back to Home
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const question = TEST_QUESTIONS[currentIndex];
  const progress = ((currentIndex + 1) / TEST_QUESTIONS.length) * 100;
  const currentResult = results[currentIndex];

  return (
    <div className="min-h-screen bg-slate-900 p-4">
      <div className="max-w-3xl mx-auto">
        {calibrationQuality && currentIndex === 0 && (
          <div className="mb-4 p-3 bg-slate-800/60 rounded-lg border border-slate-700/50">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-slate-200">Calibration Quality:</span>
              <span className={`text-sm font-semibold uppercase ${
                calibrationQuality === 'strong' ? 'text-emerald-400' :
                calibrationQuality === 'ok' ? 'text-violet-400' :
                'text-orange-400'
              }`}>
                {calibrationQuality}
              </span>
            </div>
            {calibrationQuality === 'weak' && (
              <p className="text-xs text-slate-400 mt-2">
                Tip: Try answering truths instantly and lies with deliberate conflict (hover switching).
              </p>
            )}
          </div>
        )}
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <h1 className="text-2xl font-bold text-slate-100">Test Phase</h1>
            <span className="text-sm text-slate-400">
              {currentIndex + 1} / {TEST_QUESTIONS.length}
            </span>
          </div>
          <div className="w-full bg-slate-700/50 rounded-full h-2">
            <div
              className="bg-emerald-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {currentResult ? (
          <>
            <QuestionCard
              question={question}
              onAnswer={handleAnswer}
              showResults={true}
              decisionLatencyMs={currentResult.decisionLatencyMs}
              lieProb={currentResult.lieProb}
              signals={currentResult.signals}
              interpretation={currentResult.interpretation}
              mousePoints={currentResult.mousePoints}
              inputMethod={currentResult.inputMethod}
              onNext={handleNext}
              autoAdvance={autoAdvance}
              currentResult={currentResult}
            />
            <div className="mt-3 flex items-center justify-center">
              <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAdvance}
                  onChange={(e) => setAutoAdvance(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-700 text-violet-600 focus:ring-violet-500"
                />
                <span>Auto-advance</span>
              </label>
            </div>
            <div className="mt-4 flex items-center gap-4">
              <div className="flex-1">
                <SignalPanel
                  decisionLatencyMs={currentResult.decisionLatencyMs}
                  hoverSwitchCount={currentResult.hoverSwitchCount}
                  jitterScore={currentResult.jitterScore}
                  inputMethod={currentResult.inputMethod}
                  lieProb={currentResult.lieProb}
                  bucket={currentResult.bucket}
                />
              </div>
              <div className="flex-shrink-0 p-3 bg-slate-800/60 rounded-lg border border-slate-700/50">
                <div className="text-[10px] text-slate-400 uppercase tracking-wide mb-1">Confidence</div>
                <div className={`text-sm font-semibold uppercase ${
                  currentResult.confidence.level === 'high' ? 'text-emerald-400' :
                  currentResult.confidence.level === 'medium' ? 'text-violet-400' :
                  'text-orange-400'
                }`}>
                  {currentResult.confidence.level}
                </div>
                {currentResult.confidence.ambiguous && (
                  <div className="text-[10px] text-slate-500 mt-1 italic">ambiguous pattern</div>
                )}
              </div>
            </div>
            <p className="text-xs opacity-70 mt-3 text-center text-slate-400">
              No text. No biometrics. Only hesitation vs your own baseline.
            </p>
          </>
        ) : (
          <QuestionCard question={question} onAnswer={handleAnswer} />
        )}
      </div>
    </div>
  );
}
