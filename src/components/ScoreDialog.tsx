"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Play, RotateCcw, Share2, X } from "lucide-react";
import { buildShareText, summarizeMatch } from "@/lib/scoring";
import { TennisBallIcon } from "./TennisBallIcon";
import type { PointResult, TacticalPillar, TacticalPuzzle } from "@/types/puzzle";

interface ScoreDialogProps {
  puzzles: TacticalPuzzle[];
  results: PointResult[];
  onReplayMatch: () => void;
  onInspectPoint: (index: number) => void;
  onClose: () => void;
}

const PILLAR_BAR_COLOR: Record<TacticalPillar, string> = {
  geometry: "bg-[#265682]",
  wrong_foot: "bg-[#163D2B]",
  shot_selection: "bg-[#B8442F]",
};

function verdictToneClasses(verdict: PointResult["verdict"]) {
  if (verdict === "tour_read") {
    return {
      tile: "border-[#163D2B]/35 bg-[#163D2B]/[0.06] hover:border-[#163D2B]",
      score: "text-[#163D2B]",
    };
  }
  if (verdict === "close") {
    return {
      tile: "border-[#A17924]/40 bg-[#A17924]/[0.07] hover:border-[#A17924]",
      score: "text-[#8C661A]",
    };
  }
  return {
    tile: "border-[#B8442F]/35 bg-[#B8442F]/[0.06] hover:border-[#B8442F]",
    score: "text-[#B8442F]",
  };
}

/**
 * Post-match score dialog overlaid on the court stage. Displays the overall
 * score, 3 tactical category bars, clickable point replay tiles, and sharing.
 */
export function ScoreDialog({
  puzzles,
  results,
  onReplayMatch,
  onInspectPoint,
  onClose,
}: ScoreDialogProps) {
  const summary = useMemo(() => summarizeMatch(results), [results]);
  const [displayScore, setDisplayScore] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Smoothly count up the headline score on open
  useEffect(() => {
    let rafId = 0;
    const target = summary.overallScore;
    const durationMs = 650;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * target));
      if (progress < 1) rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [summary.overallScore]);

  const siteUrl =
    typeof window === "undefined"
      ? "https://rallyplay.vercel.app"
      : window.location.origin;

  const handleCopyResult = async () => {
    const text = buildShareText(summary, siteUrl);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  };

  const handleShareX = () => {
    const text = buildShareText(summary, siteUrl);
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const gridColsClass =
    puzzles.length > 6 ? "grid-cols-2 sm:grid-cols-5" : "grid-cols-3 sm:grid-cols-6";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14221B]/50 backdrop-blur-[3px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Match score"
    >
      <section
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-lg border border-[#D8D2C3] bg-[#FCFBF8] text-[#14221B] p-5 sm:p-6 shadow-[0_24px_60px_rgba(20,34,27,0.24)] flex flex-col gap-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#E5E0D3]">
          <div className="flex items-center gap-2">
            <TennisBallIcon className="h-[17px] w-[17px]" />
            <span className="text-lg font-semibold tracking-[-0.03em] text-[#14221B]">
              rally
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close score dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#58645D] hover:bg-[#F5F2EB] hover:text-[#14221B] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Overall Score + Category Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-5 flex items-baseline gap-2">
            <span className="text-6xl sm:text-7xl font-semibold tracking-[-0.04em] text-[#14221B] tabular-nums leading-none">
              {displayScore}
            </span>
            <span className="font-mono text-lg text-[#7B857E]">/ 100</span>
          </div>

          <div className="sm:col-span-7 rounded border border-[#E5E0D3] bg-[#F5F2EB] p-3.5 sm:p-4 flex flex-col gap-3">
            {summary.pillars.map((p) => (
              <div key={p.pillar} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#49554E] font-medium">{p.label}</span>
                  <span className="font-mono text-[#14221B] font-semibold tabular-nums">
                    {p.score}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-[1px] bg-[#DDD7C9]">
                  <div
                    className={`h-full transition-all duration-700 ${PILLAR_BAR_COLOR[p.pillar]}`}
                    style={{ width: `${p.score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Point Replay Grid */}
        <div className="pt-4 border-t border-[#E5E0D3]">
          <div className={`grid gap-2 ${gridColsClass}`}>
            {results.map((r, idx) => {
              const puzzle = puzzles[idx];
              const tone = verdictToneClasses(r.verdict);
              return (
                <button
                  key={r.puzzleId}
                  type="button"
                  onClick={() => onInspectPoint(idx)}
                  aria-label={`Replay point ${idx + 1}: ${puzzle?.matchLabel}`}
                  className={`group rounded border p-2.5 text-left transition flex flex-col gap-1 cursor-pointer ${tone.tile}`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-[#58645D]">
                    <span className="font-semibold">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <Play className="h-2.5 w-2.5 opacity-55 group-hover:opacity-100 group-hover:text-[#14221B] transition" />
                  </div>
                  <div
                    className={`font-mono text-xl font-semibold tabular-nums leading-none ${tone.score}`}
                  >
                    {r.score}
                  </div>
                  <div className="text-[10px] font-medium text-[#49554E] truncate">
                    {puzzle?.matchLabel}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Share & Replay Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-[#E5E0D3]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleShareX}
              className="inline-flex items-center gap-2 rounded-md bg-[#163D2B] px-4 py-2 min-h-[40px] text-sm font-medium text-[#F7F5EF] hover:bg-[#1E5139] transition cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              Share on X
            </button>

            <button
              type="button"
              onClick={handleCopyResult}
              className="inline-flex items-center gap-2 rounded-md border border-[#C9C2B2] bg-[#F5F2EB] px-3.5 py-2 min-h-[40px] text-sm font-medium text-[#14221B] hover:border-[#14221B] transition cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#163D2B]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={onReplayMatch}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#C9C2B2] bg-[#FCFBF8] px-3.5 py-2 min-h-[40px] text-sm font-medium text-[#14221B] hover:border-[#163D2B] hover:text-[#163D2B] transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Play Again
          </button>
        </div>
      </section>
    </div>
  );
}
