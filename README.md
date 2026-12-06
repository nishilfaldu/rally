# rally

Play six real pro tennis rallies, paused right before the shot. Click where you'd hit it, lock in, and see what the pro actually did.

**Live:** https://rally-ten-gamma.vercel.app

## How it works

Each point plays at normal speed, slows down, and freezes right before contact. On drop shots and touch volleys, the freeze is set early enough that the striker's grip and takeback don't give the shot away.

Click where you'd hit directly on the broadcast court (or on the synced top-down diagram next to it) and lock in. The reveal overlays the pro's actual landing zone, the tempting trap target that plays into the opponent's momentum or reach, and the opponent's movement direction, then unfreezes the video so you can watch the real shot play out.

Scoring (`0–100`) is pure court placement in meters (`src/lib/scoring.ts`):

- Inside the pro target ellipse: `90–100` (`100` at the center, `90` at the edge)
- Outside the ellipse: Gaussian drop-off (`90 * exp(-d² / 6.8)`) based on meters off target
- Inside the trap zone: capped at `26`

The final score is the average across all six points, grouped into Court Geometry, Wrong-Footing, and Touch & Depth.

## Under the hood

### Court-to-video homography

Every clip is calibrated to ITF court dimensions (`23.77m` long, `8.23m` singles width, origin at net center) from 9 court landmarks (baselines, singles/doubles corners, near service T) stored in `src/data/puzzles.json`. At runtime, `src/lib/homography.ts` solves a Hartley-normalized 8-DOF Direct Linear Transform for the 3x3 homography `H` and its inverse:

- `H` projects court lines, target/trap ellipses, and trajectories onto the broadcast video via `src/lib/court-projection.ts`, tracking the rendered `object-contain` video rect with `ResizeObserver`.
- `H⁻¹` maps screen clicks back into court-plane meters for live hover reticles, boundary clamping, and scoring.

Reprojection error across the six clips is `0.82px–3.01px` RMS, checked visually with `scripts/verify-calibration.py` and tested for `< 0.01m` round-trip error in `src/data/puzzles.test.ts`.

### Playback timing and camera pans

`src/hooks/useRallyPlayback.ts` drives a `requestAnimationFrame` loop that ramps `video.playbackRate` from `1.0x` down to `0.24x` into the freeze timestamp. Because broadcast cameras pan after contact, static court overlays hide while the reveal plays and come back once the clip snaps to the calibrated freeze frame.

### Stack

Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Vitest, and an edge OG image route (`src/app/api/og/route.tsx`).

## Running locally

Requires Node.js and `pnpm`.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000.

Other scripts:

```bash
pnpm test       # Vitest unit tests (homography, scoring, puzzle integrity)
pnpm typecheck  # tsc --noEmit
pnpm build      # production build
```

To regenerate the homography debug overlays (`scripts/debug-overlays/point-01.png` .. `point-06.png`):

```bash
uv run --with pillow --with numpy python3 scripts/verify-calibration.py
```
