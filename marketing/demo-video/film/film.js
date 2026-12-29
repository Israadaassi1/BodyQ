// BodyQ demo film: one continuous 3D take. Every frame is a pure function of time t.
// Cue times come from timing.js (built from the narration's real audio lengths), so a new voice re-times the film.
import * as THREE from "./lib/three.module.min.js";
import { makeCues } from "./cues.js";

const T = window.TIMING, V3 = THREE.Vector3;
const { S, at, end, c } = makeCues(T);
/* ---------- maths ---------- */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const E = {
  lin: (x) => x, io: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x) => 1 - Math.pow(1 - x, 4), in: (x) => x * x * x, soft: (x) => x * x * (3 - 2 * x),
  back: (x) => 1 + 2.3 * Math.pow(x - 1, 3) + 1.3 * Math.pow(x - 1, 2), hold: (x) => (x < 1 ? 0 : 1),
};
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k);
/** keys: [time, value, ease-into-this-key, optional move duration (defaults to the whole gap)] */
const track = (keys, t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v, e = "io", d] = keys[i];
    if (t < t1) {
      const t0 = d ? Math.max(keys[i - 1][0], t1 - d) : keys[i - 1][0];
      return mix(keys[i - 1][1], v, E[e](clamp((t - t0) / (t1 - t0 || 1))));
    }
  }
  return keys[keys.length - 1][1];
};
const ramp = (t, a, d = 0.4, e = "out") => E[e](clamp((t - a) / d));
const windowed = (t, a, b, d = 0.3) => ramp(t, a, d) * (1 - ramp(t, b - d, d, "in"));
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* ---------- assets ---------- */
const LIME = "#C8F135", PURPLE = "#7C5CFC", BG = "#0F0B1E";
const IMG = {};
const UI = "goal_a goal_b home_a home_b home_c fuel scan_a scan_b result train insights level chat_0 chat_1 chat_2 chat_3 chat_4 chat_5 chat_6 status fab tab_Home tab_Fuel tab_Train tab_Insights w_splash w_dash_a w_dash_b w_work w_nutr w_ins".split(" ");
const WEB = "home_long home_top home_nav login login2 dash analytics users ai prompts".split(" ");
const load = (k, src) => { const i = new Image(); IMG[k] = i; return new Promise((ok, no) => { i.onload = () => ok(); i.onerror = () => no(new Error("image " + src)); i.src = src; }); };

/* Real recordings of the posture coach, as numbered frames (made by screens/clips.py). from/n: first second and frame count of the cut.
   at(): clip second playing at film second t. hud: values read from the recording, by clip second: [from, reps, form %, cue when the form is off] */
const CLIPS = {
  curl: { from: 0.3, n: 195, name: "STANDING INNER-BICEPS CURL", at: (t) => t - c.start + 0.3, hud: [[0, 0, 100], [1.23, 1, 100], [5.37, 2, 100]] },
  press: { from: 25.9, n: 240, name: "ALTERNATING SHOULDER PRESS", at: (t) => t - c.bad + 27.2, hud: [[0, 3, 100], [26.13, 4, 100], [27.2, 4, 75, "Don't arch your back \u2014 brace your core"], [30.67, 4, 100]] },
};
const clipFrames = Object.entries(CLIPS).flatMap(([k, v]) => Array.from({ length: v.n }, (_, i) => `${k}_${String(i).padStart(3, "0")}`));

/* ---------- renderer ---------- */
const canvas = document.getElementById("stage");
const R = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
R.setPixelRatio(1); R.setSize(1920, 1080, false);
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color("#0b0818"); scene.fog = new THREE.Fog("#0d0920", 13, 34);
/* the picture is drawn at 88 % and pinned to the top edge, which keeps a clear strip of floor for the subtitles */
const FIT = 0.88;
const cam = new THREE.PerspectiveCamera((2 * Math.atan(Math.tan((14 * Math.PI) / 180) / FIT) * 180) / Math.PI, 16 / 9, 0.1, 80);
cam.setViewOffset(1920, 1080, 0, (540 * (1 - FIT)), 1920, 1080);

/* studio environment: purple and lime soft boxes */
function buildEnv() {
  const s = new THREE.Scene(); s.background = new THREE.Color("#120d26");
  const box = (c, k, w, h, p) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  box("#ffffff", 5, 5, 2, [0, 8, 3]); box("#8d6fff", 7, 2, 9, [-8, 1, 2]); box("#8d6fff", 3, 8, 3, [0, 2, -9]); box(LIME, 3.2, 1.2, 7, [8, 0, 1]); box("#ffffff", 2.4, 1, 6, [5, 3, 8]);
  const g = new THREE.PMREMGenerator(R); const t = g.fromScene(s, 0.03).texture; scene.environment = t; scene.environmentIntensity = 1.0;
}
const key = new THREE.SpotLight("#fff4ff", 210, 40, 0.62, 0.7, 2); key.position.set(4, 9, 8); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.radius = 7; key.target.position.set(0, -0.6, 0); scene.add(key, key.target);
const rimP = new THREE.PointLight("#7C5CFC", 130, 30, 2); rimP.position.set(-6, 3, -4); scene.add(rimP);
const rimL = new THREE.PointLight(LIME, 12, 24, 2); rimL.position.set(6.5, 0.5, -3.5); scene.add(rimL);
scene.add(new THREE.AmbientLight("#5a48a0", 0.5));

/* ---------- geometry helpers ---------- */
function rrShape(w, h, r) { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function slab(w, h, d, r, bevel = 0.02) { const g = new THREE.ExtrudeGeometry(rrShape(w - bevel * 2, h - bevel * 2, Math.max(0.01, r - bevel)), { depth: d - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 20 }); g.translate(0, 0, -d / 2 + bevel); return g; }
function face(w, h, r) { const g = new THREE.ShapeGeometry(rrShape(w, h, r), 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5); return g; }
const metal = (c, rough = 0.32, m = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: m });
const mesh = (g, m, p = [0, 0, 0], r = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.position.set(...p); o.rotation.set(...r); o.castShadow = true; o.receiveShadow = true; return o; };
function screenTex(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: false }); x.imageSmoothingQuality = "high"; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { c, x, t }; }
const screenMat = (t) => new THREE.MeshBasicMaterial({ map: t, toneMapped: false, fog: false });
function glowTex(c0) { const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d"), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, c0); g.addColorStop(0.35, c0.replace(/[\d.]+\)$/, "0.28)")); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const sprite = (t, s) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); o.scale.setScalar(s); return o; };

/* ---------- devices ---------- */
const phone = new THREE.Group(), laptop = new THREE.Group(), watch = new THREE.Group();
const PH = { W: 1.42, H: 3.078, lw: 393, lh: 852, tex: screenTex(786, 1704) };
const LP = { W: 5.36, H: 3.35, lw: 1440, lh: 900, tex: screenTex(2160, 1350) };
const WA = { W: 1.62, H: 1.62, lw: 227, lh: 227, tex: screenTex(908, 908) };
let lid, badgeTex;
function buildDevices() {
  // iPhone
  phone.add(mesh(slab(1.56, 3.22, 0.17, 0.27, 0.035), metal("#4b4368", 0.28)));
  phone.add(mesh(face(1.515, 3.175, 0.25), new THREE.MeshStandardMaterial({ color: "#020104", roughness: 0.2 }), [0, 0, 0.0862]));
  const ps = mesh(face(PH.W, PH.H, 0.205), screenMat(PH.tex.t), [0, 0, 0.0875]); ps.castShadow = false; phone.add(ps); PH.screen = ps;
  for (const [x, y, h] of [[-0.785, 0.85, 0.14], [-0.785, 0.5, 0.26], [-0.785, 0.16, 0.26], [0.785, 0.45, 0.4]]) phone.add(mesh(slab(0.03, h, 0.06, 0.012, 0.005), metal("#5d5480", 0.3), [x, y, 0]));
  phone.add(mesh(slab(0.72, 0.74, 0.05, 0.18, 0.015), metal("#3a3355", 0.35), [-0.32, 1.12, -0.1]));
  for (const [x, y] of [[-0.48, 1.29], [-0.48, 0.96], [-0.16, 1.125]]) { phone.add(mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.07, 32), metal("#6b6192", 0.2), [x, y, -0.135], [Math.PI / 2, 0, 0])); phone.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.075, 32), new THREE.MeshStandardMaterial({ color: "#05040a", roughness: 0.08 }), [x, y, -0.137], [Math.PI / 2, 0, 0])); }
  const bt = new THREE.Texture(IMG.alexi); bt.colorSpace = THREE.SRGBColorSpace; bt.needsUpdate = true; badgeTex = bt;
  phone.add(mesh(new THREE.PlaneGeometry(0.6, 0.9), new THREE.MeshBasicMaterial({ map: bt, transparent: true, toneMapped: false }), [0, -0.25, -0.0875], [0, Math.PI, 0]));

  // laptop: base + keyboard + hinged lid
  const body = metal("#5b5378", 0.34);
  laptop.add(mesh(slab(5.62, 3.75, 0.15, 0.22, 0.03), body, [0, 0, 0], [-Math.PI / 2, 0, 0]));
  const kc = document.createElement("canvas"); kc.width = 1400; kc.height = 900; const k = kc.getContext("2d"); k.fillStyle = "#17122b"; k.beginPath(); k.roundRect(70, 60, 1260, 470, 26); k.fill();
  const rows = [14, 14, 13, 12, 11]; rows.forEach((n, r) => { const w = (1220 - (n - 1) * 10) / n; for (let i = 0; i < n; i++) { k.fillStyle = "#2b2348"; k.beginPath(); k.roundRect(90 + i * (w + 10), 78 + r * 74, w, 64, 9); k.fill(); } });
  k.fillStyle = "#2b2348"; [[90, 180], [280, 90], [380, 90], [480, 440], [930, 90], [1030, 280]].forEach(([x, w]) => { k.beginPath(); k.roundRect(x, 448, w, 64, 9); k.fill(); });
  k.fillStyle = "rgba(20,15,40,.55)"; k.strokeStyle = "rgba(255,255,255,.1)"; k.lineWidth = 3; k.beginPath(); k.roundRect(440, 570, 520, 290, 24); k.fill(); k.stroke();
  const kt = new THREE.CanvasTexture(kc); kt.colorSpace = THREE.SRGBColorSpace; kt.anisotropy = 8;
  const kb = mesh(new THREE.PlaneGeometry(5.3, 3.41), new THREE.MeshStandardMaterial({ map: kt, transparent: true, roughness: 0.6, metalness: 0.2 }), [0, 0.0765, 0.08], [-Math.PI / 2, 0, 0]); kb.castShadow = false; laptop.add(kb);
  lid = new THREE.Group(); lid.position.set(0, 0.07, -1.83); laptop.add(lid);
  lid.add(mesh(slab(5.62, 3.62, 0.09, 0.2, 0.025), body, [0, 1.83, -0.02]));
  lid.add(mesh(face(5.56, 3.55, 0.18), new THREE.MeshStandardMaterial({ color: "#030206", roughness: 0.25 }), [0, 1.83, 0.0262]));
  const ls = mesh(face(LP.W, LP.H, 0.09), screenMat(LP.tex.t), [0, 1.83, 0.0275]); ls.castShadow = false; lid.add(ls); LP.screen = ls;
  lid.add(mesh(new THREE.PlaneGeometry(0.62, 0.93), new THREE.MeshBasicMaterial({ map: bt, transparent: true, toneMapped: false }), [0, 1.83, -0.067], [0, Math.PI, 0]));

  // watch: round Wear OS case, lime strap
  watch.add(mesh(new THREE.CylinderGeometry(0.98, 0.93, 0.26, 72), metal("#6a6190", 0.25), [0, 0, 0], [Math.PI / 2, 0, 0]));
  watch.add(mesh(new THREE.TorusGeometry(0.915, 0.06, 20, 90), metal("#9a90c4", 0.18), [0, 0, 0.13]));
  watch.add(mesh(new THREE.CircleGeometry(0.9, 72), new THREE.MeshStandardMaterial({ color: "#030206", roughness: 0.15 }), [0, 0, 0.142]));
  const wg = new THREE.CircleGeometry(WA.W / 2, 72); const ws = mesh(wg, screenMat(WA.tex.t), [0, 0, 0.146]); ws.castShadow = false; watch.add(ws); WA.screen = ws;
  watch.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 24), metal("#b7ade0", 0.25), [1.04, 0.22, 0], [0, 0, Math.PI / 2]));
  watch.add(mesh(slab(0.05, 0.3, 0.1, 0.02, 0.008), metal("#7a709f", 0.25), [0.965, -0.28, 0], [0, 0, -0.29]));
  const strapM = new THREE.MeshStandardMaterial({ color: "#b4dc28", roughness: 0.55, metalness: 0.0 });
  for (const sgn of [1, -1]) { // strap: a flat ribbon following an arc behind the case
    const N = 34, pos = [], idx = [], hw = (u) => 0.52 - 0.12 * u, th = 0.075;
    for (let i = 0; i <= N; i++) { const u = i / N, a = u * 1.75, y = sgn * (0.86 + 1.22 * Math.sin(a) * 0.86), z = -0.02 - 1.35 * (1 - Math.cos(a)), nx = Math.cos(a), ny = sgn * Math.sin(a) * 0.6; for (const [sx, o] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) pos.push(sx * hw(u), y + ny * th * o, z + nx * th * o); }
    for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4), c = a + 4, d = b + 4; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = strapM.clone(); m.side = THREE.DoubleSide; const s = new THREE.Mesh(g, m); s.castShadow = true; watch.add(s);
  }
  scene.add(phone, laptop, watch);
}

/* ---------- set: podium + floating shapes from the poster ---------- */
const props = [], ringLights = [];
function buildSet() {
  const floor = mesh(new THREE.CircleGeometry(40, 64), new THREE.MeshStandardMaterial({ color: "#1a1238", roughness: 0.55, metalness: 0.35 }), [0, -2.12, 0], [-Math.PI / 2, 0, 0]); floor.castShadow = false; scene.add(floor);
  const pod = (r, h, y, c) => scene.add(mesh(new THREE.CylinderGeometry(r, r + 0.06, h, 128), new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.25 }), [0, y, 0]));
  pod(6.6, 0.16, -2.04, "#2f1a66"); pod(5.1, 0.18, -1.88, "#432590");
  for (const [r, y, w] of [[6.64, -1.97, 0.018], [5.14, -1.8, 0.022]]) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, w, 10, 200), new THREE.MeshBasicMaterial({ color: LIME, toneMapped: false })); m.rotation.x = Math.PI / 2; m.position.y = y; scene.add(m); ringLights.push(m); }
  // backdrop glow like the site's hero
  const bg = sprite(glowTex("rgba(96,66,220,0.62)"), 34); bg.position.set(0, 6, -20); scene.add(bg);
  const pm = new THREE.MeshStandardMaterial({ color: "#6a45f0", roughness: 0.38, metalness: 0.08 }), lm = new THREE.MeshStandardMaterial({ color: "#c2ea30", roughness: 0.4, metalness: 0.05 });
  const dumb = () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 24), lm, [0, 0, 0], [0, 0, Math.PI / 2])); for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 48), pm, [s * 0.5, 0, 0], [0, 0, Math.PI / 2])); g.add(mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 48), pm, [s * 0.68, 0, 0], [0, 0, Math.PI / 2])); } return g; };
  const add = (o, p, s, i) => { o.position.set(...p); o.scale.setScalar(s); scene.add(o); props.push({ o, p, i }); };
  add(dumb(), [-6.6, 2.3, -5], 1.25, 1); add(dumb(), [7.6, 3.1, -6.5], 1.15, 2);
  add(mesh(new THREE.TorusGeometry(0.5, 0.2, 24, 64), lm), [-7.2, -0.3, -4], 1, 3); add(mesh(new THREE.TorusGeometry(0.62, 0.1, 20, 64), lm), [6.6, 0.2, -5], 1.1, 4);
  add(mesh(new THREE.SphereGeometry(0.6, 48, 32), pm), [-8.2, 5.2, -8], 1.2, 5); add(mesh(new THREE.SphereGeometry(0.4, 48, 32), lm), [8.6, 5.3, -8], 1, 6);
  add(mesh(new THREE.CapsuleGeometry(0.26, 0.6, 12, 32), pm), [9.4, 0.4, -7], 1.2, 7); add(mesh(new THREE.CapsuleGeometry(0.2, 0.42, 12, 32), lm), [-9.6, 2.9, -8], 1.2, 8);
}

/* ---------- Alexi: extruded cut-out that blinks, hops and leans ---------- */
const alexi = new THREE.Group(); let alexiFace, alexiOpen, alexiShut, alexiGlow;
function buildAlexi() {
  const W = 800, H = 1200, mk = (shut) => { const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"); x.drawImage(IMG.alexi, 0, 0, W, H); if (shut) for (const [u, v, rx, ry] of [[0.503, 0.425, 0.094, 0.06], [0.2185, 0.441, 0.05, 0.056]]) { x.fillStyle = "#c4f56f"; x.beginPath(); x.ellipse(u * W, v * H, rx * W, ry * H, 0, 0, 7); x.fill(); x.strokeStyle = "#3f4a26"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.ellipse(u * W, v * H - 6, rx * W * 0.8, ry * H * 0.42, 0, 0.15, Math.PI - 0.15); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  alexiOpen = mk(false); alexiShut = mk(true);
  const g = new THREE.PlaneGeometry(1, 1.5); g.translate(0, 0.72, 0);
  for (let i = 9; i >= 1; i--) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: alexiOpen, color: new THREE.Color("#5b35c9").multiplyScalar(0.55 + 0.03 * (9 - i)), alphaTest: 0.5, toneMapped: false })); m.position.z = -i * 0.011; alexi.add(m); }
  alexiFace = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: alexiOpen, transparent: true, alphaTest: 0.03, toneMapped: false, fog: false })); alexi.add(alexiFace);
  const sh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); sh.castShadow = true; sh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: alexiOpen, alphaTest: 0.5 }); alexi.add(sh);
  alexiGlow = sprite(glowTex("rgba(140,96,255,0.55)"), 2.6); alexiGlow.position.set(0, 0.9, -0.3); alexi.add(alexiGlow);
  scene.add(alexi);
}

/* ---------- 33-landmark body, moving with the recording on the phone ---------- */
const body3 = new THREE.Group(), joints = [], bones = []; let headBall, neck;
const BONE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [15, 17], [15, 19], [15, 21], [16, 18], [16, 20], [16, 22], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [27, 31], [28, 30], [28, 32], [29, 31], [30, 32], [9, 10], [0, 1], [0, 4], [1, 2], [2, 3], [3, 7], [4, 5], [5, 6], [6, 8]];
function bodyPose(p, bad, cu, curl) { // p: press height 0..1, bad: 0..1 (back arches), cu: curl height 0..1, curl: 1 = curling, 0 = pressing
  const P = []; const set = (i, x, y, z = 0) => (P[i] = [x, y, z]);
  const lean = bad * 0.05;
  set(0, 0, 1.5, 0.14); [[1, 0.03], [2, 0.055], [3, 0.08], [4, -0.03], [5, -0.055], [6, -0.08]].forEach(([i, x]) => set(i, x, 1.545, 0.11)); set(7, 0.12, 1.52, 0); set(8, -0.12, 1.52, 0); set(9, 0.045, 1.43, 0.12); set(10, -0.045, 1.43, 0.12);
  for (const [s, sh, el, wr, hip, kn, an] of [[1, 11, 13, 15, 23, 25, 27], [-1, 12, 14, 16, 24, 26, 28]]) {
    const q = p, mix = (a, b) => a + (b - a) * curl, th = 0.15 + cu * 2.45;
    set(sh, s * 0.27, 1.2, 0); const a = -0.12 + q * 1.15; const ex = mix(s * (0.27 + 0.36 * Math.cos(a)), s * 0.32), ey = mix(1.2 + 0.36 * Math.sin(a), 0.85), ez = 0.05; set(el, ex, ey, ez);
    const b = Math.PI / 2 - q * 0.05; const wx = ex + mix(s * 0.33 * Math.cos(b) - s * 0.1 * q, s * 0.11), wy = ey + mix(0.33 * Math.sin(b), -0.31 * Math.cos(th)), wz = mix(0.08, ez + 0.31 * Math.sin(th)), up = mix(1, -Math.cos(th)), fw = curl * Math.sin(th) * 0.09; set(wr, wx, wy, wz);
    set(wr + 2, wx + s * 0.05, wy + 0.08 * up, wz + fw); set(wr + 4, wx, wy + 0.1 * up, wz + 0.01 + fw); set(wr + 6, wx - s * 0.05, wy + 0.06 * up, wz + 0.02 + fw);
    set(hip, s * 0.165, 0.55, 0.12 * bad); set(kn, s * 0.19, 0.05, 0.03); set(an, s * 0.2, -0.45, -0.02); set(an + 2, s * 0.2, -0.52, -0.08); set(an + 4, s * 0.22, -0.54, 0.13);
  }
  return P.map(([x, y, z]) => (y > 0.56 ? [x - lean * (y - 0.55) * 1.3, y, z - 0.1 * bad * Math.min(1, (y - 0.55) / 0.6) * (1 - curl)] : [x, y, z]));
}
function buildBody() {
  const jg = new THREE.SphereGeometry(1, 20, 14), bg = new THREE.CylinderGeometry(0.016, 0.016, 1, 10);
  for (let i = 0; i < 33; i++) { const m = new THREE.Mesh(jg, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, fog: false })); joints.push(m); body3.add(m); }
  for (const b of BONE) { const m = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, fog: false })); m.userData = b; bones.push(m); body3.add(m); }
  headBall = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 24), new THREE.MeshBasicMaterial({ color: "#8f74ff", transparent: true, opacity: 0.22, toneMapped: false, depthWrite: false })); body3.add(headBall);
  neck = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: "#9d85f5", transparent: true, opacity: 0.6, toneMapped: false })); body3.add(neck);
  scene.add(body3);
}
const GREEN = new THREE.Color("#3df08e"), RED = new THREE.Color("#ff3d5e"), LIMEC = new THREE.Color(LIME), VIO = new THREE.Color("#9d85f5");

/* ---------- droplet, level card, orbit arcs ---------- */
let drop, dropGlow, levelCard; const arcs = [], trail = [];
function buildExtras() {
  const pts = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI; pts.push(new THREE.Vector2(0.17 * Math.sin(a) * Math.pow(Math.cos(a / 2), 1.1) * 1.25, -0.2 * Math.cos(a) + 0.04)); }
  drop = mesh(new THREE.LatheGeometry(pts, 40), new THREE.MeshPhysicalMaterial({ color: "#45b4ff", roughness: 0.08, metalness: 0, clearcoat: 1, emissive: "#0f6fd0", emissiveIntensity: 0.7 })); dropGlow = sprite(glowTex("rgba(70,170,255,0.8)"), 1); drop.add(dropGlow); scene.add(drop);
  for (let i = 0; i < 16; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), new THREE.MeshBasicMaterial({ color: "#6cc6ff", transparent: true, toneMapped: false })); scene.add(s); trail.push(s); }
  const lt = new THREE.Texture(IMG.level); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8; lt.needsUpdate = true;
  levelCard = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5 * 127 / 300), new THREE.MeshBasicMaterial({ map: lt, transparent: true, toneMapped: false, fog: false })); scene.add(levelCard);
  for (let i = 0; i < 3; i++) { const g = new THREE.BufferGeometry(); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: LIME, transparent: true, toneMapped: false })); scene.add(m); arcs.push(m); }
}

/* ---------- screen painters ---------- */
const rr = (x, a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
/** lime light cursor + click ripple, in logical px. path: [t, x, y, click?] */
function cursor(x, path, t, size, a0, a1) {
  const a = windowed(t, a0, a1, 0.35); if (a <= 0) return;
  const pos = track(path.map(([tt, px, py]) => [tt, [px, py], "io", 0.7]), t);
  let press = 0;
  for (const [tt, px, py, c] of path) if (c) {
    const k = (t - tt) / 0.75; press = Math.max(press, 1 - clamp(Math.abs(t - tt) / 0.16));
    if (k > 0 && k < 1) { x.globalAlpha = (1 - k) * 0.95; x.strokeStyle = LIME; x.lineWidth = size * 0.2 * (1 - k * 0.7); x.beginPath(); x.arc(px, py, size * (0.7 + 3 * E.out(k)), 0, 7); x.stroke(); x.globalAlpha = (1 - k) * 0.28; x.fillStyle = LIME; x.fill(); }
  }
  const s = size * (1 - press * 0.32); x.globalAlpha = a;
  const g = x.createRadialGradient(pos[0], pos[1], 0, pos[0], pos[1], s * 3); g.addColorStop(0, "rgba(200,241,53,.62)"); g.addColorStop(0.4, "rgba(200,241,53,.2)"); g.addColorStop(1, "rgba(200,241,53,0)"); x.fillStyle = g; x.beginPath(); x.arc(pos[0], pos[1], s * 3, 0, 7); x.fill();
  x.fillStyle = "rgba(240,255,190,.96)"; x.beginPath(); x.arc(pos[0], pos[1], s * 0.62, 0, 7); x.fill(); x.strokeStyle = LIME; x.lineWidth = s * 0.16; x.stroke(); x.globalAlpha = 1;
}
/** glowing outline around the thing being named */
function spot(x, t, a, b, r, rad = 18, lw = 3, col = LIME) { const k = windowed(t, a, b, 0.28); if (k <= 0) return; const g = (1 - ramp(t, a, 0.35)) * 14; x.save(); x.globalAlpha = k; x.strokeStyle = col; x.lineWidth = lw; x.shadowColor = col; x.shadowBlur = 26; rr(x, r[0] - g, r[1] - g, r[2] + 2 * g, r[3] + 2 * g, rad + g); x.stroke(); x.shadowBlur = 0; x.globalAlpha = k * 0.07; x.fillStyle = col; x.fill(); x.restore(); }
/** states: [time, image key, transition ('fade'|'push'|'up'|'cut'), scroll track, chrome] */
function states(x, L, list, t, drawOne) {
  let i = 0; while (i + 1 < list.length && t >= list[i + 1][0]) i++;
  const [t0, , tr] = list[i], d = tr === "fade" ? 0.22 : 0.42, k = i ? clamp((t - t0) / d) : 1, e = E.out(k);
  if (k < 1 && tr !== "cut") { x.save(); if (tr === "push") x.translate(-L.lw * 0.3 * e, 0); drawOne(list[i - 1], t); x.restore(); if (tr !== "fade") { x.fillStyle = `rgba(5,3,12,${0.5 * e})`; x.fillRect(0, 0, L.lw, L.lh); } }
  x.save(); if (tr === "push") x.translate(L.lw * (1 - e), 0); else if (tr === "up") x.translate(0, L.lh * (1 - e)); else if (tr === "fade") x.globalAlpha = k; drawOne(list[i], t); x.restore();
}
let lapStates, lapCursor, phStates, phCursor, waStates, waCursor;
function setupScreens() {
  lapStates = [[0, "home_long", "cut", [[c.feat - 0.2, 0], [c.feat + 0.8, 884, "io"], [c.login - 0.75, 884], [c.login - 0.2, 0, "io"]], "web"], [c.login + 0.35, "login", "fade"], [c.login + 0.85, "login2", "fade"], [c.sign, "dash", "fade"], [c.an, "analytics", "fade"], [c.us, "users", "fade"], [c.ai, "ai", "fade"], [c.pr, "prompts", "fade"], [c.lift - 0.45, "home_long", "fade", [[0, 0]], "web"]];
  lapCursor = [[S.s02.start, 1000, 640], [c.feat - 0.25, 498, 33, 1], [c.f1 - 0.1, 400, 410], [c.f2 - 0.1, 835, 410], [c.f3 - 0.1, 1270, 410], [c.login + 0.3, 1103, 36, 1], [c.sign - 0.05, 1065, 638, 1], [c.k1 + 0.1, 380, 300], [c.k2 + 0.1, 610, 300], [c.k3 + 0.1, 840, 300], [c.an - 0.05, 120, 179, 1], [c.an + 1.2, 1100, 560], [c.us - 0.05, 120, 310, 1], [c.us + 0.9, 700, 440], [c.ai - 0.05, 120, 656, 1], [c.ai + 0.9, 1000, 560], [c.pr - 0.05, 120, 568, 1], [c.save, 1326, 662, 1]];
  phStates = [[0, "home_a", "cut", null, "Home"], [c.lift, "goal_a", "cut"], [c.goal + 0.05, "goal_b", "fade"], [c.cont + 0.05, "home_a", "push", null, "Home"], [c.scan - 0.55, "fuel", "fade", null, "Fuel"], [c.scan, "scan_a", "up", null, "dark"], [c.shut, "scan_b", "fade", null, "dark"], [c.res, "result", "up"], [c.add + 0.05, "home_b", "push", null, "Home"], [c.tr, "train", "fade", [[c.start + 0.5, 0]], "Train"], [c.start + 0.05, "curl", "up", null, "clip"], [c.swap, "press", "fade", null, "clip"], [c.rec, "train", "fade", [[c.rec, 380], [c.rec + 0.9, 463, "out"]], "Train"], [c.ins, "insights", "fade", [[c.trn - 0.2, 0], [c.trn + 0.9, 330, "io"], [c.rep - 0.4, 330], [c.rep + 0.5, 489, "io"]], "Insights"], [c.fab + 0.05, "chat_0", "up"], [c.q1 + 0.2, "chat_1", "fade"], [c.send1 + 0.02, "chat_2", "fade"], [c.a1, "chat_3", "fade"], [c.q2, "chat_4", "fade"], [c.send2, "chat_5", "fade"], [c.a2, "chat_6", "fade"], [c.w0 + 0.6, "home_b", "cut", null, "Home"], [c.land, "home_c", "fade", null, "Home"]];
  phCursor = [[c.lift + 1, 330, 760], [c.goal, 196, 281, 1], [c.cont, 196, 618, 1], [c.cal + 0.1, 215, 312], [c.mac + 0.05, 362, 380], [c.stp, 172, 502], [c.slp, 362, 502], [c.wat, 250, 700], [c.log, 250, 520], [c.scan - 0.6, 126, 433, 1], [c.scan - 0.05, 117, 456, 1], [c.shut - 0.02, 196, 782, 1], [c.add, 196, 792, 1], [c.add + 1.2, 240, 640], [c.tr - 0.03, 196, 800, 1], [c.plan + 0.6, 300, 520], [c.start, 196, 667, 1], [c.start + 0.5, 330, 800], [c.rec + 0.8, 240, 700], [c.ins - 0.03, 275, 800, 1], [c.sl, 330, 300], [c.trn + 0.5, 330, 560], [c.exp, 311, 562, 1], [c.fab, 316, 705, 1], [c.q1, 150, 800, 1], [c.send1, 354, 800, 1], [c.q2 - 0.1, 150, 800, 1], [c.send2 - 0.02, 354, 800, 1]];
  waStates = [[0, "w_dash_a", "cut", [[0, 85]]], [S.s02.start + 1, "w_splash", "cut"], [c.dash, "w_dash_a", "up", [[c.dash, 85], [c.wst - 0.45, 85], [c.wst + 0.05, 192, "io"], [c.wmu - 0.4, 192], [c.wmu + 0.15, 385, "io"], [c.wwo - 0.4, 385], [c.wwo + 0.2, 500, "io"]]], [c.wwo2, "w_work", "push", [[c.wwo2 + 0.3, 0], [c.wma - 0.3, 70, "soft"]]], [c.wma, "w_nutr", "push", [[c.wma + 0.1, 60], [c.wma + 0.5, 100, "out"]]], [c.wsr, "w_ins", "push", [[c.whe - 0.35, 0], [c.whe + 0.15, 112, "io"]]], [S.s11.start - 0.5, "w_dash_a", "push", [[0, 250]]], [c.tap + 0.03, "w_dash_b", "fade", [[c.same + 1.5, 250], [c.same + 2.6, 85, "io"]]]];
  waCursor = [[c.wwo - 0.3, 190, 190], [c.wwo2 - 0.05, 90, 107, 1], [c.wma, 150, 170], [c.tap - 0.7, 170, 190], [c.tap, 113, 141, 1]];
}
function paintLaptop(t) {
  const { x, t: tex, c: cv } = LP.tex; x.setTransform(cv.width / LP.lw, 0, 0, cv.width / LP.lw, 0, 0); x.globalAlpha = 1;
  states(x, LP, lapStates, t, ([, k, , sc, web], tt) => {
    const im = IMG[k], h = (LP.lw * im.height) / im.width, y = sc ? track(sc, tt) : 0; x.fillStyle = "#000"; x.fillRect(0, 0, LP.lw, LP.lh); x.drawImage(im, 0, -y, LP.lw, h);
    if (web) { if (y > 12) x.drawImage(IMG.home_nav, 0, 0, LP.lw, 68);
      if (t < c.lift || t > c.w0) { const s = 262 / 1.56 / (543 / 3.22); const X = 1076, Y = 78 - y; x.save(); x.shadowColor = "rgba(124,92,252,.55)"; x.shadowBlur = 90; x.fillStyle = "#0a0714"; rr(x, X, Y, 262, 540, 44); x.fill(); x.shadowBlur = 0; x.strokeStyle = "rgba(124,92,252,.7)"; x.lineWidth = 2.5; x.stroke(); rr(x, X + 11, Y + 11, 240, 518, 34); x.clip(); x.drawImage(PH.tex.c, X + 11, Y + 11, 240, 520); x.restore(); void s; } }
  });
  { const off = 1 - ramp(t, at("s01", "This is BodyQ", -0.35), 0.5, "soft"); if (off > 0) { x.fillStyle = `rgba(4,2,10,${off})`; x.fillRect(0, 0, LP.lw, LP.lh); } }
  spot(x, t, c.f1, c.f2, [80, 375, 410, 246], 18, 4); spot(x, t, c.f2, c.f3, [515, 375, 410, 246], 18, 4); spot(x, t, c.f3, c.login - 0.8, [950, 375, 410, 246], 18, 4);
  spot(x, t, c.k1, c.k2, [272, 210, 214, 203], 14, 4); spot(x, t, c.k2, c.k3, [502, 210, 214, 203], 14, 4); spot(x, t, c.k3, c.an - 0.1, [733, 210, 214, 203], 14, 4);
  spot(x, t, c.an + 0.7, c.us - 0.15, [272, 431, 1136, 345], 14, 4); spot(x, t, c.us + 0.6, c.ai - 0.15, [272, 281, 1136, 610], 14, 4); spot(x, t, c.ai + 0.6, c.pr - 0.15, [272, 418, 1136, 346], 14, 4); spot(x, t, c.pr + 0.6, c.lift - 0.7, [568, 332, 840, 370], 14, 4);
  cursor(x, lapCursor, t, 17, S.s02.start + 0.4, c.lift - 0.3);
  tex.needsUpdate = true;
}
/** one frame of a posture recording, with the coach screen's readouts drawn over it */
function drawClip(x, k, t) {
  const C = CLIPS[k], s = C.at(t), im = IMG[`${k}_${String(Math.round(clamp((s - C.from) * 30, 0, C.n - 1))).padStart(3, "0")}`];
  x.drawImage(im, 0, 0, PH.lw, (PH.lw * im.height) / im.width);
  const [, reps, form, cue] = C.hud.findLast((h) => s >= h[0] - 0.001), edge = cue ? "#ff3355" : "#25e07a";
  const box = (a, b, w, h, r, fill) => { x.fillStyle = fill; rr(x, a, b, w, h, r); x.fill(); };
  const say = (str, a, b, size, w, col, sp = 0, al = "left") => { x.font = `${w} ${size}px Inter`; x.letterSpacing = sp + "px"; x.textAlign = al; x.textBaseline = "middle"; x.fillStyle = col; x.fillText(str, a + (al === "center" ? sp / 2 : 0), b); };
  x.save(); x.strokeStyle = edge; x.lineWidth = 6; x.strokeRect(0, 0, PH.lw, PH.lh);
  box(16, 66, 305, 40, 18, "rgba(16,14,26,.72)"); box(32, 82, 8, 8, 4, LIME); say(C.name, 50, 86.5, 12.5, 800, "#fff", 0.8);
  box(331, 63, 46, 46, 23, LIME); x.fillStyle = x.strokeStyle = BG; x.lineWidth = 1.8; rr(x, 351, 76, 6, 11, 3); x.fill(); x.beginPath(); x.arc(354, 84, 6, 0, Math.PI); x.moveTo(354, 90); x.lineTo(354, 94); x.stroke();
  for (const [a, w, v, l, col] of [[104, 82, reps, "REPS", LIME], [198, 98, form, "FORM %", cue ? "#ff5570" : "#3df08e"]]) { box(a, 124, w, 64, 16, "rgba(16,14,26,.66)"); say(String(v), a + w / 2, 150, 31, 900, col, 0, "center"); say(l, a + w / 2, 174, 10, 700, "rgba(255,255,255,.63)", 1.5, "center"); }
  box(16, 761, 361, 57, 20, cue ? "rgba(74,12,28,.92)" : "rgba(10,48,30,.92)"); x.strokeStyle = edge; x.lineWidth = 1.5; rr(x, 16, 761, 361, 57, 20); x.stroke();
  say(cue ? "\u2726" : "\u2713", 32, 790, 18, 700, cue ? "#ff5570" : "#3df08e"); say(cue || "Great form!", 57, 790.5, cue ? 15 : 17, 700, "#fff");
  x.restore();
}
function paintPhone(t) {
  const { x, t: tex } = PH.tex; x.setTransform(2, 0, 0, 2, 0, 0); x.globalAlpha = 1;
  states(x, PH, phStates, t, ([, k, , sc, ch], tt) => {
    if (ch === "clip") return drawClip(x, k, tt);
    const im = IMG[k], h = (PH.lw * im.height) / im.width, y = sc ? track(sc, tt) : 0; x.fillStyle = BG; x.fillRect(0, 0, PH.lw, PH.lh); x.drawImage(im, 0, -y, PH.lw, h);
    if (y > 4) { const g = x.createLinearGradient(0, 0, 0, 74); g.addColorStop(0, "rgba(15,11,30,1)"); g.addColorStop(0.7, "rgba(15,11,30,.92)"); g.addColorStop(1, "rgba(15,11,30,0)"); x.fillStyle = g; x.fillRect(0, 0, PH.lw, 74); }
    if (ch && ch !== "dark") { x.drawImage(IMG["tab_" + ch], 0, PH.lh - 92, PH.lw, 92); x.drawImage(IMG.fab, 259, 648, 114, 114); }
  });
  if (t > c.scan + 0.3 && t < c.res) { const u = ((t - c.scan) * 0.75) % 2, yy = 165 + 270 * (u < 1 ? u : 2 - u), g = x.createLinearGradient(0, yy - 34, 0, yy + 34); g.addColorStop(0, "rgba(200,241,53,0)"); g.addColorStop(0.5, "rgba(200,241,53,.42)"); g.addColorStop(1, "rgba(200,241,53,0)"); x.fillStyle = g; x.fillRect(48, yy - 34, 297, 68); x.fillStyle = LIME; x.fillRect(48, yy - 1.5, 297, 3); }
  spot(x, t, c.bar, c.bar + 0.8, [18, 615, 172, 117], 18);
  spot(x, t, c.cal, c.mac, [15, 294, 223, 178], 22); spot(x, t, c.mac, c.stp, [250, 294, 128, 178], 22); spot(x, t, c.stp, c.slp, [15, 484, 175, 127], 22); spot(x, t, c.slp, c.wat, [203, 484, 175, 127], 22); spot(x, t, c.wat, c.log - 0.05, [15, 623, 363, 104], 22);
  spot(x, t, c.add + 0.5, c.tr - 0.1, [15, 294, 363, 178], 22); spot(x, t, c.plan, c.equip, [15, 180, 363, 480], 26); spot(x, t, c.equip, c.start - 0.35, [283, 200, 76, 30], 14);
  spot(x, t, c.rec + 0.9, c.ins - 0.2, [15, 325, 363, 275], 22); spot(x, t, c.sl, c.fo, [15, 250, 363, 123], 22); spot(x, t, c.fo, c.trn, [15, 385, 363, 123], 22); spot(x, t, c.trn + 0.6, c.lvl, [15, 368, 363, 256], 22);
  spot(x, t, c.a1 + 0.3, c.q2 - 0.1, [50, 288, 285, 110], 16); spot(x, t, c.a2 + 0.2, c.w0 + 0.3, [50, 490, 285, 132], 16);
  spot(x, t, c.land + 0.1, c.imp - 0.4, [15, 623, 363, 104], 22, 4, "#58b9ff");
  cursor(x, phCursor, t, 13, c.lift + 1.2, c.start + 0.8); cursor(x, phCursor, t, 13, c.rec + 0.1, c.w0 - 0.1); // no cursor over the recordings
  x.globalAlpha = 1; x.drawImage(IMG.status, 0, 0, PH.lw, 54); x.fillStyle = "#000"; rr(x, 134, 11, 125, 36, 18); x.fill(); x.fillStyle = "rgba(255,255,255,.55)"; rr(x, 129, PH.lh - 12, 135, 5, 3); x.fill();
  tex.needsUpdate = true;
}
function paintWatch(t) {
  const { x, t: tex } = WA.tex; x.setTransform(4, 0, 0, 4, 0, 0); x.globalAlpha = 1;
  states(x, WA, waStates, t, ([, k, , sc], tt) => { const im = IMG[k], h = (WA.lw * im.height) / im.width, y = sc ? track(sc, tt) : 0; x.fillStyle = BG; x.fillRect(0, 0, WA.lw, WA.lh); x.drawImage(im, 0, -y, WA.lw, h); });
  spot(x, t, c.tap + 0.15, c.same + 0.8, [82, 18, 62, 60], 14, 2.2, "#58b9ff");
  cursor(x, waCursor, t, 9, c.wwo - 0.5, c.wma + 0.2); cursor(x, waCursor, t, 9, c.tap - 0.9, c.tap + 0.9);
  const g = x.createRadialGradient(113.5, 113.5, 88, 113.5, 113.5, 114); g.addColorStop(0, "rgba(15,11,30,0)"); g.addColorStop(1, "rgba(8,5,16,.85)"); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, 0, 227, 227);
  tex.needsUpdate = true;
}

/* ---------- choreography ---------- */
// pose = [x,y,z, rx,ry,rz, scale]
let K, CAMK;
const pose = (g, v) => { g.position.set(v[0], v[1], v[2]); g.rotation.set(v[3], v[4], v[5]); g.scale.setScalar(Math.max(0.0001, v[6])); g.visible = v[6] > 0.002; };
const LID = 0.2;
/** camera framing a logical screen point: returns [camx,camy,camz, lookx,looky,lookz] */
function shot(kind, p, px, py, dist, yaw = 0, lift = 0) {
  const D = { laptop: LP, phone: PH, watch: WA }[kind], G = { laptop, phone, watch }[kind]; pose(G, p); if (kind === "laptop") lid.rotation.x = -LID; G.updateWorldMatrix(true, true);
  const l = new V3((px / D.lw - 0.5) * D.W, (0.5 - py / D.lh) * D.H, 0), w = D.screen.localToWorld(l.clone()), n = new V3(0, 0, 1).transformDirection(D.screen.matrixWorld);
  n.applyAxisAngle(new V3(0, 1, 0), yaw); const cp = w.clone().addScaledVector(n, dist); cp.y += lift; return [cp.x, cp.y, cp.z, w.x, w.y, w.z];
}
function setupMoves() {
  const L0 = [0, -1.72, -0.9, 0, 0, 0, 1], Lout = [0, -1.72, -7, 0, 0.5, 0, 0.001];
  const s4 = S.s04.start, OFF = 8.5;
  const trioP = [2.75, 0.02, 1.0, 0, -0.34, 0.0, 0.98], trioW = [-2.75, -0.72, 1.5, -0.12, 0.38, 0, 0.92];
  // the hero-section phone's place on the laptop screen
  pose(laptop, L0); lid.rotation.x = -LID; laptop.updateWorldMatrix(true, true);
  const h = LP.screen.localToWorld(new V3(((1076 + 131) / 1440 - 0.5) * LP.W, (0.5 - (78 + 270) / 900) * LP.H, 0.03));
  const born = [h.x, h.y, h.z, -LID, 0, 0, ((262 / 1440) * LP.W) / 1.56];
  const P = (x, ry = 0, rx = 0) => [x, 0.08, 0.4, rx, ry, 0, 1];
  const spin = 2 * Math.PI, two = Math.PI * 4;
  const PR = P(0, -0.1), PL = P(0, 0.1), add = (v, r) => { const q = [...v]; q[4] += r; return q; };
  K = {
    laptop: [[0, L0], [c.lift + 0.5, L0], [c.lift + 2.1, Lout, "io"], [c.w0, Lout], [c.imp - 0.9, Lout], [c.imp + 0.9, [0, -1.72, -1.5, 0, 0, 0, 1], "out"]],
    phone: [[0, trioP], [S.s02.start - 0.5, trioP], [S.s02.start + 0.7, [OFF, 0.4, 2, 0, -1.6, 0.2, 1], "in"], [c.lift - 0.01, [OFF, 0.4, 2, 0, -1.6, 0.2, 0.001]], [c.lift, born, "hold"], [c.lift + 0.35, [born[0], born[1], born[2] + 0.35, 0, 0, 0, born[6] * 1.08], "out"], [c.lift + 1.65, add(PR, spin), "io"],
      [S.s05.start - 0.35, add(PR, spin)], [S.s05.start + 0.45, add(PL, spin), "io"], [c.tr - 0.35, add(PL, spin)], [c.tr + 0.75, add(PR, two), "io"], [S.s08.start - 0.55, add(PR, two)], [S.s08.start + 0.35, add(PL, two), "io"], [S.s09.start - 0.5, add(PL, two)], [S.s09.start + 0.4, add(PR, two), "io"],
      [c.w0, add(PR, two)], [c.w0 + 1.1, [-OFF - 1, 0.5, -1.5, 0.1, two + 1.5, 0.25, 1], "in"], [S.s11.start - 0.9, [OFF, 0.3, 0, 0, two - 1.4, 0, 1], "hold"], [S.s11.start + 0.2, [1.55, 0.05, 0.1, 0, two - 0.2, 0, 1], "out"], [c.imp - 0.6, [1.55, 0.05, 0.1, 0, two - 0.2, 0, 1]], [c.imp + 0.9, [2.9, 0.02, 0.9, 0, two - 0.34, 0, 0.98], "io"]],
    watch: [[0, trioW], [S.s02.start - 0.5, trioW], [S.s02.start + 0.6, [-OFF, 0, 2, 0, 1.4, 0, 0.92], "in"], [c.w0, [OFF, 0.6, -1, 0, -2.6, -0.3, 1.15], "hold"], [c.w0 + 1.7, [0, 0.05, 0.6, 0, -0.08, 0, 1.15], "out"], [S.s11.start - 0.8, [0, 0.05, 0.6, 0, 0.08, 0, 1.15], "lin"], [S.s11.start + 0.2, [-1.6, -0.1, 0.9, 0, 0.2, 0, 1.12], "io"], [c.imp - 0.6, [-1.6, -0.1, 0.9, 0, 0.2, 0, 1.12]], [c.imp + 0.9, [-2.9, -0.72, 1.4, -0.12, 0.38, 0, 0.92], "io"]],
  };
  const A = (T0, v, e, d) => [T0, v, e, d], lp = (x, y, d, yaw, lift) => shot("laptop", L0, x, y, d, yaw, lift), ph = (p, x, y, d, yaw = 0) => shot("phone", p, x, y, d, yaw), wa = (x, y, d, yaw = 0) => shot("watch", [0, 0.05, 0.6, 0, 0, 0, 1.15], x, y, d, yaw);
  const full = lp(720, 455, 7.9, 0, 0.05);
  const pr = P(0), RX = -215, LX = 608; // look left of the phone → phone sits right of frame, and the reverse
  CAMK = [
    A(0, [2.4, 0.35, 7.6, 1.35, 0.05, 0.8]), A(at("s01", "So your coach", 0.4), [1.9, 0.5, 8.1, 1.1, 0.05, 0.6], "soft"), A(at("s01", "This is BodyQ", 0.35), [1.6, 1.1, 13.4, 0.1, 0.35, 0], "io"), A(at("s01", "And this is", 0.2), [-1.0, 1.15, 13.9, 0, 0.35, 0], "soft"), A(S.s02.start - 0.55, [-0.5, 1.0, 13.3, 0, 0.35, 0], "soft"),
    A(S.s02.start + 1.1, full, "io"), A(c.f1 - 0.35, full), A(c.f1 + 0.35, lp(560, 490, 5.2, 0.1), "io"), A(c.f3 + 0.3, lp(880, 490, 5.2, -0.1), "soft"), A(c.login - 0.7, lp(900, 480, 5.2, -0.1), "soft"), A(c.login + 0.25, lp(960, 330, 6.2), "io"), A(c.login + 0.9, lp(1065, 500, 4.6), "io"), A(c.sign, lp(1065, 520, 4.5), "lin"),
    A(c.sign + 0.85, full, "io"), A(c.k1 - 0.45, full), A(c.k1 + 0.3, lp(520, 330, 4.3, 0.12), "io"), A(c.k3 + 0.3, lp(780, 330, 4.3, -0.05), "soft"), A(c.an - 0.45, lp(780, 330, 4.3, -0.05)), A(c.an, lp(560, 420, 6, 0), "io"), A(c.an + 1.1, lp(840, 540, 5.3, -0.12), "io"), A(c.us - 0.5, lp(840, 540, 5.3, -0.12)), A(c.us, lp(600, 450, 6.2), "io"), A(c.us + 1, lp(780, 500, 5.2, 0.1), "io"), A(c.ai - 0.5, lp(780, 500, 5.2, 0.1)), A(c.ai, lp(600, 470, 6.2), "io"), A(c.ai + 1, lp(840, 500, 5.3, -0.1), "io"), A(c.pr - 0.5, lp(840, 500, 5.3, -0.1)), A(c.pr, lp(600, 470, 6.2), "io"), A(c.pr + 1.1, lp(960, 490, 4.9, 0.08), "io"), A(c.lift - 0.6, lp(960, 490, 4.9, 0.08)),
    A(c.lift + 0.15, lp(1000, 380, 5.6), "io"), A(c.lift + 1.75, ph(pr, RX, 430, 7.1), "io"),
    A(c.cont + 0.2, ph(pr, RX, 430, 7.1)), A(c.cal + 0.2, ph(pr, -70, 480, 5), "io"), A(c.wat + 0.4, ph(pr, -70, 560, 5), "soft"), A(S.s05.start - 0.2, ph(pr, -70, 560, 5)), A(S.s05.start + 0.7, ph(pr, LX, 430, 6.9), "io"), A(c.res + 0.1, ph(pr, LX, 430, 6.9)), A(c.res + 0.9, ph(pr, 470, 400, 5.8), "io"), A(c.add - 0.1, ph(pr, 480, 480, 5.9), "io"), A(c.add + 0.9, ph(pr, 480, 440, 5.8), "io"), A(c.tr - 0.2, ph(pr, 480, 440, 5.8)),
    A(c.tr + 0.9, ph(pr, RX, 430, 6.9), "io"), A(c.start - 0.1, ph(pr, -160, 440, 6.2), "soft"), A(c.start + 1, ph(pr, RX - 90, 440, 7.4), "io"), A(c.bad - 0.1, ph(pr, RX - 90, 440, 7.3)), A(c.red + 0.4, ph(pr, RX - 40, 470, 6.5), "io"), A(c.fix, ph(pr, RX - 40, 470, 6.5)), A(c.fix + 0.9, ph(pr, RX - 90, 440, 7.2), "io"), A(S.s08.start - 0.4, ph(pr, RX - 90, 440, 7.2)),
    A(S.s08.start + 0.7, ph(pr, 500, 440, 5.9), "io"), A(c.lvl - 0.3, ph(pr, 500, 420, 5.9)), A(c.lvl + 0.6, ph(pr, LX, 430, 6.9), "io"), A(c.rep + 0.6, ph(pr, 480, 520, 5.2), "io"), A(S.s09.start - 0.3, ph(pr, 480, 520, 5.2)), A(S.s09.start + 0.7, ph(pr, RX, 430, 6.9), "io"), A(c.a1 + 0.2, ph(pr, -90, 400, 5.4), "io"), A(c.a2 + 0.2, ph(pr, -90, 480, 5.4), "io"), A(c.w0, ph(pr, -90, 480, 5.4)),
    A(c.w0 + 1.5, wa(-46, 118, 6.0), "io"), A(c.wst - 0.4, wa(-36, 118, 5.5), "soft"), A(c.wwo, wa(-34, 118, 5.4, -0.06), "soft"), A(S.s11.start - 0.9, wa(-36, 118, 5.5, 0.05), "soft"), A(S.s11.start + 0.25, [-0.2, 0.33, 8.7, -0.2, 0.0, 0.4], "io"), A(c.tap + 0.1, [-0.4, 0.3, 8.2, -0.4, 0, 0.4], "soft"), A(c.land + 0.1, [0.3, 0.3, 8.2, 0.3, 0, 0.4], "io"), A(c.same + 0.5, [0.1, 0.7, 11, 0, 0.62, 0.4], "io"), A(c.imp - 0.7, [-0.1, 0.8, 11.3, 0, 0.62, 0.3], "soft"),
    A(c.imp + 1.2, [3.2, 1.2, 11.6, 0, 0.25, 0], "io"), A(c.i3, [-1.6, 1.5, 12.6, 0, 0.3, 0], "soft"), A(c.fin - 0.5, [-2.6, 1.3, 12.2, 0, 0.35, 0], "soft"), A(c.fin + 1.1, [0, 1.0, 14.4, 0, 0.72, 0], "io"), A(T.total, [0, 1.0, 14.0, 0, 0.72, 0], "lin"),
  ];
}
/** Alexi's stops: [arrive time, x, y, z, height]; he hops between them */
let STOPS;
function setupAlexi() {
  STOPS = [
    [at("s01", "And this is", -0.15), 0, -9, 2.6, 1.0], [at("s01", "And this is", 0.45), 0, -1.76, 2.7, 1.35], [S.s02.start + 0.2, 0, -1.76, 2.7, 1.35], [S.s02.start + 0.75, -7, -1.7, 2, 1.0], [c.lift + 1.1, -7, -1.7, 0.6, 0.95],
    [c.lift + 2.0, -1.35, -1.52, 0.8, 0.95], [c.cal - 0.4, -1.35, -1.52, 0.8, 0.95], [c.cal + 0.2, -1.12, -1.2, 0.5, 0.72], [S.s05.start - 0.2, -1.12, -1.2, 0.5, 0.72], [S.s05.start + 0.6, 1.4, -1.52, 0.9, 0.95], [c.tr - 0.2, 1.4, -1.52, 0.9, 0.95], [c.tr + 0.7, -1.4, -1.55, 0.9, 0.9], [c.start + 0.1, -1.4, -1.55, 0.9, 0.9], [c.start + 0.8, -3.15, -1.7, 0.9, 0.85],
    [S.s08.start - 0.3, -3.15, -1.7, 0.9, 0.85], [S.s08.start + 0.6, 1.3, -1.45, 0.9, 0.85], [S.s09.start - 0.2, 1.3, -1.45, 0.9, 0.85], [S.s09.start + 0.6, -1.4, -1.45, 0.7, 1.2], [c.w0 + 0.2, -1.4, -1.45, 0.7, 1.2], [c.w0 + 1.4, -1.6, -1.22, 0.8, 0.85], [S.s11.start - 0.8, -1.6, -1.22, 0.8, 0.85], [S.s11.start + 0.1, 0.0, -1.76, 1.5, 0.85],
    [c.imp - 0.4, 0.0, -1.76, 1.5, 0.85], [c.imp + 0.6, 0, -1.76, 2.9, 1.3], [c.fin - 0.4, 0, -1.76, 2.9, 1.3], [c.fin + 0.4, 0, -1.76, 2.8, 1.4],
  ];
}
function moveAlexi(t) {
  const s = STOPS; let i = 0; while (i + 1 < s.length && t >= s[i + 1][0]) i++;
  let p = s[i].slice(1), sq = 1, lean = 0;
  if (i + 1 < s.length) { const a = s[i], b = s[i + 1], moving = Math.hypot(a[1] - b[1], a[2] - b[2], a[3] - b[3]) > 0.01; if (moving) { const k = clamp((t - a[0]) / (b[0] - a[0])), e = E.soft(k); p = mix(a.slice(1), b.slice(1), e); const far = Math.min(1.1, 0.35 + Math.abs(a[1] - b[1]) * 0.22); p[1] += Math.sin(Math.PI * k) * far; lean = -Math.sign(b[1] - a[1]) * Math.sin(Math.PI * k) * 0.3; sq = 1 + Math.sin(Math.PI * k) * 0.08; } }
  const landed = t - s[i][0]; if (i && landed > 0 && landed < 0.6) sq *= 1 - 0.17 * Math.exp(-landed * 7) * Math.cos(landed * 20);
  alexi.visible = t >= s[0][0] && Math.abs(p[0]) < 6.9; const br = 1 + 0.012 * Math.sin(t * 2.6);
  alexi.position.set(p[0], p[1], p[2]); alexi.scale.set(p[3] * (2 - sq * br), p[3] * sq * br, p[3]);
  alexi.rotation.set(0, Math.atan2(cam.position.x - p[0], cam.position.z - p[2]) + Math.sin(t * 0.9) * 0.16, lean + Math.sin(t * 1.7) * 0.025);
  const bl = (t + 0.4) % 3.1; alexiFace.material.map = bl < 0.13 || (bl > 0.3 && bl < 0.4 && Math.floor(t / 3.1) % 3 === 1) ? alexiShut : alexiOpen;
  alexiGlow.material.opacity = 0.42 + 0.1 * Math.sin(t * 2.2);
}
const CORE = [11, 12, 23, 24, 25, 26]; // shoulders, hips and thighs: what the recording marks in red
function moveBody(t) {
  const on = windowed(t, c.start + 0.75, S.s08.start - 0.05, 0.6); body3.visible = on > 0.001; if (!body3.visible) return;
  const bad = track([[c.bad, 0], [c.bad + 0.3, 1, "io"], [c.fix - 0.2, 1], [c.fix + 0.1, 0, "io"]], t), u = CLIPS.curl.at(t), v = CLIPS.press.at(t);
  const cu = track([[0.5, 0], [1.15, 1, "io"], [1.45, 1], [3.7, 0, "io"], [4.5, 0], [5.1, 1, "io"], [5.6, 1], [7.6, 0, "io"]], u), press = track([[27.2, 1], [30.5, 0, "io"]], v); // arm heights read from the recordings
  const P = bodyPose(press, bad, cu, 1 - ramp(t, c.swap - 0.1, 0.5));
  body3.position.set(-1.68, -1.0, 0.5); body3.scale.setScalar(1.08); body3.rotation.y = 0.32 + 0.3 * Math.sin((t - c.start) * 0.55);
  const col = new THREE.Color(); const show = ramp(t, c.p33 - 0.5, 1.5, "lin");
  joints.forEach((m, i) => { const pop = i < 33 ? clamp((show * 38 - i) / 4) : 1; m.position.set(...P[i]); const face = i < 11, r = face ? 0.017 : i > 16 && i < 23 ? 0.02 : 0.036; const flash = 1 + 0.8 * Math.sin(Math.PI * clamp((show * 38 - i) / 5)); m.scale.setScalar(r * (0.35 + 0.65 * pop) * flash * on); const hot = CORE.includes(i) ? bad : 0; col.copy(i % 2 ? LIMEC : GREEN).lerp(RED, hot); m.material.color.copy(col); m.material.opacity = on; });
  const a = new V3(), b = new V3(), up = new V3(0, 1, 0);
  headBall.position.set((P[7][0] + P[8][0]) / 2, P[0][1] + 0.01, 0.02); headBall.scale.set(0.85, 1.12, 0.95); headBall.material.opacity = 0.22 * on;
  a.set((P[11][0] + P[12][0]) / 2, P[11][1], 0); b.set(headBall.position.x, P[0][1] - 0.15, 0.02); { const d = b.clone().sub(a), l = d.length(); neck.position.copy(a).addScaledVector(d, 0.5); neck.quaternion.setFromUnitVectors(up, d.normalize()); neck.scale.set(1, l, 1); neck.material.opacity = 0.6 * on; }
  bones.forEach((m) => { const [i, j] = m.userData; a.set(...P[i]); b.set(...P[j]); const d = b.clone().sub(a), len = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.normalize()); const thin = i < 11 ? 0.45 : 1; m.scale.set(thin, len, thin); const hot = CORE.includes(i) && CORE.includes(j) ? bad : 0; m.material.color.copy(VIO).lerp(GREEN, 0.35).lerp(RED, hot); m.material.opacity = 0.85 * on; });
}
const wpos = (D, x, y, z = 0.05) => D.screen.localToWorld(new V3((x / D.lw - 0.5) * D.W, (0.5 - y / D.lh) * D.H, z));
function moveExtras(t) {
  const a = c.tap + 0.05, b = c.land, on = t > a && t < b + 0.05; drop.visible = on;
  const from = wpos(WA, 113, 100, 0.1), to = wpos(PH, 120, 675, 0.05), at2 = (k) => { const e = E.soft(clamp(k)), p = from.clone().lerp(to, e); p.y += Math.sin(Math.PI * e) * 1.15; p.z += Math.sin(Math.PI * e) * 0.9; return p; };
  if (on) { const k = (t - a) / (b - a); drop.position.copy(at2(k)); drop.scale.setScalar(1.5 * Math.min(1, k * 7) * (1 - 0.6 * clamp((k - 0.85) / 0.15))); drop.rotation.z = -0.9 * (k - 0.5) * 2; drop.rotation.y = t * 4; dropGlow.scale.setScalar(1.1); }
  trail.forEach((m, i) => { const k = (t - a - (i + 1) * 0.045) / (b - a); m.visible = k > 0 && k < 1 && t < b + 0.8; if (m.visible) { m.position.copy(at2(k)); m.scale.setScalar(1 - i / 18); m.material.opacity = 0.75 * (1 - i / 16); } });
  const lv = windowed(t, c.lvl, c.rep + 0.55, 0.55); levelCard.visible = lv > 0.001; if (levelCard.visible) { const s = wpos(PH, 200, 420, 0.1), e = new V3(1.72, 0.3, 1.05), k = ramp(t, c.lvl, 0.7, "back"); levelCard.position.lerpVectors(s, e, k); levelCard.scale.setScalar(0.35 + 0.75 * k); levelCard.rotation.y = -0.18 + 0.5 * (1 - k); levelCard.material.opacity = lv; }
  // light arcs joining the three devices around Alexi
  const arcOn = Math.max(windowed(t, at("s01", "one AI-powered", 0.1), S.s02.start - 0.3, 0.5), ramp(t, c.imp + 0.8, 0.8)); const pts = [laptop.position.clone().add(new V3(0, 3.3, -1)), phone.position.clone().add(new V3(0, 1.4, 0)), watch.position.clone().add(new V3(0, 0.7, 0))];
  arcs.forEach((m, i) => { m.visible = arcOn > 0.01; if (!m.visible) return; const p = pts[i], q = pts[(i + 1) % 3], mid = p.clone().add(q).multiplyScalar(0.5); mid.y += 0.9; const cu = new THREE.QuadraticBezierCurve3(p, mid, q); m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(cu, 48, 0.013, 6); const n = m.geometry.index.count; m.geometry.setDrawRange(0, Math.floor((n * arcOn) / 36) * 36); m.material.opacity = 0.75; const u = (t * 0.4 + i / 3) % 1; let d = m.userData.dot; if (!d) { d = m.userData.dot = sprite(glowTex("rgba(225,255,120,0.95)"), 0.42); scene.add(d); } d.visible = arcOn > 0.6; d.position.copy(cu.getPoint(u)); });
  if (arcOn <= 0.01) arcs.forEach((m) => m.userData.dot && (m.userData.dot.visible = false));
}
function render(t) {
  paintPhone(t); paintWatch(t); paintLaptop(t);
  const hop = (T0) => { const k = (t - T0) / 0.55; return k > 0 && k < 1 ? Math.sin(Math.PI * k) * 0.28 : 0; };
  const pv = [...track(K.phone, t)], wv = [...track(K.watch, t)], lv = [...track(K.laptop, t)];
  lv[1] += hop(at("s01", "your laptop")); pv[1] += hop(at("s01", "your phone")); wv[1] += hop(at("s01", "your wrist"));
  const bob = Math.sin(t * 1.3) * 0.018; pv[1] += bob; wv[1] -= bob;
  pose(phone, pv); pose(watch, wv); pose(laptop, lv);
  lid.rotation.x = track([[c.lift + 0.5, -LID], [c.lift + 1.6, 1.5, "io"], [c.imp - 0.6, 1.5], [c.imp + 1.1, -LID, "out"]], t);
  scene.updateMatrixWorld(true);
  const cv = track(CAMK, t); cam.position.set(cv[0] + Math.sin(t * 0.37) * 0.035, cv[1] + Math.sin(t * 0.51) * 0.025, cv[2]); cam.lookAt(cv[3], cv[4], cv[5]);
  for (const { o, p, i } of props) { o.position.y = p[1] + (i < 3 ? 4 * track([[c.lift, 0], [c.lift + 1.4, 1], [c.imp - 0.6, 1], [c.imp + 0.9, 0]], t) : 0) + Math.sin(t * 0.6 + i * 1.7) * 0.22; o.rotation.set(t * 0.22 + i, t * 0.3 + i * 2, i); }
  moveAlexi(t); moveBody(t); moveExtras(t);
  R.render(scene, cam);
}
window.__hf = window.__hf || {}; window.__hf.buildReady = window.__hf.buildReady || {};
window.__hf.buildReady.film = (async () => {
  await Promise.all([load("alexi", "assets/img/alexi.png"), ...UI.map((k) => load(k, `assets/ui/${k}.png`)), ...WEB.map((k) => load(k, `assets/web/${k}.jpg`)), ...clipFrames.map((k) => load(k, `assets/clips/${k}.webp`)), ...[700, 800, 900].map((w) => document.fonts.load(`${w} 15px Inter`))]);
  setupScreens(); buildEnv(); buildSet(); buildDevices(); buildAlexi(); buildBody(); buildExtras(); setupMoves(); setupAlexi();
  render(window.__t || 0); window.__filmReady = true; window.__render = render; window.__cues = c;
  window.__tracks = { cam: CAMK, ...K, alexi: STOPS, lapStates, phStates, waStates, lapCursor, phCursor, waCursor };
  window.__sample = (t) => ({ cam: track(CAMK, t), phone: track(K.phone, t), watch: track(K.watch, t), laptop: track(K.laptop, t), alexi: (moveAlexi(t), alexi.position.toArray()) });
})().catch((e) => { window.__err = String(e && e.stack || e); throw e; });
window.addEventListener("hf-seek", (e) => { window.__t = e.detail.time; if (window.__filmReady) render(e.detail.time); });
