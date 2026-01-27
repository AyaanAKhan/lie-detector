'use client';

interface SignalPanelProps {
  decisionLatencyMs: number;
  hoverSwitchCount: number;
  jitterScore: number;
  inputMethod: 'mouse' | 'keyboard';
  lieProb: number;
  bucket?: 'short' | 'medium' | 'long';
}

export default function SignalPanel({
  decisionLatencyMs,
  hoverSwitchCount,
  jitterScore,
  inputMethod,
  lieProb,
  bucket,
}: SignalPanelProps) {
  return (
    <div className="mt-4 p-4 bg-slate-700/30 rounded-lg border border-slate-600/30 transition-all duration-300">
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4 text-xs">
        <div className="space-y-1">
          <div className="text-slate-400 text-[10px] uppercase tracking-wide">Decision</div>
          <div className="font-mono text-slate-200 font-medium">{decisionLatencyMs.toFixed(0)} ms</div>
        </div>
        <div className="space-y-1">
          <div className="text-slate-400 text-[10px] uppercase tracking-wide">Hover conflict</div>
          <div className="font-mono text-slate-200 font-medium">{hoverSwitchCount}</div>
        </div>
        <div className="space-y-1">
          <div className="text-slate-400 text-[10px] uppercase tracking-wide">Motion entropy</div>
          <div className="font-mono text-slate-200 font-medium">{jitterScore.toFixed(2)}</div>
        </div>
        <div className="space-y-1">
          <div className="text-slate-400 text-[10px] uppercase tracking-wide">Input</div>
          <div className="font-mono text-slate-200 font-medium capitalize">{inputMethod}</div>
        </div>
        {bucket && (
          <div className="space-y-1">
            <div className="text-slate-400 text-[10px] uppercase tracking-wide">Bucket</div>
            <div className="font-mono text-slate-200 font-medium uppercase">{bucket.charAt(0)}</div>
          </div>
        )}
        <div className="space-y-1">
          <div className="text-slate-400 text-[10px] uppercase tracking-wide">Lie prob</div>
          <div className="font-mono text-violet-300 font-semibold">{(lieProb * 100).toFixed(1)}%</div>
        </div>
      </div>
    </div>
  );
}
