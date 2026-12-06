"use client";

import {
  Eye,
  EyeOff,
  FastForward,
  Rewind,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { StagePhase } from "@/hooks/useRallyPlayback";

interface VideoControlsPillProps {
  phase: StagePhase;
  isMuted: boolean;
  showHud: boolean;
  onSkipToFreeze: () => void;
  onReplayBuildUp: () => void;
  onReplaySlowMo: () => void;
  onReplayFull: () => void;
  onToggleHud: () => void;
  onToggleMute: () => void;
}

const PILL_BTN_CLS =
  "inline-flex items-center gap-1 rounded-full px-2 sm:px-2.5 py-0.5 sm:py-1 text-[10px] sm:text-[11px] font-medium text-white/90 hover:bg-white/15 hover:text-white transition cursor-pointer";

const ICON_BTN_CLS =
  "inline-flex h-6 w-6 items-center justify-center rounded-full text-white/85 hover:bg-white/15 hover:text-white transition cursor-pointer";

/**
 * Unified frosted-glass control capsule positioned in the top-right corner of
 * the broadcast video player.
 */
export function VideoControlsPill({
  phase,
  isMuted,
  showHud,
  onSkipToFreeze,
  onReplayBuildUp,
  onReplaySlowMo,
  onReplayFull,
  onToggleHud,
  onToggleMute,
}: VideoControlsPillProps) {
  const isPlayingBuildUp = phase === "playing_fast" || phase === "slow_mo";
  const isFrozen = phase === "frozen";
  const isReveal =
    phase === "reveal_frozen" ||
    phase === "reveal_playing" ||
    phase === "reveal_done";
  const isHudCurrentlyHidden = phase === "reveal_playing" || !showHud;

  return (
    <div
      className="absolute right-2 top-2 sm:right-3 sm:top-3 z-20 flex items-center gap-0.5 rounded-full bg-black/45 p-0.5 sm:p-1 backdrop-blur-md ring-1 ring-white/10 shadow-sm"
      onClick={(e) => e.stopPropagation()}
    >
      {isPlayingBuildUp && (
        <button type="button" onClick={onSkipToFreeze} className={PILL_BTN_CLS}>
          <FastForward className="h-3 w-3 stroke-[1.75]" />
          Skip
        </button>
      )}

      {isFrozen && (
        <button type="button" onClick={onReplayBuildUp} className={PILL_BTN_CLS}>
          <RotateCcw className="h-3 w-3 stroke-[1.75]" />
          Replay
        </button>
      )}

      {isReveal && (
        <>
          <button type="button" onClick={onReplaySlowMo} className={PILL_BTN_CLS}>
            <Rewind className="h-3 w-3 stroke-[1.75]" />
            Slow-Mo
          </button>
          <button type="button" onClick={onReplayFull} className={PILL_BTN_CLS}>
            <RotateCcw className="h-3 w-3 stroke-[1.75]" />
            Replay
          </button>
        </>
      )}

      <span className="mx-0.5 h-3.5 w-px bg-white/15" aria-hidden="true" />

      {isReveal && (
        <button
          type="button"
          aria-label={isHudCurrentlyHidden ? "Show court overlay" : "Hide court overlay"}
          title={isHudCurrentlyHidden ? "Show court overlay" : "Hide court overlay"}
          onClick={onToggleHud}
          className={ICON_BTN_CLS}
        >
          {isHudCurrentlyHidden ? (
            <EyeOff className="h-3.5 w-3.5 stroke-[1.75] text-white/60" />
          ) : (
            <Eye className="h-3.5 w-3.5 stroke-[1.75] text-[#E2E852]" />
          )}
        </button>
      )}

      <button
        type="button"
        onClick={onToggleMute}
        aria-label={isMuted ? "Unmute broadcast audio" : "Mute broadcast audio"}
        title={isMuted ? "Unmute" : "Mute"}
        className={ICON_BTN_CLS}
      >
        {isMuted ? (
          <VolumeX className="h-3.5 w-3.5 stroke-[1.75] text-white/60" />
        ) : (
          <Volume2 className="h-3.5 w-3.5 stroke-[1.75] text-[#E2E852]" />
        )}
      </button>
    </div>
  );
}
