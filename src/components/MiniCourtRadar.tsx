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

// Authentic, muted tour surface tones (DecoTurf, Terre Battue, Centre Court)
const SURFACE_THEME = {
  hard: {
    outer: "#2B465F",
    inner: "#34628C",
    activeGlow: "rgba(250, 248, 242, 0.14)",
  },
  clay: {
    outer: "#7E3E29",
    inner: "#B15739",
    activeGlow: "rgba(250, 248, 242, 0.14)",
  },
  grass: {
    outer: "#274B32",
    inner: "#3D6E48",
    activeGlow: "rgba(250, 248, 242, 0.14)",
  },
} as const;

const X_SPAN = 8.4;
const Y_SPAN = 18.2;
const SVG_W = 256;
const SVG_H = 384;

function toSvg(pt: CourtPoint): { x: number; y: number } {
  const x = ((pt.x + X_SPAN) / (2 * X_SPAN)) * SVG_W;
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
  const netLeft = toSvg({ x: -DW - 0.6, y: 0 });
  const netRight = toSvg({ x: DW + 0.6, y: 0 });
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
    <div className="w-full max-w-[320px] lg:max-w-none mx-auto rounded-md border border-[#C9C2B2] bg-[#FCFBF8] p-1.5 shadow-[0_10px_30px_rgba(20,34,27,0.06)] flex flex-col gap-2">
      <div className="relative flex items-center justify-center">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          onClick={handleSvgClick}
          className={`w-full h-auto rounded-[3px] select-none ${
            canPick ? "cursor-crosshair" : "cursor-default"
          }`}
          role="img"
          aria-label="Top-down regulation tennis court charting diagram"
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
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#F27A66" />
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

          {/* Subtle active target half tint */}
          {canPick && (
            <rect
              x={activeBoxTop.x}
              y={activeBoxTop.y}
              width={activeBoxBot.x - activeBoxTop.x}
              height={activeBoxBot.y - activeBoxTop.y}
              fill={theme.activeGlow}
            />
          )}

          {/* Crisp regulation chalk court lines */}
          <rect
            x={tlDoubles.x}
            y={tlDoubles.y}
            width={brDoubles.x - tlDoubles.x}
            height={brDoubles.y - tlDoubles.y}
            fill="none"
            stroke="rgba(252,251,248,0.62)"
            strokeWidth="1.15"
          />
          <rect
            x={tlSingles.x}
            y={tlSingles.y}
            width={brSingles.x - tlSingles.x}
            height={brSingles.y - tlSingles.y}
            fill="none"
            stroke="rgba(252,251,248,0.92)"
            strokeWidth="1.35"
          />
          <line
            x1={farSvcL.x}
            y1={farSvcL.y}
            x2={farSvcR.x}
            y2={farSvcR.y}
            stroke="rgba(252,251,248,0.84)"
            strokeWidth="1.15"
          />
          <line
            x1={nearSvcL.x}
            y1={nearSvcL.y}
            x2={nearSvcR.x}
            y2={nearSvcR.y}
            stroke="rgba(252,251,248,0.84)"
            strokeWidth="1.15"
          />
          <line
            x1={centerTop.x}
            y1={centerTop.y}
            x2={centerBot.x}
            y2={centerBot.y}
            stroke="rgba(252,251,248,0.84)"
            strokeWidth="1.15"
          />
          {/* Center service hash marks on baselines */}
          <line
            x1={centerTop.x}
            y1={tlDoubles.y}
            x2={centerTop.x}
            y2={tlDoubles.y + 4}
            stroke="rgba(252,251,248,0.9)"
            strokeWidth="1.2"
          />
          <line
            x1={centerTop.x}
            y1={brDoubles.y - 4}
            x2={centerTop.x}
            y2={brDoubles.y}
            stroke="rgba(252,251,248,0.9)"
            strokeWidth="1.2"
          />

          {/* Legible court-length margin ticks (real charting detail) */}
          {[
            { y: L, txt: "11.9" },
            { y: S, txt: "6.4" },
            { y: 0, txt: "0" },
            { y: -S, txt: "6.4" },
            { y: -L, txt: "11.9" },
          ].map((tk, i) => {
            const pt = toSvg({ x: DW + 0.35, y: tk.y });
            return (
              <text
                key={i}
                x={pt.x + 3}
                y={pt.y + 3.5}
                fill="rgba(252,251,248,0.78)"
                fontSize="10.5"
                fontFamily="var(--font-ibm-plex-mono), monospace"
                fontWeight="500"
              >
                {tk.txt}
              </text>
            );
          })}

          {/* Net line */}
          <line
            x1={netLeft.x}
            y1={netLeft.y}
            x2={netRight.x}
            y2={netRight.y}
            stroke="#F5F2EB"
            strokeWidth="1.8"
            strokeDasharray="3 2.5"
          />

          {/* Reveal Geometry Layers */}
          {isReveal && (
            <g>
              {puzzle.bisectorGeometry && (() => {
                const lt = toSvg(puzzle.bisectorGeometry.leftThreat);
                const rt = toSvg(puzzle.bisectorGeometry.rightThreat);
                const bp = toSvg(puzzle.bisectorGeometry.bisectorPoint);
                return (
                  <g>
                    <polygon
                      points={`${striker.x},${striker.y} ${lt.x},${lt.y} ${rt.x},${rt.y}`}
                      fill="rgba(252, 251, 248, 0.12)"
                      stroke="rgba(252, 251, 248, 0.35)"
                      strokeWidth="0.9"
                    />
                    <line
                      x1={striker.x}
                      y1={striker.y}
                      x2={bp.x}
                      y2={bp.y}
                      stroke="rgba(252, 251, 248, 0.55)"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  </g>
                );
              })()}

              {/* Shot trajectory */}
              <line
                x1={striker.x}
                y1={striker.y}
                x2={actualPt.x}
                y2={actualPt.y}
                stroke="#E2E852"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                opacity="0.9"
              />

              {/* Trap zone */}
              <ellipse
                cx={trapCenter.x}
                cy={trapCenter.y}
                rx={scaleX(puzzle.trapZone.radiusX)}
                ry={scaleY(puzzle.trapZone.radiusY)}
                fill="rgba(224, 90, 71, 0.30)"
                stroke="#F27A66"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />

              {/* Pro target zone */}
              <ellipse
                cx={optCenter.x}
                cy={optCenter.y}
                rx={scaleX(puzzle.optimalZone.radiusX)}
                ry={scaleY(puzzle.optimalZone.radiusY)}
                fill="rgba(226, 232, 82, 0.32)"
                stroke="#E2E852"
                strokeWidth="1.6"
              />

              {/* Actual bounce dot */}
              <circle
                cx={actualPt.x}
                cy={actualPt.y}
                r="3.4"
                fill="#E2E852"
                stroke="#14221B"
                strokeWidth="1.2"
              />

              {/* Opponent momentum */}
              <line
                x1={opponent.x}
                y1={opponent.y}
                x2={opponentMom.x}
                y2={opponentMom.y}
                stroke="#F27A66"
                strokeWidth="2"
                markerEnd="url(#radar-mom-arrow)"
              />

              {/* Error connector */}
              {pickPt && (
                <line
                  x1={pickPt.x}
                  y1={pickPt.y}
                  x2={optCenter.x}
                  y2={optCenter.y}
                  stroke="#FCFBF8"
                  strokeWidth="1.1"
                  strokeDasharray="2 2"
                  opacity="0.85"
                />
              )}
            </g>
          )}

          {/* Live hover reticle */}
          {hoverPt && canPick && (
            <g opacity="0.9">
              <circle
                cx={hoverPt.x}
                cy={hoverPt.y}
                r="7.5"
                fill="rgba(226, 232, 82, 0.22)"
                stroke="#E2E852"
                strokeWidth="1.2"
              />
              <circle cx={hoverPt.x} cy={hoverPt.y} r="2" fill="#E2E852" />
            </g>
          )}

          {/* User pin */}
          {pickPt && (
            <g>
              <circle
                cx={pickPt.x}
                cy={pickPt.y}
                r="6"
                fill={
                  isReveal && result?.tookBait
                    ? "rgba(224, 90, 71, 0.35)"
                    : "rgba(252, 251, 248, 0.28)"
                }
                stroke={isReveal && result?.tookBait ? "#F27A66" : "#FCFBF8"}
                strokeWidth="1.7"
              />
              <circle
                cx={pickPt.x}
                cy={pickPt.y}
                r="2.4"
                fill={isReveal && result?.tookBait ? "#F27A66" : "#FCFBF8"}
              />
            </g>
          )}

          {/* Striker marker */}
          <g>
            <circle
              cx={striker.x}
              cy={striker.y}
              r="5"
              fill="#E2E852"
              stroke="#14221B"
              strokeWidth="1.4"
            />
            <text
              x={Math.max(34, Math.min(SVG_W - 34, striker.x))}
              y={Math.max(
                14,
                Math.min(
                  SVG_H - 8,
                  striker.y + (puzzle.targetHalf === "far" ? 15 : -10)
                )
              )}
              textAnchor="middle"
              fill="#F5F2EB"
              fontSize="8.5"
              fontFamily="var(--font-plus-jakarta), sans-serif"
              fontWeight="600"
              letterSpacing="0.06em"
            >
              {puzzle.strikerName.toUpperCase()}
            </text>
          </g>

          {/* Opponent marker */}
          <g>
            <circle
              cx={opponent.x}
              cy={opponent.y}
              r="5"
              fill="#E05A47"
              stroke="#14221B"
              strokeWidth="1.4"
            />
            <text
              x={Math.max(38, Math.min(SVG_W - 38, opponent.x))}
              y={Math.max(
                14,
                Math.min(
                  SVG_H - 8,
                  opponent.y + (puzzle.targetHalf === "far" ? -10 : 15)
                )
              )}
              textAnchor="middle"
              fill="#FADCD6"
              fontSize="8.5"
              fontFamily="var(--font-plus-jakarta), sans-serif"
              fontWeight="600"
              letterSpacing="0.06em"
            >
              {puzzle.opponentName.toUpperCase()}
            </text>
          </g>
        </svg>
      </div>

      {/* Reveal sprint comparison */}
      {isReveal && (
        <div className="flex items-center justify-between px-2 pb-1 font-mono text-[11px] tabular-nums">
          <span className="text-[#B8442F]">
            Trap {puzzle.recoveryComparison.trapRecoveryMeters.toFixed(1)}m
          </span>
          <span className="text-[#163D2B] font-semibold">
            Pro {puzzle.recoveryComparison.optimalRecoveryMeters.toFixed(1)}m
          </span>
        </div>
      )}
    </div>
  );
}
