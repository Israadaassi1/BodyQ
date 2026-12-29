"""Measure the narration, then write film/timing.js, film/index.html, the captions and the music bed.
Run again after changing script.json or any file in film/assets/voice (an .mp3 wins over a .wav)."""
import html, json, re, subprocess, sys
from pathlib import Path

here = Path(__file__).parent; film = here / "film"; voice = film / "assets" / "voice"
run = lambda *a: subprocess.run(a, check=True, capture_output=True, text=True, encoding="utf8").stdout
LEAD = 0.9
GAP = {"s01": 1.2, "s02": 1.4, "s03": 1.2, "s04": 0.8, "s05": 0.7, "s06": 0.9, "s07": 0.8, "s08": 0.8, "s09": 1.1, "s10": 1.4, "s11": 1.5, "s12": 0.9, "s13": 3.6}
words = json.loads((here / "words.json").read_text("utf8")) if (here / "words.json").exists() else {}

t, scenes = LEAD, []
for l in json.loads((here / "script.json").read_text("utf8")):
    f = next((voice / f"{l['id']}{e}" for e in (".mp3", ".wav") if (voice / f"{l['id']}{e}").exists()))
    d = float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(f)))
    w = words.get(l["id"]) if words.get(l["id"], {}).get("file") == f.name else None
    scenes.append({"id": l["id"], "text": l["text"], "start": round(t, 3), "dur": round(d, 3), "file": f.name, **({"chars": w["chars"]} if w else {})})
    t += d + GAP[l["id"][:3]]
total = round(t, 2)
T = {"total": total, "scenes": scenes}
(film / "timing.js").write_text("window.TIMING = " + json.dumps(T, ensure_ascii=False, indent=1) + ";\n", "utf8")
# the cue table lives in cues.js so that picture, titles and sound share it
js = "import{readFileSync as r}from'fs';const w={};new Function('window',r('film/timing.js','utf8'))(w);const m=await import('data:text/javascript,'+encodeURIComponent(r('film/cues.js','utf8')));const{c,S,at,end}=m.makeCues(w.TIMING);const o={...c};for(const k in S){o[k]=S[k].start;o[k+'e']=end(k)}o.brand=at('s01','This is BodyQ');o.meet=at('s01','And this is');o.coach=at('s01','So your');o.eco=at('s01','one AI');console.log(JSON.stringify(o))"
c = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], cwd=here, check=True, capture_output=True, text=True).stdout)

# ---- titles: start, end, position, eyebrow, headline
L, Rr, TL = "left", "right", "tl"
TITLES = [
    (0.5, c["coach"] + .15, "hook", "", "YOUR HEALTH<br>DOESN'T LIVE<br>ON <em>ONE SCREEN.</em>"),
    (c["brand"], c["meet"] - .2, "top", "ONE AI-POWERED ECOSYSTEM", "<b class='wm'>BodyQ<i></i></b>"),
    (c["meet"] + .1, c["s01e"] + .5, "top", "YOUR GUIDE", "MEET <em>ALEXI</em>"),
    (c["lift"] + 1.7, c["cont"] + .15, L, "THE MOBILE APP", "IN YOUR<br><em>POCKET</em>"),
    (c["cont"] + .4, c["log"] - .1, L, "HOME", "YOUR<br>WHOLE DAY,<br><em>ONE SCREEN</em>"),
    (c["s05"] + .3, c["res"] + .2, Rr, "SMART NUTRITION", "SCAN IT.<br><em>SNAP IT.</em>"),
    (c["res"] + .5, c["tr"] - .2, Rr, "FOOD LOG", "TARGETS<br>THAT <em>KEEP UP</em>"),
    (c["tr"] + .4, c["start"] + .1, L, "TRAINING", "A PLAN BUILT<br>AROUND <em>YOU</em>"),
    (c["start"] + 1.0, c["bad"] - .1, TL, "AI POSTURE COACH", "33 POINTS.<br><em>LIVE.</em>"),
    (c["bad"] + .1, c["fix"] + .3, TL, "FORM CHECK", "SEE IT.<br><u>FIX IT.</u>"),
    (c["fix"] + .6, c["s07e"] + .5, TL, "FORM CHECK", "BACK IN<br><em>THE GREEN</em>"),
    (c["rec"] + .5, c["ins"] - .1, Rr, "RECOVERY MAP", "KNOW WHAT<br><em>NEEDS REST</em>"),
    (c["ins"] + .3, c["lvl"] - .1, Rr, "INSIGHTS", "SLEEP, FOOD,<br>TRAINING.<br><em>CONNECTED.</em>"),
    (c["lvl"] + .3, c["rep"] + .2, "rtop", "POINTS & LEVELS", "KEEP <em>GOING</em>"),
    (c["rep"] + .4, c["s08e"] + .4, Rr, "REPORTS", "EXPORT<br><em>PROGRESS</em>"),
    (c["s09"] + .4, c["a1"] - .1, TL, "AI ASSISTANT", "JUST ASK<br><em>ALEXI</em>"),
    (c["a1"] + .2, c["s09e"] + .5, TL, "REMEMBERS. ANSWERS. LOGS.", "YOUR DATA,<br><em>YOUR COACH</em>"),
    (c["dash"] + .4, c["s10e"] + .3, L, "WEAR OS APP", "A GLANCE<br><em>AWAY</em>"),
    (c["same"] + .1, c["imp"] - .2, "top sm", "SAME DATA. SAME PROGRESS.", "<em>EVERYWHERE</em>"),
    (c["i1"], c["i2"] - .1, "top sm", "FOR THE BEGINNER", "GUIDED FROM <em>DAY ONE</em>"),
    (c["i2"], c["i3"] - .1, "top sm", "FOR THE BUSY PARENT", "THE <em>WHOLE PICTURE</em>"),
    (c["i3"], c["i5"] - .1, "top sm", "NO MORE GUESSING", "NO MORE <em>STARTING OVER</em>"),
    (c["i5"], c["fin"] - .3, "top sm", "SMALL, BETTER CHOICES", "<em>EVERY DAY</em>"),
    (c["fin"], total, "end", "TRAIN SMARTER. MOVE BETTER. LIVE LONGER.", "<b class='wm'>BodyQ<i></i></b>"),
]
# ---- sound on visible actions: file, time, volume
SFX = [("whoosh-cinematic", c["brand"] - 1.0, .22), ("pop", c["meet"] + .42, .5)]
for i, k in enumerate(["feat", "login", "sign", "an", "us", "ai", "pr", "save", "goal", "cont", "scan", "shut", "add", "tr", "start", "ins", "exp", "fab", "q1", "send1", "q2", "send2", "wwo2", "tap"]):
    SFX.append((("click", "click-soft")[i % 2], c[k] + (.3 if k == "login" else 0), .5))
SFX += [("click-soft", c["scan"] - .6, .4), ("whoosh", c["s02"] + .15, .35), ("whoosh-cinematic", c["lift"] - .2, .4), ("whoosh-short", c["s05"] - .1, .3), ("whoosh", c["tr"] + .1, .28), ("whoosh-short", c["s08"] - .2, .3), ("pop", c["lvl"] + .1, .5), ("whoosh", c["s09"] - .2, .28),
        ("whoosh-cinematic", c["w0"] + .1, .35), ("whoosh-short", c["tap"] + .1, .35), ("pop", c["land"], .55), ("sparkle", c["grn"], .28), ("riser", c["fin"] - 9.6, .16), ("impact-bass-1", c["fin"] + .05, .5), ("sparkle", c["fin"] + .35, .22)]

dur = {n: float(run("ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(film / f"assets/audio/{n}.mp3"))) for n in {s[0] for s in SFX}}
# music: loop on a bar line (100 bpm, 2.4 s bars), then fade
a, x, b0 = 103.2, 4.8, 40.8
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(film / "assets/audio/music_src.mp3"), "-filter_complex",
    f"[0]asplit[p][q];[p]atrim=0:{a + x}[m];[q]atrim={b0}:{b0 + total - a},asetpts=PTS-STARTPTS[n];[m][n]acrossfade=d={x}:c1=qsin:c2=qsin,afade=t=in:d=0.8,afade=t=out:st={total - 3.2}:d=3.1,alimiter=limit=0.89[o]", "-map", "[o]", "-b:a", "192k", str(film / "assets/audio/music.mp3")], check=True)

tag = lambda i, src, s, d, v, tr: f'<audio id="{i}" src="assets/{src}" data-start="{max(0, s):.3f}" data-duration="{d:.3f}" data-volume="{v}" data-track-index="{tr}"></audio>'
A = [tag("music", "audio/music.mp3", 0, total, .1, 20)] + [tag("vo-" + s["id"], "voice/" + s["file"], s["start"], s["dur"], 1, 21) for s in scenes]
A += [tag(f"sfx-{i:02d}", f"audio/{n}.mp3", s, min(dur[n], total - s), round(v * .65, 3), 22 + i % 4) for i, (n, s, v) in enumerate(sorted(SFX, key=lambda q: q[1]))]
H = [f'<div id="title-{i:02d}" class="clip title {p}" data-start="{s:.3f}" data-duration="{e - s:.3f}" data-track-index="{2 + i % 2}"><div class="in">{f"<p>{html.escape(k)}</p>" if k else ""}<h2>{"".join(f"<span class=ln><span>{x}</span></span>" for x in h.split("<br>"))}</h2></div></div>' for i, (s, e, p, k, h) in enumerate(TITLES)]
H.append(f'<div id="demo-label" class="clip demo" data-start="{c["sign"] + .4:.3f}" data-duration="{c["lift"] - c["sign"] - .8:.3f}" data-track-index="5"><span>Demo data</span></div>')
# ---- burned-in subtitles: short groups that break at a pause or a clause, with the time of every word
WEAK = set("a an the your our and or of to on in is for with at from by how which what it it's its so into when as this".split())
def groups(text):
    W = list(re.finditer(r"\S+", text)); n = len(W); best = [(0, 0)] + [(1e9, 0)] * n
    for j in range(1, n + 1):
        for i in range(max(0, j - 9), j):
            ln = W[j - 1].end() - W[i].start()
            if ln > 50: continue
            last = W[j - 1].group(); inner = [w.group()[-1] for w in W[i:j - 1]]
            cost = ((ln - 36) / 8) ** 2 + (0 if last[-1] in ".?!" else 2 if last[-1] in ",:" else 7) + (16 if last.lower() in WEAK or last.lower() == "can" else 0)
            cost += 25 if n > j - i > 1 and W[i].group()[-1] in ".,:?!" and i and W[i - 1].group()[-1] not in ".,:?!" else 0  # "sign | up, then"
            whole = (i == 0 or W[i - 1].group()[-1] in ".?!") and last[-1] in ".?!" and ln <= 36  # only whole short sentences may share a line
            cost += sum((3 if whole else 60) for q in inner if q in ".?!") + sum(1.5 for q in inner if q == ":")
            if best[i][0] + cost < best[j][0]: best[j] = (best[i][0] + cost, i)
    out, j = [], n
    while j: i = best[j][1]; out.append(W[i:j]); j = i
    return out[::-1]
CAP = []
for s in scenes:
    pos = lambda i: s["start"] + (s["chars"][i] if "chars" in s and i < len(s["chars"]) else s["dur"] * i / len(s["text"]))
    CAP += [[(w.group(), pos(w.start()), pos(w.end() - 1)) for w in g] for g in groups(s["text"])]
C = []
for i, g in enumerate(CAP):
    a = g[0][1] - .14; nxt = CAP[i + 1][0][1] - .14 if i + 1 < len(CAP) else total - .5
    b = nxt if nxt - g[-1][2] < .85 else g[-1][2] + .5  # short pause: stay up until the next group; long pause: leave
    ws = " ".join(f'<span class="w"><span data-t="{x:.3f}" data-e="{y:.3f}">{html.escape(w, quote=False)}</span></span>' for w, x, y in g)
    C.append(f'<div id="cap-{i:02d}" class="clip cap" data-start="{a:.3f}" data-duration="{b - a:.3f}" data-track-index="8"><div class="row">{ws}</div></div>')
page = (here / "index.template.html").read_text("utf8").replace("{{TOTAL}}", str(total)).replace("{{TITLES}}", "\n      ".join(H)).replace("{{CAPTIONS}}", "\n      ".join(C)).replace("{{AUDIO}}", "\n      ".join(A))
(film / "index.html").write_text(page, "utf8")

# ---- captions, one per sentence
ts = lambda v: f"{int(v // 3600):02d}:{int(v // 60 % 60):02d}:{int(v % 60):02d},{int(v % 1 * 1000):03d}"
srt, n = [], 0
for s in scenes:
    for m in re.finditer(r"[^.?!]+[.?!]+", s["text"]):
        pos = lambda i: s["start"] + (s["chars"][min(i, len(s["chars"]) - 1)] if "chars" in s else s["dur"] * i / len(s["text"]))
        n += 1; st = m.start() + len(m.group()) - len(m.group().lstrip())
        srt.append(f"{n}\n{ts(pos(st))} --> {ts(pos(m.end()) if m.end() < len(s['text']) else s['start'] + s['dur'])}\n{m.group().strip()}\n")
(here / "bodyq-demo.en.srt").write_text("\n".join(srt), "utf8")
json.dump(c, open(here / "film" / ".cues.json", "w"))
print("total", total)
