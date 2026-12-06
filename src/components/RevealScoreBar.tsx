"use client";

import { ArrowRight } from "lucide-react";

interface RevealScoreBarProps {
  score: number;
  ctaLabel: string;
  onNext: () => void;
}

export function RevealScoreBar({ score, ctaLabel, onNext }: RevealScoreBarProps) {
  const scoreColor =
    score >= 82
      ? "text-[#163D2B]"
      : score >= 50
        ? "text-[#8C661A]"
        : "text-[#B8442F]";

  return (
    <section className="rounded-md border border-[#D8D2C3] bg-[#FCFBF8] px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-1 font-mono tabular-nums">
          <span className={`text-2xl font-semibold ${scoreColor}`}>+{score}</span>
          <span className="text-xs text-[#7B857E]">/ 100</span>
        </div>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#163D2B] px-4 py-2 min-h-[44px] sm:min-h-[40px] text-sm font-medium text-[#F7F5EF] hover:bg-[#1E5139] active:scale-[0.99] transition cursor-pointer shrink-0"
        >
          {ctaLabel}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
