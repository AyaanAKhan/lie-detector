'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { resetSession } from '@/lib/storage';

export default function Home() {
  const router = useRouter();

  const handleDemoMode = () => {
    resetSession();
    router.push('/calibrate');
  };
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="max-w-2xl w-full bg-slate-800/60 backdrop-blur-sm rounded-xl shadow-xl p-8 border border-slate-700/50">
        <h1 className="text-4xl font-bold text-center mb-4 text-slate-100">
          Timing-Only Lie Detector
        </h1>
        <p className="text-center text-slate-300 mb-8">
          A multi-signal analysis tool that measures decision latency, mouse dynamics, and hover patterns to detect potential deception.
          No text analysis—only behavioral signals.
        </p>
        
        <div className="space-y-4">
          <Link
            href="/calibrate"
            className="block w-full bg-violet-600 hover:bg-violet-500 text-white text-center py-4 rounded-lg font-semibold transition-colors"
          >
            Start Calibration
          </Link>
          
          <button
            onClick={handleDemoMode}
            className="block w-full text-sm text-center text-slate-400 underline opacity-70 hover:opacity-100 transition-opacity"
          >
            Demo mode (auto reset)
          </button>
          
          <Link
            href="/test"
            className="block w-full bg-slate-700 hover:bg-slate-600 text-white text-center py-4 rounded-lg font-semibold transition-colors"
          >
            Go to Test
          </Link>
          
          <Link
            href="/results"
            className="block w-full bg-emerald-600/80 hover:bg-emerald-500 text-white text-center py-4 rounded-lg font-semibold transition-colors"
          >
            View Results
          </Link>
        </div>
        
        <div className="mt-8 p-4 bg-slate-700/30 rounded-lg border border-slate-600/30">
          <h2 className="font-semibold mb-2 text-slate-200">How it works:</h2>
          <ol className="list-decimal list-inside space-y-1 text-sm text-slate-300">
            <li>Complete calibration with 12 questions (8 truth, 4 instructed lies)</li>
            <li>The system learns your baseline response patterns using multiple signals</li>
            <li>Answer test questions naturally—decision time, mouse movement, and hover patterns are analyzed</li>
            <li>View multi-signal analysis and lie probability estimates</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
