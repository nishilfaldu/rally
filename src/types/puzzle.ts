export type TacticalPillar = "wrong_foot" | "geometry" | "shot_selection";

export type ShotIntent = "drive" | "drop_short" | "heavy_high";

export type CourtSurface = "hard" | "clay" | "grass";

export type CourtHalf = "far" | "near";

export interface CourtPoint {
  /** Meters from center line: -4.115 (left singles) to +4.115 (right singles), ±5.485 doubles */
  x: number;
  /** Meters from net: -11.885 (near baseline), 0 (net), +11.885 (far baseline) */
  y: number;
}

export interface VideoUV {
  /** Normalized horizontal coordinate in video frame [0, 1] */
  u: number;
  /** Normalized vertical coordinate in video frame [0, 1] */
  v: number;
}

export interface CalibrationCorrespondence {
  /** Court-plane coordinates in meters */
  court: CourtPoint;
  /** Normalized pixel coordinates in the broadcast video frame [0, 1] */
  video: VideoUV;
  label?: string;
}

export interface TargetZone {
  center: CourtPoint;
  /** Semi-axis along court width (meters) */
  radiusX: number;
  /** Semi-axis along court depth (meters) */
  radiusY: number;
  /** Optional rotation in degrees */
  rotationDeg?: number;
  label: string;
}

export interface TacticalPuzzle {
  id: string;
  index: number;
  title: string;
  matchLabel: string;
  tournament: string;
  year: number;
  surface: CourtSurface;
  pillar: TacticalPillar;
  difficultyTag: string;
  videoSrc: string;
  posterSrc: string;
  /** Native video aspect ratio (width / height), e.g. 16 / 9 */
  videoAspectRatio: number;
  /** Start time in the trimmed clip (seconds, usually 0) */
  clipStartSec: number;
  /** When smooth slow-motion ramp begins (seconds) */
  slowMoStartSec: number;
  /** Exact moment right before racket-ball contact where clip pauses (seconds) */
  freezeTimeSec: number;
  /** End time of the clip (seconds) */
  clipEndSec: number;
  /** Which half of the court the striker is hitting INTO */
  targetHalf: CourtHalf;
  /** Striker & opponent names for telemetry badges */
  strikerName: string;
  opponentName: string;
  /** Prompt shown during the freeze phase */
  situationPrompt: string;
  /** Pro reaction window copy */
  proWindowSec: number;
  /** 4+ point correspondences for 2D projective homography */
  calibration: CalibrationCorrespondence[];
  /** Striker's court position at freezeTimeSec (meters) */
  strikerPos: CourtPoint;
  /** Opponent's court position at freezeTimeSec (meters) */
  opponentPos: CourtPoint;
  /** Direction opponent's body momentum is carrying them (court-plane endpoint in meters) */
  opponentMomentumTo: CourtPoint;
  /** Optimal tour-level shot landing zone */
  optimalZone: TargetZone;
  /** Exact ball landing coordinate in the real clip */
  actualLanding: CourtPoint;
  /** Expected shot intent */
  optimalIntent: ShotIntent;
  /** The tempting casual shot that fails */
  trapZone: TargetZone;
  /** Optional second angle ray endpoints for court-geometry bisector visualization */
  bisectorGeometry?: {
    leftThreat: CourtPoint;
    rightThreat: CourtPoint;
    bisectorPoint: CourtPoint;
  };
  /** Recovery distance metrics displayed on reveal */
  recoveryComparison: {
    trapRecoveryMeters: number;
    optimalRecoveryMeters: number;
    metricLabel: string;
  };
  /** Sharp 2-sentence breakdown */
  breakdown: {
    headline: string;
    whyTrapFails: string;
    whyProWins: string;
  };
}

export interface PointDecision {
  puzzleId: string;
  pickedCourt: CourtPoint;
  pickedIntent: ShotIntent;
  decisionTimeSec: number;
}

export type PointVerdict = "tour_read" | "close" | "took_bait" | "off_target";

export interface PointResult {
  puzzleId: string;
  pillar: TacticalPillar;
  decision: PointDecision;
  score: number;
  placementScore: number;
  intentScore: number;
  distanceToOptimalMeters: number;
  distanceToTrapMeters: number;
  tookBait: boolean;
  intentMatched: boolean;
  speedReadBonus: boolean;
  verdict: PointVerdict;
  emoji: "🟩" | "🟨" | "🟥";
}

export interface PillarBreakdown {
  pillar: TacticalPillar;
  label: string;
  score: number;
  count: number;
}

export interface MatchSummary {
  overallScore: number;
  tier: {
    rating: string;
    title: string;
    tagline: string;
  };
  pillars: PillarBreakdown[];
  emojiGrid: string;
  gridCode: string; // e.g. "GGYGRG" for OG route
  results: PointResult[];
  baitCount: number;
  tourReadCount: number;
}
