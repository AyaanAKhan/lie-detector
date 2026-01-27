'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { getTestResponses, getModelParams, clearAllData } from '@/lib/storage';
import { computeLieProbability, getTopSignals, getInterpretation } from '@/lib/model';
import { TEST_QUESTIONS } from '@/lib/questions';
import { Response } from '@/types';

export default function ResultsPage() {
  const router = useRouter();
  const [results, setResults] = useState<Array<{
    question: string;
    decisionLatencyMs: number;
    hoverSwitchCount: number;
    jitterScore: number;
    inputMethod: string;
    lieProb: number;
    signals: Array<{ name: string; value: number; contribution: number }>;
    interpretation: string;
    answer: string;
  }>>([]);
  const [modelParams, setModelParams] = useState<any>(null);

  useEffect(() => {
    const responses = getTestResponses();
    const params = getModelParams();

    if (!params) {
      alert('No model data found. Please complete calibration first.');
      router.push('/calibrate');
      return;
    }

    setModelParams(params);

    const questionMap = new Map(TEST_QUESTIONS.map(q => [q.id, q.text]));
    
    const computedResults = responses.map((r: Response) => {
      const lieProb = computeLieProbability(r, params);
      const signals = getTopSignals(r, params);
      const interpretation = getInterpretation(signals);

      return {
        question: questionMap.get(r.qid) || 'Unknown question',
        decisionLatencyMs: r.decisionLatencyMs || r.latencyMs,
        hoverSwitchCount: r.hoverSwitchCount || 0,
        jitterScore: r.jitterScore || 0,
        inputMethod: r.inputMethod || 'mouse',
        lieProb,
        signals,
        interpretation,
        answer: r.answer.toUpperCase(),
      };
    });

    setResults(computedResults);
  }, [router]);

  const handleClearData = () => {
    if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
      clearAllData();
      router.push('/');
    }
  };

  const avgLieProb = results.length > 0
    ? results.reduce((sum, r) => sum + r.lieProb, 0) / results.length
    : 0;

  return (
    <div className="min-h-screen bg-slate-900 p-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-slate-800/60 backdrop-blur-sm rounded-xl shadow-xl p-8 mb-6 border border-slate-700/50">
          <h1 className="text-3xl font-bold text-center mb-4 text-slate-100">
            Test Results
          </h1>
          
          {results.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-slate-300 mb-4">No test results found.</p>
              <Link
                href="/test"
                className="inline-block bg-violet-600 hover:bg-violet-500 text-white px-6 py-3 rounded-lg font-semibold transition-colors"
              >
                Take Test
              </Link>
            </div>
          ) : (
            <>
              <div className="mb-6 p-4 bg-slate-700/30 rounded-lg border border-slate-600/30">
                <h2 className="font-semibold mb-2 text-slate-200">Summary</h2>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-400">Average Lie Probability:</span>
                    <span className="ml-2 font-semibold text-lg text-violet-300">
                      {(avgLieProb * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">Total Questions:</span>
                    <span className="ml-2 font-semibold text-slate-200">{results.length}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 mb-6">
                {results.map((result, index) => (
                  <div key={index} className="border border-slate-700/50 rounded-lg p-4 bg-slate-800/40 backdrop-blur-sm">
                    <div className="flex justify-between items-start mb-3">
                      <h3 className="font-semibold text-lg flex-1 text-slate-100">{result.question}</h3>
                      <span className="ml-4 px-3 py-1 bg-slate-700/50 rounded text-sm text-slate-300">
                        Answered: {result.answer}
                      </span>
                    </div>
                    
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-3 text-sm">
                      <div>
                        <span className="text-slate-400">Decision:</span>
                        <div className="font-mono font-semibold text-slate-200">{result.decisionLatencyMs.toFixed(0)} ms</div>
                      </div>
                      <div>
                        <span className="text-slate-400">Hover switches:</span>
                        <div className="font-mono font-semibold text-slate-200">{result.hoverSwitchCount}</div>
                      </div>
                      <div>
                        <span className="text-slate-400">Motion entropy:</span>
                        <div className="font-mono font-semibold text-slate-200">{result.jitterScore.toFixed(2)}</div>
                      </div>
                      <div>
                        <span className="text-slate-400">Input:</span>
                        <div className="font-mono font-semibold text-slate-200 capitalize">{result.inputMethod}</div>
                      </div>
                      <div className="md:col-span-4">
                        <span className="text-slate-400">Lie Probability:</span>
                        <div className="font-mono font-semibold text-violet-300 text-lg">
                          {(result.lieProb * 100).toFixed(1)}%
                        </div>
                      </div>
                      <div className="md:col-span-4">
                        <span className="text-slate-400">Top signals:</span>
                        <div className="text-xs text-slate-300 mt-1">
                          {result.signals.slice(0, 3).map(s => s.name).join(', ')}
                        </div>
                      </div>
                      <div className="md:col-span-4">
                        <span className="text-slate-400">Interpretation:</span>
                        <div className="font-medium text-slate-200">{result.interpretation}</div>
                      </div>
                    </div>
                    
                    <div className="w-full bg-slate-700/50 rounded-full h-3 mt-3">
                      <div
                        className="bg-gradient-to-r from-violet-500 to-violet-400 h-3 rounded-full transition-all"
                        style={{ width: `${result.lieProb * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {modelParams && (
                <div className="mb-6 p-4 bg-slate-700/30 rounded-lg border border-slate-600/30">
                  <h2 className="font-semibold mb-3 text-slate-200">Model Info</h2>
                  <div className="space-y-2 text-sm text-slate-300">
                    <p>Logistic regression model trained on {modelParams.featureStats ? 'multiple signals' : 'calibration data'}.</p>
                    {modelParams.calibrationQuality && (
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-slate-400">Calibration Quality:</span>
                        <span className={`font-semibold uppercase ${
                          modelParams.calibrationQuality === 'strong' ? 'text-emerald-400' :
                          modelParams.calibrationQuality === 'ok' ? 'text-violet-400' :
                          'text-orange-400'
                        }`}>
                          {modelParams.calibrationQuality}
                        </span>
                      </div>
                    )}
                    <p className="mt-2 text-xs text-slate-400">Trained: {new Date(modelParams.trainedAt).toLocaleString()}</p>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex gap-4 mt-6">
            <Link
              href="/"
              className="flex-1 bg-slate-700 hover:bg-slate-600 text-white text-center py-3 rounded-lg font-semibold transition-colors"
            >
              Back to Home
            </Link>
            <Link
              href="/test"
              className="flex-1 bg-violet-600 hover:bg-violet-500 text-white text-center py-3 rounded-lg font-semibold transition-colors"
            >
              Retake Test
            </Link>
            <button
              onClick={handleClearData}
              className="flex-1 bg-red-600/80 hover:bg-red-500 text-white py-3 rounded-lg font-semibold transition-colors"
            >
              Clear All Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
