#!/bin/sh
# finish.sh <rendered.mp4> : level the sound, shrink for GitHub (under 50 MB), and make the README preview
set -e; cd "$(dirname "$0")"
M=$(ffmpeg -hide_banner -i "$1" -vn -af loudnorm=I=-15:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | tr -d ' ",\r\t')
g() { echo "$M" | sed -n "s/^$1://p"; }
ffmpeg -v error -y -i "$1" -c:v libx264 -preset medium -crf 24 -maxrate 6M -bufsize 12M -pix_fmt yuv420p \
  -af "loudnorm=I=-15:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset)" \
  -ar 48000 -c:a aac -b:a 192k -movflags +faststart bodyq-demo.mp4 &
enc=$!
# preview: brand shot, phone lift, posture fix, water sync, end card (times from film/.cues.json)
python - "$1" <<'P'
import json, subprocess, sys
c = json.load(open("film/.cues.json"))
cuts = [(c["brand"] - .4, 2), (c["lift"] + .2, 2.2), (c["red"] - .6, 1.8), (c["tap"] - .3, 2.4), (c["fin"] + .3, 2.2)]
f = "".join(f"[0]trim={a}:{a + d},setpts=PTS-STARTPTS[v{i}];" for i, (a, d) in enumerate(cuts)) + "".join(f"[v{i}]" for i in range(len(cuts))) + f"concat=n={len(cuts)},fps=15,scale=760:-2:flags=lanczos"
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", sys.argv[1], "-an", "-filter_complex", f, "-c:v", "libwebp_anim", "-quality", "62", "-compression_level", "5", "-loop", "0", "preview.webp"], check=True)
P
wait $enc
