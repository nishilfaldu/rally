import { describe, expect, it } from "vitest";
import {
  buildOgImagePath,
  buildShareText,
  getTierForScore,
  scorePoint,
  summarizeMatch,
} from "./scoring";
import type { TacticalPuzzle } from "@/types/puzzle";

const MOCK_PUZZLE: TacticalPuzzle = {
  id: "test-1",
  index: 1,
  title: "Wrong-Foot Behind the Sprint",
  matchLabel: "Federer vs. Nadal",
  tournament: "Australian Open",
  year: 2017,
  surface: "hard",
  pillar: "wrong_foot",
  difficultyTag: "Tour Read",
  videoSrc: "/clips/point-01.mp4",
  posterSrc: "/posters/point-01.jpg",
  videoAspectRatio: 16 / 9,
  clipStartSec: 0,
  slowMoStartSec: 3.0,
  freezeTimeSec: 4.5,
  clipEndSec: 8.5,
  targetHalf: "far",
  strikerName: "Federer",
  opponentName: "Nadal",
  situationPrompt: "Where do you send this forehand?",
  proWindowSec: 0.4,
  calibration: [
    { court: { x: -4.115, y: 11.885 }, video: { u: 0.3, v: 0.25 } },
    { court: { x: 4.115, y: 11.885 }, video: { u: 0.7, v: 0.25 } },
    { court: { x: 4.115, y: -11.885 }, video: { u: 0.85, v: 0.88 } },
    { court: { x: -4.115, y: -11.885 }, video: { u: 0.15, v: 0.88 } },
  ],
  strikerPos: { x: 2.2, y: -11.2 },
  opponentPos: { x: -1.8, y: 12.1 },
  opponentMomentumTo: { x: 1.5, y: 12.0 },
  optimalZone: {
    center: { x: -3.1, y: 10.2 },
    radiusX: 1.1,
    radiusY: 1.5,
    label: "Behind Momentum (Ad Corner)",
  },
  actualLanding: { x: -3.2, y: 10.4 },
  optimalIntent: "drive",
  trapZone: {
    center: { x: 3.1, y: 9.8 },
    radiusX: 1.4,
    radiusY: 1.8,
    label: "Open Deuce Corner (Trap)",
  },
  recoveryComparison: {
    trapRecoveryMeters: 1.4,
    optimalRecoveryMeters: 4.9,
    metricLabel: "Opponent reach distance",
  },
  breakdown: {
    headline: "Hit behind the recovery sprint.",
    whyTrapFails: "He is already pushing hard toward the open deuce corner.",
    whyProWins: "Reversing behind his weight forces a dead stop and steals time.",
  },
};

describe("scoring engine", () => {
  it("awards 100 for dead-center optimal placement and matched shot intent", () => {
    const res = scorePoint(MOCK_PUZZLE, {
      puzzleId: MOCK_PUZZLE.id,
      pickedCourt: { x: -3.1, y: 10.2 },
      pickedIntent: "drive",
      decisionTimeSec: 4.2,
    });
    expect(res.score).toBe(100);
    expect(res.verdict).toBe("tour_read");
    expect(res.tookBait).toBe(false);
    expect(res.speedReadBonus).toBe(true);
    expect(res.emoji).toBe("🟩");
  });

  it("flags tookBait and caps score when user clicks the trap zone", () => {
    const res = scorePoint(MOCK_PUZZLE, {
      puzzleId: MOCK_PUZZLE.id,
      pickedCourt: { x: 3.0, y: 9.6 },
      pickedIntent: "drive",
      decisionTimeSec: 5.0,
    });
    expect(res.tookBait).toBe(true);
    expect(res.verdict).toBe("took_bait");
    expect(res.score).toBeLessThanOrEqual(34);
    expect(res.emoji).toBe("🟥");
  });

  it("penalizes wrong shot intent even with accurate placement", () => {
    const res = scorePoint(MOCK_PUZZLE, {
      puzzleId: MOCK_PUZZLE.id,
      pickedCourt: { x: -3.1, y: 10.2 },
      pickedIntent: "drop_short",
      decisionTimeSec: 7.0,
    });
    expect(res.intentMatched).toBe(false);
    expect(res.score).toBe(84);
  });

  it("summarizes 3 tactical pillars, tier, share text, and OG route", () => {
    const r1 = scorePoint(MOCK_PUZZLE, {
      puzzleId: "p1",
      pickedCourt: { x: -3.1, y: 10.2 },
      pickedIntent: "drive",
      decisionTimeSec: 4,
    });
    const r2 = scorePoint(
      { ...MOCK_PUZZLE, id: "p2", pillar: "geometry" },
      {
        puzzleId: "p2",
        pickedCourt: { x: -1.5, y: 8.5 },
        pickedIntent: "drive",
        decisionTimeSec: 8,
      }
    );
    const r3 = scorePoint(
      { ...MOCK_PUZZLE, id: "p3", pillar: "shot_selection" },
      {
        puzzleId: "p3",
        pickedCourt: { x: 3.1, y: 9.8 },
        pickedIntent: "drop_short",
        decisionTimeSec: 9,
      }
    );

    const summary = summarizeMatch([r1, r2, r3]);
    expect(summary.pillars).toHaveLength(3);
    expect(summary.baitCount).toBe(1);
    expect(summary.tourReadCount).toBe(1);
    expect(summary.gridCode).toMatch(/^[GYR]{3}$/);

    const og = buildOgImagePath(summary);
    expect(og).toContain("/api/og?");
    expect(og).toContain("grid=");

    const share = buildShareText(summary, "https://courtiq.app");
    expect(share).toContain("CourtIQ");
    expect(share).toContain(summary.emojiGrid);

    expect(getTierForScore(92).rating).toBe("5.5+");
    expect(getTierForScore(30).rating).toBe("3.0");
  });
});
