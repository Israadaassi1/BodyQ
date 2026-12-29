"""Cut the two posture recordings into the frames that play on the phone.
python screens/clips.py <biceps-curl.mp4> <shoulder-press.mp4>
The recording's own header, coach bar, fps badge and border are blurred out; film.js draws a clean version with the same values."""
import subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter
W, H, X, FPS = 384, 848, 6, 30
out = Path(__file__).parent.parent / "film" / "assets" / "clips"; out.mkdir(exist_ok=True)
y = np.arange(H)[:, None, None]
top_k, bot_k = np.clip((206 - y) / 22, 0, 1), np.clip((y - 690) / 28, 0, 1)
for name, src, a, b in (("curl", sys.argv[1], 0.3, 6.8), ("press", sys.argv[2], 25.9, 33.9)):  # keep a in step with CLIPS in film.js
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", src, "-an", "-vf", f"fps={FPS},trim={a}:{b},setpts=PTS-STARTPTS", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, capture_output=True).stdout
    v = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
    for old in out.glob(f"{name}_*.webp"): old.unlink()
    for i, f in enumerate(v):
        im = Image.fromarray(f)
        blur = lambda y0, y1, r: np.asarray(im.crop((X, y0, W - X, y1)).filter(ImageFilter.GaussianBlur(r)).resize((W, H)), float)
        o = f * (1 - top_k) + blur(196, 232, 26) * top_k
        o = o * (1 - bot_k) + blur(664, 700, 22) * 0.72 * bot_k
        Image.fromarray(o.clip(0, 255).astype("uint8")).crop((X, 0, W - X, H)).save(out / f"{name}_{i:03d}.webp", quality=84, method=4)
    print(name, len(v), "frames")
