"""
Verifies the 2D projective homography calibration for all 6 CourtIQ puzzles.
Reads src/data/puzzles.json, computes the exact Hartley-normalized DLT 3x3
homography matrix H, checks reprojection error, and renders:
  - Full ITF regulation court wireframe (baselines, singles/doubles sidelines,
    service lines, center service line, net line)
  - Striker & opponent positions + opponent momentum arrow
  - Optimal Target Zone (optic yellow ellipse) & Actual Landing marker
  - Trap Zone (crimson ellipse)
directly onto each extracted freeze frame in scripts/debug-overlays/point-0X.png.
"""
import json
import math
import os
import numpy as np
from PIL import Image, ImageDraw

COURT_HALF_LENGTH = 11.885
COURT_SERVICE_LINE = 6.4
COURT_SINGLES_HW = 4.115
COURT_DOUBLES_HW = 5.485


def normalize_points(pts):
    pts = np.asarray(pts, dtype=np.float64)
    mean = pts.mean(axis=0)
    dists = np.linalg.norm(pts - mean, axis=1)
    mean_dist = dists.mean()
    scale = math.sqrt(2.0) / mean_dist if mean_dist > 1e-9 else 1.0
    T = np.array([
        [scale, 0.0, -scale * mean[0]],
        [0.0, scale, -scale * mean[1]],
        [0.0, 0.0, 1.0],
    ], dtype=np.float64)
    norm = (pts - mean) * scale
    return norm, T


def compute_homography(calibration):
    src_raw = [[c["court"]["x"], c["court"]["y"]] for c in calibration]
    dst_raw = [[c["video"]["u"], c["video"]["v"]] for c in calibration]
    src, Tsrc = normalize_points(src_raw)
    dst, Tdst = normalize_points(dst_raw)

    rows = []
    rhs = []
    for (x, y), (u, v) in zip(src, dst):
        rows.append([x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y])
        rhs.append(u)
        rows.append([0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y])
        rhs.append(v)

    M = np.asarray(rows, dtype=np.float64)
    b = np.asarray(rhs, dtype=np.float64)
    h, _, _, _ = np.linalg.lstsq(M, b, rcond=None)
    Hnorm = np.array([
        [h[0], h[1], h[2]],
        [h[3], h[4], h[5]],
        [h[6], h[7], 1.0],
    ], dtype=np.float64)
    H = np.linalg.inv(Tdst) @ Hnorm @ Tsrc
    H = H / H[2, 2]
    return H


def court_to_px(H, x, y, W, H_img):
    v = H @ np.array([x, y, 1.0], dtype=np.float64)
    u = v[0] / v[2]
    vv = v[1] / v[2]
    return (u * W, vv * H_img)


def project_ellipse(H, center, rx, ry, W, H_img, segments=48, rot_deg=0.0):
    rad = math.radians(rot_deg)
    c, s = math.cos(rad), math.sin(rad)
    pts = []
    for i in range(segments):
        th = (i / segments) * 2.0 * math.pi
        lx = math.cos(th) * rx
        ly = math.sin(th) * ry
        wx = center["x"] + lx * c - ly * s
        wy = center["y"] + lx * s + ly * c
        pts.append(court_to_px(H, wx, wy, W, H_img))
    return pts


def draw_arrow(draw, p0, p1, color, width=4):
    draw.line([p0, p1], fill=color, width=width)
    ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    head = 16
    left = (p1[0] - head * math.cos(ang - 0.45), p1[1] - head * math.sin(ang - 0.45))
    right = (p1[0] - head * math.cos(ang + 0.45), p1[1] - head * math.sin(ang + 0.45))
    draw.polygon([p1, left, right], fill=color)


def main():
    os.makedirs("scripts/debug-overlays", exist_ok=True)
    with open("src/data/puzzles.json", "r") as f:
        puzzles = json.load(f)

    L = COURT_HALF_LENGTH
    S = COURT_SERVICE_LINE
    SW = COURT_SINGLES_HW
    DW = COURT_DOUBLES_HW

    court_lines = [
        ((-DW, L), (DW, L), "baseline"),
        ((-DW, -L), (DW, -L), "baseline"),
        ((-DW, -L), (-DW, L), "doubles"),
        ((DW, -L), (DW, L), "doubles"),
        ((-SW, -L), (-SW, L), "singles"),
        ((SW, -L), (SW, L), "singles"),
        ((-SW, S), (SW, S), "service"),
        ((-SW, -S), (SW, -S), "service"),
        ((0, -S), (0, S), "center"),
        ((-DW, 0), (DW, 0), "net"),
    ]

    for p in puzzles:
        pid = p["id"]
        frame_path = f"scripts/frames/{pid}/p0.0.png"
        if not os.path.exists(frame_path):
            frame_path = f"public/posters/{pid}.jpg"
        if not os.path.exists(frame_path):
            print(f"Missing {frame_path}")
            continue

        H = compute_homography(p["calibration"])
        im = Image.open(frame_path).convert("RGBA")
        W, H_img = im.size

        # Compute calibration RMS reprojection error in pixels
        errs = []
        for c in p["calibration"]:
            px, py = court_to_px(H, c["court"]["x"], c["court"]["y"], W, H_img)
            tx, ty = c["video"]["u"] * W, c["video"]["v"] * H_img
            errs.append(math.hypot(px - tx, py - ty))
        rms = math.sqrt(sum(e * e for e in errs) / len(errs))
        print(f"{pid} ({p['matchLabel']}): RMS reprojection error = {rms:.2f}px (max {max(errs):.2f}px)")

        ov = Image.new("RGBA", (W, H_img), (0, 0, 0, 0))
        draw = ImageDraw.Draw(ov)

        # Draw projected ITF court wireframe
        for (x1, y1), (x2, y2), kind in court_lines:
            p1 = court_to_px(H, x1, y1, W, H_img)
            p2 = court_to_px(H, x2, y2, W, H_img)
            color = (0, 240, 255, 220) if kind != "net" else (255, 190, 0, 220)
            draw.line([p1, p2], fill=color, width=2)

        # Draw Trap Zone (crimson)
        tz = p["trapZone"]
        t_poly = project_ellipse(H, tz["center"], tz["radiusX"], tz["radiusY"], W, H_img, 48, tz.get("rotationDeg", 0))
        draw.polygon(t_poly, fill=(255, 77, 90, 75), outline=(255, 77, 90, 245))
        tc = court_to_px(H, tz["center"]["x"], tz["center"]["y"], W, H_img)
        draw.text((tc[0] - 25, tc[1] - 6), "TRAP", fill=(255, 120, 130, 255))

        # Draw Optimal Zone (optic yellow)
        oz = p["optimalZone"]
        o_poly = project_ellipse(H, oz["center"], oz["radiusX"], oz["radiusY"], W, H_img, 48, oz.get("rotationDeg", 0))
        draw.polygon(o_poly, fill=(212, 255, 42, 85), outline=(212, 255, 42, 255))
        oc = court_to_px(H, oz["center"]["x"], oz["center"]["y"], W, H_img)
        draw.text((oc[0] - 28, oc[1] - 6), "OPTIMAL", fill=(212, 255, 42, 255))

        # Actual landing marker (bright emerald crosshair)
        al = court_to_px(H, p["actualLanding"]["x"], p["actualLanding"]["y"], W, H_img)
        draw.ellipse([al[0] - 6, al[1] - 6, al[0] + 6, al[1] + 6], fill=(34, 197, 94, 255), outline=(255, 255, 255, 255))

        # Striker marker (white/cyan ring)
        sp = court_to_px(H, p["strikerPos"]["x"], p["strikerPos"]["y"], W, H_img)
        draw.ellipse([sp[0] - 10, sp[1] - 10, sp[0] + 10, sp[1] + 10], outline=(212, 255, 42, 255), width=3)
        draw.text((sp[0] + 12, sp[1] - 8), f"STRIKER: {p['strikerName']}", fill=(255, 255, 255, 255))

        # Opponent marker + momentum arrow (orange/crimson)
        op = court_to_px(H, p["opponentPos"]["x"], p["opponentPos"]["y"], W, H_img)
        om = court_to_px(H, p["opponentMomentumTo"]["x"], p["opponentMomentumTo"]["y"], W, H_img)
        draw.ellipse([op[0] - 9, op[1] - 9, op[0] + 9, op[1] + 9], outline=(255, 110, 80, 255), width=3)
        draw_arrow(draw, op, om, (255, 110, 80, 240), width=4)

        # Header banner
        draw.rectangle([0, 0, W, 32], fill=(7, 11, 16, 210))
        draw.text((12, 9), f"{pid.upper()} | {p['matchLabel']} | {p['pillar']} | {p['optimalIntent']} | RMS={rms:.2f}px", fill=(212, 255, 42, 255))

        out = Image.alpha_composite(im, ov).convert("RGB")
        out.save(f"scripts/debug-overlays/{pid}.png")


if __name__ == "__main__":
    main()
