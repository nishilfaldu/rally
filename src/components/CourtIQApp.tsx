"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Crosshair,
} from "lucide-react";
import { PUZZLES } from "@/data/puzzles";
import { INTENT_LABELS, scorePoint } from "@/lib/scoring";
import { BroadcastCourtStage, type StagePhase } from "./BroadcastCourtStage";
import { EndScreen } from "./EndScreen";
import { LandingHero } from "./LandingHero";
import { MiniCourtRadar } from "./MiniCourtRadar";
import { TennisBallIcon } from "./TennisBallIcon";
import type { CourtPoint, PointResult, ShotIntent } from "@/types/puzzle";

type ScreenMode = "landing" | "playing" | "summary" | "review";

const SHOT_INTENTS: ShotIntent[] = ["drive", "drop_short", "heavy_high"];

export function CourtIQApp() {
  const [screen, setScreen] = useState<ScreenMode>("landing");
  const [pointIndex, setPointIndex] = useState(0);
  const [phase, setPhase] = useState<StagePhase>("playing_fast");
  const [isMuted, setIsMuted] = useState(true);
  const [hoverCourt, setHoverCourt] = useState<CourtPoint | null>(null);
  const [pickedCourt, setPickedCourt] = useState<CourtPoint | null>(null);
  const [pickedIntent, setPickedIntent] = useState<ShotIntent>("drive");
  const [results, setResults] = useState<PointResult[]>([]);
  const [readElapsedSec, setReadElapsedSec] = useState(0);
  const [replayTrigger, setReplayTrigger] = useState(0);

  const puzzle = PUZZLES[pointIndex];

  const currentResult = useMemo(
    () => results.find((r) => r.puzzleId === puzzle.id) ?? null,
    [results, puzzle.id]
  );

  const runningScore = useMemo(() => {
    if (results.length === 0) return 0;
    return Math.round(
      results.reduce((sum, r) => sum + r.score, 0) / results.length
    );
  }, [results]);

  useEffect(() => {
    if (phase === "playing_fast" || phase === "slow_mo") {
      setReadElapsedSec(0);
      return;
    }
    if (phase !== "frozen") return;
    setReadElapsedSec(0);
    const startMs = performance.now();
    const id = window.setInterval(() => {
      setReadElapsedSec((performance.now() - startMs) / 1000);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, puzzle.id, replayTrigger]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen, pointIndex]);

  const startFreshMatch = useCallback(() => {
    setResults([]);
    setPointIndex(0);
    setPickedCourt(null);
    setHoverCourt(null);
    setPickedIntent("drive");
    setReadElapsedSec(0);
    setPhase("playing_fast");
    setReplayTrigger((n) => n + 1);
    setScreen("playing");
  }, []);

  const handleLockIn = useCallback(() => {
    if (phase !== "frozen" || !pickedCourt) return;
    const evaluated = scorePoint(puzzle, {
      puzzleId: puzzle.id,
      pickedCourt,
      pickedIntent,
      decisionTimeSec: Number(readElapsedSec.toFixed(2)),
    });
    setResults((prev) => {
      const filtered = prev.filter((r) => r.puzzleId !== puzzle.id);
      return [...filtered, evaluated];
    });
    setHoverCourt(null);
    setPhase("reveal_frozen");
  }, [phase, pickedCourt, pickedIntent, puzzle, readElapsedSec]);

  const handleNextPoint = useCallback(() => {
    if (screen === "review") {
      setScreen("summary");
      return;
    }
    if (pointIndex + 1 < PUZZLES.length) {
      setPointIndex((idx) => idx + 1);
      setPickedCourt(null);
      setHoverCourt(null);
      setPickedIntent("drive");
      setReadElapsedSec(0);
      setPhase("playing_fast");
      setReplayTrigger((n) => n + 1);
    } else {
      setScreen("summary");
    }
  }, [pointIndex, screen]);

  const handleInspectPoint = useCallback(
    (idx: number) => {
      const targetPuzzle = PUZZLES[idx];
      const saved = results.find((r) => r.puzzleId === targetPuzzle.id);
      setPointIndex(idx);
      setPickedCourt(saved?.decision.pickedCourt ?? null);
      setPickedIntent(saved?.decision.pickedIntent ?? targetPuzzle.optimalIntent);
      setHoverCourt(null);
      setPhase("reveal_done");
      setScreen("review");
    },
    [results]
  );

  useEffect(() => {
    if (screen !== "playing" && screen !== "review") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "BUTTON" || tag === "A") return;
      if (phase === "frozen" && pickedCourt) {
        e.preventDefault();
        handleLockIn();
      } else if (phase === "reveal_done" || phase === "reveal_playing") {
        e.preventDefault();
        handleNextPoint();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, phase, pickedCourt, handleLockIn, handleNextPoint]);

  if (screen === "landing") {
    return <LandingHero onStart={startFreshMatch} />;
  }

  if (screen === "summary") {
    return (
      <EndScreen
        puzzles={PUZZLES}
        results={results}
        onReplayMatch={startFreshMatch}
        onInspectPoint={handleInspectPoint}
      />
    );
  }

  const isReveal =
    phase === "reveal_frozen" ||
    phase === "reveal_playing" ||
    phase === "reveal_done";
  const isFrozen = phase === "frozen";

  return (
    <main className="min-h-screen bg-[#F5F2EB] text-[#14221B] flex flex-col">
      {/* Umpire Scoreboard Header */}
      <header className="sticky top-0 z-30 border-b border-[#D8D2C3] bg-[#F5F2EB]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() =>
                setScreen(screen === "review" ? "summary" : "landing")
              }
              className="inline-flex items-center gap-2 font-serif text-lg font-medium tracking-tight text-[#14221B] hover:text-[#163D2B] transition cursor-pointer shrink-0"
            >
              {screen === "review" ? (
                <>
                  <ArrowLeft className="h-4 w-4 text-[#163D2B]" />
                  <span className="font-sans text-sm font-medium">Score</span>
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
                0{puzzle.index}/0{PUZZLES.length}
              </span>
              <span className="text-xs sm:text-[13px] font-medium text-[#14221B] truncate">
                {puzzle.matchLabel}
                <span className="hidden md:inline font-normal text-[#58645D]">
                  {" "}· {puzzle.tournament} {puzzle.year}
                </span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3.5 shrink-0">
            {/* Segmented set-score pips */}
            <div className="hidden sm:flex items-center gap-1" aria-label="Match progress">
              {PUZZLES.map((p, i) => {
                const done = results.find((r) => r.puzzleId === p.id);
                const active = i === pointIndex;
                const color = done
                  ? done.verdict === "tour_read"
                    ? "bg-[#163D2B]"
                    : done.verdict === "close"
                      ? "bg-[#A17924]"
                      : "bg-[#B8442F]"
                  : active
                    ? "bg-[#14221B]"
                    : "bg-[#D8D2C3]";
                return (
                  <span
                    key={p.id}
                    className={`h-1.5 rounded-[1px] transition-all ${
                      active ? "w-5" : "w-3"
                    } ${color}`}
                  />
                );
              })}
            </div>

            <div className="rounded border border-[#D8D2C3] bg-[#FCFBF8] px-2.5 py-1 font-mono text-xs tabular-nums">
              <span className="text-[#58645D] mr-1.5">SCORE</span>
              <span className="font-semibold text-[#14221B]">
                {results.length > 0 ? runningScore : "—"}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 flex-1 flex flex-col gap-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left: Broadcast Video Plate + Controls */}
          <div className="lg:col-span-8 flex flex-col gap-3">
            <BroadcastCourtStage
              puzzle={puzzle}
              phase={phase}
              onPhaseChange={setPhase}
              isMuted={isMuted}
              onToggleMute={() => setIsMuted((m) => !m)}
              hoverCourt={hoverCourt}
              onHoverCourtChange={setHoverCourt}
              pickedCourt={pickedCourt}
              onPickCourt={setPickedCourt}
              result={currentResult}
              readElapsedSec={readElapsedSec}
              onResetReadTimer={() => setReadElapsedSec(0)}
              replayTrigger={replayTrigger}
              startInReveal={screen === "review"}
            />

            {/* Reveal Score Bar OR Decision Control Bar */}
            {isReveal && currentResult ? (
              <section className="rounded-md border border-[#D8D2C3] bg-[#FCFBF8] px-4 py-3">
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {currentResult.tookBait ? (
                        <span className="inline-flex items-center rounded border border-[#B8442F]/35 bg-[#B8442F]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#B8442F]">
                          Took the Bait
                        </span>
                      ) : currentResult.verdict === "tour_read" ? (
                        <span className="inline-flex items-center rounded border border-[#163D2B]/35 bg-[#163D2B]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#163D2B]">
                          Tour Read
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded border border-[#A17924]/40 bg-[#A17924]/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#8C661A]">
                          {currentResult.verdict === "close"
                            ? "Close"
                            : "Off Target"}
                        </span>
                      )}

                      {currentResult.speedReadBonus && (
                        <span className="inline-flex items-center rounded border border-[#D8D2C3] bg-[#F5F2EB] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#163D2B]">
                          Quick Read
                        </span>
                      )}
                    </div>

                    <span className="font-mono text-[11px] text-[#58645D] tabular-nums">
                      {currentResult.distanceToOptimalMeters <= 0.6
                        ? "Dead center"
                        : `${currentResult.distanceToOptimalMeters.toFixed(1)}m off`}
                      {!currentResult.intentMatched && (
                        <>
                          {" · "}
                          <span className="text-[#8C661A]">
                            Pro: {INTENT_LABELS[puzzle.optimalIntent].shortLabel}
                          </span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="flex items-baseline gap-1 font-mono tabular-nums">
                      <span
                        className={`text-2xl font-semibold ${
                          currentResult.score >= 82
                            ? "text-[#163D2B]"
                            : currentResult.score >= 50
                              ? "text-[#8C661A]"
                              : "text-[#B8442F]"
                        }`}
                      >
                        +{currentResult.score}
                      </span>
                      <span className="text-xs text-[#7B857E]">/ 100</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextPoint}
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#163D2B] px-4 py-2 min-h-[44px] sm:min-h-[40px] text-sm font-medium text-[#F7F5EF] hover:bg-[#1E5139] active:scale-[0.99] transition cursor-pointer shrink-0"
                    >
                      {screen === "review"
                        ? "Back to Score"
                        : pointIndex + 1 < PUZZLES.length
                          ? "Next"
                          : "Finish"}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </section>
            ) : (
              <section className="rounded-md border border-[#D8D2C3] bg-[#FCFBF8] p-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div
                    className="flex flex-wrap items-center gap-1.5"
                    role="radiogroup"
                    aria-label="Shot intent"
                  >
                    {SHOT_INTENTS.map((intent) => {
                      const active = pickedIntent === intent;
                      return (
                        <button
                          key={intent}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => setPickedIntent(intent)}
                          className={`min-h-[44px] rounded-md border px-3.5 py-2 font-mono text-xs font-medium transition cursor-pointer ${
                            active
                              ? "border-[#163D2B] bg-[#163D2B] text-[#F7F5EF]"
                              : "border-[#D8D2C3] bg-[#F5F2EB] text-[#14221B] hover:border-[#9CA59E]"
                          }`}
                        >
                          {INTENT_LABELS[intent].shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={!isFrozen || !pickedCourt}
                    onClick={handleLockIn}
                    className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-md px-5 py-2 text-sm font-medium transition shrink-0 ${
                      isFrozen && pickedCourt
                        ? "bg-[#163D2B] text-[#F7F5EF] hover:bg-[#1E5139] active:scale-[0.99] cursor-pointer"
                        : "border border-[#D8D2C3] bg-[#ECE7DC] text-[#7B857E] cursor-not-allowed"
                    }`}
                  >
                    {isFrozen ? (
                      pickedCourt ? (
                        <span>Lock In</span>
                      ) : (
                        <>
                          <Crosshair className="h-4 w-4" />
                          Click Court
                        </>
                      )
                    ) : (
                      <span>Watching…</span>
                    )}
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* Right Sidebar: Coach's Charting Court Diagram */}
          <aside className="lg:col-span-4 flex flex-col gap-3">
            <MiniCourtRadar
              puzzle={puzzle}
              hoverCourt={hoverCourt}
              pickedCourt={pickedCourt}
              isReveal={isReveal}
              result={currentResult}
              canPick={isFrozen}
              onPickFromRadar={setPickedCourt}
            />
          </aside>
        </div>
      </div>
    </main>
  );
}
