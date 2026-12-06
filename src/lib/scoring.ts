import { courtDistanceMeters } from "@/lib/homography";
import type {
  MatchSummary,
  PillarBreakdown,
  PointDecision,
  PointResult,
  PointVerdict,
  TacticalPillar,
  TacticalPuzzle,
  TargetZone,
} from "@/types/puzzle";

export const PILLAR_LABELS: Record<TacticalPillar, string> = {
  geometry: "Court Geometry",
  wrong_foot: "Wrong-Footing",
  shot_selection: "Touch & Depth",
};

/**
 * Normalized elliptical distance: <= 1.0 means strictly inside the zone ellipse.
 */
export function ellipticalDistance(
  pt: { x: number; y: number },
  zone: TargetZone
): number {
  const dx = pt.x - zone.center.x;
  const dy = pt.y - zone.center.y;
  const rad = ((zone.rotationDeg ?? 0) * Math.PI) / 180;
  const cosR = Math.cos(-rad);
  const sinR = Math.sin(-rad);
  const rx = dx * cosR - dy * sinR;
  const ry = dx * sinR + dy * cosR;
  const nx = rx / Math.max(0.25, zone.radiusX);
  const ny = ry / Math.max(0.25, zone.radiusY);
  return Math.hypot(nx, ny);
}

/**
 * Evaluate a single tactical placement against the calibrated pro puzzle.
 * - Pure court-placement score (0..100) via elliptical & Gaussian meter decay.
 * - Clicking inside the Trap Zone ("Took the Bait") caps score cleanly and flags `tookBait`.
 */
export function scorePoint(
  puzzle: TacticalPuzzle,
  decision: PointDecision
): PointResult {
  const distOptimal = courtDistanceMeters(
    decision.pickedCourt,
    puzzle.optimalZone.center
  );
  const distTrap = courtDistanceMeters(
    decision.pickedCourt,
    puzzle.trapZone.center
  );

  const ellipOptimal = ellipticalDistance(
    decision.pickedCourt,
    puzzle.optimalZone
  );
  const ellipTrap = ellipticalDistance(decision.pickedCourt, puzzle.trapZone);

  const tookBait = ellipTrap <= 1.15 && ellipOptimal > 1.05;

  let rawScore: number;
  if (ellipOptimal <= 1.0) {
    // Inside the pro target ellipse: 90 to 100
    rawScore = Math.round(100 - ellipOptimal * 10);
  } else {
    // Crisp Gaussian decay outside the optimal zone
    const excessMeters = Math.max(
      0,
      distOptimal - Math.min(puzzle.optimalZone.radiusX, puzzle.optimalZone.radiusY)
    );
    rawScore = Math.round(90 * Math.exp(-(excessMeters * excessMeters) / 6.8));
  }

  let total = Math.max(0, Math.min(100, rawScore));

  // If the user explicitly clicked into the obvious casual trap, apply trap penalty
  if (tookBait) {
    total = Math.min(total, 26);
  }

  let verdict: PointVerdict;
  let emoji: "🟩" | "🟨" | "🟥";

  if (tookBait) {
    verdict = "took_bait";
    emoji = "🟥";
  } else if (total >= 82) {
    verdict = "tour_read";
    emoji = "🟩";
  } else if (total >= 50) {
    verdict = "close";
    emoji = "🟨";
  } else {
    verdict = "off_target";
    emoji = "🟥";
  }

  const speedReadBonus = verdict === "tour_read" && decision.decisionTimeSec <= 6.0;

  return {
    puzzleId: puzzle.id,
    pillar: puzzle.pillar,
    decision,
    score: total,
    distanceToOptimalMeters: Number(distOptimal.toFixed(2)),
    distanceToTrapMeters: Number(distTrap.toFixed(2)),
    tookBait,
    speedReadBonus,
    verdict,
    emoji,
  };
}

export function getTierForScore(score: number): MatchSummary["tier"] {
  if (score >= 88) {
    return {
      rating: "5.5+",
      title: "Tour Brain",
      tagline: "You see two shots ahead before the ball even crosses the tape.",
    };
  }
  if (score >= 74) {
    return {
      rating: "5.0",
      title: "College Grinder",
      tagline: "Disciplined patterns, sharp angles, rarely baited by open space.",
    };
  }
  if (score >= 58) {
    return {
      rating: "4.5",
      title: "Club Tactician",
      tagline: "Solid court sense — a couple of pro disguises still caught your feet.",
    };
  }
  if (score >= 42) {
    return {
      rating: "3.5",
      title: "Weekend Warrior",
      tagline:
        "Solid instincts on a few reads, but pro disguises and open-court traps still pulled you off line.",
    };
  }
  return {
    rating: "3.0",
    title: "Ball Basher",
    tagline: "All gas, zero geometry. The pros feasted on your obvious targets.",
  };
}

export function summarizeMatch(results: PointResult[]): MatchSummary {
  const count = results.length;
  const overallScore =
    count === 0
      ? 0
      : Math.round(results.reduce((sum, r) => sum + r.score, 0) / count);

  const pillarsOrder: TacticalPillar[] = [
    "geometry",
    "wrong_foot",
    "shot_selection",
  ];

  const pillars: PillarBreakdown[] = pillarsOrder.map((pillar) => {
    const matching = results.filter((r) => r.pillar === pillar);
    const avg =
      matching.length === 0
        ? 0
        : Math.round(
            matching.reduce((s, r) => s + r.score, 0) / matching.length
          );
    return {
      pillar,
      label: PILLAR_LABELS[pillar],
      score: avg,
      count: matching.length,
    };
  });

  const emojiGrid = results.map((r) => r.emoji).join("");
  const gridCode = results
    .map((r) => (r.emoji === "🟩" ? "G" : r.emoji === "🟨" ? "Y" : "R"))
    .join("");

  return {
    overallScore,
    tier: getTierForScore(overallScore),
    pillars,
    emojiGrid,
    gridCode,
    results,
    baitCount: results.filter((r) => r.tookBait).length,
    tourReadCount: results.filter((r) => r.verdict === "tour_read").length,
  };
}

export function buildShareText(summary: MatchSummary, url: string): string {
  const g = summary.pillars.find((p) => p.pillar === "geometry")?.score ?? 0;
  const w = summary.pillars.find((p) => p.pillar === "wrong_foot")?.score ?? 0;
  const s =
    summary.pillars.find((p) => p.pillar === "shot_selection")?.score ?? 0;

  return [
    `rally — ${summary.overallScore}/100 (${summary.tier.rating} ${summary.tier.title})`,
    summary.emojiGrid,
    `Geometry ${g} · Wrong-Foot ${w} · Touch & Depth ${s}`,
    `Where would a pro hit it? ${url}`,
  ].join("\n");
}

export function buildOgImagePath(summary: MatchSummary): string {
  const g = summary.pillars.find((p) => p.pillar === "geometry")?.score ?? 0;
  const w = summary.pillars.find((p) => p.pillar === "wrong_foot")?.score ?? 0;
  const s =
    summary.pillars.find((p) => p.pillar === "shot_selection")?.score ?? 0;

  const params = new URLSearchParams({
    score: String(summary.overallScore),
    tier: `${summary.tier.rating} ${summary.tier.title}`,
    grid: summary.gridCode,
    g: String(g),
    w: String(w),
    s: String(s),
  });
  return `/api/og?${params.toString()}`;
}
