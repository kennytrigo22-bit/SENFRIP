"use client";

import { useEffect, useRef } from "react";

export function ClickHeatmap({ points }: { points: { xPercent: number; yPercent: number }[] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    for (const point of points) {
      const x = (point.xPercent / 100) * width;
      const y = (point.yPercent / 100) * height;
      const radius = 26;
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, "rgba(248, 17, 64, 0.35)");
      gradient.addColorStop(0.5, "rgba(30, 63, 255, 0.2)");
      gradient.addColorStop(1, "rgba(30, 63, 255, 0)");
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [points]);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-dashed border-neutral-200 bg-surface-soft/60">
      <canvas ref={canvasRef} width={400} height={600} className="block w-full" style={{ aspectRatio: "400 / 600" }} />
      {points.length === 0 && (
        <p className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-muted">
          Pas encore de clics enregistrés sur cette page.
        </p>
      )}
    </div>
  );
}
