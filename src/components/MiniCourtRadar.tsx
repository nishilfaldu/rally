"use client";

import type React from "react";
import { COURT, clampToTargetHalf } from "@/lib/homography";
import type { CourtPoint, PointResult, TacticalPuzzle } from "@/types/puzzle";

interface MiniCourtRadarProps {
  puzzle: TacticalPuzzle;
  hoverCourt: CourtPoint | null;
  pickedCourt: CourtPoint | null;
  isReveal: boolean;
  result: PointResult | null;
  canPick: boolean;
  onPickFromRadar?: (pt: CourtPoint) => void;
}

const SURFACE_THEME = {
  hard: {
    outer: "#13293D",
    inner: "#1D4E89",
    activeGlow: "rgba(56, 189, 248, 0.14)",
  },
  clay: {
    outer: "#4A2116",
    inner: "#9C4327",
    activeGlow: "rgba(251, 146, 60, 0.16)",
  },
  grass: {
    outer: "#142B1B",
    inner: "#2F6637",
    activeGlow: "rgba(74, 222, 128, 0.14)",
  },
} as const;

// SVG coordinate mapping: court x in [-7.4, +7.4], y in [-18.2, +18.2]
// Generous vertical span keeps deep baseline players (e.g., 3-4m behind baseline) and labels inside the frame.
const X_SPAN = 7.4;
const Y_SPAN = 18.2;
const SVG_W = 220;
const SVG_H = 380;

function toSvg(pt: CourtPoint): { x: number; y: number } {
  const x = ((pt.x + X_SPAN) / (2 * X_SPAN)) * SVG_W;
  // +y is far baseline (top of radar), -y is near baseline (bottom of radar)
  const y = ((Y_SPAN - pt.y) / (2 * Y_SPAN)) * SVG_H;
  return { x, y };
}

function scaleX(meters: number): number {
  return (meters / (2 * X_SPAN)) * SVG_W;
}

function scaleY(meters: number): number {
  return (meters / (2 * Y_SPAN)) * SVG_H;
}

export function MiniCourtRadar({
  puzzle,
  hoverCourt,
  pickedCourt,
  isReveal,
  result,
  canPick,
  onPickFromRadar,
}: MiniCourtRadarProps) {
  const theme = SURFACE_THEME[puzzle.surface];
  const L = COURT.HALF_LENGTH;
  const S = COURT.SERVICE_LINE;
  const SW = COURT.SINGLES_HALF_WIDTH;
  const DW = COURT.DOUBLES_HALF_WIDTH;

  const tlDoubles = toSvg({ x: -DW, y: L });
  const brDoubles = toSvg({ x: DW, y: -L });
  const tlSingles = toSvg({ x: -SW, y: L });
  const brSingles = toSvg({ x: SW, y: -L });
  const netLeft = toSvg({ x: -DW - 0.5, y: 0 });
  const netRight = toSvg({ x: DW + 0.5, y: 0 });
  const farSvcL = toSvg({ x: -SW, y: S });
  const farSvcR = toSvg({ x: SW, y: S });
  const nearSvcL = toSvg({ x: -SW, y: -S });
  const nearSvcR = toSvg({ x: SW, y: -S });
  const centerTop = toSvg({ x: 0, y: S });
  const centerBot = toSvg({ x: 0, y: -S });

  const activeBoxTop =
    puzzle.targetHalf === "far"
      ? toSvg({ x: -SW, y: L })
      : toSvg({ x: -SW, y: 0 });
  const activeBoxBot =
    puzzle.targetHalf === "far"
      ? toSvg({ x: SW, y: 0 })
      : toSvg({ x: SW, y: -L });

  const striker = toSvg(puzzle.strikerPos);
  const opponent = toSvg(puzzle.opponentPos);
  const opponentMom = toSvg(puzzle.opponentMomentumTo);
  const optCenter = toSvg(puzzle.optimalZone.center);
  const trapCenter = toSvg(puzzle.trapZone.center);
  const actualPt = toSvg(puzzle.actualLanding);
  const hoverPt = hoverCourt ? toSvg(hoverCourt) : null;
  const pickPt = pickedCourt ? toSvg(pickedCourt) : null;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!canPick || !onPickFromRadar) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const courtX = nx * (2 * X_SPAN) - X_SPAN;
    const courtY = Y_SPAN - ny * (2 * Y_SPAN);
    onPickFromRadar(clampToTargetHalf({ x: courtX, y: courtY }, puzzle.targetHalf));
  };

  return (
    <div className="rounded-xl border border-slate-800/90 bg-[#0D141E] p-3 flex flex-col gap-2.5">
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em]">
        <span className="text-slate-400">2D Court Radar</span>
        <span className="text-[#38BDF8]">
          {puzzle.targetHalf === "far" ? "Target: Far Half" : "Target: Near Half"}
        </span>
      </div>

      <div className="relative flex items-center justify-center">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          onClick={handleSvgClick}
          className={`w-full max-w-[186px] h-auto rounded-lg border border-slate-800/80 select-none ${
            canPick ? "cursor-crosshair" : "cursor-default"
          }`}
          role="img"
          aria-label="Top-down 2D regulation tennis court radar"
        >
          <defs>
            <marker
              id="radar-mom-arrow"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#FF6B4A" />
            </marker>
          </defs>

          {/* Outer surround */}
          <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={theme.outer} />

          {/* Main court surface */}
          <rect
            x={tlDoubles.x}
            y={tlDoubles.y}
            width={brDoubles.x - tlDoubles.x}
            height={brDoubles.y - tlDoubles.y}
            fill={theme.inner}
          />

          {/* Active target half tint */}
          <rect
            x={activeBoxTop.x}
            y={activeBoxTop.y}
            width={activeBoxBot.x - activeBoxTop.x}
            height={activeBoxBot.y - activeBoxTop.y}
            fill={theme.activeGlow}
          />

          {/* Court lines */}
          <rect
            x={tlDoubles.x}
            y={tlDoubles.y}
            width={brDoubles.x - tlDoubles.x}
            height={brDoubles.y - tlDoubles.y}
            fill="none"
            stroke="rgba(255,255,255,0.55)"
            strokeWidth="1.2"
          />
          <rect
            x={tlSingles.x}
            y={tlSingles.y}
            width={brSingles.x - tlSingles.x}
            height={brSingles.y - tlSingles.y}
            fill="none"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="1.4"
          />
          <line
            x1={farSvcL.x}
            y1={farSvcL.y}
            x2={farSvcR.x}
            y2={farSvcR.y}
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.2"
          />
          <line
            x1={nearSvcL.x}
            y1={nearSvcL.y}
            x2={nearSvcR.x}
            y2={nearSvcR.y}
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.2"
          />
          <line
            x1={centerTop.x}
            y1={centerTop.y}
            x2={centerBot.x}
            y2={centerBot.y}
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="1.2"
          />

          {/* Net line */}
          <line
            x1={netLeft.x}
            y1={netLeft.y}
            x2={netRight.x}
            y2={netRight.y}
            stroke="#D4FF2A"
            strokeWidth="2"
            strokeDasharray="4 3"
          />

          {/* Reveal Geometry Layers */}
          {isReveal && (
            <g>
              {/* Optional bisector angle cone */}
              {puzzle.bisectorGeometry && (() => {
                const lt = toSvg(puzzle.bisectorGeometry.leftThreat);
                const rt = toSvg(puzzle.bisectorGeometry.rightThreat);
                const bp = toSvg(puzzle.bisectorGeometry.bisectorPoint);
                return (
                  <g>
                    <polygon
                      points={`${striker.x},${striker.y} ${lt.x},${lt.y} ${rt.x},${rt.y}`}
                      fill="rgba(56, 189, 248, 0.14)"
                      stroke="rgba(56, 189, 248, 0.45)"
                      strokeWidth="1"
                    />
                    <line
                      x1={striker.x}
                      y1={striker.y}
                      x2={bp.x}
                      y2={bp.y}
                      stroke="#38BDF8"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                  </g>
                );
              })()}

              {/* Shot trajectory line from striker to actual landing */}
              <line
                x1={striker.x}
                y1={striker.y}
                x2={actualPt.x}
                y2={actualPt.y}
                stroke="#D4FF2A"
                strokeWidth="1.6"
                strokeDasharray="4 3"
                opacity="0.85"
              />

              {/* Trap zone */}
              <ellipse
                cx={trapCenter.x}
                cy={trapCenter.y}
                rx={scaleX(puzzle.trapZone.radiusX)}
                ry={scaleY(puzzle.trapZone.radiusY)}
                fill="rgba(255, 77, 90, 0.28)"
                stroke="#FF4D5A"
                strokeWidth="1.6"
                strokeDasharray="3 2"
              />

              {/* Optimal zone */}
              <ellipse
                cx={optCenter.x}
                cy={optCenter.y}
                rx={scaleX(puzzle.optimalZone.radiusX)}
                ry={scaleY(puzzle.optimalZone.radiusY)}
                fill="rgba(212, 255, 42, 0.30)"
                stroke="#D4FF2A"
                strokeWidth="1.8"
              />

              {/* Actual ball bounce dot */}
              <circle
                cx={actualPt.x}
                cy={actualPt.y}
                r="3.8"
                fill="#22C55E"
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />

              {/* Opponent momentum arrow */}
              <line
                x1={opponent.x}
                y1={opponent.y}
                x2={opponentMom.x}
                y2={opponentMom.y}
                stroke="#FF6B4A"
                strokeWidth="2.2"
                markerEnd="url(#radar-mom-arrow)"
              />

              {/* Error distance connector */}
              {pickPt && (
                <line
                  x1={pickPt.x}
                  y1={pickPt.y}
                  x2={optCenter.x}
                  y2={optCenter.y}
                  stroke="#F8FAFC"
                  strokeWidth="1.2"
                  strokeDasharray="2 2"
                  opacity="0.8"
                />
              )}
            </g>
          )}

          {/* Live hover reticle (synced with broadcast video!) */}
          {hoverPt && canPick && (
            <g opacity="0.85">
              <circle
                cx={hoverPt.x}
                cy={hoverPt.y}
                r="8"
                fill="rgba(212, 255, 42, 0.18)"
                stroke="#D4FF2A"
                strokeWidth="1.2"
              />
              <circle cx={hoverPt.x} cy={hoverPt.y} r="2.2" fill="#D4FF2A" />
            </g>
          )}

          {/* User's dropped pin */}
          {pickPt && (
            <g>
              <circle
                cx={pickPt.x}
                cy={pickPt.y}
                r="6.5"
                fill={
                  isReveal && result?.tookBait
                    ? "rgba(255, 77, 90, 0.35)"
                    : "rgba(56, 189, 248, 0.3)"
                }
                stroke={isReveal && result?.tookBait ? "#FF4D5A" : "#FFFFFF"}
                strokeWidth="1.8"
              />
              <circle
                cx={pickPt.x}
                cy={pickPt.y}
                r="2.4"
                fill={isReveal && result?.tookBait ? "#FF4D5A" : "#38BDF8"}
              />
            </g>
          )}

          {/* Striker marker */}
          <g>
            <circle
              cx={striker.x}
              cy={striker.y}
              r="5.5"
              fill="#D4FF2A"
              stroke="#070B10"
              strokeWidth="1.5"
            />
            <text
              x={Math.max(32, Math.min(SVG_W - 32, striker.x))}
              y={Math.max(
                14,
                Math.min(
                  SVG_H - 8,
                  striker.y + (puzzle.targetHalf === "far" ? 16 : -10)
                )
              )}
              textAnchor="middle"
              fill="#D4FF2A"
              fontSize="8.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {puzzle.strikerName.toUpperCase()}
            </text>
          </g>

          {/* Opponent marker */}
          <g>
            <circle
              cx={opponent.x}
              cy={opponent.y}
              r="5.5"
              fill="#FF6B4A"
              stroke="#070B10"
              strokeWidth="1.5"
            />
            <text
              x={Math.max(36, Math.min(SVG_W - 36, opponent.x))}
              y={Math.max(
                14,
                Math.min(
                  SVG_H - 8,
                  opponent.y + (puzzle.targetHalf === "far" ? -10 : 16)
                )
              )}
              textAnchor="middle"
              fill="#FDA4AF"
              fontSize="8.5"
              fontFamily="monospace"
              fontWeight="700"
            >
              {puzzle.opponentName.toUpperCase()}
            </text>
          </g>
        </svg>
      </div>

      {/* Compact Legend / Reveal Recovery Math */}
      {isReveal ? (
        <div className="rounded-lg border border-slate-800/80 bg-[#070B10]/80 px-2.5 py-2 font-mono text-[11px] flex flex-col gap-1">
          <span className="text-[10px] uppercase tracking-wider text-slate-400">
            {puzzle.recoveryComparison.metricLabel}
          </span>
          <div className="flex items-center justify-between">
            <span className="text-[#FF4D5A]">
              Trap: {puzzle.recoveryComparison.trapRecoveryMeters.toFixed(1)}m
            </span>
            <span className="text-[#D4FF2A] font-semibold">
              Pro: {puzzle.recoveryComparison.optimalRecoveryMeters.toFixed(1)}m
            </span>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-0.5">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#D4FF2A]" />
            {puzzle.strikerName}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#FF6B4A]" />
            {puzzle.opponentName}
          </span>
        </div>
      )}
    </div>
  );
}
