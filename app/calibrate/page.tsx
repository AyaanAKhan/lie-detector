'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import QuestionCard from '@/components/QuestionCard';
import { getShuffledCalibrationQuestions } from '@/lib/questions';
import { saveResponse, getCalibrationResponses, saveModelParams, clearAllData } from '@/lib/storage';
import { trainModelAsync, testModelSanity } from '@/lib/model';
import { Answer, Question } from '@/types';

export default function CalibratePage() {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [shuffledQuestions, setShuffledQuestions] = useState<Question[]>([]);
  const [training, setTraining] = useState(false);
  const [trainingProgress, setTrainingProgress] = useState({ step: 0, total: 0 });

  useEffect(() => {
    // Shuffle questions on mount
    const shuffled = getShuffledCalibrationQuestions();
    setShuffledQuestions(shuffled);
    
    // Check if already calibrated
    const existingResponses = getCalibrationResponses();
    if (existingResponses.length >= shuffled.length) {
      setCompleted(true);
    }
  }, []);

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
    if (shuffledQuestions.length === 0) return;
    const question = shuffledQuestions[currentIndex];
    const response = {
      qid: question.id,
      tsStart: Date.now() - (data.readDelayMs + data.decisionLatencyMs),
      tsEnd: Date.now(),
      latencyMs: data.readDelayMs + data.decisionLatencyMs,
      readDelayMs: data.readDelayMs,
      decisionLatencyMs: data.decisionLatencyMs,
      answer: data.answer,
      phase: 'calibrate' as const,
      label: question.label,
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

    if (currentIndex < shuffledQuestions.length - 1) {
      // Don't auto-advance - wait for user to proceed
      // Auto-advance removed per Issue C fix
    } else {
      // Training complete
      finishCalibration();
    }
  };

  const handleNext = () => {
    if (currentIndex < shuffledQuestions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      finishCalibration();
    }
  };

  const finishCalibration = async () => {
    setTraining(true);
    setTrainingProgress({ step: 0, total: 300 });
    
    const allResponses = getCalibrationResponses();
    
    const modelParams = await trainModelAsync(allResponses, (step, total) => {
      setTrainingProgress({ step, total });
    });

    // Save model
    saveModelParams(modelParams);

    // Run sanity check
    testModelSanity(modelParams);

    setTraining(false);
    setCompleted(true);
  };

  const handleStartOver = () => {
    // Reset persisted data so recalibration starts from a clean baseline.
    // Otherwise, old calibration samples remain in storage and contaminate retraining.
    clearAllData();
    const shuffled = getShuffledCalibrationQuestions();
    setShuffledQuestions(shuffled);
    setCurrentIndex(0);
    setCompleted(false);
  };

  if (completed) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="max-w-2xl w-full bg-slate-800/60 backdrop-blur-sm rounded-xl shadow-xl p-8 border border-slate-700/50">
          <h1 className="text-3xl font-bold text-center mb-4 text-slate-100">
            Calibration Complete!
          </h1>
          <p className="text-center text-slate-300 mb-8">
            Your baseline has been established. You can now proceed to the test phase.
          </p>
          <div className="space-y-4">
            <button
              onClick={() => router.push('/test')}
              className="w-full bg-violet-600 hover:bg-violet-500 text-white py-4 rounded-lg font-semibold transition-colors"
            >
              Go to Test
            </button>
            <button
              onClick={() => router.push('/')}
              className="w-full bg-slate-700 hover:bg-slate-600 text-white py-4 rounded-lg font-semibold transition-colors"
            >
              Back to Home
            </button>
            <button
              onClick={handleStartOver}
              className="w-full bg-orange-600/80 hover:bg-orange-500 text-white py-4 rounded-lg font-semibold transition-colors"
            >
              Recalibrate
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (training) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="text-center max-w-md">
          <p className="text-lg text-slate-300 mb-4">Training model...</p>
          <div className="w-full bg-slate-700/50 rounded-full h-2 mb-2">
            <div
              className="bg-violet-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${(trainingProgress.step / trainingProgress.total) * 100}%` }}
            />
          </div>
          <p className="text-sm text-slate-400">
            Step {trainingProgress.step} / {trainingProgress.total}
          </p>
        </div>
      </div>
    );
  }

  if (shuffledQuestions.length === 0) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="text-center">
          <p className="text-lg text-slate-300">Loading...</p>
        </div>
      </div>
    );
  }

  const question = shuffledQuestions[currentIndex];
  const progress = ((currentIndex + 1) / shuffledQuestions.length) * 100;

  return (
    <div className="min-h-screen bg-slate-900 p-4">
      <div className="max-w-3xl mx-auto">
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <h1 className="text-2xl font-bold text-slate-100">Calibration</h1>
            <span className="text-sm text-slate-400">
              {currentIndex + 1} / {shuffledQuestions.length}
            </span>
          </div>
          <div className="w-full bg-slate-700/50 rounded-full h-2">
            <div
              className="bg-violet-600 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <QuestionCard 
          question={question} 
          onAnswer={handleAnswer}
          onNext={handleNext}
        />
      </div>
    </div>
  );
}
