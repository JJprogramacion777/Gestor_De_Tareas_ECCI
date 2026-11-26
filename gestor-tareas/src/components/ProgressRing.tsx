"use client";

import { useEffect, useState } from "react";
import { CountUp } from "./CountUp";

/** Anillo de progreso animado (0–100). */
export function ProgressRing({
  percent,
  size = 120,
  stroke = 10,
  color = "var(--color-gold)",
  track = "rgba(255,255,255,0.18)",
  label,
  textClass = "text-white",
}: {
  percent: number;
  size?: number;
  stroke?: number;
  color?: string;
  track?: string;
  label?: string;
  textClass?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const [p, setP] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setP(Math.max(0, Math.min(100, percent))));
    return () => cancelAnimationFrame(id);
  }, [percent]);

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (p / 100) * c}
          style={{ transition: "stroke-dashoffset 1.1s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <div className={`absolute text-center leading-tight ${textClass}`}>
        <div className="text-2xl font-bold">
          <CountUp value={Math.round(percent)} suffix="%" />
        </div>
        {label && <div className="text-[11px] opacity-80">{label}</div>}
      </div>
    </div>
  );
}
