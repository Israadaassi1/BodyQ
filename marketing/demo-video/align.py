"""Find when each word is spoken, so clicks and titles land on it. Writes words.json (only for changed audio).
Needs: pip install faster-whisper"""
import difflib, json, re, subprocess
from pathlib import Path
import numpy as np
from faster_whisper import WhisperModel

here = Path(__file__).parent; voice = here / "film/assets/voice"; out = here / "words.json"
done = json.loads(out.read_text("utf8")) if out.exists() else {}
model = None
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())
for l in json.loads((here / "script.json").read_text("utf8")):
    f = next(voice / f"{l['id']}{e}" for e in (".mp3", ".wav") if (voice / f"{l['id']}{e}").exists())
    size = f.stat().st_size
    if (d := done.get(l["id"])) and (d["file"], d["size"], d["text"]) == (f.name, size, l["text"]):
        continue
    model = model or WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=8)
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], check=True, capture_output=True).stdout
    audio = np.frombuffer(pcm, np.float32)
    segs, info = model.transcribe(audio, word_timestamps=True, hotwords="BodyQ Alexi", condition_on_previous_text=False)
    heard = [(norm(w.word), w.start, w.end) for s in segs for w in s.words]
    said = [(norm(m.group()), m.start(), m.end()) for m in re.finditer(r"[^\s]+", l["text"])]
    pts = [(0, heard[0][1])]
    hits = 0
    for b in difflib.SequenceMatcher(None, [w[0] for w in said], [w[0] for w in heard], autojunk=False).get_matching_blocks():
        for k in range(b.size):
            hits += 1
            for p in ((said[b.a + k][1], heard[b.b + k][1]), (said[b.a + k][2], heard[b.b + k][2])):
                if p[0] > pts[-1][0] and p[1] >= pts[-1][1]: pts.append(p)
    pts.append((len(l["text"]) + 1, max(info.duration, pts[-1][1])))
    chars, j = [], 0
    for i in range(len(l["text"])):
        while pts[j + 1][0] < i: j += 1
        (a, ta), (b, tb) = pts[j], pts[j + 1]
        chars.append(round(ta + (tb - ta) * (i - a) / (b - a), 3))
    if hits < 0.8 * len(said):
        print("WARNING", l["id"], f"only {hits}/{len(said)} words recognised: using even spacing"); done.pop(l["id"], None); continue
    done[l["id"]] = {"file": f.name, "size": size, "text": l["text"], "chars": chars}
    print(l["id"], f"{hits}/{len(said)} words matched")
out.write_text(json.dumps(done, ensure_ascii=False), "utf8")
