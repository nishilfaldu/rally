"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Play,
  RotateCcw,
  Share2,
} from "lucide-react";
import {
  buildOgImagePath,
  buildShareText,
  summarizeMatch,
} from "@/lib/scoring";
import { TennisBallIcon } from "./TennisBallIcon";
import type { PointResult, TacticalPuzzle } from "@/types/puzzle";

interface EndScreenProps {
  puzzles: TacticalPuzzle[];
  results: PointResult[];
  onReplayMatch: () => void;
  onInspectPoint: (index: number) => void;
}

export function EndScreen({
  puzzles,
  results,
  onReplayMatch,
  onInspectPoint,
}: EndScreenProps) {
  const summary = useMemo(() => summarizeMatch(results), [results]);
  const [displayScore, setDisplayScore] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const target = summary.overallScore;
    const duration = 650;
    const start = performance.now();

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(eased * target));
      if (p < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [summary.overallScore]);

  const ogPath = useMemo(() => buildOgImagePath(summary), [summary]);

  const getSiteUrl = () => {
    if (typeof window === "undefined") return "https://courtiq.app";
    return window.location.origin;
  };

  const handleCopyResult = async () => {
    const text = buildShareText(summary, getSiteUrl());
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleShareX = () => {
    const text = buildShareText(summary, getSiteUrl());
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const pillarColor = (pillar: string) => {
    if (pillar === "geometry") return "bg-[#265682]";
    if (pillar === "wrong_foot") return "bg-[#163D2B]";
    return "bg-[#B8442F]";
  };

  return (
    <main className="min-h-screen bg-[#F5F2EB] text-[#14221B] px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center">
      <div className="w-full max-w-4xl mx-auto flex flex-col gap-5">
        {/* Top Bar */}
        <div className="flex items-center justify-between pb-3 border-b border-[#D8D2C3]">
          <div className="flex items-center gap-2">
            <TennisBallIcon className="h-[18px] w-[18px]" />
            <span className="font-serif text-xl font-medium tracking-tight text-[#14221B]">
              rally
            </span>
          </div>

          <button
            type="button"
            onClick={onReplayMatch}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#C9C2B2] bg-[#FCFBF8] px-3 py-1.5 font-mono text-xs font-medium text-[#14221B] hover:border-[#163D2B] hover:text-[#163D2B] transition cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Play Again
          </button>
        </div>

        {/* Post-Match Charting Sheet */}
        <section className="rounded-md border border-[#D8D2C3] bg-[#FCFBF8] p-6 sm:p-8 shadow-[0_12px_36px_rgba(20,34,27,0.06)] flex flex-col gap-7">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Score + NTRP Stamp */}
            <div className="md:col-span-6 flex flex-col gap-3">
              <div className="flex items-baseline gap-2.5">
                <span className="font-serif text-7xl sm:text-8xl font-normal tracking-[-0.03em] text-[#14221B] tabular-nums leading-none">
                  {displayScore}
                </span>
                <span className="font-mono text-xl text-[#7B857E]">/ 100</span>
              </div>

              <span className="inline-flex items-center self-start rounded border border-[#163D2B]/30 bg-[#163D2B]/[0.07] px-3 py-1 font-mono text-sm font-semibold text-[#163D2B]">
                {summary.tier.rating} {summary.tier.title}
              </span>
            </div>

            {/* 3-Pillar Charting Bars */}
            <div className="md:col-span-6 rounded border border-[#E5E0D3] bg-[#F5F2EB] p-4 sm:p-5 flex flex-col gap-4">
              {summary.pillars.map((p) => (
                <div key={p.pillar} className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-[#49554E] font-medium">
                      {p.label}
                    </span>
                    <span className="text-[#14221B] font-semibold tabular-nums">
                      {p.score}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-[1px] bg-[#DDD7C9]">
                    <div
                      className={`h-full transition-all duration-700 ${pillarColor(p.pillar)}`}
                      style={{ width: `${p.score}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 6-Point Set-Score Grid */}
          <div className="pt-4 border-t border-[#E5E0D3]">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
              {results.map((r, idx) => {
                const puzzle = puzzles[idx];
                const tone =
                  r.verdict === "tour_read"
                    ? "border-[#163D2B]/35 bg-[#163D2B]/[0.06] hover:border-[#163D2B]"
                    : r.verdict === "close"
                      ? "border-[#A17924]/40 bg-[#A17924]/[0.07] hover:border-[#A17924]"
                      : "border-[#B8442F]/35 bg-[#B8442F]/[0.06] hover:border-[#B8442F]";
                const scoreTone =
                  r.verdict === "tour_read"
                    ? "text-[#163D2B]"
                    : r.verdict === "close"
                      ? "text-[#8C661A]"
                      : "text-[#B8442F]";

                return (
                  <button
                    key={r.puzzleId}
                    type="button"
                    onClick={() => onInspectPoint(idx)}
                    aria-label={`Replay point ${idx + 1}: ${puzzle?.matchLabel}`}
                    className={`group rounded border p-3 text-left transition flex flex-col gap-1.5 cursor-pointer ${tone}`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#58645D]">
                      <span className="font-semibold">0{idx + 1}</span>
                      <Play className="h-3 w-3 opacity-55 group-hover:opacity-100 group-hover:text-[#14221B] transition" />
                    </div>
                    <div className={`font-mono text-2xl font-semibold tabular-nums leading-none ${scoreTone}`}>
                      {r.score}
                    </div>
                    <div className="text-[11px] font-medium text-[#49554E] truncate">
                      {puzzle?.matchLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Share Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E0D3]">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleShareX}
                className="inline-flex items-center gap-2 rounded-md bg-[#163D2B] px-5 py-2.5 text-sm font-medium text-[#F7F5EF] hover:bg-[#1E5139] transition cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                Share on X
              </button>

              <button
                type="button"
                onClick={handleCopyResult}
                className="inline-flex items-center gap-2 rounded-md border border-[#C9C2B2] bg-[#F5F2EB] px-4 py-2.5 font-mono text-xs font-medium text-[#14221B] hover:border-[#14221B] transition cursor-pointer"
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

            <a
              href={ogPath}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#265682] hover:underline transition"
            >
              Score Card
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
