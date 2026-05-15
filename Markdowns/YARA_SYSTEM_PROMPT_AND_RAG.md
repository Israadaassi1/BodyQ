# Yara AI System — System Prompt & RAG Architecture

**Date:** 2026-05-07  
**Scope:** Complete documentation of the Yara AI coaching assistant's system prompt construction, retrieval-augmented generation (RAG) pipeline, and all supporting AI edge functions.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture Diagram](#2-architecture-diagram)
3. [Edge Functions](#3-edge-functions)
4. [System Prompt Construction (ai-assistant)](#4-system-prompt-construction)
5. [RAG Pipeline — Data Retrieval Layer](#5-rag-pipeline--data-retrieval-layer)
6. [Cross-Session Memory System](#6-cross-session-memory-system)
7. [Proactive Events System](#7-proactive-events-system)
8. [Tone Profiles](#8-tone-profiles)
9. [Hard Constraint Derivation](#9-hard-constraint-derivation)
10. [Action Tool-Call Protocol](#10-action-tool-call-protocol)
11. [Memory Extraction Protocol](#11-memory-extraction-protocol)
12. [Client-Side Integration](#12-client-side-integration)
13. [Models & Parameters](#13-models--parameters)
14. [Database Tables & RPCs](#14-database-tables--rpcs)
15. [Security Architecture](#15-security-architecture)

---

## 1. Overview

Yara is an AI personal health and fitness coach embedded inside the BodyQ mobile app. The system uses a retrieval-augmented generation (RAG) architecture where real-time user data is fetched from the database at request time and injected into the system prompt, enabling the LLM to give personalised, data-grounded coaching responses.

**Key design principles:**
- The LLM (hosted on Groq) never has persistent state — all context is reconstructed per request from database RPCs.
- Sensitive API keys (Groq, HuggingFace) live exclusively in Supabase Edge Function secrets, never in the mobile app bundle.
- The system degrades gracefully: if Groq is unavailable, the edge function returns a rule-based fallback response built from the same data.
- A cross-session memory system lets Yara remember long-lived facts (injuries, dietary restrictions, preferences) across conversations.
- Database triggers detect notable events (streaks, targets hit, poor sleep) and queue them for Yara to surface proactively.

---

## 2. Architecture Diagram

```
Mobile App (React Native / Expo)
│
├─ useYaraChat.ts ──→ callYara() (groqAPI.ts)
│       [lightweight chat — llama-3.1-8b-instant]
│
├─ YaraAssistant.js ──→ aiAssistantService.js ──→ supabase.functions.invoke()
│       [full RAG pipeline — llama-3.3-70b-versatile]
│
└─ embeddingService.ts ──→ supabase.functions.invoke('embed-user-data')
        [fire-and-forget refresh after data mutations]

         │
         ▼

Supabase Edge Functions (Deno)
├── ai-assistant        (main RAG coach)
├── yara-insights       (insight cards)
├── generate-user-insights (profile cards)
├── onboarding-plan     (training plan)
└── _shared/cors.ts     (CORS headers)

         │
         ▼

Supabase PostgreSQL
├── Tables: profiles, daily_activity, food_logs, foods,
│   workout_sessions, workout_exercises, body_metrics,
│   calorie_targets, muscle_fatigue, ai_insights,
│   user_insights, user_memory, yara_events, chat_messages
│
├── RPCs: get_user_full_activity_summary, get_user_nutrition_summary,
│   get_user_workout_summary, get_user_body_metrics_history,
│   get_user_ai_history, get_user_memory, add_user_memory,
│   delete_user_memory, get_pending_yara_events,
│   consume_yara_events, get_insights_data
│
└── Triggers: yara_detect_workout_events,
    yara_detect_activity_events,
    yara_detect_body_metrics_events

         │
         ▼

Groq Cloud API
├── llama-3.3-70b-versatile  (main coaching, plans)
├── llama-3.1-8b-instant     (lightweight chat, insights)
└── whisper-large-v3-turbo   (voice transcription)
```

---

## 3. Edge Functions

### 3.1 `ai-assistant` — Main RAG Coach

**File:** `supabase/functions/ai-assistant/index.ts` + `memory.ts`

The primary AI coaching endpoint. Handles three request types:

|                     Request Shape               |                Purpose               |            Model          |
|-------------------------------------------------|--------------------------------------|---------------------------|
| `{ audioBase64, mimeType }`                     | Voice transcription (Whisper STT)    | `whisper-large-v3-turbo`  |
| `{ messages: [...] }`                           | Lightweight multi-turn chat (no RAG) | `llama-3.1-8b-instant`    |
| `{ userId, query, voiceMode?, clientContext? }` | Full RAG coaching pipeline           | `llama-3.3-70b-versatile` |


The full RAG pipeline flow:
1. Fetch user profile from `profiles` table
2. Classify the query using regex-based keyword matching (`classifyQuery`)
3. Fetch relevant data in parallel via RPCs (only the domains the query touches)
4. Fetch cross-session memories from `user_memory`
5. Fetch pending proactive events from `yara_events`
6. Assemble the full system prompt via `buildPrompt()`
7. Call Groq API with the assembled prompt
8. Post-process the response:
   - Extract and persist any `MEMORIES:[...]` facts
   - Extract and execute any `COMMAND:{...}` action tool-calls
   - Strip internal protocol lines from the visible reply
9. Consume surfaced events so they don't repeat
10. Log the response to `ai_insights` table

### 3.2 `yara-insights` — Insight Cards

**File:** `supabase/functions/yara-insights/index.ts`

Generates 4 personalised fitness insight cards for the Insights screen. 
Takes a time period and aggregated stats, asks `llama-3.1-8b-instant` to produce tagged insights (Performance, Correlation, Optimization, Prediction, Recovery, Nutrition).

### 3.3 `generate-user-insights` — Profile Insight Cards

**File:** `supabase/functions/generate-user-insights/index.ts`

Generates 4 behavioural insight cards per user using 30-day stats from the `get_insights_data` RPC plus muscle fatigue data. 
Supports single-user and batch-all-users (admin) modes. 
Uses fallback insights if Groq is unavailable. Persists results to the `user_insights` table.

### 3.4 `onboarding-plan` — Training Plan Generator

**File:** `supabase/functions/onboarding-plan/index.ts`

Generates a personalised multi-day training plan at the end of the onboarding wizard. 
Takes the full user profile (goal, metrics, experience, equipment, injuries, etc.) and produces a structured JSON plan with exercises, sets/reps, coaching tips, nutrition notes, and recovery advice. 
Uses `llama-3.3-70b-versatile` with temperature 0.4 for consistency. 
Does not require authentication (pre-auth onboarding flow).

---

## 4. System Prompt Construction

The system prompt is assembled in `buildPrompt()` (`ai-assistant/index.ts`, line 455). 
The section order is deliberate — constraints and events are placed before freeform data to stay salient in the model's attention window.

### Prompt Section Order

```
1.  IDENTITY         — "You are Yara, a personal AI health and fitness coach..."
2.  COACHING TONE    — Voice rubric, emoji policy, example opener
3.  ACTIONS          — Tool-call protocol (COMMAND:{...} syntax)
4.  VOICE MODE       — (conditional) 25-word limit, no markdown
5.  HARD CONSTRAINTS — Derived deny-lists from injuries/diet memory
6.  PROACTIVE SIGNALS — Pending yara_events to weave into reply
7.  RULES            — Behavioural instructions for the model
8.  USER PROFILE     — Name, goal, metrics, preferences
9.  LONG-TERM MEMORY — Cross-session facts grouped by category
10. TODAY'S SNAPSHOT  — Real-time daily data (calories, macros, water, sleep, fatigue)
11. ACTIVITY SUMMARY  — 30-day averages (steps, sleep, water, active days)
12. NUTRITION SUMMARY — 30-day averages + recent meals + targets
13. RECENT WORKOUTS   — Last 5 completed sessions with details
14. BODY METRICS      — Weight/body-fat history (last 12 entries)
15. COACHING HISTORY   — Last 3 AI insight entries
16. USER QUESTION      — The actual user query
```

### Complete Prompt Template (Annotated)

```
You are Yara, a personal AI health and fitness coach inside the BodyQ app.

COACHING TONE: {motivational|strict|friendly|clinical}
- Voice: {tone-specific voice rubric}
- Emoji policy: {tone-specific emoji rules}
- Example opener in this voice: {worked example}
- This tone is non-negotiable. Do not drift toward generic "cheerful coach" style.

ACTIONS (optional tool calls — use ONLY if the user explicitly asked to log/forget):
- Log water:   COMMAND:{"action":"log_water","amount":250}
- Log sleep:   COMMAND:{"action":"log_sleep","hours":<number>}
- Log weight:  COMMAND:{"action":"log_weight","weight_kg":<number>}
- Log food:    COMMAND:{"action":"log_food","name":"...","calories":...,...,"meal_type":"..."}
- Log workout: COMMAND:{"action":"log_workout","duration_minutes":...,"calories_burned":...}
- Forget fact: COMMAND:{"action":"forget_fact","fact_contains":"<substring>"}
- Put each COMMAND on its own line at the very end of your reply.
- Never emit a COMMAND for anything the user did not clearly ask for.
- Only emit COMMAND lines from the list above. Never invent new action types.
- Never reference the COMMAND line in your visible prose.

[VOICE MODE — conditional, only when voiceMode=true]
- Keep the whole spoken reply under 25 words.
- No bullets, no markdown, no emojis.
- Still use the ACTIONS grammar above for any logging the user asks for.

[HARD CONSTRAINTS — derived from injury/diet memory facts]
HARD CONSTRAINTS — these override every other rule...
- Reason: left knee injury
  AVOID: barbell back squats, front squats, hack squats, pistol squats,
         deep lunges, walking lunges, reverse lunges, step-ups, ...
- Reason: vegan diet
  AVOID: meat, fish, poultry, eggs, dairy, honey, whey protein, gelatin

[PROACTIVE SIGNALS — from yara_events table]
PROACTIVE SIGNALS (new things that happened since last conversation...):
- [celebrate] 7-day workout streak hit (through 2026-05-06).
- [warning] Two nights in a row under 6h (last: 5.5h, prior: 4.8h).

RULES:
- Prefer TODAY'S SNAPSHOT over 30-day averages for "today"/"right now" questions.
- Use LONG-TERM MEMORY silently to personalise advice. Never recite the memory list.
- HARD CONSTRAINTS override every other rule. Scan AVOID list before each suggestion.
- Weave ONE proactive signal into reply naturally. Never dump as a list.
- Reference at least 2 specific numbers from the data.
- Identify the biggest win and biggest improvement area.
- Give one concrete action for today.
- If muscle fatigue >=70%, recommend recovery for that group.
- Keep response under 180 words unless asked for a full plan.
- If meal ideas requested, suggest 2-3 options fitting remaining macros.

MEMORY EXTRACTION (very important):
- If user reveals a long-lived fact not already in memory, append:
  MEMORIES:[{"category":"<injury|medical|diet|equipment|schedule|
             preference|dislike|goal|other>",
             "fact":"<short third-person fact, max 200 chars>"}]
- Only facts relevant in a week+. Skip transient state.
- Never reference the MEMORIES line in visible reply.

USER PROFILE:
Name: {full_name}
Goal: {goal}
Activity level: {activity_level}
Experience: {experience}
Equipment available: {equipment}
Diet preference: {diet_pref}
Weight: {weight_kg} kg  |  Height: {height_cm} cm  |  Gender: {gender}
Baseline sleep quality: {sleep_quality}
Baseline stress level: {stress_level}

LONG-TERM MEMORY ABOUT THIS USER (use silently):
- injury: left knee injury from basketball
- diet: vegan; allergic to shellfish
- equipment: home gym with dumbbells and pull-up bar
- schedule: trains mornings before work, rest days Wednesday and Sunday

TODAY'S SNAPSHOT (2026-05-07):
Calories: 1240 / 2200 kcal (56%)
Protein: 68 / 150 g (45%)
Carbs: 145 / 250 g (58%)
Fat: 38 / 65 g (58%)
Water: 1500 / 2500 ml (60%)
Calories burned (workouts today): 320 kcal
Sleep last night: 7.2 h (quality 8/10)
Muscle fatigue: Chest 72%, Triceps 55%, Front Delts 45%
Meals logged today: breakfast: Oats, banana, protein shake (420 kcal) |
                    lunch: Rice, tofu, broccoli (580 kcal)

ACTIVITY & SLEEP SUMMARY (last 30 days):
Avg daily steps: 8,420
Avg sleep: 7.1 h/night
Avg water intake: 2,100 ml/day
Active days: 22 / 30
Best step day: 14,200

NUTRITION SUMMARY (last 30 days):
Avg daily calories: 2,050 kcal
Avg protein: 128 g/day
Avg carbs: 220 g/day
Avg fat: 58 g/day
Days with food logged: 24 / 30
Calorie target: 2200 kcal
Protein target: 150 g
Recent meals:
- 2026-05-07 [breakfast]: Oats, banana, protein shake
- 2026-05-06 [dinner]: Grilled chicken, sweet potato, broccoli
...

RECENT WORKOUTS:
- Mon, May 5: 45 min, 320 kcal, 6 exercises, avg posture N/A/100
- Sat, May 3: 55 min, 410 kcal, 7 exercises, avg posture N/A/100
...

BODY METRICS HISTORY:
- May 5: 78.2 kg
- Apr 28: 78.8 kg, 18.5% body fat
...

RECENT AI COACHING HISTORY:
- May 5 [workout]: Your push day was solid...
...

USER QUESTION: {the user's actual message}
```

---

## 5. RAG Pipeline — Data Retrieval Layer

The RAG system uses a **keyword-based query classification** approach to selectively fetch only the data domains relevant to the user's question, minimising database load and prompt token count.

### 5.1 Query Classification

`classifyQuery()` (`index.ts`, line 296) uses regex patterns to determine which data domains to fetch:

| Flag        | Regex Pattern                                                                  | Triggers RPC                     |
|-------------|--------------------------------------------------------------------------------|----------------------------------|
| `activity`  | `step\|walk\|sleep\|rest\|water\|hydrat\|activ\|cardio\|move\|calori`          | `get_user_full_activity_summary` |
| `nutrition` | `eat\|food\|protein\|calori\|nutrition\|meal\|diet\|macro\|carb\|fat\|vitamin` | `get_user_nutrition_summary` |
| `workout`   | `workout\|exercise\|train\|gym\|lift\|run\|set\|rep\|weight\|muscle\|strength\|push\|pull\|squat\|bench` | `get_user_workout_summary` |
| `body`      | `weight\|bmi\|body\|fat\|lean\|mass\|progress\|gain\|lose\|physique`           | `get_user_body_metrics_history` |
| `history`   | `last time\|previously\|before\|history\|remember\|told\|said\|advice`         | `get_user_ai_history` |

**Always fetched** (regardless of classification): user profile, cross-session memories, pending yara_events.

**Always available** (from client context): today's snapshot (calories, macros, water, sleep, muscle fatigue, meals).

### 5.2 Database RPCs (Data Sources)

Each RPC is a `SECURITY DEFINER` stored function that aggregates data into a single JSON round-trip.

| RPC | Returns | Time Window |
|---|---|---|
| `get_user_full_activity_summary(uuid)` | avg steps, sleep, water, max steps, active days | 30 days |
| `get_user_nutrition_summary(uuid)` | avg calories/protein/carbs/fat, logged days, targets, recent meals | 30 days (meals: 7 days) |
| `get_user_workout_summary(uuid)` | last 5 completed sessions with duration, calories, exercises | Recent 5 |
| `get_user_body_metrics_history(uuid)` | weight and body fat entries | Last 12 entries |
| `get_user_ai_history(uuid)` | previous AI coaching responses | Last 12 entries |
| `get_user_memory(uuid, limit)` | cross-session memory facts | All (ordered by last_used_at) |
| `get_pending_yara_events(uuid, limit)` | unconsumed proactive event signals | Pending only |
| `get_insights_data(uuid, period)` | workout count, avg calories/steps/sleep, weight delta, heatmap, streaks | Configurable period |

### 5.3 Client-Side Context (Today's Snapshot)

The mobile app sends `clientContext.today` with the request, containing real-time intra-day data:

```typescript
{
  date: string,
  calories_eaten: number,    calorie_target: number,
  protein_eaten: number,     protein_target: number,
  carbs_eaten: number,       carbs_target: number,
  fat_eaten: number,         fat_target: number,
  water_ml: number,          water_target_ml: number,
  calories_burned: number,
  sleep_hours: number | null,
  sleep_quality: number | null,
  muscle_fatigue: Array<{ muscle: string, pct: number }>,
  meals: Array<{ meal_type: string, foods: string, calories?: number }>
}
```

This is injected into the prompt as the `TODAY'S SNAPSHOT` section, which the model is instructed to prefer over 30-day averages for "today"/"right now" questions.

### 5.4 Fallback Responses

If the Groq API is unavailable or misconfigured, `buildFallbackResponse()` generates a rule-based reply using the same retrieved data. It pattern-matches the query to provide basic coaching for meal plans, sleep, water, and general queries.

---

## 6. Cross-Session Memory System

**Files:** `ai-assistant/memory.ts`, migration `20260410010000_yara_user_memory.sql`

### 6.1 Purpose

Allows Yara to remember long-lived facts about each user across separate conversations, without the user having to repeat themselves.

### 6.2 Memory Categories

| Category | Example Facts |
|---|---|
| `injury` | "left knee injury from basketball" |
| `medical` | "type 2 diabetes, on metformin" |
| `diet` | "vegan", "allergic to shellfish" |
| `equipment` | "home gym with dumbbells and pull-up bar" |
| `schedule` | "trains mornings before work, rest days Wed and Sun" |
| `preference` | "prefers compound movements over isolation" |
| `dislike` | "hates running, dislikes burpees" |
| `goal` | "training for a 10K in September" |
| `other` | anything else long-lived |

### 6.3 Storage

The `user_memory` table uses a normalised fact column (`fact_normalized = lower(fact)` as a generated stored column) with a unique constraint on `(user_id, fact_normalized)` to prevent duplicates. The `add_user_memory` RPC is idempotent — on conflict it updates `last_used_at` instead of inserting a duplicate.

### 6.4 Extraction Flow

1. The model is instructed to append `MEMORIES:[{...}]` on a final line if the user reveals a durable fact.
2. `extractMemoriesFromResponse()` in `memory.ts` parses this line via regex.
3. Each extracted fact is validated (category must be in the allowed set, fact must be <= 240 chars).
4. `storeMemoryFact()` calls the `add_user_memory` RPC to persist.
5. The `MEMORIES:` line is stripped from the visible reply before returning to the user.

### 6.5 Retrieval Flow

1. `fetchUserMemory()` calls `get_user_memory` RPC (returns up to 30 most-recently-used facts).
2. `buildMemorySection()` groups facts by category into a bullet list.
3. The model is instructed to use memories silently — never recite them unless the user asks "what do you remember about me".

### 6.6 Forgetting

The user can ask Yara to forget a fact. The model emits a `COMMAND:{"action":"forget_fact","fact_contains":"..."}` action, which calls `delete_user_memory` RPC after finding matching rows via `ILIKE`.

---

## 7. Proactive Events System

**Files:** `ai-assistant/index.ts`, `ai-assistant/memory.ts`, migration `20260411000000_yara_proactive_events.sql`

### 7.1 Purpose

Detect notable user events at the database level and queue them so Yara can mention them naturally during the next conversation, creating a sense of awareness and continuity.

### 7.2 Event Types

| Event Type | Trigger Table | Condition | Severity |
|---|---|---|---|
| `first_workout_of_week` | `workout_sessions` | First completed workout in an ISO week | `celebrate` |
| `workout_streak_milestone` | `workout_sessions` | Consecutive workout days hits 3, 7, 14, or 30 | `celebrate` |
| `water_target_hit` | `daily_activity` | `water_ml` crosses 2000ml threshold | `celebrate` |
| `sleep_low_streak_2day` | `daily_activity` | Two consecutive nights under 6h sleep | `warning` |
| `weight_logged` | `body_metrics` | New weight entry (with delta vs previous) | `celebrate` (if -0.5kg) or `info` |

### 7.3 Architecture

- **Database triggers** fire on INSERT/UPDATE of the source tables.
- Triggers call `_yara_record_event()`, which inserts into `yara_events` with deduplication via `dedupe_key`.
- Triggers are wrapped in `EXCEPTION WHEN OTHERS THEN RETURN NEW` so detector bugs never break the parent INSERT.
- The `ai-assistant` edge function fetches pending events via `get_pending_yara_events` RPC.
- Events are injected into the prompt as `PROACTIVE SIGNALS` with severity tags.
- The model is instructed to weave the most relevant ONE into its reply naturally.
- After the response is generated, events are marked consumed via `consume_yara_events` RPC.

---

## 8. Tone Profiles

The system supports 4 tone profiles, configurable per-user via `profiles.assistant_tone`:

| Tone | Voice | Emoji Policy | Example Opener |
|---|---|---|---|
| **motivational** (default) | Energetic, upbeat, encouraging. Short punchy sentences. Celebrate wins. | At most one celebratory emoji | "Big day ahead — you already crushed X, now let's stack one more win." |
| **strict** | Direct, no-nonsense, coach-sergeant. Lead with deficit then fix. No pep talk. | Zero emojis. Ever. | "You missed protein by 38g. Fix it this meal — here is how." |
| **friendly** | Warm, conversational, like a supportive friend who knows the science. | At most one warm emoji (optional) | "Hey Israa, I saw you logged a late workout — how is the energy holding up today?" |
| **clinical** | Precise, evidence-based, neutral register. Leads with numbers. No motivational language. | Zero emojis. Ever. | "Average protein intake is tracking 22% below target over the past 7 days..." |

The tone rubric includes a worked opener example and an explicit policy statement: "This tone is non-negotiable. Do not drift toward generic 'cheerful coach' style." This level of mechanical specificity was found necessary because soft instructions don't reliably change llama-3.3-70b's voice.

---

## 9. Hard Constraint Derivation

**File:** `ai-assistant/memory.ts` — `deriveConstraintsFromMemory()`

Turns memory facts into concrete deny-lists that the model cannot misinterpret. This was implemented to fix a compliance bug where plain-English rules like "respect injuries" were too soft — the model prescribed lunges despite a knee injury.

### 9.1 Joint/Injury Rules

| Pattern | Forbidden Exercises |
|---|---|
| `knee` | barbell back squats, front squats, hack squats, pistol squats, deep/walking/reverse lunges, step-ups, box jumps, jump squats, wall sits, Bulgarian split squats, depth jumps, running sprints |
| `shoulder` | overhead press, military press, push press, handstand push-ups, upright rows, behind-the-neck press, kipping pull-ups, snatches, jerks |
| `lower back / lumbar / sciatica` | conventional deadlifts, bent-over rows, good mornings, barbell back squats, Jefferson curls, weighted sit-ups, Russian twists with load |
| `wrist` | front squats, push-ups on flat palms, barbell cleans, planche holds, full-plank burpees, handstands |
| `ankle / achilles` | box jumps, jump rope, jump squats, depth jumps, sprinting, plyometric lunges |
| `hip` | deep barbell squats, heavy hip thrusts, high kicks, weighted lateral lunges, pigeon pose holds |
| `elbow` | skull crushers, close-grip bench press, heavy curls, triceps dips |

### 9.2 Dietary Rules

| Pattern | Forbidden Foods |
|---|---|
| `vegan` | meat, fish, poultry, eggs, dairy, honey, whey protein, gelatin |
| `vegetarian` | meat, fish, poultry, gelatin |
| `lactose / dairy-free` | milk, cheese, yogurt, whey protein, cream, butter, ice cream |
| `gluten-free / celiac` | wheat, bread, pasta, barley, rye, couscous, seitan |
| `nut allergy` | peanuts, almonds, cashews, walnuts, pistachios, nut butters, trail mix |
| `halal` | pork, alcohol, non-halal meat |
| `kosher` | pork, shellfish, mixing meat and dairy |

These constraints are injected as `HARD CONSTRAINTS` in the prompt, positioned before all other rules to maximise compliance.

---

## 10. Action Tool-Call Protocol

Yara can execute real actions on behalf of the user by emitting `COMMAND:{...}` lines at the end of a reply. The edge function parses, validates, executes, and strips these before returning the visible text.

### 10.1 Available Actions

| Action | Parameters | What It Does |
|---|---|---|
| `log_water` | `amount` (ml, default 250) | Upserts into `daily_activity.water_ml` |
| `log_sleep` | `hours` | Upserts into `daily_activity.sleep_hours` |
| `log_weight` | `weight_kg` | Inserts into `body_metrics` |
| `log_food` | `name, calories, protein_g, carbs_g, fat_g, meal_type` | Creates/finds food in `foods`, inserts into `food_logs` |
| `log_workout` | `duration_minutes, calories_burned` | Inserts into `workout_sessions` + awards 50 XP |
| `forget_fact` | `fact_contains` | Deletes matching rows from `user_memory` |

### 10.2 Safety Rules (In Prompt)

- Only emit COMMAND lines for actions the user explicitly asked for.
- Only use the whitelisted action types — never invent new ones.
- Never reference the COMMAND line in visible prose.
- Never write action names as bare text in the reply.

### 10.3 Processing Flow

1. `extractActionsFromResponse()` parses `COMMAND:{...}` lines via regex.
2. Each action is validated against `ALLOWED_ACTION_TYPES`.
3. `executeActions()` runs validated actions against the database.
4. Results are returned in the response as `actions: [{ok, action, detail}]`.
5. All COMMAND/MEMORIES lines and stray action-name text are stripped from the visible reply.

---

## 11. Memory Extraction Protocol

Built into the RULES section of the system prompt. The model is instructed to:

1. Detect when the user reveals a long-lived fact (injuries, allergies, equipment owned, weekly schedule, strong preferences/dislikes, durable goals).
2. Append a `MEMORIES:[{...}]` JSON line at the very end of the reply.
3. Use one of the 9 allowed categories: `injury`, `medical`, `diet`, `equipment`, `schedule`, `preference`, `dislike`, `goal`, `other`.
4. Write facts in third person, max 200 characters.
5. Skip transient state like "I'm tired today" or "I ate pasta for lunch".
6. Never reference the MEMORIES line in the visible reply.

---

## 12. Client-Side Integration

### 12.1 Chat Hook — `useYaraChat.ts`

The primary chat interface hook. Manages messages, input state, typing indicator, and chat history persistence.

**Two chat paths:**
- **Lightweight chat** via `callYara()` in `groqAPI.ts`: Uses the Groq API directly from the client with `llama-3.1-8b-instant`. The system prompt is built client-side from the user's onboarding profile. Suitable for quick conversational exchanges.
- **Full RAG** via `aiAssistantService.js` then `supabase.functions.invoke('ai-assistant')`: Sends `userId`, `query`, and `clientContext` to the edge function for the complete RAG pipeline with server-side data retrieval, memory, events, and actions.

**Schedule detection:** The hook detects schedule-related keywords (e.g., "weekly plan", "meal plan") and injects a `SCHEDULE_SYSTEM_INJECTION` prompt that instructs the model to return structured JSON with a 7-day plan including exercises, meals, sleep/steps/water targets per day.

### 12.2 Service Layer — `aiAssistantService.js`

Wraps the edge function invocation with error handling and JWT fallback. If the primary invocation fails with a JWT error, it retries via `invokeEdgePublic()`. Also provides `sanitizeAiAssistantText()` which strips any leaked internal protocol lines (COMMAND:, MEMORIES:, action names).

### 12.3 Chat Persistence — `chatService.ts`

Stores chat history in the `chat_messages` table (user_id, role, content). Loads last 20 messages on mount for conversation continuity.

### 12.4 Client-Side System Prompts — `groqAPI.ts`

For the lightweight chat path, three system prompt builders exist:

| Builder | Used By | Profile Shape |
|---|---|---|
| `buildYaraSystem(profile)` | `callYara()` | Onboarding answers (age, goal, injuries list, equipment, focus areas, etc.) |
| `buildYaraCoachSystem(profile, targets)` | `callYaraCoach()` | Supabase profile (full_name, goal, height_cm, weight_kg, calorie targets) |
| `buildPrompt(answers)` | `generateAIPlan()` | Onboarding answers — generates a training plan JSON |

All share the same Yara voice identity: "Conversational, human, coach-like. No AI stiffness. Short paragraphs. Plain language. Like a coach texting back."

---

## 13. Models & Parameters

| Use Case | Model | Max Tokens | Temperature | Notes |
|---|---|---|---|---|
| Full RAG coaching | `llama-3.3-70b-versatile` | 400 | 0.7 | Primary Yara responses |
| Lightweight chat | `llama-3.1-8b-instant` | 512 | default | Quick conversational replies |
| Insight card generation | `llama-3.1-8b-instant` | 700 | default | JSON array output |
| Training plan generation | `llama-3.3-70b-versatile` | 4096 | 0.4 | Structured JSON output |
| Schedule generation | `llama-3.3-70b-versatile` | 4096 | 0.3 | JSON with `response_format` |
| Voice transcription | `whisper-large-v3-turbo` | — | — | Groq Whisper API |

---

## 14. Database Tables & RPCs

### Tables

| Table | Purpose | Migration |
|---|---|---|
| `ai_insights` | Cached AI coaching responses | `20260328000000_insights_rpc.sql` |
| `user_insights` | Yara sidebar insight cards | `20260405000000_yara_backend.sql` |
| `user_memory` | Cross-session memory facts | `20260410010000_yara_user_memory.sql` |
| `yara_events` | Proactive event queue | `20260411000000_yara_proactive_events.sql` |
| `chat_messages` | Chat history persistence | (separate migration) |
| `profiles` | User profile and preferences | (core migration) |
| `daily_activity` | Daily steps, sleep, water | (core migration) |
| `food_logs` | Meal logging entries | (core migration) |
| `foods` | Food nutritional database | (core migration) |
| `workout_sessions` | Completed workout records | (core migration) |
| `body_metrics` | Weight and body composition | (core migration) |
| `calorie_targets` | Per-user calorie/macro targets | (core migration) |
| `muscle_fatigue` | Per-muscle fatigue tracking | (core migration) |

### RPCs (Stored Functions)

| RPC | Purpose | Migration |
|---|---|---|
| `get_insights_data(uuid, text)` | Aggregated stats for insight generation | `20260328000000_insights_rpc.sql` |
| `get_user_full_activity_summary(uuid)` | 30-day activity/sleep/water averages | `20260405000000_yara_backend.sql` |
| `get_user_nutrition_summary(uuid)` | 30-day nutrition averages + recent meals | `20260405000000_yara_backend.sql` |
| `get_user_workout_summary(uuid)` | Last 5 completed workouts | `20260405000000_yara_backend.sql` |
| `get_user_body_metrics_history(uuid)` | Last 12 weight/body-fat entries | `20260405000000_yara_backend.sql` |
| `get_user_ai_history(uuid)` | Last 12 AI coaching responses | `20260405000000_yara_backend.sql` |
| `get_user_memory(uuid, int)` | Fetch cross-session memory facts | `20260410010000_yara_user_memory.sql` |
| `add_user_memory(uuid, text, text)` | Idempotent memory fact insert | `20260410010000_yara_user_memory.sql` |
| `delete_user_memory(uuid, uuid)` | Delete a memory fact | `20260410010000_yara_user_memory.sql` |
| `get_pending_yara_events(uuid, int)` | Fetch unconsumed proactive events | `20260411000000_yara_proactive_events.sql` |
| `consume_yara_events(uuid, uuid[])` | Mark events as surfaced | `20260411000000_yara_proactive_events.sql` |

---

## 15. Security Architecture

| Concern | Mitigation |
|---|---|
| **API key exposure** | Groq API key stored in Supabase Edge Function secrets only. Never in mobile bundle. |
| **Data isolation** | All RPCs use `SECURITY DEFINER` with `SET search_path = public`. RLS policies on all user-facing tables enforce `auth.uid() = user_id`. |
| **Prompt injection** | Internal protocol lines (COMMAND:, MEMORIES:) are stripped from visible output on both server (`extractActionsFromResponse`, `extractMemoriesFromResponse`) and client (`cleanAiText`, `sanitizeAiAssistantText`). |
| **Action whitelisting** | Only 6 action types are allowed (`ALLOWED_ACTION_TYPES`). Unknown actions are silently dropped. |
| **Memory safety** | Facts are capped at 240 chars. Categories must be in the allowed set. Deduplication via normalized unique constraint. |
| **Event safety** | Trigger functions are wrapped in `EXCEPTION WHEN OTHERS THEN RETURN NEW` — a detector bug can never break the parent INSERT. Deduplication via partial unique index on `dedupe_key`. |
| **JWT fallback** | `aiAssistantService.js` catches JWT errors and retries via public invocation to handle session expiry gracefully. |
| **Admin-only operations** | Batch insight generation (`all: true`) requires an `ADMIN_SECRET` match. |
