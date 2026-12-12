"""Turn rendered film frames into an mp4 and a contact sheet (one frame a second).

Run: python3 scripts/assemble_preview.py <frames dir> <out.mp4> <sheet.png> [frame step, default 3]
"""
import glob
import os
import subprocess
import sys

import cv2
import imageio_ffmpeg
import numpy as np

frames, out, sheet = os.path.abspath(sys.argv[1]), sys.argv[2], sys.argv[3]  # ffmpeg's list needs absolute paths
step = int(sys.argv[4]) if len(sys.argv) > 4 else 3
FPS = 30
files = sorted(glob.glob(os.path.join(frames, "f_*.png")))
print(len(files), "frames")
# užrašai: 5-as argumentas – plan.json; film.tekstai = [[nuo s, iki s, "tekstas"], ...] uždedami kadro apačioje (kopijose, originalai nekeičiami)
TEKSTAI = []
if len(sys.argv) > 5:
    import json
    TEKSTAI = json.load(open(sys.argv[5], encoding="utf-8")).get("film", {}).get("tekstai", [])
if TEKSTAI:
    from PIL import Image, ImageDraw, ImageFont
    cap = os.path.join(frames, "su_tekstu")
    os.makedirs(cap, exist_ok=True)
    fnt = None
    out_files = []
    for f in files:
        t = (int(os.path.basename(f)[2:6]) - 1) / FPS
        im = Image.open(f).convert("RGB")
        for t0, t1, txt in TEKSTAI:
            if t0 <= t <= t1:
                a = min(1.0, (t - t0) / 0.4, (t1 - t) / 0.4)           # švelnus atsiradimas ir išnykimas
                if fnt is None:
                    for fp in ("/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/System/Library/Fonts/Helvetica.ttc"):
                        try:
                            fnt = ImageFont.truetype(fp, max(14, im.height // 16)); break
                        except Exception:
                            pass
                    fnt = fnt or ImageFont.load_default()
                ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
                d = ImageDraw.Draw(ov)
                x0, y0, x1, y1 = d.textbbox((0, 0), txt, font=fnt)
                w, h, pad = x1 - x0, y1 - y0, im.height // 40
                x, y = im.width // 18, im.height - im.height // 9 - h
                d.rounded_rectangle((x - pad, y - pad, x + w + pad, y + h + 2 * pad), radius=pad, fill=(255, 255, 255, int(215 * a)))
                d.text((x, y), txt, font=fnt, fill=(20, 20, 20, int(255 * a)))
                im = Image.alpha_composite(im.convert("RGBA"), ov).convert("RGB")
        o = os.path.join(cap, os.path.basename(f))
        im.save(o)
        out_files.append(o)
    files = out_files
lst = os.path.join(frames, "list.txt")
with open(lst, "w") as fh:
    for f in files:
        fh.write(f"file '{f}'\nduration {step / FPS}\n")
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", lst,
                "-vf", f"fps={FPS},scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", out], check=True)
os.remove(lst)

picks = []
for f in files:
    n = int(os.path.basename(f)[2:6])
    t = (n - 1) / FPS
    if not picks or t - picks[-1][0] >= 0.999:
        picks.append((t, f))
ims = []
for t, f in picks:
    im = cv2.imread(f)
    im = cv2.resize(im, (180, int(180 * im.shape[0] / im.shape[1])))
    cv2.putText(im, f"{t:.0f}s", (5, 18), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 255), 2)
    ims.append(im)
cols = 9
while len(ims) % cols:
    ims.append(np.full_like(ims[0], 255))
cv2.imwrite(sheet, np.vstack([np.hstack(ims[i:i + cols]) for i in range(0, len(ims), cols)]))
print("wrote", out, sheet)
