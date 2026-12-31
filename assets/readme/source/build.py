"""Draw the README diagrams: python assets/readme/source/build.py  (needs fonttools and brotli)
Text becomes outlines, because GitHub does not load fonts inside SVG images. Icons: simple-icons (CC0)."""
import html, re
from functools import lru_cache
from pathlib import Path
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).parent; OUT = HERE.parent
FONTS = HERE.parents[2] / "marketing/demo-video/film/assets/fonts"
BG, CARD, LINE, LIME, VIO, LILAC, WHITE, MUTE, RED, GREEN = "#0F0B1E", "#1A1433", "#3A2D6B", "#C8F135", "#7C5CFC", "#CFC4FF", "#FFFFFF", "#B9B0D8", "#FF5570", "#3DF08E"

@lru_cache
def font(name, wght):
    f = TTFont(FONTS / f"{name}.woff2"); axes = {a.axisTag: a.defaultValue for a in f["fvar"].axes}; axes["wght"] = wght
    f = instancer.instantiateVariableFont(f, axes); return f, f.getBestCmap(), f.getGlyphSet(), f["head"].unitsPerEm
FACES = {"b": ("Inter", 500), "h": ("Inter", 700), "s": ("Syne", 800)}

class Art:
    def __init__(s, w, h, title, desc, top=0): s.w, s.h, s.title, s.desc, s.top, s.body, s.defs = w, h, title, desc, top, [], {}
    def add(s, x): s.body.append(x)
    def width(s, t, size, face="b", sp=0):
        f, cm, gs, up = font(*FACES[face]); return sum(gs[cm[ord(c)]].width for c in t) * size / up + sp * len(t)
    def text(s, x, y, t, size=20, fill=WHITE, face="b", anchor="l", sp=0, cls=""):
        f, cm, gs, up = font(*FACES[face]); k = size / up; w = s.width(t, size, face, sp)
        x -= {"l": 0, "m": w / 2, "r": w}[anchor]; at = 0; g = []
        for c in t:
            n = cm[ord(c)]; key = f"{face}{ord(c):x}"
            if key not in s.defs:
                p = SVGPathPen(gs, lambda v: str(round(v))); gs[n].draw(p); s.defs[key] = p.getCommands()
            if s.defs[key]: g.append(f'<use href="#{key}" x="{at:.0f}"/>')
            at += gs[n].width + sp / k
        s.add(f'<g fill="{fill}" transform="translate({x:.1f} {y:.1f}) scale({k:.5f} {-k:.5f})"{f" class={chr(34)}{cls}{chr(34)}" if cls else ""}>{"".join(g)}</g>')
    def para(s, x, y, t, width, size=19, fill=MUTE, face="b", lead=1.42):
        line = ""
        for w in t.split():
            if line and s.width(line + " " + w, size, face) > width: s.text(x, y, line, size, fill, face); y += size * lead; line = w
            else: line = (line + " " + w).strip()
        s.text(x, y, line, size, fill, face); return y + size * lead
    def box(s, x, y, w, h, r=18, fill=CARD, stroke=LINE, sw=1.5, extra=""): s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>')
    def flow(s, d, col=LIME, back=False):  # a quiet line with bright dots travelling along it
        s.add(f'<path d="{d}" fill="none" stroke="{col}" stroke-opacity=".32" stroke-width="2.5"/><path d="{d}" fill="none" stroke="{col}" stroke-width="7" stroke-linecap="round" stroke-dasharray=".1 34" class="go"/>')
    def tip(s, x, y, d, col=LIME):
        a = {"d": 0, "l": 90, "u": 180, "r": -90}[d]; s.add(f'<path d="M-9 -12 L0 0 L9 -12" fill="none" stroke="{col}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" transform="translate({x} {y}) rotate({a})"/>')
    def icon(s, name, x, y, size, fill=LILAC): d = re.search(r' d="([^"]+)"', (HERE / f"icons/{name}.svg").read_text("utf8"))[1]; s.add(f'<path d="{d}" fill="{fill}" transform="translate({x} {y}) scale({size / 24})"/>')
    def save(s, name):
        R = 28 if s.w > 600 else 18
        defs = "".join(f'<path id="{k}" d="{v}"/>' for k, v in s.defs.items() if v)
        (OUT / name).write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {s.top} {s.w} {s.h - s.top}" width="{s.w}" height="{s.h - s.top}" role="img" aria-labelledby="t d"><title id="t">{html.escape(s.title)}</title><desc id="d">{html.escape(s.desc)}</desc>
<style>.go{{animation:go 1.5s linear infinite}}@keyframes go{{to{{stroke-dashoffset:-34.1}}}}.arm{{animation:arm 4s ease-in-out infinite}}@keyframes arm{{0%,12%{{transform:rotate(0)}}45%,60%{{transform:rotate(142deg)}}100%{{transform:rotate(0)}}}}@media (prefers-reduced-motion:reduce){{.go,.arm{{animation:none}}}}</style>
<defs><radialGradient id="glow" cx=".5" cy="0" r=".9"><stop offset="0" stop-color="#4B2FB8" stop-opacity=".55"/><stop offset="1" stop-color="{BG}" stop-opacity="0"/></radialGradient>{defs}</defs>
<rect y="{s.top}" width="{s.w}" height="{s.h - s.top}" rx="{R}" fill="{BG}"/><rect y="{s.top}" width="{s.w}" height="{s.h - s.top}" rx="{R}" fill="url(#glow)"/>{"".join(s.body)}</svg>''', "utf8")
        print(name, (OUT / name).stat().st_size // 1024, "KB")

def stroke_icon(a, d, x, y, col=LIME, k=1): a.add(f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{2.6 / k}" stroke-linecap="round" stroke-linejoin="round" transform="translate({x} {y}) scale({k})"/>')
PHONE = "M10 2h14a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4zM14 29h6"
LAPTOP = "M7 6h20a2 2 0 0 1 2 2v16H5V8a2 2 0 0 1 2-2zM1 29h32"
WATCH = "M17 8a10 10 0 1 0 .1 0M12 8l1-6h8l1 6M12 28l1 6h8l1-6M17 13v5l3 2"

# ------------------------------------------------------------------ architecture
a = Art(1200, 890, "BodyQ system architecture", "The mobile app, website with admin dashboard, and watch app all read and write one Supabase backend. Its Edge Functions call Groq. The phone also calls Gemini, Open Food Facts and Free Exercise DB directly.")
a.top = 112
for i, (ic, t, st, b) in enumerate([(PHONE, "Mobile app", "React Native · Expo", "Tracking, training and Alexi. Posture tracking runs on the phone itself."), (LAPTOP, "Website and dashboard", "Next.js · TypeScript", "Public site, plus 15 admin pages open only to admin roles."), (WATCH, "Watch app", "Kotlin · Wear OS", "Calories, macros, workouts and streak. Log water with one tap.")]):
    x = 48 + i * 376; a.box(x, 150, 352, 190); stroke_icon(a, ic, x + 24, 172); a.text(x + 74, 188, t, 23, WHITE, "h"); a.text(x + 74, 213, st, 17, LIME, "h"); a.para(x + 24, 252, b, 306)
    if i == 0: a.flow(f"M{x + 176} 340V424")
    else: a.flow(f"M{x + 176} 340V424")
    a.tip(x + 176, 424, "d")
a.box(48, 430, 1104, 224, 24, "#17112E", VIO, 2); a.icon("supabase", 74, 452, 28, LIME); a.text(114, 475, "Supabase", 25, WHITE, "h")
for i, (t, b) in enumerate([("Auth", "Email sign-in and signed sessions (JWT)"), ("PostgreSQL 17", "Row-level security, SQL functions and event triggers"), ("Realtime and Storage", "Live messages, live dashboard, media uploads"), ("Edge Functions", "Four AI functions on Deno 2. The Groq key stays here")]):
    x = 74 + i * 266; a.box(x, 500, 254, 130, 14, "#221A45"); a.text(x + 18, 534, t, 20, WHITE, "h"); a.para(x + 18, 564, b, 222, 17.5)
for i, (ic, t, b) in enumerate([("googlegemini", "Google Gemini", "Food photo to nutrition"), (None, "Open Food Facts", "Barcode and food lookup"), (None, "Free Exercise DB", "873 exercises"), ("meta", "Groq", "Runs GPT-OSS, plus Whisper for speech")]):
    x = 74 + i * 266; a.box(x, 752, 254, 106, 14)
    a.text(x + 18, 785, t, 20, WHITE, "h"); a.para(x + 18, 813, b, 222, 17.5)
a.flow("M48 245H36Q24 245 24 257V690Q24 702 36 702H721Q733 702 733 714V744", VIO)
for x in (201, 467): a.flow(f"M{x} 702V744", VIO); a.tip(x, 746, "d", VIO)
a.tip(733, 746, "d", VIO); a.text(48, 692, "The phone calls these directly", 17, LILAC, "b"); a.flow("M999 654V744"); a.tip(999, 746, "d")
a.save("architecture.svg")

# ------------------------------------------------------------------ AI data flow
a = Art(1200, 800, "What happens when you ask Alexi a question", "The request is checked, classified, enriched with only the data it needs plus memory and recent events, sent to GPT-OSS 120B, and split into a reply, new memories and whitelisted database actions.")
a.top = 112
a.add(f'<path d="M66 170h196a18 18 0 0 1 18 18v110a18 18 0 0 1-18 18H96l-26 24v-24h-4a18 18 0 0 1-18-18V188a18 18 0 0 1 18-18z" fill="{VIO}"/>'); a.para(66, 218, "“What should I train today? And log 250 ml of water.”", 200, 20, WHITE, "h", 1.4)
def step(x, y, w, h, n, t, b):
    a.box(x, y, w, h); a.add(f'<circle cx="{x + 34}" cy="{y + 36}" r="16" fill="{LIME}"/>'); a.text(x + 34, y + 42.5, str(n), 18, BG, "h", "m"); a.text(x + 60, y + 43, t, 22, WHITE, "h"); a.para(x + 20, y + 82, b, w - 36)
step(318, 170, 212, 176, 1, "Check", "Signed in, and under 15 requests a minute")
step(568, 170, 212, 176, 2, "Understand", "Pick the data this question needs")
a.box(818, 170, 334, 284, 18, CARD, LIME, 2); a.add(f'<circle cx="852" cy="206" r="16" fill="{LIME}"/>'); a.text(852, 212.5, "3", 18, BG, "h", "m"); a.text(878, 213, "Gather, all at once", 22, WHITE, "h")
cx, cy = 838, 240
for t, on in [("Activity", 0), ("Nutrition", 0), ("Workouts", 0), ("Body metrics", 0), ("Past advice", 0), ("Memory", 1), ("Recent events", 1)]:
    w = a.width(t, 17.5, "h") + 28
    if cx + w > 1138: cx = 838; cy += 46
    a.box(round(cx, 1), cy, round(w, 1), 36, 18, "#2A2058" if not on else "#2E3A14", VIO if not on else LIME, 1.5); a.text(cx + 14, cy + 24.5, t, 17.5, WHITE, "h"); cx += w + 9
a.text(838, 440, "Green: always included", 16.5, MUTE)
a.flow("M280 243H308"); a.tip(311, 243, "r"); a.flow("M530 258H558"); a.tip(561, 258, "r"); a.flow("M780 258H808"); a.tip(811, 258, "r")
step(818, 494, 334, 176, 4, "Build the prompt", "Injuries, allergies and other hard limits come first, then the data in plain sentences")
step(568, 494, 212, 176, 5, "Generate", "GPT-OSS 120B, running on Groq")
a.flow("M985 454V484"); a.tip(985, 487, "d"); a.flow("M818 582H790"); a.tip(787, 582, "l"); a.flow("M568 582H540"); a.tip(537, 582, "l")
a.box(48, 420, 482, 276, 18, CARD, LIME, 2); a.add(f'<circle cx="82" cy="456" r="16" fill="{LIME}"/>'); a.text(82, 462.5, "6", 18, BG, "h", "m"); a.text(108, 463, "Split the answer in three", 22, WHITE, "h")
for i, (t, b, c) in enumerate([("Reply", "Back to you, as text or speech", WHITE), ("Actions", "Only six set commands can run", LIME), ("Memories", "Lasting facts, saved for next time", LILAC)]):
    y = 484 + i * 66; a.box(66, y, 446, 56, 12, "#221A45"); a.text(84, y + 35, t, 19, c, "h"); a.text(188, y + 35, b, 17.5, MUTE)
a.flow("M176 420V350", WHITE); a.tip(176, 346, "u", WHITE)
a.flow("M289 696V738Q289 750 301 750H1164Q1176 750 1176 738V313Q1176 301 1164 301H1162", LILAC); a.tip(1156, 301, "l", LILAC); a.text(720, 780, "Alexi remembers this in your next conversation", 17.5, LILAC, "b", "m")
a.save("ai-flow.svg")

# ------------------------------------------------------------------ posture
a = Art(1200, 580, "How the posture coach works", "The camera feeds MediaPipe Pose, which finds 33 body landmarks. Joint angles are smoothed, compared with the allowed range for the exercise, and returned as coloured joints, a cue, a rep count and a form score.")
a.top = 112
a.box(48, 150, 330, 382, 24, "#17112E", VIO, 2)
J = lambda x, y, r=7, c=GREEN: a.add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>'); B = lambda *p: a.add(f'<path d="M{" L".join(f"{x} {y}" for x, y in p)}" fill="none" stroke="{GREEN}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".75"/>')
a.add(f'<circle cx="213" cy="204" r="25" fill="{VIO}" fill-opacity=".45"/>')
B((169, 256), (257, 256), (242, 370), (184, 370), (169, 256)); B((184, 370), (180, 438), (178, 502)); B((242, 370), (246, 438), (248, 502)); B((169, 256), (156, 326)); B((257, 256), (270, 326))
for p in [(169, 256), (257, 256), (242, 370), (184, 370), (180, 438), (246, 438), (178, 502), (248, 502)]: J(*p)
for p in [(203, 200, 3.5), (223, 200, 3.5), (213, 209, 3), (206, 217, 2.5), (220, 217, 2.5)]: J(*p)
for x, sgn in ((156, 1), (270, -1)):
    a.add(f'<g transform="translate({x} 326) scale({sgn} 1)"><g class="arm" style="transform-origin:0 0;transform-box:view-box"><path d="M0 0L-12 62" stroke="{LIME}" stroke-width="5" stroke-linecap="round"/><path d="M-34 66H12M-34 56V76M12 56V76" stroke="{LILAC}" stroke-width="7" stroke-linecap="round"/><circle cx="-12" cy="62" r="7" fill="{LIME}"/></g><circle r="9" fill="{LIME}"/></g>')
a.text(64, 182, "Biceps curl", 17.5, WHITE, "h"); a.text(64, 206, "30° to 170°", 16.5, LILAC, "h")
S = [("Camera", "The phone’s camera watches one exercise at a time"), ("33 landmarks", "MediaPipe Pose finds the joints in each frame"), ("Joint angles", "Smoothed, so a shaky frame does not count"), ("Form rules", "Each exercise has its own ranges and cues"), ("Feedback", "Red or green joints, a cue, reps and a form score"), ("After the set", "Updates calories, muscle fatigue, XP and badges")]
for i, (t, b) in enumerate(S):
    r, c = divmod(i, 3); c = c if r == 0 else 2 - c; x, y = 418 + c * 253, 150 + r * 206; a.box(x, y, 228, 176); a.add(f'<circle cx="{x + 34}" cy="{y + 36}" r="16" fill="{LIME}"/>'); a.text(x + 34, y + 42.5, str(i + 1), 18, BG, "h", "m"); a.text(x + 60, y + 43, t, 20, WHITE, "h"); a.para(x + 20, y + 80, b, 194, 18.5)
a.flow("M378 238H409"); a.tip(412, 238, "r")
for x in (646, 899): a.flow(f"M{x} 238H{x + 17}"); a.tip(x + 20, 238, "r")
a.flow("M1038 326V348"); a.tip(1038, 351, "d")
for x in (924, 671): a.flow(f"M{x} 444H{x - 17}"); a.tip(x - 20, 444, "l")
a.save("posture.svg")

# ------------------------------------------------------------------ stack
STACK_DESC = "Mobile: React Native, Expo, JavaScript, TypeScript, MediaPipe, Jest. Web: Next.js, React, TypeScript, Tailwind CSS, Framer Motion, GSAP. Watch: Kotlin, Jetpack Compose, Wear OS. Backend: Supabase, PostgreSQL, Deno, TypeScript. AI: Groq, GPT-OSS, Whisper, Gemini, MediaPipe."
STACK = [
    ("Mobile", "Phone app", [("react", "React Native"), ("expo", "Expo 54"), ("javascript", "JavaScript"), ("typescript", "TypeScript"), ("mediapipe", "MediaPipe"), ("jest", "Jest")]),
    ("Web", "Site and dashboard", [("nextdotjs", "Next.js 14"), ("react", "React 18"), ("typescript", "TypeScript"), ("tailwindcss", "Tailwind CSS"), ("framer", "Framer Motion"), ("greensock", "GSAP")]),
    ("Watch", "Wear OS app", [("kotlin", "Kotlin"), ("jetpackcompose", "Compose"), ("wearos", "Wear OS")]),
    ("Backend", "Data and logic", [("supabase", "Supabase"), ("postgresql", "PostgreSQL 17"), ("deno", "Deno 2"), ("typescript", "TypeScript")]),
    ("AI", "Language, speech, vision", [(None, "Groq"), ("openai", "GPT-OSS"), ("openai", "Whisper"), ("googlegemini", "Gemini"), ("mediapipe", "MediaPipe")])]
a = Art(1200, 756, "BodyQ tech stack", STACK_DESC)
a.top = 112
for i, (t, sub, items) in enumerate(STACK):
    y = 150 + i * 116; a.text(48, y + 46, t, 25, WHITE, "h"); a.text(48, y + 73, sub, 17, MUTE)
    for j, (ic, n) in enumerate(items):
        x = 268 + j * 149; a.box(x, y, 139, 98, 16)
        if ic: a.icon(ic, x + 51.5, y + 16, 36, LIME if j == 0 else LILAC)
        else: a.text(x + 69.5, y + 44, "groq", 30, LIME, "s", "m")
        a.text(x + 69.5, y + 80, n, 16.5, WHITE, "h", "m")
a.save("tech-stack.svg")

# ------------------------------------------------------------------ skills
a = Art(1200, 700, "Skills practised while building BodyQ", "Applied AI, retrieval over live data, computer vision, database design, security, multi-platform engineering, reliability, and design with teamwork.")
a.top = 112
K = [("AI that takes action", "The model asks, the server decides. Only six commands are allowed.", "M4 18h9l4-13 6 24 4-11h5"),
     ("Grounding AI in data", "Alexi answers from your real logs, fetched with SQL for each question.", "M4 8c0-7 26-7 26 0v18c0 7-26 7-26 0zM4 8c0 7 26 7 26 0M4 17c0 7 26 7 26 0"),
     ("Computer vision", "Turning 33 noisy body points into steady angles, reps and cues.", "M2 10V4h6M26 4h6v6M32 24v6h-6M8 30H2v-6M17 11a3 3 0 1 0 .1 0M17 17v6M11 20h12"),
     ("Database design", "Triggers spot key moments, and single SQL calls keep totals correct.", "M4 5h26v24H4zM4 13h26M13 13v16"),
     ("Security", "Row-level rules limit who can read what. AI keys stay on the server where possible.", "M17 3l12 5v9c0 8-5 12-12 15C10 29 5 25 5 17V8zM12 17l4 4 7-8"),
     ("One backend, three apps", "JavaScript, TypeScript and Kotlin clients share the same data.", "M17 4v9M17 13L6 23M17 13l11 10M17 4a.1.1 0 1 0 .1 0M3 23h7v7H3zM24 23h7v7h-7z"),
     ("Planning for failure", "Timeouts, fallback replies and a local food list for when a service is down.", "M17 4l14 25H3zM17 13v7M17 25v.1"),
     ("Design and teamwork", "One visual identity across every screen, merged from many branches.", "M8 4v26M8 12c0 8 18 2 18 12M8 4a.1.1 0 1 0 .1 0M26 24a4 4 0 1 0 .1 0")]
for i, (t, b, ic) in enumerate(K):
    r, c = divmod(i, 4); x, y = 48 + c * 279, 150 + r * 258; a.box(x, y, 267, 240); a.add(f'<rect x="{x + 20}" y="{y + 20}" width="50" height="50" rx="14" fill="#2A2058"/>'); stroke_icon(a, ic, x + 31.5, y + 31.5, LIME, .8)
    a.text(x + 20, y + 104, t, 20 if a.width(t, 20.5, "h") < 230 else 18.5, WHITE, "h"); a.para(x + 20, y + 134, b, 232, 18)
a.save("skills.svg")

# ------------------------------------------------------------------ data model
a = Art(1200, 640, "BodyQ data model", "Three groups of tables, about you, your day and your training, feed Alexi through database triggers. Separate groups hold motivation and community data.")
a.top = 112
def group(x, y, t, b, tables, hot=False):
    a.box(x, y, 352, 196, 18, CARD, LIME if hot else LINE, 2 if hot else 1.5); a.text(x + 22, y + 38, t, 22, WHITE, "h"); a.text(x + 22, y + 65, b, 17.5, MUTE); cx, cy = x + 22, y + 86
    for n in tables:
        w = a.width(n, 16.5, "h") + 24
        if cx + w > x + 336: cx = x + 22; cy += 44
        trig = n in ("body_metrics", "daily_activity", "workout_sessions"); a.box(round(cx, 1), cy, round(w, 1), 34, 10, "#2E3A14" if trig else "#2A2058", LIME if trig else VIO, 1.3); a.text(cx + 12, cy + 23, n, 16.5, WHITE, "h"); cx += w + 8
group(48, 150, "You", "Goals, body and targets", ["profiles", "body_metrics", "calorie_targets"])
group(424, 150, "Your day", "Steps, water, sleep and food", ["daily_activity", "food_logs", "foods"])
group(800, 150, "Your training", "Sessions, plans and recovery", ["workout_sessions", "muscle_fatigue", "training_plans"])
group(48, 408, "Motivation", "Levels and badges", ["achievements", "xp_log"])
group(424, 408, "Alexi", "What Alexi remembers and notices", ["user_memory", "yara_events", "ai_insights"], True)
group(800, 408, "Community", "Posts and conversations", ["posts", "post_comments", "post_likes", "post_tags"])
a.flow("M224 346V363Q224 375 236 375H588"); a.flow("M976 346V363Q976 375 964 375H612"); a.flow("M600 346V398"); a.tip(600, 401, "d")
a.text(612, 366, "Changes to green tables can alert Alexi", 17, LILAC)
a.save("data-model.svg")

# ------------------------------------------------------------------ Alexi speaks up first
SPEAK = [("Two short nights", "You log under 6 hours of sleep, twice in a row"), ("A trigger notices", "The database spots the pattern as it saves your sleep"), ("A note is queued", "It waits in yara_events until you next chat"), ("Alexi brings it up", "You ask about training. Alexi suggests a lighter day, and says why")]
SPEAK_DESC = "Four steps: you log two short nights, a database trigger notices, a note is queued, and Alexi brings it up in your next chat."
a = Art(1200, 248, "How Alexi speaks up first", SPEAK_DESC)
for i, (t, b) in enumerate(SPEAK):
    x = 48 + i * 283; hot = i == 3; a.box(x, 40, 255, 168, 18, CARD, LIME if hot else LINE, 2 if hot else 1.5); a.add(f'<circle cx="{x + 34}" cy="76" r="16" fill="{LIME}"/>'); a.text(x + 34, 82.5, str(i + 1), 18, BG, "h", "m"); a.text(x + 58, 83, t, 18.5, WHITE, "h"); a.para(x + 20, 120, b, 220, 18.5)
    if hot: continue
    a.flow(f"M{x + 255} 124H{x + 274}"); a.tip(x + 278, 124, "r")
a.save("speaks-first.svg")

# ================================================================== phone versions: one column, larger text
P, TX = 420, 16
def lines(a, t, width, size=TX): 
    n, line = 1, ""
    for w in t.split():
        if line and a.width(line + " " + w, size) > width: n += 1; line = w
        else: line = (line + " " + w).strip()
    return n
def steps(a, y, items, hot=()):  # numbered cards joined by arrows
    for i, (t, b) in enumerate(items):
        h = 56 + lines(a, b, 346) * 23; a.box(18, y, 384, h, 14, CARD, LIME if i in hot else LINE); a.add(f'<circle cx="44" cy="{y + 27}" r="14" fill="{LIME}"/>'); a.text(44, y + 32.5, str(i + 1), 15.5, BG, "h", "m"); a.text(68, y + 33, t, 18, WHITE, "h"); a.para(34, y + 62, b, 346, TX)
        y += h
        if i < len(items) - 1: a.flow(f"M210 {y}V{y + 20}"); a.tip(210, y + 23, "d"); y += 28
    return y
def cards(a, y, items):
    for t, sub, b in items:
        n = lines(a, b, 346); h = 50 + (22 if sub else 0) + n * 23; a.box(18, y, 384, h, 14); a.text(34, y + 31, t, 18, WHITE, "h")
        if sub: a.text(34, y + 53, sub, 15, LIME, "h")
        a.para(34, y + (77 if sub else 57), b, 346, TX); y += h + 10
    return y
def chips(a, x, y, names, right, hot=()):
    cx = x
    for n in names:
        w = a.width(n, 15, "h") + 20
        if cx + w > right: cx = x; y += 40
        a.box(round(cx, 1), y, round(w, 1), 32, 10, "#2E3A14" if n in hot else "#2A2058", LIME if n in hot else VIO, 1.3); a.text(cx + 10, y + 21.5, n, 15, WHITE, "h"); cx += w + 7
    return y + 32
def fin(a, y, name): a.h = round(y); a.save(name)

a = Art(P, 0, "BodyQ system architecture", "Three apps connect to one Supabase backend. Edge Functions call Groq. The phone also calls Gemini, Open Food Facts and Free Exercise DB directly.")
y = cards(a, 18, [("Mobile app", "React Native · Expo", "Tracking, training, Alexi and live posture coaching"), ("Website and dashboard", "Next.js · TypeScript", "Public site, plus 15 admin pages"), ("Watch app", "Kotlin · Wear OS", "Calories, macros, workouts and streak")])
a.flow(f"M210 {y - 10}V{y + 14}"); a.tip(210, y + 17, "d"); y += 22; top = y; mark = len(a.body); y += 44
a.icon("supabase", 34, top + 13, 22, LIME); a.text(64, top + 31, "Supabase", 19, WHITE, "h")
for t, b in [("Auth", "Email sign-in, signed sessions"), ("PostgreSQL 17", "Row rules, functions and triggers"), ("Realtime, Storage", "Live chat, dashboard and media"), ("Edge Functions", "Four AI functions, Groq key kept here")]:
    a.box(30, y, 360, 62, 10, "#221A45"); a.text(44, y + 25, t, 16.5, WHITE, "h"); a.text(44, y + 48, b, 15.5, MUTE); y += 70
a.body.insert(mark, f'<rect x="18" y="{top}" width="384" height="{y - top + 4}" rx="16" fill="#17112E" stroke="{VIO}" stroke-width="2"/>'); y += 4
a.flow(f"M210 {y}V{y + 22}"); a.tip(210, y + 25, "d"); y += 32
y = cards(a, y, [("Groq", "Called by the Edge Functions", "Runs GPT-OSS, plus Whisper for speech")])
a.box(18, y, 384, 122, 14); a.text(34, y + 31, "Food and exercise data", 18, WHITE, "h"); a.text(34, y + 53, "Called directly by the phone", 15, LIME, "h"); a.para(34, y + 77, "Google Gemini, Open Food Facts and Free Exercise DB", 346, TX); fin(a, y + 140, "architecture-m.svg")

a = Art(P, 0, "What happens when you ask Alexi a question", "Six steps: check, understand, gather, build the prompt, generate, then split the answer into a reply, actions and memories.")
y = steps(a, 18, [("Check", "Signed in, and under 15 requests a minute"), ("Understand", "Pick the data this question needs"), ("Gather, all at once", "Activity, nutrition, workouts, body metrics and past advice as needed. Memory and recent events always"), ("Build the prompt", "Injuries, allergies and other hard limits first, then the data in plain sentences"), ("Generate", "GPT-OSS 120B, running on Groq"), ("Split the answer in three", "A reply for you, any of six set actions to run, and lasting facts to remember next time")], hot=(2, 5)); fin(a, y + 18, "ai-flow-m.svg")

a = Art(P, 0, "How Alexi speaks up first", SPEAK_DESC); fin(a, steps(a, 18, SPEAK, hot=(3,)) + 18, "speaks-first-m.svg")

a = Art(P, 0, "How the posture coach works", "Six steps from the camera to feedback and updated progress."); fin(a, steps(a, 18, S, hot=(4,)) + 18, "posture-m.svg")

a = Art(P, 0, "BodyQ data model", "Tables grouped by you, your day, your training, Alexi, motivation and community.")
y = 18; TRIG = ("body_metrics", "daily_activity", "workout_sessions")
for t, b, names in [("You", "Goals, body and targets", ["profiles", "body_metrics", "calorie_targets"]), ("Your day", "Steps, water, sleep and food", ["daily_activity", "food_logs", "foods"]), ("Your training", "Sessions, plans and recovery", ["workout_sessions", "muscle_fatigue", "training_plans"]), ("Alexi", "What Alexi remembers and notices", ["user_memory", "yara_events", "ai_insights"]), ("Motivation", "Levels and badges", ["achievements", "xp_log"]), ("Community", "Posts and conversations", ["posts", "post_comments", "post_likes", "post_tags"])]:
    m = len(a.body); a.text(34, y + 30, t, 18, WHITE, "h"); a.text(34, y + 53, b, 15.5, MUTE); e = chips(a, 34, y + 66, names, 392, TRIG); a.body.insert(m, f'<rect x="18" y="{y}" width="384" height="{e - y + 14}" rx="14" fill="{CARD}" stroke="{LIME if t == "Alexi" else LINE}" stroke-width="1.5"/>'); y = e + 14
    if t == "Your training": a.flow(f"M210 {y}V{y + 42}"); a.tip(210, y + 45, "d"); a.text(222, y + 27, "Green can alert Alexi", 15, LILAC); y += 50
    else: y += 10
fin(a, y + 8, "data-model-m.svg")

a = Art(P, 0, "BodyQ tech stack", STACK_DESC); y = 18
for t, sub, items in STACK:
    a.text(20, y + 22, t, 19, WHITE, "h"); a.text(400, y + 22, sub, 15, MUTE, "b", "r"); y += 36
    for j, (ic, n) in enumerate(items):
        x, yy = 18 + j % 3 * 131, y + j // 3 * 92; a.box(x, yy, 122, 84, 13)
        if ic: a.icon(ic, x + 46, yy + 14, 30, LIME if j == 0 else LILAC)
        else: a.text(x + 61, yy + 38, "groq", 24, LIME, "s", "m")
        a.text(x + 61, yy + 68, n, 14.3, WHITE, "h", "m")
    y += -(-len(items) // 3) * 92 + 14
fin(a, y + 2, "tech-stack-m.svg")

a = Art(P, 0, "Skills practised while building BodyQ", "Eight skills, each with a short explanation."); y = 18
for t, b, ic in K:
    h = max(74, 46 + lines(a, b, 306) * 23); a.box(18, y, 384, h, 14); stroke_icon(a, ic, 32, y + 16, LIME, .78); a.text(76, y + 31, t, 17.5, WHITE, "h"); a.para(76, y + 56, b, 312, TX); y += h + 10
fin(a, y + 8, "skills-m.svg")
