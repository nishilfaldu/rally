"use client";

import { useEffect, useMemo, useState } from "react";
import type React from "react";
import { Play } from "lucide-react";
import {
  clampToTargetHalf,
  containerPxToVideoUV,
  courtToVideo,
  isInsideTargetHalf,
  projectEllipse,
  videoToCourt,
} from "@/lib/homography";
import { buildProjectedCourt } from "@/lib/court-projection";
import { useRallyPlayback, type StagePhase } from "@/hooks/useRallyPlayback";
import { CourtVideoOverlay } from "./CourtVideoOverlay";
import { VideoControlsPill } from "./VideoControlsPill";
import type { CourtPoint, PointResult, TacticalPuzzle } from "@/types/puzzle";

export type { StagePhase };

interface BroadcastCourtStageProps {
  puzzle: TacticalPuzzle;
  phase: StagePhase;
  onPhaseChange: (phase: StagePhase) => void;
  isMuted: boolean;
  onToggleMute: () => void;
  hoverCourt: CourtPoint | null;
  onHoverCourtChange: (pt: CourtPoint | null) => void;
  pickedCourt: CourtPoint | null;
  onPickCourt: (pt: CourtPoint) => void;
  result: PointResult | null;
  readElapsedSec: number;
  onResetReadTimer: () => void;
  replayTrigger: number;
  startInReveal?: boolean;
}

const DECISION_WINDOW_SEC = 12.0;

/**
 * Main 16:9 broadcast video stage. Coordinates pointer-to-court projection,
 * clip playback/freeze lifecycle, court overlays, video controls, and the
 * slim countdown bar during the frozen decision window.
 */
export function BroadcastCourtStage({
  puzzle,
  phase,
  onPhaseChange,
  isMuted,
  onToggleMute,
  hoverCourt,
  onHoverCourtChange,
  pickedCourt,
  onPickCourt,
  result,
  readElapsedSec,
  onResetReadTimer,
  replayTrigger,
  startInReveal = false,
}: BroadcastCourtStageProps) {
  const [showHud, setShowHud] = useState(true);
  const [wrongHalfHint, setWrongHalfHint] = useState(false);

  const playback = useRallyPlayback({
    puzzle,
    phase,
    onPhaseChange,
    isMuted,
    onResetReadTimer,
    replayTrigger,
    startInReveal,
  });

  // Reset per-point visual toggles when advancing or replaying
  useEffect(() => {
    setShowHud(true);
    setWrongHalfHint(false);
  }, [puzzle.id, replayTrigger]);

  const geometry = useMemo(() => buildProjectedCourt(puzzle), [puzzle]);

  const isFrozenPickable = phase === "frozen";
  const isReveal =
    phase === "reveal_frozen" ||
    phase === "reveal_playing" ||
    phase === "reveal_done";

  // Keep static contact-calibrated HUD hidden during live post-contact playback
  // so broadcast camera pans never introduce wireframe drift.
  const isHudVisible =
    isFrozenPickable ||
    ((phase === "reveal_frozen" || phase === "reveal_done") && showHud);

  const hoverPin = useMemo(() => {
    if (!hoverCourt || !isFrozenPickable) return null;
    return {
      poly: projectEllipse(geometry.H, hoverCourt, 0.85, 0.85, 28),
      center: courtToVideo(geometry.H, hoverCourt),
    };
  }, [geometry.H, hoverCourt, isFrozenPickable]);

  const pickedPin = useMemo(() => {
    if (!pickedCourt) return null;
    return {
      poly: projectEllipse(geometry.H, pickedCourt, 0.72, 0.72, 28),
      center: courtToVideo(geometry.H, pickedCourt),
    };
  }, [geometry.H, pickedCourt]);

  const projectPointerToCourt = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = playback.containerRef.current;
    if (!el) return null;
    const bounds = el.getBoundingClientRect();
    const uv = containerPxToVideoUV(
      e.clientX - bounds.left,
      e.clientY - bounds.top,
      playback.videoRect
    );
    if (!uv) return null;
    const raw = videoToCourt(geometry.Hinv, uv);
    return {
      valid: isInsideTargetHalf(raw, puzzle.targetHalf, 1.4),
      clamped: clampToTargetHalf(raw, puzzle.targetHalf),
    };
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFrozenPickable) return;
    const hit = projectPointerToCourt(e);
    onHoverCourtChange(hit && hit.valid ? hit.clamped : null);
  };

  const handleCourtClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isFrozenPickable) return;
    const hit = projectPointerToCourt(e);
    if (!hit) return;
    if (!hit.valid) {
      setWrongHalfHint(true);
      window.setTimeout(() => setWrongHalfHint(false), 1800);
      return;
    }
    setWrongHalfHint(false);
    onPickCourt(hit.clamped);
  };

  const handleToggleHud = () => {
    if (phase === "reveal_playing") {
      playback.snapToFreezeFrame();
      setShowHud(true);
      onPhaseChange("reveal_done");
    } else {
      setShowHud((visible) => !visible);
    }
  };

  const remainingSec = Math.max(0, DECISION_WINDOW_SEC - readElapsedSec);
  const timerPct = Math.max(0, Math.min(100, (remainingSec / DECISION_WINDOW_SEC) * 100));
  const isOvertime = remainingSec <= 0;

  return (
    <div className="flex flex-col gap-2.5">
      {/* 16:9 Broadcast Film Plate */}
      <div className="rounded-md border border-[#C9C2B2] bg-[#FCFBF8] p-1.5 shadow-[0_10px_30px_rgba(20,34,27,0.07)]">
        <div
          ref={playback.containerRef}
          onMouseMove={handlePointerMove}
          onMouseLeave={() => isFrozenPickable && onHoverCourtChange(null)}
          onClick={handleCourtClick}
          className={`relative w-full aspect-video overflow-hidden rounded-[3px] bg-[#111714] select-none ${
            isFrozenPickable ? "cursor-crosshair" : "cursor-default"
          }`}
        >
          <video
            ref={playback.videoRef}
            src={puzzle.videoSrc}
            poster={puzzle.posterSrc}
            muted={isMuted}
            playsInline
            preload="auto"
            onError={() => playback.setVideoError(true)}
            onEnded={playback.handleVideoEnded}
            className="h-full w-full object-contain bg-[#111714]"
          />

          {playback.videoError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#14221B]/92 p-6 text-center">
              <p className="font-mono text-sm text-[#F27A66]">
                Unable to load clip ({puzzle.videoSrc}).
              </p>
              <button
                type="button"
                onClick={playback.replayBuildUp}
                className="mt-3 rounded-md bg-[#F5F2EB] px-4 py-2 font-mono text-xs font-semibold text-[#14221B] cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {playback.autoplayBlocked && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#14221B]/55 backdrop-blur-[2px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playback.startBuildUp();
                }}
                className="inline-flex items-center gap-2 rounded-md bg-[#F5F2EB] px-5 py-2.5 text-sm font-semibold text-[#14221B] shadow-md cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Play Clip
              </button>
            </div>
          )}

          {isHudVisible && (
            <CourtVideoOverlay
              puzzle={puzzle}
              geometry={geometry}
              videoRect={playback.videoRect}
              isFrozenPickable={isFrozenPickable}
              isReveal={isReveal}
              hoverPin={hoverPin}
              pickedPin={pickedPin}
              result={result}
            />
          )}

          <VideoControlsPill
            phase={phase}
            isMuted={isMuted}
            showHud={showHud}
            onSkipToFreeze={playback.skipToFreeze}
            onReplayBuildUp={playback.replayBuildUp}
            onReplaySlowMo={playback.replaySlowMoShot}
            onReplayFull={playback.replayFullClip}
            onToggleHud={handleToggleHud}
            onToggleMute={onToggleMute}
          />

          {wrongHalfHint && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-3">
              <span className="rounded-[4px] border border-[#FCFBF8]/25 bg-[#14221B]/92 px-3 py-1.5 font-mono text-xs text-[#F5F2EB] shadow-md">
                Click the highlighted {puzzle.targetHalf} court
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Slim Decision Countdown Bar */}
      {isFrozenPickable && (
        <div className="flex items-center gap-3 px-0.5">
          <div className="h-1 flex-1 overflow-hidden rounded-[1px] bg-[#DDD7C9]">
            <div
              className={`h-full transition-all duration-100 ${
                isOvertime
                  ? "bg-[#A17924]"
                  : remainingSec <= 3.5
                    ? "bg-[#B8442F]"
                    : "bg-[#163D2B]"
              }`}
              style={{ width: `${isOvertime ? 100 : timerPct}%` }}
            />
          </div>
          <span
            className={`font-mono text-[11px] font-semibold tabular-nums shrink-0 ${
              isOvertime
                ? "text-[#8C661A]"
                : remainingSec <= 3.5
                  ? "text-[#B8442F]"
                  : "text-[#163D2B]"
            }`}
          >
            {isOvertime ? "Overtime" : `${remainingSec.toFixed(1)}s`}
          </span>
        </div>
      )}
    </div>
  );
}
