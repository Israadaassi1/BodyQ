# BodyQ demo video

A film of the BodyQ ecosystem: the website and admin dashboard on a laptop, the mobile app on a phone, and the Wear OS app on a watch, guided by Alexi.

**About what you see:** the website and dashboard are the real pages filled with made-up demo data. The phone and watch screens are rebuilt from the app's code with the same demo data, except the posture coach: that is two real recordings of the app. The body tracking, reps, form scores and coaching cue are the app's own; the readouts around them were redrawn to be easier to read. "Maya" is not a real user.

## Rebuild it

You need Python with Playwright and `faster-whisper`, plus Node 22+ and ffmpeg. Run these in this folder:

```bash
python screens/render.py      # phone and watch screens -> film/assets/ui
python screens/clips.py <biceps-curl.mp4> <shoulder-press.mp4>   # posture recordings -> film/assets/clips (only to re-cut them)
python align.py               # find when each word is spoken -> words.json
python build.py               # timing, page, subtitles, music bed
cd film
npx hyperframes@0.9.85 check
npx hyperframes@0.9.85 render --crf 21 --browser-gpu -o renders/film.mp4
cd .. && sh finish.sh film/renders/film.mp4   # sound level, file size, README preview
```

| To change | Edit |
| --- | --- |
| What the narrator says | `script.json`, then replace that line's audio in `film/assets/voice/` and run `align.py` and `build.py` |
| On-screen titles, sound effects, subtitle line breaks | `build.py` |
| How the subtitles look and move | `index.template.html` |
| When a click or screen change happens | `film/cues.js` |
| Camera, devices, Alexi | `film/film.js` |
| Phone and watch screens | `screens/screens.html` |
| Which part of each posture recording plays | `screens/clips.py`, and `CLIPS` in `film/film.js` |

Clicks, titles, subtitles and camera moves follow the spoken words, so a new recording re-times the film.

## Credits

- **Music:** "Matt's Emotional Ambient Synthscape (100 bpm)" by Mattc90, [freesound.org/people/Mattc90/sounds/336858](https://freesound.org/people/Mattc90/sounds/336858), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Looped and faded.
- **Voice:** AI voice generated with [ElevenLabs](https://elevenlabs.io) (voice: Franna).
- **Sound effects:** Pixabay, from the HyperFrames sound set.
- **Food photo:** "Poke Bowl Kureci Maso Zlaty Klas 2025", Wikimedia Commons, CC0.
- **3D:** [three.js](https://threejs.org) (MIT). **Rendering:** HyperFrames. **Fonts:** Syne and Inter (SIL Open Font License).
