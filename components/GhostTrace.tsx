'use client';

import { useEffect, useRef, useState } from 'react';
import { MousePoint } from '@/types';

interface GhostTraceProps {
  mousePoints: MousePoint[];
  inputMethod: 'mouse' | 'keyboard';
  width?: number;
  height?: number;
}

export default function GhostTrace({ mousePoints, inputMethod, width = 200, height = 120 }: GhostTraceProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pulseProgress, setPulseProgress] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (inputMethod === 'keyboard' || !mousePoints || mousePoints.length < 2) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
        ctx.font = '11px ui-monospace';
        ctx.textAlign = 'center';
        ctx.fillText('No cursor trace', width / 2, height / 2);
      }
      return;
    }

    // Downsample points for performance (keep last 2-4 seconds worth)
    const now = Date.now();
    const cutoffTime = now - 4000; // Last 4 seconds
    const recentPoints = mousePoints.filter(p => p.t >= cutoffTime);
    
    // Further downsample if too many points (keep every Nth point)
    const maxPoints = 100;
    const step = Math.max(1, Math.floor(recentPoints.length / maxPoints));
    const sampledPoints = recentPoints.filter((_, i) => i % step === 0);

    if (sampledPoints.length < 2) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = 'rgba(148, 163, 184, 0.4)';
        ctx.font = '11px ui-monospace';
        ctx.textAlign = 'center';
        ctx.fillText('No cursor trace', width / 2, height / 2);
      }
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    // Find bounds
    const xs = sampledPoints.map(p => p.x);
    const ys = sampledPoints.map(p => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);

    const rangeX = maxX - minX || 1;
    const rangeY = maxY - minY || 1;

    // Scale to fit canvas with padding
    const padding = 10;
    const scaleX = (width - padding * 2) / rangeX;
    const scaleY = (height - padding * 2) / rangeY;
    const scale = Math.min(scaleX, scaleY);

    const offsetX = padding - minX * scale + (width - (maxX - minX) * scale) / 2;
    const offsetY = padding - minY * scale + (height - (maxY - minY) * scale) / 2;

    // Draw path with gradient opacity (earlier segments lower opacity, later segments higher)
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.5; // Increased for phone visibility

    // Draw path in segments with increasing opacity
    for (let i = 1; i < sampledPoints.length; i++) {
      const progress = i / (sampledPoints.length - 1); // 0 to 1
      const opacity = 0.25 + (progress * 0.2); // 0.25 to 0.45
      ctx.strokeStyle = `rgba(139, 92, 246, ${opacity})`; // Muted violet with gradient

      ctx.beginPath();
      ctx.moveTo(
        sampledPoints[i - 1].x * scale + offsetX,
        sampledPoints[i - 1].y * scale + offsetY
      );
      ctx.lineTo(
        sampledPoints[i].x * scale + offsetX,
        sampledPoints[i].y * scale + offsetY
      );
      ctx.stroke();
    }

    // Draw start point
    if (sampledPoints.length > 0) {
      const start = sampledPoints[0];
      ctx.fillStyle = 'rgba(139, 92, 246, 0.5)';
      ctx.beginPath();
      ctx.arc(start.x * scale + offsetX, start.y * scale + offsetY, 2, 0, 2 * Math.PI);
      ctx.fill();
    }

    // Draw end point with pulse animation
    if (sampledPoints.length > 1) {
      const end = sampledPoints[sampledPoints.length - 1];
      const pulseScale = 1 + (pulseProgress * 0.3); // Scale from 1.0 to 1.3
      const pulseOpacity = 0.6 + (pulseProgress * 0.2); // Opacity from 0.6 to 0.8
      
      ctx.fillStyle = `rgba(139, 92, 246, ${pulseOpacity})`;
      ctx.beginPath();
      ctx.arc(end.x * scale + offsetX, end.y * scale + offsetY, 2.5 * pulseScale, 0, 2 * Math.PI);
      ctx.fill();
    }
  }, [mousePoints, inputMethod, width, height, pulseProgress]);

  // Pulse animation effect (once per render)
  useEffect(() => {
    if (inputMethod === 'keyboard' || !mousePoints || mousePoints.length < 2) return;

    setPulseProgress(0);
    const startTime = performance.now();
    const duration = 1200; // 1.2s

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Ease-out function: 1 - (1 - t)^2
      const eased = 1 - Math.pow(1 - progress, 2);
      setPulseProgress(eased);

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [mousePoints, inputMethod]);

  return (
    <div className="mt-3 p-2 bg-slate-800/30 rounded border border-slate-700/30">
      <div className="text-[10px] text-slate-400 uppercase tracking-wide mb-1">Cursor Path</div>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="w-full h-auto rounded"
      />
    </div>
  );
}
