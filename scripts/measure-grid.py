"""
Draws a fine normalized (u, v) measurement grid on the 6 freeze frames
so we can measure exact court corner & landing pixel coordinates,
and builds a 5-frame sequence strip per point to trace exact ball contact & bounce.
"""
import os
from PIL import Image, ImageDraw

os.makedirs("scripts/grid-frames", exist_ok=True)

for idx in range(1, 7):
    pid = f"point-0{idx}"
    src = f"scripts/frames/{pid}/p0.0.png"
    if not os.path.exists(src):
        continue
    im = Image.open(src).convert("RGBA")
    W, H = im.size
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    # Fine 0.02 grid (subtle), major 0.10 grid (bright with labels)
    for step in range(2, 100, 2):
        u = step / 100.0
        x = int(round(u * W))
        is_major = (step % 10 == 0)
        color = (255, 255, 0, 140) if is_major else (255, 255, 255, 45)
        draw.line([(x, 0), (x, H)], fill=color, width=1)
        if is_major:
            draw.rectangle([x + 2, 4, x + 36, 18], fill=(0, 0, 0, 190))
            draw.text((x + 4, 5), f".{step:02d}", fill=(255, 255, 0, 255))
            draw.rectangle([x + 2, H - 18, x + 36, H - 4], fill=(0, 0, 0, 190))
            draw.text((x + 4, H - 17), f".{step:02d}", fill=(255, 255, 0, 255))

    for step in range(2, 100, 2):
        v = step / 100.0
        y = int(round(v * H))
        is_major = (step % 10 == 0)
        color = (0, 255, 255, 140) if is_major else (255, 255, 255, 45)
        draw.line([(0, y), (W, y)], fill=color, width=1)
        if is_major:
            draw.rectangle([4, y + 2, 38, y + 16], fill=(0, 0, 0, 190))
            draw.text((6, y + 3), f".{step:02d}", fill=(0, 255, 255, 255))
            draw.rectangle([W - 38, y + 2, W - 4, y + 16], fill=(0, 0, 0, 190))
            draw.text((W - 36, y + 3), f".{step:02d}", fill=(0, 255, 255, 255))

    out = Image.alpha_composite(im, overlay).convert("RGB")
    out.save(f"scripts/grid-frames/{pid}-grid.png")
    print(f"Wrote scripts/grid-frames/{pid}-grid.png ({W}x{H})")
