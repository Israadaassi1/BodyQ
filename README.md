<div align="center">

<img src="assets/readme/hero.webp" alt="BodyQ on a laptop, a phone and a watch, with Alexi the mascot in front. Train smarter. Move better. Live longer." width="100%"/>

### One AI health and fitness coach, across your laptop, your phone and your wrist

🥈 **Award-winning project** · [39 features](docs/product/Features.md) · 873 exercises · 33 body points tracked live

**[Watch the demo](#watch-the-demo)** · **[How it works](#how-it-works)** · **[Tech stack](#tech-stack)** · **[Skills learned](#skills-learned)** · **[Run it yourself](#run-it-yourself)**

</div>

BodyQ brings training, food, sleep and recovery into one place, and gives you a coach who has read all of it. Alexi answers from your own data, remembers what matters to you, and can log things when you ask. The camera checks your form as you train.

> **The AI should understand the user's context, not just the user's question.**

## Watch the demo

<div align="center">

<a href="marketing/demo-video/bodyq-demo.mp4"><img src="marketing/demo-video/preview.webp" alt="Preview of the BodyQ demo: the website, the phone app, live posture correction and the watch app" width="100%"/></a>

**[▶ Play the full demo with sound (2:43)](marketing/demo-video/bodyq-demo.mp4)** · [Subtitle file](marketing/demo-video/bodyq-demo.en.srt) · [How it was made and credits](marketing/demo-video/README.md)

</div>

## How it works

### System architecture

<picture><source media="(max-width: 600px)" srcset="assets/readme/architecture-m.svg"><img src="assets/readme/architecture.svg" alt="System architecture. The mobile app, website and watch app all connect to Supabase, which holds sign-in, PostgreSQL, realtime, storage and Edge Functions. Edge Functions call Groq. The phone also calls Gemini, Open Food Facts and Free Exercise DB directly." width="100%"/></picture>

Every client talks to the same Supabase project, so a glass of water logged on the watch counts on the phone too. The one exception to the diagram is the web onboarding plan, which calls Groq from a Next.js server route.

### AI data flow

<picture><source media="(max-width: 600px)" srcset="assets/readme/ai-flow-m.svg"><img src="assets/readme/ai-flow.svg" alt="AI data flow in six steps: check the request, understand it, gather data and memory in parallel, build the prompt, generate with GPT-OSS 120B, then split the answer into a reply, actions and memories. Memories return to step three in the next conversation." width="100%"/></picture>

This is retrieval-augmented generation (RAG) over live SQL data. Alexi's Edge Function fetches only what the question needs, writes it into the prompt as plain sentences, and puts injuries and allergies first so they override everything else.

The model never touches the database. It can only *ask* for one of six actions: log water, sleep, weight, food or a workout, or forget a fact. The server checks each request before running it. If Groq is slow or down, the user still gets a reply built from their own data.

### Alexi speaks up first

The database watches for moments worth mentioning, and Alexi brings them up in your next chat.

<picture><source media="(max-width: 600px)" srcset="assets/readme/speaks-first-m.svg"><img src="assets/readme/speaks-first.svg" alt="How Alexi speaks up first, in four steps: you log under six hours of sleep twice in a row, a database trigger notices, a note is queued in yara_events, and Alexi suggests a lighter day when you next ask about training." width="100%"/></picture>

Triggers also catch the first workout of the week, streak milestones, reaching 2 litres of water, and new weight entries. *Alexi was called Yara earlier in the project, so the code still uses that name.*

### Posture coach

<picture><source media="(max-width: 600px)" srcset="assets/readme/posture-m.svg"><img src="assets/readme/posture.svg" alt="How the posture coach works: the camera feeds MediaPipe Pose, which finds 33 landmarks. Joint angles are smoothed, compared with the rules for the exercise, and returned as feedback. After the set, calories, fatigue, XP and badges update." width="100%"/></picture>

It covers squats, push-ups, biceps curls, shoulder presses, deadlifts, lunges and planks, plus a standing posture scan. Adding an exercise means adding its joints, ranges and cues to one settings table in [`ai_coach.html`](mobile-frontend/assets/ai_coach.html), not writing new detection code.

### Data model

<picture><source media="(max-width: 600px)" srcset="assets/readme/data-model-m.svg"><img src="assets/readme/data-model.svg" alt="Data model. Tables about you, your day and your training. Changes to body_metrics, daily_activity and workout_sessions can alert Alexi, whose tables are user_memory, yara_events and ai_insights. Motivation and community tables sit alongside." width="100%"/></picture>

The migrations put row-level security on daily activity, food logs, calorie targets, 7-day plans, muscle fatigue, Alexi's memory, insights and XP, so signed-in users can only reach their own rows in those tables. Community posts can be read by every signed-in user, but only changed by their author.

> **Check before you deploy:** some tables were set up outside this repo, including `profiles`, `workout_sessions`, `body_metrics` and `messages`. Confirm in your Supabase project that they are protected too. The [backend guide](docs/architecture/BAAS_SUPABASE_BACKEND.md#6-row-level-security-rls) has the full list.

<details>
<summary><b>Main tables</b></summary>
<br>

| Table              | Purpose                                         |
| ------------------ | ----------------------------------------------- |
| `profiles`         | User identity, goals, preferences, XP and level |
| `daily_activity`   | Steps, water, sleep and daily activity          |
| `body_metrics`     | Historical body measurements                    |
| `calorie_targets`  | Personalized nutrition targets                  |
| `food_logs`        | User meal records                               |
| `foods`            | Food and nutrition information                  |
| `workout_sessions` | Completed workout sessions                      |
| `muscle_fatigue`   | Muscle fatigue and recovery state               |
| `workout_plans`    | Workout plans and AI adaptations                |
| `training_plans`   | AI-generated 7-day plans                        |
| `posts`            | Community posts, with likes, comments and tags  |
| `achievements`     | Earned achievements                             |
| `xp_log`           | XP transaction history                          |
| `ai_insights`      | Generated AI insights                           |
| `user_insights`    | User-facing insight cards                       |
| `ai_sessions`      | AI session analytics                            |
| `user_memory`      | Persistent AI memory                            |
| `yara_events`      | Proactive AI events                             |
| `reports`          | User support reports                            |
| `subscriptions`    | Subscription information                        |

</details>

<details>
<summary><b>Main database functions</b></summary>
<br>

| Function                               | Purpose                                      |
| -------------------------------------- | -------------------------------------------- |
| `get_user_full_activity_summary(uuid)` | Retrieves 30-day activity averages           |
| `get_user_nutrition_summary(uuid)`     | Retrieves nutrition history and macro totals |
| `get_user_workout_summary(uuid)`       | Retrieves recent workout sessions            |
| `get_user_body_metrics_history(uuid)`  | Retrieves body-metric history                |
| `get_user_ai_history(uuid)`            | Retrieves AI coaching history                |
| `log_water_ml()`                       | Atomically updates water intake              |
| `log_sleep_data()`                     | Records sleep data                           |
| `increment_steps()`                    | Atomically increments daily steps            |
| `award_xp()`                           | Awards XP and updates user progression       |
| `check_achievements()`                 | Evaluates achievement conditions             |
| `get_user_level_info()`                | Retrieves level information                  |
| `add_user_memory()`                    | Stores an AI memory                          |
| `get_user_memory()`                    | Retrieves relevant user memory               |
| `delete_user_memory()`                 | Removes stored memory                        |
| `get_pending_yara_events()`            | Retrieves pending proactive events           |
| `consume_yara_events()`                | Marks events as consumed                     |
| `get_insights_data(uuid, period)`      | Retrieves data for insight generation        |
| `record_user_visit(uuid)`              | Tracks application visits and streaks        |

</details>

<details>
<summary><b>Security</b></summary>
<br>

| Mechanism                 | Implementation                                        |
| ------------------------- | ----------------------------------------------------- |
| **Authentication**        | Supabase Auth with email/password and JWT             |
| **Authorization**         | Role-based access control                             |
| **Row-Level Security**    | `auth.uid()` policies on the tables named above       |
| **API Key Isolation**     | Server-side AI keys stored in Edge Function secrets   |
| **CORS**                  | Shared CORS configuration across Edge Functions       |
| **Input Validation**      | JSON parsing, enum validation and length restrictions |
| **Error Containment**     | Database trigger exception handling                   |
| **Rate Limiting**         | Supabase sign-in limits, and 15 Alexi questions a minute |
| **Privileged Operations** | Controlled `SECURITY DEFINER` RPCs                    |

> **Known limitation:** the food scanner calls Gemini from the phone, so its API key ships inside the app. Move that call behind an Edge Function before a public release.

</details>

<details>
<summary><b>State management in the mobile app</b></summary>
<br>

| Store              | Type          | Persistence             | Main Data                     |
| ------------------ | ------------- | ----------------------- | ----------------------------- |
| `AuthContext`      | React Context | AsyncStorage / Supabase | Authentication state          |
| `TodayContext`     | React Context | Supabase                | Daily goals and tracking      |
| `MilestoneContext` | React Context | Supabase                | Streaks and achievements      |
| `scheduleStore`    | Pub/Sub       | AsyncStorage            | Workout schedule              |
| `eventBus`         | Pub/Sub       | Not persisted           | Temporary cross-screen events |

</details>

## Tech stack

<picture><source media="(max-width: 600px)" srcset="assets/readme/tech-stack-m.svg"><img src="assets/readme/tech-stack.svg" alt="Tech stack. Mobile: React Native, Expo 54, JavaScript, TypeScript, MediaPipe, Jest. Web: Next.js 14, React 18, TypeScript, Tailwind CSS, Framer Motion, GSAP. Watch: Kotlin, Compose, Wear OS. Backend: Supabase, PostgreSQL 17, Deno 2, TypeScript. AI: Groq, GPT-OSS, Whisper, Gemini, MediaPipe." width="100%"/></picture>

Which AI model does what:

| Job | Model | Runs on |
| --- | --- | --- |
| Coaching with your data, and 7-day plans | GPT-OSS 120B | Groq |
| Quick chat and insight cards | GPT-OSS 20B | Groq |
| Speech to text | Whisper large v3 turbo | Groq |
| Food photos | Gemini 2.5 Flash, with 2.0 Flash as backup | Google |
| Body tracking | MediaPipe Pose | The phone |

## Skills learned

<picture><source media="(max-width: 600px)" srcset="assets/readme/skills-m.svg"><img src="assets/readme/skills.svg" alt="Eight skills learned: AI that takes action, grounding AI in data, computer vision, database design, security, one backend for three apps, planning for failure, and design and teamwork." width="100%"/></picture>

See them in the code:

| Skill | Where to look |
| --- | --- |
| AI that takes action | [`ai-assistant/memory.ts`](supabase/functions/ai-assistant/memory.ts), with 35 tests in [`index_test.ts`](supabase/functions/ai-assistant/index_test.ts) |
| Grounding AI in data | [`ai-assistant/index.ts`](supabase/functions/ai-assistant/index.ts) |
| Computer vision | [`ai_coach.html`](mobile-frontend/assets/ai_coach.html) and [`WorkoutActive.js`](mobile-frontend/screens/workout/WorkoutActive.js) |
| Database design | [Event triggers](supabase/migrations/20260411000000_yara_proactive_events.sql) and [all migrations](supabase/migrations) |
| Security | [Checks inside database functions](supabase/migrations/20260525000001_rpc_auth_guards.sql) and [admin access rules](frontend/middleware.ts) |
| Planning for failure | [`foodScannerApi.js`](mobile-frontend/services/foodScannerApi.js): database, then local list, then Open Food Facts |

## Run it yourself

You need Node.js 18+, the [Supabase CLI](https://supabase.com/docs/guides/cli), a Supabase project, a [Groq](https://console.groq.com) API key and a [Gemini](https://aistudio.google.com) API key.

> **Before you start:** the migrations here build on an existing BodyQ database. Core tables such as `profiles`, `daily_activity`, `food_logs` and `workout_sessions` are not in them yet, so an empty Supabase project needs those tables first. The community tables are in `migration_community.sql`, which `db push` skips because of its name, so run that file in the SQL editor.

**1. Get the code**

```bash
git clone https://github.com/Israadaassi1/BodyQ.git
cd BodyQ
```

**2. Set up the backend**

```bash
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase secrets set GROQ_API_KEY=your_key ADMIN_SECRET=your_secret
supabase functions deploy
```

**3. Start the website:** create `frontend/.env.local` (see below), then

```bash
cd frontend
npm install
npm run dev
```

**4. Start the mobile app:** create `mobile-frontend/.env` (see below), then, from the `BodyQ` folder,

```bash
cd mobile-frontend
npm install
npx expo start
```

<details>
<summary><b>Environment variables</b></summary>
<br>

| File or place | Variable | Used for |
| --- | --- | --- |
| `frontend/.env.local` | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project address |
| | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase key |
| | `SUPABASE_SERVICE_ROLE_KEY` | Admin database access, server only. Never expose it |
| | `GROQ_API_KEY` | Web onboarding plan |
| `mobile-frontend/.env` | `EXPO_PUBLIC_SUPABASE_URL` | Supabase project address |
| | `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase key |
| | `EXPO_PUBLIC_GEMINI_API_KEY` | Food photo recognition |
| Supabase secrets | `GROQ_API_KEY` | Alexi, plans and insights |
| | `ADMIN_SECRET` | Generating insights for all users at once |
| | `ALLOWED_ORIGINS` | Websites allowed to call the functions |

</details>

<details>
<summary><b>Repository structure</b></summary>
<br>

```text
BodyQ/
├── mobile-frontend/     Phone app (React Native, Expo)
│   ├── screens/         One file per screen
│   ├── services/        Calls to Supabase, AI and food data
│   ├── context/, store/ Shared state
│   └── assets/ai_coach.html   Posture coach
├── frontend/            Website and admin dashboard (Next.js)
│   └── app/dashboard/   Admin pages
├── supabase/
│   ├── functions/       AI Edge Functions (Deno)
│   └── migrations/      Database changes
├── marketing/demo-video/  Demo video and its source
├── docs/                All documentation, start at docs/README.md
└── assets/readme/       Images on this page (source/build.py draws the diagrams)
```

The watch app's source code is not in this repository yet.

</details>

**Go deeper:** [All documentation](docs/README.md) · [All 39 features](docs/product/Features.md) · [Technical reference](docs/architecture/TECHNICAL_REFERENCE.md) · [Backend guide](docs/architecture/BAAS_SUPABASE_BACKEND.md) · [Posture AI explained](docs/ai/POSTURE_AI_PRESENTATION.md) · [Feature map](docs/product/FEATURE_MAP.md) · [Team](docs/Team.md)
