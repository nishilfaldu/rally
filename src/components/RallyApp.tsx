"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PUZZLES } from "@/data/puzzles";
import { scorePoint } from "@/lib/scoring";
import { BroadcastCourtStage, type StagePhase } from "./BroadcastCourtStage";
import { LandingHero } from "./LandingHero";
import { MatchHeader } from "./MatchHeader";
import { MiniCourtRadar } from "./MiniCourtRadar";
import { RevealScoreBar } from "./RevealScoreBar";
import { ScoreDialog } from "./ScoreDialog";
import type { CourtPoint, PointResult } from "@/types/puzzle";

type ScreenMode = "landing" | "playing" | "review";

/**
 * Top-level match orchestrator for rally.
 * Manages screen transitions (landing → playing/review → score dialog),
 * active puzzle index, court picks, decision timer, and keyboard shortcuts.
 */
export function RallyApp() {
  const [screen, setScreen] = useState<ScreenMode>("landing");
  const [showScoreDialog, setShowScoreDialog] = useState(false);
  const [pointIndex, setPointIndex] = useState(0);
  const [phase, setPhase] = useState<StagePhase>("playing_fast");
  const [isMuted, setIsMuted] = useState(true);
  const [hoverCourt, setHoverCourt] = useState<CourtPoint | null>(null);
  const [pickedCourt, setPickedCourt] = useState<CourtPoint | null>(null);
  const [results, setResults] = useState<PointResult[]>([]);
  const [readElapsedSec, setReadElapsedSec] = useState(0);
  const [replayTrigger, setReplayTrigger] = useState(0);

  const puzzle = PUZZLES[pointIndex];

  const currentResult = useMemo(
    () => results.find((r) => r.puzzleId === puzzle.id) ?? null,
    [results, puzzle.id]
  );

  const matchComplete = results.length === PUZZLES.length;

  // Measure decision time while the rally is paused at the freeze frame
  useEffect(() => {
    if (phase === "playing_fast" || phase === "slow_mo") {
      setReadElapsedSec(0);
      return;
    }
    if (phase !== "frozen") return;

    setReadElapsedSec(0);
    const startMs = performance.now();
    const timerId = window.setInterval(() => {
      setReadElapsedSec((performance.now() - startMs) / 1000);
    }, 100);
    return () => window.clearInterval(timerId);
  }, [phase, puzzle.id, replayTrigger]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [screen, pointIndex]);

  const startFreshMatch = useCallback(() => {
    setShowScoreDialog(false);
    setResults([]);
    setPointIndex(0);
    setPickedCourt(null);
    setHoverCourt(null);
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
      decisionTimeSec: Number(readElapsedSec.toFixed(2)),
    });
    setResults((prev) => [
      ...prev.filter((r) => r.puzzleId !== puzzle.id),
      evaluated,
    ]);
    setHoverCourt(null);
    setPhase("reveal_frozen");
  }, [phase, pickedCourt, puzzle, readElapsedSec]);

  const handleNextPoint = useCallback(() => {
    if (screen === "review" || pointIndex + 1 >= PUZZLES.length) {
      setShowScoreDialog(true);
      return;
    }
    setPointIndex((idx) => idx + 1);
    setPickedCourt(null);
    setHoverCourt(null);
    setReadElapsedSec(0);
    setPhase("playing_fast");
    setReplayTrigger((n) => n + 1);
  }, [pointIndex, screen]);

  const handleInspectPoint = useCallback(
    (idx: number) => {
      const targetPuzzle = PUZZLES[idx];
      const saved = results.find((r) => r.puzzleId === targetPuzzle.id);
      setShowScoreDialog(false);
      setPointIndex(idx);
      setPickedCourt(saved?.decision.pickedCourt ?? null);
      setHoverCourt(null);
      setPhase("reveal_done");
      setScreen("review");
    },
    [results]
  );

  // Enter submits a placed shot or advances past a revealed point
  useEffect(() => {
    if (screen === "landing" || showScoreDialog) return;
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
  }, [screen, showScoreDialog, phase, pickedCourt, handleLockIn, handleNextPoint]);

  if (screen === "landing") {
    return <LandingHero onStart={startFreshMatch} />;
  }

  const isFrozen = phase === "frozen";
  const isReveal =
    phase === "reveal_frozen" ||
    phase === "reveal_playing" ||
    phase === "reveal_done";

  return (
    <main className="min-h-screen bg-[#F5F2EB] text-[#14221B] flex flex-col">
      <MatchHeader
        puzzles={PUZZLES}
        pointIndex={pointIndex}
        results={results}
        isReviewMode={screen === "review"}
        onBrandClick={() => {
          if (screen === "review") {
            setShowScoreDialog(true);
          } else {
            setShowScoreDialog(false);
            setScreen("landing");
          }
        }}
      />

      <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 flex-1 flex flex-col gap-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Broadcast Video + Post-Pick Action */}
          <div className="lg:col-span-9 flex flex-col gap-3">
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

            {isReveal && currentResult ? (
              <RevealScoreBar
                score={currentResult.score}
                ctaLabel={
                  screen === "review" || matchComplete ? "View Score" : "Next"
                }
                onNext={handleNextPoint}
              />
            ) : isFrozen && pickedCourt ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleLockIn}
                  className="min-h-[44px] inline-flex items-center justify-center rounded-md bg-[#163D2B] px-6 py-2 text-sm font-medium text-[#F7F5EF] hover:bg-[#1E5139] active:scale-[0.99] transition cursor-pointer"
                >
                  Lock In
                </button>
              </div>
            ) : null}
          </div>

          {/* Top-Down Court Charting Diagram */}
          <aside className="lg:col-span-3 flex flex-col gap-3">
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

      {showScoreDialog && (
        <ScoreDialog
          puzzles={PUZZLES}
          results={results}
          onReplayMatch={startFreshMatch}
          onInspectPoint={handleInspectPoint}
          onClose={() => setShowScoreDialog(false)}
        />
      )}
    </main>
  );
}
