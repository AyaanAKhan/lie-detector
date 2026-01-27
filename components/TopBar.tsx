'use client';

import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { resetSession } from '@/lib/storage';

export default function TopBar() {
  const router = useRouter();
  const pathname = usePathname();

  // Don't show on home page
  if (pathname === '/') {
    return null;
  }

  const handleReset = () => {
    if (confirm('Reset all data and return to home?')) {
      resetSession();
      router.push('/');
    }
  };

  const handleDemoReset = () => {
    resetSession();
    router.push('/calibrate');
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-slate-900/95 backdrop-blur-sm border-b border-slate-700/50">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link
          href="/"
          className="text-lg font-semibold text-slate-100 hover:text-violet-300 transition-colors"
        >
          Lie Detector
        </Link>
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className="px-3 py-1.5 text-sm text-slate-300 hover:text-slate-100 hover:bg-slate-800 rounded transition-colors"
          >
            Home
          </button>
          <button
            onClick={handleReset}
            className="px-3 py-1.5 text-sm text-slate-300 hover:text-red-400 hover:bg-slate-800 rounded transition-colors"
          >
            Reset
          </button>
          <button
            onClick={handleDemoReset}
            className="px-3 py-1.5 text-sm text-slate-300 hover:text-violet-400 hover:bg-slate-800 rounded transition-colors"
          >
            Demo Reset
          </button>
        </div>
      </div>
    </div>
  );
}
