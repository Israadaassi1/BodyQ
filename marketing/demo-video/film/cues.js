// When each action happens, taken from the words being spoken. Used by the 3D film and by build.py (sound, titles).
export function makeCues(T) {
const S = Object.fromEntries(T.scenes.map((s) => [s.id.slice(0, 3), s]));
/** time at which a phrase is spoken inside a scene */
const at = (id, phrase, off = 0) => {
  const s = S[id];
  if (!phrase) return s.start + off;
  
  const i = s.text.indexOf(phrase);
  if (i < 0) throw new Error(`cue "${phrase}" not in ${id}`);
  return s.start + (s.chars ? s.chars[i] : (s.dur * i) / s.text.length) + off; // chars: real time of each letter, when known
};
const end = (id, off = 0) => S[id].start + S[id].dur + off;

  const c = {
    // web + admin
    feat: at("s02", "introduces", 0.1), f1: at("s02", "posture"), f2: at("s02", "smart nutrition"), f3: at("s02", "workout plans"), login: at("s02", "One click", 0.05), sign: end("s02", 0.45),
    k1: at("s03", "Users"), k2: at("s03", "activity"), k3: at("s03", "revenue"), an: at("s03", "Growth charts"), us: at("s03", "User management"), ai: at("s03", "The AI engine"), pr: at("s03", "And prompt"), save: end("s03", -0.55),
    lift: at("s04", null, -0.75),
    // phone
    goal: at("s04", "goals", -0.1), cont: at("s04", "when you", 0.35), cal: at("s04", "calories"), mac: at("s04", "macros"), stp: at("s04", "steps"), slp: at("s04", "sleep"), wat: at("s04", "water"),
    log: at("s05", null, 0.25), scan: at("s05", "scanning a", 0.1), bar: at("s05", "barcode"), shut: at("s05", "taking a photo", 0.55), res: at("s05", "estimates", 0), add: at("s05", "targets", 0),
    tr: at("s06", null, 0.15), plan: at("s06", "builds"), equip: at("s06", "your equipment"), start: end("s06", 0.15),
    p33: at("s07", "thirty-three"), swap: at("s07", "something's off", -1.15), bad: at("s07", "something's off"), red: at("s07", "in red"), cue: at("s07", "a cue"), fix: at("s07", "Correct it", 0.3), grn: at("s07", "back in the green"),
    rec: at("s08", null, -0.1), ins: at("s08", "Insights", -0.05), sl: at("s08", "sleep"), fo: at("s08", "food"), trn: at("s08", "and training"), lvl: at("s08", "Points"), rep: at("s08", "your streak"), exp: at("s08", "export", -0.1),
    fab: at("s09", "just ask", -0.15), q1: at("s09", "Alexi: in", 0.25), send1: at("s09", "out loud", 0), a1: at("s09", "Alexi remembers", -0.1), own: at("s09", "your own data"), q2: at("s09", "even log", -0.5), send2: at("s09", "your water or", -0.1), a2: at("s09", "sleep for you", 0.05),
    // watch
    w0: at("s10", null, -0.5), dash: at("s10", "The watch app", 0.1), wcal: at("s10", "calories"), wst: at("s10", "steps"), wmu: at("s10", "Muscle"), wwo: at("s10", "Open your", -0.35), wwo2: at("s10", "latest workouts", -0.1), wma: at("s10", "macros", -0.2), wsr: at("s10", "And follow", 0), whe: at("s10", "health score"),
    tap: at("s11", "log water"), land: Math.max(at("s11", "your phone"), at("s11", "log water", 1)), same: at("s11", "Same data"), every: at("s11", "Everywhere"),
    imp: at("s12"), i1: at("s12", "A beginner"), i2: at("s12", "A busy"), i3: at("s12", "No more guessing"), i4: at("s12", "No more scattered"), i5: at("s12", "Just small"), fin: at("s13"),
  };
  return { S, at, end, c };
}
