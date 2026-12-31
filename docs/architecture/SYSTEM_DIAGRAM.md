# BodyQ — System Architecture & Data Flow Diagram

## 1. High-Level System Overview

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                    CLIENTS                                              │
│                                                                                         │
│  ┌──────────────────────┐  ┌──────────────────────────────┐  ┌───────────────────────┐  │
│  │    MOBILE APP        │  │         WEB APP              │  │   WATCH APP           │  │
│  │  React Native/Expo   │  │       Next.js 14             │  │   (Future)            │  │
│  │                      │  │                              │  │                       │  │
│  │  • Home Dashboard    │  │  / Marketing Landing Page    │  │  • Step sync          │  │
│  │  • Training Hub      │  │  /app/* End-User Views       │  │  • Heart rate         │  │
│  │  • Nutrition/Scanner │  │  /dashboard/* Admin Console  │  │  • Notifications      │  │
│  │  • Yara AI Chat      │  │  /login, /signup, /403       │  │                       │  │
│  │  • Insights/Reports  │  │                              │  │                       │  │
│  │  • Profile/Settings  │  │                              │  │                       │  │
│  │  • Posture AI        │  │                              │  │                       │  │
│  │  • Community         │  │                              │  │                       │  │
│  └──────────┬───────────┘  └──────────────┬───────────────┘  └───────────┬───────────┘  │
│             │                             │                              │               │
│             │ @supabase/supabase-js       │ @supabase/ssr                │ (planned)     │
│             │ JWT Bearer + AsyncStorage   │ Cookies + SSR                │               │
└─────────────┼─────────────────────────────┼──────────────────────────────┼───────────────┘
              │                             │                              │
              ▼                             ▼                              ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                                                                                         │
│                              SUPABASE PLATFORM                                          │
│                                                                                         │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐ │
│  │                            SUPABASE AUTH                                            │ │
│  │                                                                                     │ │
│  │   • Email/password signup & login          • JWT access tokens (1hr expiry)         │ │
│  │   • Session management                     • Refresh token rotation                 │ │
│  │   • auth.users table (built-in)            • auth.uid() → used by all RLS policies  │ │
│  └─────────────────────────────────────────────────────────────────────────────────────┘ │
│                                         │                                               │
│                                         │ JWT validated on every request                │
│                                         ▼                                               │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐ │
│  │                         EDGE FUNCTIONS (Deno 2)                                     │ │
│  │                                                                                     │ │
│  │  ┌─────────────────────┐  ┌─────────────────────┐  ┌────────────────────────────┐  │ │
│  │  │   ai-assistant      │  │   onboarding-plan   │  │  generate-user-insights    │  │ │
│  │  │   (850+ lines)      │  │                     │  │                            │  │ │
│  │  │                     │  │  • Takes onboarding  │  │  • Single user or batch    │  │ │
│  │  │  Three modes:       │  │    answers           │  │  • Fetches stats via RPC   │  │ │
│  │  │                     │  │  • Generates 7-day   │  │  • Calls Groq 8b           │  │ │
│  │  │  1. Voice STT       │  │    training plan     │  │  • Stores in user_insights │  │ │
│  │  │     (Whisper)       │  │  • Calls Groq 70b    │  │  • Rule-based fallback     │  │ │
│  │  │  2. Multi-turn chat │  │  • JSON repair logic │  │                            │  │ │
│  │  │     (8b model)      │  │  • Pre-auth (no JWT) │  └────────────────────────────┘  │ │
│  │  │  3. RAG coaching    │  │                     │                                   │ │
│  │  │     (70b model)     │  └─────────────────────┘  ┌────────────────────────────┐  │ │
│  │  │                     │                           │     yara-insights          │  │ │
│  │  │  RAG pipeline:      │                           │                            │  │ │
│  │  │  • Classify query   │                           │  • Takes pre-computed stats │  │ │
│  │  │  • Fetch 5 RPCs ║   │                           │  • Calls Groq 8b           │  │ │
│  │  │  • Fetch memory     │                           │  • Returns 4 insight cards  │  │ │
│  │  │  • Fetch events     │                           │                            │  │ │
│  │  │  • Build prompt     │                           └────────────────────────────┘  │ │
│  │  │  • Call Groq 70b    │                                                           │ │
│  │  │  • Extract memories │                                                           │ │
│  │  │  • Execute actions  │                                                           │ │
│  │  │  • Consume events   │                                                           │ │
│  │  └────────┬────────────┘                                                           │ │
│  │           │ service_role key (bypasses RLS)                                        │ │
│  └───────────┼────────────────────────────────────────────────────────────────────────┘ │
│              │                                                                          │
│              ▼                                                                          │
│  ┌─────────────────────────────────────────────────────────────────────────────────────┐ │
│  │                     POSTGRESQL DATABASE                                             │ │
│  │                                                                                     │ │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │ │
│  │   │                        RLS (Row-Level Security)                              │   │ │
│  │   │                                                                             │   │ │
│  │   │   Every user-scoped table enforces: auth.uid() = user_id                    │   │ │
│  │   │   Exception: foods table (shared catalog, RLS disabled)                     │   │ │
│  │   │   Exception: reports table (admin read policy for support dashboard)         │   │ │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │ │
│  │                                                                                     │ │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │ │
│  │   │                     15+ RPC FUNCTIONS (SECURITY DEFINER)                    │   │ │
│  │   │                                                                             │   │ │
│  │   │   Data Aggregation          Atomic Writes         Gamification              │   │ │
│  │   │   ─────────────────         ─────────────         ────────────              │   │ │
│  │   │   get_insights_data         increment_steps       award_xp                  │   │ │
│  │   │   get_user_full_activity    log_water_ml          check_achievements        │   │ │
│  │   │   get_user_nutrition        log_sleep_data        get_all_achievements      │   │ │
│  │   │   get_user_workout                                get_user_level_info       │   │ │
│  │   │   get_user_body_metrics     Memory CRUD                                     │   │ │
│  │   │   get_user_ai_history       ───────────           Session                   │   │ │
│  │   │                             add_user_memory       ───────                   │   │ │
│  │   │   Events                    get_user_memory       record_user_visit         │   │ │
│  │   │   ──────                    delete_user_memory                              │   │ │
│  │   │   get_pending_yara_events                                                   │   │ │
│  │   │   consume_yara_events                                                       │   │ │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │ │
│  │                                                                                     │ │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │ │
│  │   │                     3 DATABASE TRIGGERS                                     │   │ │
│  │   │                                                                             │   │ │
│  │   │   workout_sessions  ──►  yara_detect_workout_events()                       │   │ │
│  │   │     AFTER INSERT/UPDATE    → first_workout_of_week                          │   │ │
│  │   │     OF ended_at            → workout_streak_milestone (3/7/14/30 days)      │   │ │
│  │   │                                                                             │   │ │
│  │   │   daily_activity    ──►  yara_detect_activity_events()                      │   │ │
│  │   │     AFTER INSERT/UPDATE    → water_target_hit (≥2000ml)                     │   │ │
│  │   │                            → sleep_low_streak_2day (<6h × 2 nights)         │   │ │
│  │   │                                                                             │   │ │
│  │   │   body_metrics      ──►  yara_detect_body_metrics_events()                  │   │ │
│  │   │     AFTER INSERT           → weight_logged (with delta vs previous)         │   │ │
│  │   │                                                                             │   │ │
│  │   │   All triggers write to yara_events table                                   │   │ │
│  │   │   All triggers swallow exceptions (never break the parent write)            │   │ │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │ │
│  │                                                                                     │ │
│  │   ┌─────────────────────────────────────────────────────────────────────────────┐   │ │
│  │   │                          TABLES (18+)                                       │   │ │
│  │   │                                                                             │   │ │
│  │   │   IDENTITY            DAILY TRACKING        NUTRITION                       │   │ │
│  │   │   ────────            ──────────────         ─────────                       │   │ │
│  │   │   auth.users (PK)     daily_activity         foods (shared, no RLS)         │   │ │
│  │   │   profiles (1:1)      body_metrics           food_logs                      │   │ │
│  │   │                                              calorie_targets                │   │ │
│  │   │                                                                             │   │ │
│  │   │   WORKOUTS            AI & GAMIFICATION      ADMIN                          │   │ │
│  │   │   ────────            ─────────────────      ─────                          │   │ │
│  │   │   workout_sessions    ai_insights            reports                        │   │ │
│  │   │   workout_exercises   user_insights                                         │   │ │
│  │   │   muscle_fatigue      user_memory                                           │   │ │
│  │   │   training_plans      yara_events                                           │   │ │
│  │   │                       achievements                                          │   │ │
│  │   │                       xp_log                                                │   │ │
│  │   └─────────────────────────────────────────────────────────────────────────────┘   │ │
│  └─────────────────────────────────────────────────────────────────────────────────────┘ │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
              │                              │                           │
              │                              │                           │
              ▼                              ▼                           ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                              EXTERNAL SERVICES                                          │
│                                                                                         │
│  ┌──────────────────────────┐  ┌───────────────────────┐  ┌──────────────────────────┐  │
│  │       GROQ API           │  │   GOOGLE GEMINI API   │  │  GITHUB EXERCISE DB      │  │
│  │                          │  │                       │  │                          │  │
│  │  GPT-OSS 120B            │  │  Food photo           │  │  800+ exercises          │  │
│  │   → Yara coaching       │  │  recognition          │  │  Images from CDN         │  │
│  │   → Onboarding plans    │  │                       │  │                          │  │
│  │                          │  │  Nutritional          │  │  3s timeout →            │  │
│  │  GPT-OSS 20B             │  │  estimation           │  │  fallback to local       │  │
│  │   → Insight cards       │  │                       │  │  exercises.json           │  │
│  │   → Quick queries       │  │  Called from mobile   │  │                          │  │
│  │                          │  │  client directly      │  │                          │  │
│  │  Whisper v3 Turbo       │  │  (security concern)   │  │                          │  │
│  │   → Voice transcription │  │                       │  │                          │  │
│  └──────────────────────────┘  └───────────────────────┘  └──────────────────────────┘  │
│                                                                                         │
└─────────────────────────────────────────────────────────────────────────────────────────┘
```


## 2. Yara RAG Pipeline — Detailed Data Flow

```
  USER (mobile or web)
    │
    │  "What should I eat today?"
    │  + userId + clientContext (today's snapshot)
    ▼
┌──────────────────────────────────────────────────────────────────────┐
│                    ai-assistant Edge Function                        │
│                                                                      │
│   STEP 1: CLASSIFY QUERY                                            │
│   ┌──────────────────────────────────────────────────────────────┐   │
│   │  classifyQuery("what should I eat today?")                   │   │
│   │  → { activity: false, nutrition: true, workout: false,       │   │
│   │      body: false, history: false }                           │   │
│   └──────────────────────────────────────────────────────────────┘   │
│                              │                                       │
│   STEP 2: PARALLEL RETRIEVAL │                                       │
│   ┌──────────────────────────┴───────────────────────────────────┐   │
│   │                                                              │   │
│   │   ┌─────────────────────┐  Skipped (not relevant to query):  │   │
│   │   │ get_user_nutrition  │  • get_user_full_activity_summary  │   │
│   │   │ _summary            │  • get_user_workout_summary        │   │
│   │   │                     │  • get_user_body_metrics_history    │   │
│   │   │ → avg calories      │  • get_user_ai_history             │   │
│   │   │ → avg protein       │                                    │   │
│   │   │ → recent meals      │  Always fetched:                   │   │
│   │   │ → macro targets     │  ┌────────────────────────────┐    │   │
│   │   └─────────────────────┘  │ fetchUserMemory (30 facts) │    │   │
│   │                            │ fetchPendingYaraEvents     │    │   │
│   │                            └────────────────────────────┘    │   │
│   └──────────────────────────────────────────────────────────────┘   │
│                              │                                       │
│   STEP 3: CONSTRAINT DERIVATION                                     │
│   ┌──────────────────────────┴───────────────────────────────────┐   │
│   │  deriveConstraintsFromMemory(memories)                       │   │
│   │                                                              │   │
│   │  Memory: "user is vegan"                                     │   │
│   │  → AVOID: meat, fish, poultry, eggs, dairy, honey, whey     │   │
│   │                                                              │   │
│   │  Memory: "left knee injury"                                  │   │
│   │  → AVOID: squats, lunges, box jumps, jump squats (14 items)  │   │
│   └──────────────────────────────────────────────────────────────┘   │
│                              │                                       │
│   STEP 4: PROMPT ASSEMBLY                                           │
│   ┌──────────────────────────┴───────────────────────────────────┐   │
│   │  buildPrompt() assembles sections in order:                  │   │
│   │                                                              │   │
│   │  1. System identity    "You are Yara, a personal AI coach"   │   │
│   │  2. Tone profile       motivational / strict / friendly      │   │
│   │  3. Action grammar     COMMAND:{} syntax rules               │   │
│   │  4. Hard constraints   Injury/diet deny-lists                │   │
│   │  5. Proactive signals  Pending events from triggers          │   │
│   │  6. Rules              Response formatting instructions      │   │
│   │  7. Memory extraction  MEMORIES:[] output format             │   │
│   │  8. User profile       Name, goal, stats, preferences        │   │
│   │  9. Long-term memory   Known facts about this user           │   │
│   │  10. Today's snapshot  Live calories, water, sleep, meals    │   │
│   │  11. 30-day summaries  Activity, nutrition, workouts, body   │   │
│   │  12. Coaching history  Last 3 AI responses                   │   │
│   │  13. User question     "What should I eat today?"            │   │
│   └──────────────────────────────────────────────────────────────┘   │
│                              │                                       │
│   STEP 5: LLM CALL          │                                       │
│   ┌──────────────────────────┴───────────────────────────────────┐   │
│   │  Groq API → GPT-OSS 120B                                     │   │
│   │  max_tokens: 400, temperature: 0.7                           │   │
│   └──────────────────────────┬───────────────────────────────────┘   │
│                              │                                       │
│   STEP 6: RESPONSE PROCESSING                                      │
│   ┌──────────────────────────┴───────────────────────────────────┐   │
│   │                                                              │   │
│   │  Raw LLM output:                                             │   │
│   │  "You've got 800 kcal and 45g protein left today. Try        │   │
│   │   grilled tofu with quinoa and roasted vegetables — that     │   │
│   │   covers about 450 kcal and 30g protein in one meal.         │   │
│   │   COMMAND:{"action":"log_food","name":"grilled tofu",...}    │   │
│   │   MEMORIES:[{"category":"preference","fact":"likes tofu"}]"  │   │
│   │                                                              │   │
│   │  6a. extractMemoriesFromResponse()                           │   │
│   │      → Parse MEMORIES:[] line                                │   │
│   │      → Store via add_user_memory RPC                         │   │
│   │      → Strip from visible reply                              │   │
│   │                                                              │   │
│   │  6b. extractActionsFromResponse()                            │   │
│   │      → Parse COMMAND:{} lines                                │   │
│   │      → Validate against whitelist (6 allowed actions)        │   │
│   │      → Execute via executeActions() → DB writes              │   │
│   │      → Strip from visible reply                              │   │
│   │                                                              │   │
│   │  6c. consumeYaraEvents()                                     │   │
│   │      → Mark surfaced events as consumed                      │   │
│   │                                                              │   │
│   │  6d. Save to ai_insights table (coaching history cache)      │   │
│   └──────────────────────────┬───────────────────────────────────┘   │
│                              │                                       │
└──────────────────────────────┼───────────────────────────────────────┘
                               │
                               ▼
                          USER sees:
                          "You've got 800 kcal and 45g protein left
                           today. Try grilled tofu with quinoa..."
                          (clean text, no COMMAND/MEMORIES markers)
```


## 3. Entity Relationship Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          auth.users (Supabase built-in)                  │
│                          PK: id (uuid)                                  │
└─────────────────────────────────┬───────────────────────────────────────┘
                                  │
                                  │ 1:1
                                  ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                              profiles                                   │
│─────────────────────────────────────────────────────────────────────────│
│  id (PK, FK → auth.users)                                               │
│  full_name, goal, activity_level, gender                                │
│  height_cm, weight_kg, target_weight_kg                                 │
│  experience, equipment, diet_pref                                       │
│  sleep_quality, stress_level, assistant_tone                            │
│  xp_current, xp_total, level                    ◄── award_xp() writes  │
│  login_streak, longest_streak, last_login_date   ◄── record_user_visit()│
│  role (user / admin / super_admin)                                      │
│  last_active                                                            │
└─────────────────────────────────┬───────────────────────────────────────┘
                                  │
          ┌───────────┬───────────┼───────────┬───────────┬──────────┐
          │           │           │           │           │          │
          ▼           ▼           ▼           ▼           ▼          ▼

┌─────────────┐ ┌───────────┐ ┌──────────┐ ┌──────────┐ ┌────────┐ ┌─────────┐
│daily_activity│ │body_metrics│ │food_logs │ │workout_  │ │user_   │ │training_│
│─────────────│ │───────────│ │──────────│ │sessions  │ │memory  │ │plans    │
│user_id (FK) │ │user_id    │ │user_id   │ │──────────│ │────────│ │─────────│
│date (unique │ │weight_kg  │ │food_id ──┼─┤user_id   │ │user_id │ │user_id  │
│  w/ user_id)│ │body_fat_  │ │consumed_ │ │started_at│ │category│ │(unique) │
│steps        │ │  pct      │ │  at      │ │ended_at  │ │fact    │ │plan_json│
│water_ml     │ │recorded_  │ │meal_type │ │calories_ │ │fact_   │ │(JSONB)  │
│sleep_hours  │ │  at       │ │quantity_ │ │  burned  │ │ normal-│ │         │
│sleep_quality│ │           │ │  grams   │ │notes     │ │ ized   │ │         │
│calories_    │ │           │ │          │ │          │ │(gen'd) │ │         │
│  burned     │ │   TRIGGER:│ │          │ │  TRIGGER:│ │        │ │         │
│last_step_   │ │   weight_ │ │          │ │  workout_│ │UNIQUE: │ │         │
│  sync       │ │   logged  │ │          │ │  streak, │ │user_id+│ │         │
│             │ │           │ │          │ │  first_of│ │fact_   │ │         │
│   TRIGGER:  │ │           │ │          │ │  _week   │ │normal  │ │         │
│   water_hit,│ │           │ │          │ │          │ │        │ │         │
│   sleep_low │ │           │ │          │ │          │ │        │ │         │
└─────────────┘ └───────────┘ └─────┬────┘ └────┬─────┘ └────────┘ └─────────┘
                                    │           │
                              FK ───┘           │ 1:many
                              ▼                 ▼
                     ┌──────────────┐  ┌──────────────────┐
                     │    foods     │  │workout_exercises  │
                     │──────────────│  │──────────────────│
                     │id (PK)      │  │workout_session_id │
                     │name         │  │  (FK)             │
                     │calories_    │  │                   │
                     │  per_100g   │  │                   │
                     │protein_     │  │                   │
                     │  per_100g   │  │                   │
                     │carbs_per_   │  │                   │
                     │  100g       │  │                   │
                     │fat_per_100g │  │                   │
                     │source       │  │                   │
                     │             │  │                   │
                     │ NO RLS      │  │                   │
                     │ (shared)    │  │                   │
                     └──────────────┘  └──────────────────┘


  ┌──────────────────────────────────────────────────────────────────┐
  │                    AI & GAMIFICATION TABLES                       │
  │                    (all FK → auth.users, all RLS enabled)         │
  │                                                                  │
  │  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐ │
  │  │ ai_insights   │  │user_insights │  │     yara_events        │ │
  │  │──────────────│  │──────────────│  │────────────────────────│ │
  │  │insight_type  │  │insight_type  │  │event_type              │ │
  │  │message       │  │message       │  │payload (JSONB)         │ │
  │  │period        │  │icon, color   │  │severity                │ │
  │  │source        │  │              │  │  (info/celebrate/warn) │ │
  │  │is_read       │  │              │  │dedupe_key              │ │
  │  │              │  │              │  │consumed_at             │ │
  │  │ Cache of     │  │ Dashboard    │  │                        │ │
  │  │ Yara replies │  │ insight cards│  │ Written by triggers,   │ │
  │  └──────────────┘  └──────────────┘  │ read by ai-assistant   │ │
  │                                      └────────────────────────┘ │
  │  ┌──────────────┐  ┌──────────────┐  ┌────────────────────────┐ │
  │  │ achievements  │  │   xp_log     │  │   muscle_fatigue       │ │
  │  │──────────────│  │──────────────│  │────────────────────────│ │
  │  │achievement_id│  │source        │  │muscle_name             │ │
  │  │name          │  │amount        │  │fatigue_pct             │ │
  │  │description   │  │description   │  │                        │ │
  │  │icon          │  │              │  │ Updated after each     │ │
  │  │xp_reward     │  │ Audit trail  │  │ workout                │ │
  │  │earned_at     │  │ of all XP    │  │                        │ │
  │  │              │  │ grants       │  │                        │ │
  │  │UNIQUE:       │  │              │  │                        │ │
  │  │user+achiev_id│  │              │  │                        │ │
  │  └──────────────┘  └──────────────┘  └────────────────────────┘ │
  │                                                                  │
  │  ┌──────────────┐  ┌──────────────┐                              │
  │  │calorie_      │  │   reports    │                              │
  │  │  targets     │  │──────────────│                              │
  │  │──────────────│  │issue_type    │                              │
  │  │calorie_target│  │subject       │                              │
  │  │protein_target│  │details       │                              │
  │  │carbs_target  │  │status (open/ │                              │
  │  │fat_target    │  │ in_progress/ │                              │
  │  │              │  │ resolved)    │                              │
  │  └──────────────┘  └──────────────┘                              │
  └──────────────────────────────────────────────────────────────────┘
```


## 4. Data Flow — Trigger → Event → Yara Pipeline

```
  USER ACTION                     DATABASE TRIGGER                    YARA CONVERSATION
  ───────────                     ────────────────                    ─────────────────

  Complete a workout              workout_sessions
  (ended_at set)          ──►     AFTER INSERT/UPDATE
                                        │
                                        ▼
                                  yara_detect_workout_events()
                                  ┌─────────────────────────┐
                                  │ Count consecutive days   │
                                  │ with completed workouts  │
                                  │                         │
                                  │ streak = 7?             │
                                  │ → write to yara_events: │
                                  │   type: workout_streak  │
                                  │   severity: celebrate   │         Next time user
                                  │   dedupe: streak:7:date │  ──►   talks to Yara:
                                  └─────────────────────────┘
                                                                      get_pending_yara_events()
                                                                              │
                                                                              ▼
                                                                      Injected into prompt as:
                                                                      "PROACTIVE SIGNALS:
                                                                       [celebrate] 7-day
                                                                       workout streak hit"
                                                                              │
                                                                              ▼
                                                                      Yara says: "By the way,
                                                                      you've hit a 7-day streak
                                                                      — that's real consistency"
                                                                              │
                                                                              ▼
                                                                      consume_yara_events()
                                                                      (won't repeat next time)


  Log 2000ml water                daily_activity
  (water_ml ≥ 2000)       ──►     AFTER INSERT/UPDATE ──► water_target_hit event

  Sleep < 6h two nights           daily_activity
  in a row                ──►     AFTER INSERT/UPDATE ──► sleep_low_streak_2day warning

  Log new weight                  body_metrics
                          ──►     AFTER INSERT       ──► weight_logged event (with delta)
```


## 5. Action Execution Flow

```
  USER: "Log 500ml of water for me"
    │
    ▼
  ai-assistant Edge Function
    │
    ├─► Groq LLM generates response:
    │   "Done! I've added 500ml to your water log.
    │    COMMAND:{"action":"log_water","amount":500}"
    │
    ├─► extractActionsFromResponse()
    │   → Parses: { action: "log_water", params: { amount: 500 } }
    │   → Validates: "log_water" is in ALLOWED_ACTION_TYPES ✓
    │
    ├─► executeActions()
    │   → Reads daily_activity for today
    │   → Adds 500 to water_ml (or creates row)
    │   → Returns: { ok: true, detail: "water total 1750ml today" }
    │
    ├─► DB trigger fires: yara_detect_activity_events()
    │   → If water_ml ≥ 2000 → creates water_target_hit event
    │
    ├─► Strip COMMAND line from visible reply
    │
    └─► Return to user:
        {
          response: "Done! I've added 500ml to your water log.",
          actions: [{ ok: true, action: "log_water", detail: "water total 1750ml" }],
          executed: ["log_water"]
        }
    │
    ▼
  Mobile app receives response
    → eventBus.emit("WATER_LOGGED")
    → Home screen WaterTracker refreshes
    → Calorie ring / TodayContext updates


  ALLOWED ACTIONS (whitelist):
  ┌──────────────┬──────────────────────────────────────────────┐
  │ log_water    │ Add ml to daily_activity.water_ml            │
  │ log_sleep    │ Upsert sleep_hours on daily_activity         │
  │ log_weight   │ Insert into body_metrics                     │
  │ log_food     │ Find/create food → insert food_log           │
  │ log_workout  │ Insert workout_session + award XP            │
  │ forget_fact  │ Delete matching rows from user_memory        │
  └──────────────┴──────────────────────────────────────────────┘
```
