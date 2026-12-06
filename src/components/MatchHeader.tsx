"use client";

import { ArrowLeft } from "lucide-react";
import { TennisBallIcon } from "./TennisBallIcon";
import type { PointResult, TacticalPuzzle } from "@/types/puzzle";

interface MatchHeaderProps {
  puzzles: TacticalPuzzle[];
  pointIndex: number;
  results: PointResult[];
  isReviewMode: boolean;
  onBrandClick: () => void;
}

function pipColorFor(result: PointResult | undefined, isActive: boolean): string {
  if (result) {
    if (result.verdict === "tour_read") return "bg-[#163D2B]";
    if (result.verdict === "close") return "bg-[#A17924]";
    return "bg-[#B8442F]";
  }
  return isActive ? "bg-[#14221B]" : "bg-[#D8D2C3]";
}

export function MatchHeader({
  puzzles,
  pointIndex,
  results,
  isReviewMode,
  onBrandClick,
}: MatchHeaderProps) {
  const puzzle = puzzles[pointIndex];
  const pointNum = String(puzzle.index).padStart(2, "0");
  const totalNum = String(puzzles.length).padStart(2, "0");

  return (
    <header className="sticky top-0 z-30 border-b border-[#D8D2C3] bg-[#F5F2EB]/95 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBrandClick}
            className="inline-flex items-center gap-2 text-lg font-semibold tracking-[-0.03em] text-[#14221B] hover:text-[#163D2B] transition cursor-pointer shrink-0"
          >
            {isReviewMode ? (
              <>
                <ArrowLeft className="h-4 w-4 text-[#163D2B]" />
                <span className="text-sm font-medium tracking-normal">Score</span>
              </>
            ) : (
              <>
                <TennisBallIcon className="h-[17px] w-[17px]" />
                <span>rally</span>
              </>
            )}
          </button>

          <span className="h-4 w-px bg-[#D8D2C3] shrink-0" />

          <div className="flex items-center gap-2 min-w-0">
            <span className="font-mono text-xs font-semibold text-[#163D2B] tabular-nums shrink-0">
              {pointNum}/{totalNum}
            </span>
            <span className="text-xs sm:text-[13px] font-medium text-[#14221B] truncate">
              {puzzle.matchLabel}
              <span className="hidden md:inline font-normal text-[#58645D]">
                {" "}· {puzzle.tournament} {puzzle.year}
              </span>
            </span>
          </div>
        </div>

        {/* Segmented match progress pips */}
        <div className="flex items-center gap-1 shrink-0" aria-label="Match progress">
          {puzzles.map((p, i) => {
            const done = results.find((r) => r.puzzleId === p.id);
            const active = i === pointIndex;
            return (
              <span
                key={p.id}
                className={`h-1.5 rounded-[1px] transition-all ${
                  active ? "w-5" : "w-3"
                } ${pipColorFor(done, active)}`}
              />
            );
          })}
        </div>
      </div>
    </header>
  );
}
