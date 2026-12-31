# BodyQ Backend-as-a-Service (BaaS) — How Supabase Runs the Backend

**Date:** 2026-05-07  
**Scope:** How Supabase handles all backend responsibilities for BodyQ — database, authentication, edge functions, RPCs, RLS, triggers, and how every piece orchestrates with the mobile and web frontends.

---

## Table of Contents

1. [What is BaaS and Why Supabase](#1-what-is-baas-and-why-supabase)
2. [Architecture Overview](#2-architecture-overview)
3. [Supabase Client Setup](#3-supabase-client-setup)
4. [Authentication Flow](#4-authentication-flow)
5. [Database Schema — All Tables](#5-database-schema--all-tables)
6. [Row-Level Security (RLS)](#6-row-level-security-rls)
7. [RPCs (Remote Procedure Calls) — All Stored Functions](#7-rpcs--all-stored-functions)
8. [Database Triggers](#8-database-triggers)
9. [Edge Functions — All Serverless Functions](#9-edge-functions--all-serverless-functions)
10. [How Everything Orchestrates — Feature Workflows](#10-how-everything-orchestrates--feature-workflows)
11. [Migration History](#11-migration-history)
12. [Environment & Secrets](#12-environment--secrets)

---

## 1. What is BaaS and Why Supabase

**Backend-as-a-Service (BaaS)** means the entire backend — database, authentication, serverless functions, file storage, and real-time subscriptions — is provided as a managed cloud service. There is no custom backend server to build, deploy, or maintain.

**BodyQ uses Supabase** as its BaaS provider. Supabase is an open-source Firebase alternative built on top of PostgreSQL. It provides:

- **PostgreSQL database** — Full relational database with joins, constraints, indexes, triggers, and stored functions (RPCs).
- **Auth** — Email/password signup, JWT access tokens, automatic token refresh.
- **Edge Functions** — Serverless TypeScript/Deno functions deployed to Supabase's edge network. Used for AI calls (Groq), data processing, and anything that needs server-side secrets.
- **Row-Level Security (RLS)** — Database-level access control. On a table with RLS enabled and an ownership policy, a signed-in user can only reach their own rows, whatever the client sends. See [section 6](#6-row-level-security-rls) for which tables this repo covers.
- **Supabase JS Client** — The `@supabase/supabase-js` SDK that the mobile and web apps use to talk to all of the above.

The key advantage: the mobile app talks **directly** to the database (via the Supabase client) for reads and writes, and to edge functions for anything that needs server-side logic or secrets. There is no Express/Django/Rails server in between.

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────┐
│           Mobile App (Expo / RN)            │
│                                             │
│  supabase.from('table')...   ← Direct DB    │
│  supabase.rpc('function')    ← Stored Fn    │
│  supabase.functions.invoke() ← Edge Fn      │
│  supabase.auth.signUp()      ← Auth         │
└──────────────────┬──────────────────────────┘
                   │ HTTPS (JWT in Authorization header)
                   ▼
┌─────────────────────────────────────────────┐
│              Supabase Cloud                 │
│                                             │
│  ┌─────────┐  ┌──────────┐  ┌───────────┐   │
│  │  Auth   │  │ PostgREST│  │  Edge Fns │   │
│  │ Service │  │(REST→SQL)│  │  (Deno)   │   │
│  └────┬────┘  └─────┬────┘  └─────┬─────┘   │
│       │             │             │         │
│       ▼             ▼             ▼         │
│  ┌──────────────────────────────────────┐   │
│  │          PostgreSQL Database         │   │
│  │  Tables + RLS + RPCs + Triggers      │   │
│  └──────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
                   │
                   ▼ (Edge functions call external APIs)
          ┌────────────────┐
          │   Groq Cloud   │
          │  (LLM + STT)   │
          └────────────────┘
```

**How a typical request flows:**

1. Mobile app calls `supabase.rpc('get_daily_dashboard_v5', { p_user_id: userId })`.
2. The Supabase JS client sends an HTTPS POST to `https://<project>.supabase.co/rest/v1/rpc/get_daily_dashboard_v5` with the user's JWT in the `Authorization` header.
3. PostgREST (Supabase's REST-to-SQL gateway) verifies the JWT, sets `auth.uid()` to the user's ID, and executes the stored function.
4. Functions marked `SECURITY DEFINER` run with the owner's rights and are **not** limited by RLS, so each one has to check `auth.uid()` itself. Direct table queries are limited by RLS where a policy exists.
5. The function aggregates data across multiple tables and returns a single JSON object.
6. PostgREST sends the JSON response back to the mobile app.

---

## 3. Supabase Client Setup

**File:** `mobile-frontend/lib/supabase.ts`

The mobile app creates a single Supabase client instance used everywhere:

```typescript
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,       // Persist session tokens to device storage
    autoRefreshToken: true,      // Automatically refresh expired JWTs
    persistSession: true,        // Keep session across app restarts
    detectSessionInUrl: false,   // Not a web app, no URL-based auth
  },
});
```

- **`SUPABASE_URL`** — The project's API endpoint (from `.env` as `EXPO_PUBLIC_SUPABASE_URL`).
- **`SUPABASE_ANON_KEY`** — The project's anonymous/public API key. It is meant to be public, but it is only safe if every table it can reach has RLS enabled and every `SECURITY DEFINER` function checks the caller.
- **Session management** — When the app goes to background, auto-refresh stops. When it returns to foreground, auto-refresh restarts.

There is also an `invokeEdgePublic()` helper that calls edge functions via raw `fetch()` as a JWT-error fallback.

The **web frontend** uses a similar setup via `@supabase/ssr` with cookie-based sessions for Next.js SSR compatibility.

---

## 4. Authentication Flow

Supabase Auth handles all authentication. No custom auth server exists.

**Signup:**
1. User enters email + password on the SignUp screen.
2. `supabase.auth.signUp({ email, password })` creates a row in `auth.users` (Supabase's internal auth table).
3. A corresponding row is inserted into the `profiles` table with the user's ID.
4. A JWT access token (1-hour expiry) and refresh token are returned and stored in AsyncStorage.

**Login:**
1. `supabase.auth.signInWithPassword({ email, password })` returns tokens.
2. `AuthContext` subscribes to `onAuthStateChange` to reactively update the UI.
3. On login, `record_user_visit(userId)` RPC is called to track the login streak.

**Session Persistence:**
- Tokens are stored in AsyncStorage (mobile) or cookies (web).
- Auto-refresh runs while the app is foregrounded.
- If a token expires mid-request, the Supabase client automatically refreshes it.

**Role-Based Access (Web Dashboard):**
- The Next.js `middleware.ts` checks `profiles.role` — only `admin` or `super_admin` can access `/dashboard/*` routes.

---

## 5. Database Schema — All Tables

### Core User Tables

| Table              | Purpose                             | Key Columns |
|--------------------|-------------------------------------|---------------------------------------------------------------------------|
| `profiles`         | User profile, preferences, level/XP | `id` (= auth.users.id), `full_name`, `goal`, `activity_level`, `height_cm`, `weight_kg`, `gender`, `assistant_tone`, `experience`, `equipment`, `diet_pref`, `sleep_quality`, `stress_level`, `xp_current`, `xp_total`, `level`, `login_streak`, `longest_streak`, `last_login_date`, `role` |
| `daily_activity`   | One row per user per day            | `user_id`, `date`, `steps`, `water_ml`, `sleep_hours`, `sleep_quality`, `calories_burned`, `last_step_sync` |
| `calorie_targets`  | Per-user calorie and macro targets  | `user_id`, `calorie_target` / `daily_calories`, `protein_target`, `carbs_target`, `fat_target` |

### Nutrition Tables

| Table        | Purpose                          | Key Columns |
|--------------|----------------------------------|----------------------------------------------------------------------------|
| `foods`      | Global food nutritional database | `id`, `name`, `calories_per_100g`, `protein_per_100g`, `carbs_per_100g`, `fat_per_100g`, `source` |
| `food_logs`  | Per-user meal log entries        | `user_id`, `food_id` (FK → foods), `consumed_at`, `meal_type` (breakfast/lunch/dinner/snack), `quantity_grams` |

### Workout Tables

| Table               | Purpose                             | Key Columns |
|---------------------|-------------------------------------|-------------------------------------------------------------|
| `workout_sessions`  | Completed workout records           | `user_id`, `started_at`, `ended_at`, `calories_burned`, `notes` |
| `workout_exercises` | Exercises within a session          | `workout_session_id`, exercise details |
| `workout_plans`     | Admin-curated or AI-generated plans | `exercises` (JSON), metadata |
| `training_plans`    | One AI-generated plan per user      | `user_id` (unique), `plan_json` (JSONB) |
| `muscle_fatigue`    | Per-muscle recovery tracking        | `user_id`, `muscle_name`, `fatigue_pct` |

### Body & Health Tables

| Table | Purpose | Key Columns |
|---|---|---|
| `body_metrics` | Weight and body composition log | `user_id`, `weight_kg`, `body_fat_pct`, `recorded_at` |

### AI & Coaching Tables

| Table         | Purpose                      | Key Columns |
|---------------|------------------------------|-------------------------------------------------------------------------|
| `ai_insights` | Cached AI coaching responses | `user_id`, `insight_type`, `message`, `source` (yara/rag), `is_read`, `period` |
| `user_insights` | Yara sidebar insight cards | `user_id`, `insight_type`, `message`, `icon`, `color` |
| `user_memory` | Cross-session memory facts | `user_id`, `category`, `fact`, `fact_normalized` (generated), `last_used_at` |
| `yara_events` | Proactive event queue | `user_id`, `event_type`, `payload` (JSONB), `severity`, `dedupe_key`, `consumed_at` |
| `chat_messages` | Chat history persistence | `user_id`, `role` (user/assistant), `content` |

### Gamification Tables

|    Table       |         Purpose              | Key Columns                                                                                            |
|----------------|------------------------------|------------------------------------------------------------------------------------------------------ -|
| `achievements` | Earned achievements per user | `user_id`, `achievement_id` (unique per user), `name`, `description`, `icon`, `xp_reward`, `earned_at` |
| `xp_log`       | XP transaction history       | `user_id`, `source`, `amount`, `description`                                                           |

### Admin & Support Tables

|    Table  |        Purpose         |             Key Columns                                                             |
|-----------|------------------------|-------------------------------------------------------------------------------------|
| `reports` | In-app problem reports | `user_id`, `issue_type`, `subject`, `details`, `status` (open/in_progress/resolved) |

---

## 6. Row-Level Security (RLS)

RLS makes the database itself enforce who can read and change each row, even if a client sends a malicious query. It only protects tables where it is switched on.

**Covered by SQL files in this repo**

| Who can access | Tables |
|---|---|
| Only the row's owner | `daily_activity`, `food_logs`, `calorie_targets`, `training_plans`, `muscle_fatigue`, `daily_metrics`, `ai_insights`, `user_insights`, `user_memory`, `yara_events`, `achievements`, `xp_log` |
| The owner, plus admins (read only) | `reports` |
| All signed-in users can read; only the author can change | `posts`, `post_comments`, `post_likes`, `post_tags` |
| All signed-in users can read and add | `foods` |

**Not covered by any SQL file in this repo**

These were set up directly in the Supabase dashboard. Confirm there that RLS is on and that the policies are right:

- Personal data: `profiles`, `workout_sessions`, `workout_exercises`, `body_metrics`, `workout_plans`, `milestone_unlocks`, `user_reports`
- Messages and friends: `messages`, `conversation_participants`, `chat_messages`, `friend_requests`
- Admin and billing: `subscriptions`, `ai_sessions`, `notifications`, `support_tickets`, `audit_log`
- Shared content: `exercises`
- Storage bucket: `report-pdfs`

**Standard pattern (tables only the owner can access):**

```sql
ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_manage_own_<table>"
  ON <table> FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)       -- Read filter
  WITH CHECK (auth.uid() = user_id); -- Write filter
```

**Special cases:**

| Table | Policy | Reason |
|---|---|---|
| `foods` | Read and insert for signed-in users | Shared food database. RLS was off at first and was enabled by `20260525000000_fix_foods_rls.sql`. Only the service role can edit or delete. |
| `achievements` | SELECT only | Users can read their own. INSERT/UPDATE/DELETE only via `SECURITY DEFINER` functions (`check_achievements`, `award_achievement`). Prevents client-side achievement cheating. |
| `reports` | Users manage own + admins read all | Users can CRUD their own reports. Admins/super_admins can read all reports for the support dashboard. |
| `yara_events` | SELECT only | Users can read their own. Writes happen only via database triggers (server-side). |

---

## 7. RPCs — All Stored Functions

RPCs (Remote Procedure Calls) are PostgreSQL stored functions that the client calls via `supabase.rpc('function_name', { params })`. They run server-side with `SECURITY DEFINER` (owner privileges) and `SET search_path = public` (prevents injection).

### Daily Activity RPCs

| RPC | Called From | What It Does |
|---|---|---|
| `increment_steps(user_id, steps, date)` | `TodayContext.js` (pedometer sync, every 30s) | Atomically adds step delta to `daily_activity`. Creates row if none exists. Awards `first_10k_steps` / `tough_walker` achievements when thresholds are crossed. Returns JSON with `success`, `total_steps`. |
| `log_water_ml(user_id, delta, date)` | `TodayContext.js` (water tracker) | Atomically adds/subtracts water ml. `ON CONFLICT` upsert ensures one row per user per day. Returns new total ml. Triggers `yara_detect_activity_events` which may create a `water_target_hit` event. |
| `log_sleep_data(user_id, hours, quality, date)` | `TodayContext.js` (sleep log) | Upserts sleep_hours and sleep_quality without touching other columns. Triggers `yara_detect_activity_events` which may create a `sleep_low_streak_2day` warning. |
| `record_user_visit(user_id)` | `AuthContext.js` (on login/session resolve) | Compares `last_login_date` to today. If consecutive day: increments `login_streak`. If gap > 1 day: resets to 1. Same day: no-op. Also upserts a zero-row in `daily_activity` so "opened the app" counts as activity. Returns streak info. |

### Dashboard & Insights RPCs

| RPC | Called From | What It Does |
|---|---|---|
| `get_daily_dashboard_v5(user_id)` | `dashboardService.js` → Home screen | Returns a single JSON object with today's complete snapshot — calories, macros, water, sleep, steps, meals, fatigue, targets. One round-trip replaces what would otherwise be 6+ separate queries. |
| `get_insights_data(user_id, period)` | `useInsights.js`, `reportService.js` | Returns aggregated stats for a time period (Week/Month/3 Months): workout count, avg calories/steps/sleep, weight delta, 42-day heatmap data (date + has_workout + calories + steps + sleep + water), 90-day activity dates for streak calculation, and the persistent login/longest streak from profiles. |

### AI Coaching RPCs

| RPC | Called From | What It Does |
|---|---|---|
| `get_user_full_activity_summary(user_id)` | `ai-assistant` edge function | 30-day averages: avg steps, sleep, water, max steps, active days. Fed into Yara's system prompt. |
| `get_user_nutrition_summary(user_id)` | `ai-assistant` edge function | 30-day nutrition averages + recent 7-day meals + calorie/macro targets from `calorie_targets`. |
| `get_user_workout_summary(user_id)` | `ai-assistant` edge function | Last 5 completed workout sessions with duration, calories burned, exercise count. |
| `get_user_body_metrics_history(user_id)` | `ai-assistant` edge function | Last 12 weight/body-fat entries from `body_metrics`. |
| `get_user_ai_history(user_id)` | `ai-assistant` edge function, `useInsights.js` | Last 12 AI coaching responses from `ai_insights`. |

### Memory RPCs

| RPC | Called From | What It Does |
|---|---|---|
| `get_user_memory(user_id, limit)` | `ai-assistant` edge function | Returns up to 30 most-recently-used facts from `user_memory` as a JSON array. |
| `add_user_memory(user_id, category, fact)` | `ai-assistant` edge function | Idempotent insert. Uses `ON CONFLICT (user_id, fact_normalized) DO UPDATE SET last_used_at = now()` to avoid duplicates. |
| `delete_user_memory(user_id, id)` | `ai-assistant` edge function (forget_fact action) | Deletes a specific memory row. |

### Proactive Events RPCs

| RPC | Called From | What It Does |
|---|---|---|
| `get_pending_yara_events(user_id, limit)` | `ai-assistant` edge function | Returns unconsumed events from `yara_events` (where `consumed_at IS NULL`). |
| `consume_yara_events(user_id, ids[])` | `ai-assistant` edge function | Marks events as surfaced by setting `consumed_at = now()` so they won't repeat. |

### Gamification RPCs

| RPC | Called From | What It Does |
|---|---|---|
| `award_xp(user_id, amount, source, description)` | `WorkoutActive.js`, `ManualWorkout.js`, `useNutrition.js`, `ExerciseInfo.js`, and internally by `check_achievements` | Adds XP to `profiles.xp_current` and `xp_total`. If XP crosses the next level threshold (`50 * level * (level-1)`), increments `profiles.level`. Logs the XP transaction in `xp_log`. Returns JSON with `leveled_up`, old/new level, xp info. |
| `check_achievements(user_id)` | `WorkoutActive.js`, `ManualWorkout.js`, `useNutrition.js`, `ExerciseInfo.js` | Evaluates 30+ achievement conditions (first workout, 5/25/100 workouts, 10/50/200 meals, 7-day streak, 30-day streak, 10k steps, 8h sleep, perfect week, early bird, etc.). For each newly earned achievement, inserts into `achievements` and calls `award_xp`. Returns list of newly awarded achievements. |
| `award_achievement(user_id, achievement_id)` | `increment_steps()` (called internally for step milestones) | Awards a specific achievement by ID. Uses `ON CONFLICT DO NOTHING` to prevent duplicates. If actually inserted, calls `award_xp`. |
| `get_user_level_info(user_id)` | `Profile.jsx` | Returns current level, XP, and XP needed for next level. |
| `get_all_achievements(user_id)` | `Profile.jsx` | Returns the full achievement catalog (50 achievements) with `earned: true/false` for each, so the Profile screen can show locked vs unlocked badges. |

### Utility RPCs

| RPC | Called From | What It Does |
|---|---|---|
| `get_xp_for_level(level)` | Used internally by `award_xp` | Pure function: returns the XP threshold for a given level. Formula: `50 * level * (level - 1)`. |
| `search_foods(query)` | `foodScannerApi.js` | Searches the `foods` table by name for the barcode/photo scanner. |

---

## 8. Database Triggers

Triggers are PostgreSQL functions that run automatically when data changes in a table. They enable reactive behaviour without the client having to make extra calls.

### Yara Proactive Event Triggers

These create events in `yara_events` that Yara surfaces naturally in the next conversation.

| Trigger | Fires On | What It Detects |
|---|---|---|
| `workout_sessions_yara_events` | INSERT or UPDATE of `ended_at` on `workout_sessions` | **first_workout_of_week**: First completed workout in an ISO week. **workout_streak_milestone**: Consecutive workout days reaches 3, 7, 14, or 30. |
| `daily_activity_yara_events` | INSERT or UPDATE on `daily_activity` | **water_target_hit**: `water_ml` crosses 2000ml for the first time that day. **sleep_low_streak_2day**: Two consecutive nights under 6h sleep. |
| `body_metrics_yara_events` | INSERT on `body_metrics` | **weight_logged**: New weight entry with delta vs previous. Severity `celebrate` if lost 0.5+ kg. |

All trigger functions are wrapped in `EXCEPTION WHEN OTHERS THEN RETURN NEW` — a bug in a detector can never break the parent INSERT/UPDATE. Deduplication is enforced via a partial unique index on `dedupe_key`.

---

## 9. Edge Functions — All Serverless Functions

Edge functions are TypeScript functions running on Deno in Supabase's edge network. They handle anything that needs server-side secrets (API keys) or complex server-side logic.

**Shared infrastructure:** All edge functions import `corsHeaders` from `_shared/cors.ts`:
```typescript
export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
```

### 9.1 `ai-assistant` — Main AI Coach

**Files:** `supabase/functions/ai-assistant/index.ts` + `memory.ts`  
**Called by:** `aiAssistantService.js` via `supabase.functions.invoke('ai-assistant')`  
**Secrets used:** `GROQ_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`

Three request modes:

| Mode | Input | Model | What Happens |
|---|---|---|---|
| Voice transcription | `{ audioBase64, mimeType }` | `whisper-large-v3-turbo` | Sends audio to Groq Whisper API, returns `{ transcript }`. |
| Lightweight chat | `{ messages: [...] }` | `openai/gpt-oss-20b` | Forwards message history to Groq, returns `{ response }`. No data retrieval. |
| Full RAG coaching | `{ userId, query, clientContext }` | `openai/gpt-oss-120b` | The main pipeline (see below). |

**Full RAG pipeline (step by step):**

1. **Fetch profile** from `profiles` table using the service role client.
2. **Classify query** — regex patterns determine which data domains are relevant (activity, nutrition, workout, body, history).
3. **Parallel data fetch** — calls only the needed RPCs (`get_user_full_activity_summary`, `get_user_nutrition_summary`, etc.) plus always fetches `user_memory` and `yara_events`.
4. **Build system prompt** — assembles 16 sections: identity, tone, actions protocol, constraints derived from memory (injury/diet deny-lists), proactive signals, rules, user profile, memory, today's snapshot, 30-day summaries, recent workouts, body metrics, coaching history, user question.
5. **Call Groq** — sends the assembled prompt to `openai/gpt-oss-120b` (400 tokens, 0.7 temperature).
6. **Extract memories** — parses `MEMORIES:[...]` line from the response, persists new facts via `add_user_memory`.
7. **Extract and execute actions** — parses `COMMAND:{...}` lines, executes whitelisted actions (log_water, log_sleep, log_weight, log_food, log_workout, forget_fact) against the database.
8. **Consume events** — marks surfaced `yara_events` as consumed.
9. **Log response** — inserts into `ai_insights` table.
10. **Return** — cleaned response text (internal protocol lines stripped) + metadata (model, token usage, actions executed, memories added).

**Fallback:** If Groq is unavailable or keys are missing, `buildFallbackResponse()` generates a rule-based reply using the same retrieved data.

### 9.2 `yara-insights` — Insight Cards

**File:** `supabase/functions/yara-insights/index.ts`  
**Called by:** `yaraInsightsService.js` via `supabase.functions.invoke('yara-insights')`  
**Secrets used:** `GROQ_API_KEY`

Takes `{ period, stats }` (pre-aggregated by the client from `get_insights_data`). Asks `openai/gpt-oss-20b` to produce 4 tagged insight cards (Performance, Correlation, Optimization, Prediction, Recovery, Nutrition). Returns a JSON array.

### 9.3 `generate-user-insights` — Profile Insight Cards

**File:** `supabase/functions/generate-user-insights/index.ts`  
**Called by:** Mobile app or admin batch job  
**Secrets used:** `GROQ_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SECRET`

Generates 4 behavioural insight cards per user. Uses the service role to fetch stats from `get_insights_data`, `muscle_fatigue`, and `workout_sessions`. Sends a prompt to `openai/gpt-oss-20b`. Falls back to hardcoded insights if Groq fails. Replaces old insights in `user_insights` table.

**Batch mode:** `{ all: true, adminKey: '...' }` — processes all users. Requires `ADMIN_SECRET` match.

### 9.4 `onboarding-plan` — Training Plan Generator

**File:** `supabase/functions/onboarding-plan/index.ts`  
**Called by:** `aiPlanService.ts` via `supabase.functions.invoke('onboarding-plan')`  
**Secrets used:** `GROQ_API_KEY`

Takes `{ answers: { goal, gender, age, height, weight, ... } }` from the onboarding wizard. Sends a detailed prompt to `openai/gpt-oss-120b` (4096 tokens, 0.4 temperature) requesting a structured JSON training plan. Includes JSON repair logic for malformed LLM output (trailing commas, unclosed brackets).

**No auth required** — this runs during the signup flow before the user has a session.

---

## 10. How Everything Orchestrates — Feature Workflows

### 10.1 User Opens the App

```
AuthContext.resolveUser()
  │
  ├→ supabase.auth.getSession()           // Restore JWT from AsyncStorage
  ├→ supabase.rpc('record_user_visit')     // Update login streak
  │     └→ profiles: login_streak++, last_login_date = today
  │     └→ daily_activity: upsert zero-row for today (app-open counts as activity)
  │
  └→ Home screen mounts
       └→ dashboardService.getHomeSnapshot()
            └→ supabase.rpc('get_daily_dashboard_v5')
                 └→ Returns: calories, macros, water, sleep, steps, meals, fatigue, targets
```

### 10.2 User Logs Water

```
User taps +250ml on WaterTracker
  │
  └→ TodayContext.logWater(250)
       └→ supabase.rpc('log_water_ml', { delta: 250 })
            │
            ├→ daily_activity: water_ml += 250 (atomic upsert)
            ├→ TRIGGER: yara_detect_activity_events fires
            │     └→ If water_ml >= 2000 (first time today):
            │          └→ INSERT INTO yara_events (water_target_hit, celebrate)
            │
            └→ Returns new total ml → UI updates immediately
```

### 10.3 User Completes a Workout

```
User taps "Finish Workout" on WorkoutActive.js
  │
  ├→ INSERT INTO workout_sessions (user_id, started_at, ended_at, calories_burned)
  │     │
  │     └→ TRIGGER: yara_detect_workout_events fires
  │           ├→ first_workout_of_week event (if first this ISO week)
  │           └→ workout_streak_milestone event (if streak = 3/7/14/30)
  │
  ├→ UPDATE muscle_fatigue for each affected muscle group
  │
  ├→ supabase.rpc('award_xp', { amount: 50, source: 'workout' })
  │     └→ profiles: xp_current += 50, possibly level++
  │     └→ INSERT INTO xp_log
  │
  └→ supabase.rpc('check_achievements', { p_user_id })
       └→ Evaluates 30+ conditions against tables
       └→ For each newly earned: INSERT achievements + award_xp
       └→ Returns list of new achievements → celebration animation
```

### 10.4 User Logs a Meal

```
User confirms food in FoodDetail.js
  │
  ├→ supabase.from('foods').insert() or .select()    // Find or create food
  ├→ supabase.from('food_logs').insert()              // Log the meal
  ├→ eventBus.emit('MEAL_LOGGED')                     // Refresh TodayContext
  ├→ supabase.rpc('award_xp', { amount: 10, source: 'meal' })
  └→ supabase.rpc('check_achievements')               // May unlock meal_logger, meals_50, etc.
```

### 10.5 User Asks Yara a Question

```
User types "how's my nutrition today?" in YaraAssistant
  │
  └→ aiAssistantService.invokeAiAssistant({
       userId, query, clientContext: { today: { calories, macros, water, ... } }
     })
       │
       └→ supabase.functions.invoke('ai-assistant')
            │
            │ Edge function (server-side):
            ├→ SELECT * FROM profiles WHERE id = userId
            ├→ classifyQuery("how's my nutrition today?") → { nutrition: true }
            ├→ PARALLEL:
            │    ├→ supabase.rpc('get_user_nutrition_summary')
            │    ├→ supabase.rpc('get_user_memory')
            │    └→ supabase.rpc('get_pending_yara_events')
            ├→ buildPrompt() → assembles all data into system prompt
            ├→ Groq API: openai/gpt-oss-120b(prompt)
            ├→ extractMemoriesFromResponse() → persist new facts
            ├→ extractActionsFromResponse() → execute any COMMAND:s
            ├→ consumeYaraEvents() → mark events as surfaced
            ├→ INSERT INTO ai_insights (cache the response)
            └→ Return cleaned response text to mobile app
```

### 10.6 User Goes Through Onboarding

```
OnboardingGoal.js collects all answers (8-10 screens)
  │
  └→ aiPlanService.generatePlanFromEdge(answers)
       └→ supabase.functions.invoke('onboarding-plan', { body: { answers } })
            │
            │ Edge function (no auth required):
            ├→ Build detailed prompt from user answers
            ├→ Groq API: openai/gpt-oss-120b(prompt, 4096 tokens)
            ├→ Parse JSON response (with repair fallback)
            └→ Return structured plan: { intro, days[], nutritionNote, recoveryNote, motivationNote }
  │
  ├→ Save plan to training_plans table
  ├→ Save profile to profiles table
  └→ AuthContext.markOnboardingComplete() → isNewUser = false
```

### 10.7 Insights Screen Loads

```
useInsights.js mounts
  │
  ├→ supabase.rpc('get_insights_data', { period: 'Month' })
  │     └→ Returns: workout_count, avg_calories, avg_steps, avg_sleep,
  │                  weight_delta, heatmap_days[], activity_dates[],
  │                  login_streak, longest_streak
  │
  ├→ supabase.rpc('get_user_ai_history')
  │     └→ Returns last 12 AI coaching entries
  │
  └→ supabase.functions.invoke('yara-insights', { period, stats })
       └→ Groq generates 4 tagged insight cards
       └→ Displayed as cards on the Insights screen
```

### 10.8 Profile Screen Loads

```
Profile.jsx mounts
  │
  ├→ supabase.from('profiles').select(...)     // Name, goal, avatar, etc.
  ├→ supabase.rpc('get_user_level_info')        // Level, XP, XP needed
  └→ supabase.rpc('get_all_achievements')       // 50 achievements with earned status
       └→ Displays level badge, XP bar, achievement grid (locked/unlocked)
```

---

## 11. Migration History

Migrations are SQL files in `supabase/migrations/` that are applied in order to build the database schema. Each migration is idempotent (`IF NOT EXISTS`, `CREATE OR REPLACE`, `DROP ... IF EXISTS`).

| Migration | What It Does |
|---|---|
| `20260328000000_insights_rpc.sql` | Creates `ai_insights` table + `get_insights_data` v1 RPC (workout count, avg calories/steps/sleep, weight delta, heatmap, activity dates). |
| `20260402000000_insights_rpc_v2.sql` | Upgrades `get_insights_data` to include `sleep` and `water` in heatmap entries. |
| `20260405000000_yara_backend.sql` | Adds `source`/`is_read` to `ai_insights`. Creates `user_insights` table. Creates 5 AI coaching RPCs (`get_user_full_activity_summary`, `get_user_nutrition_summary`, `get_user_workout_summary`, `get_user_body_metrics_history`, `get_user_ai_history`). |
| `20260405010000_nutrition_rls.sql` | Enables RLS on `food_logs`, `daily_activity`, `calorie_targets`. Disabled RLS on `foods`, which a later migration turned back on. |
| `20260408000000_add_level_system.sql` | Adds XP/level columns to `profiles`. Creates `achievements` table, `xp_log` table. Creates `get_xp_for_level`, `award_xp`, `check_achievements` (30+ achievements), `get_user_level_info`, `get_all_achievements` RPCs. |
| `20260408000001` through `20260408000004` | Achievement bug fixes (first_workout source table, duplicate prevention, expanded catalog). |
| `20260410000000_add_increment_steps_rpc.sql` | Adds `steps`/`last_step_sync` columns to `daily_activity`. Creates `increment_steps` RPC with built-in achievement checks at 10k/20k steps. |
| `20260410010000_yara_user_memory.sql` | Creates `user_memory` table (cross-session facts). Creates `get_user_memory`, `add_user_memory`, `delete_user_memory` RPCs. |
| `20260411000000_yara_proactive_events.sql` | Creates `yara_events` table. Creates `get_pending_yara_events`, `consume_yara_events`, `_yara_record_event` RPCs. Creates 3 detector triggers on `workout_sessions`, `daily_activity`, `body_metrics`. |
| `20260411010000_login_streak_tracking.sql` | Adds `login_streak`/`longest_streak`/`last_login_date` to `profiles`. Creates `record_user_visit` RPC. Upgrades `get_insights_data` to v3 (includes persistent streak). |
| `20260417000000_create_reports_table.sql` | Creates `reports` table for in-app problem reports. |
| `20260417000100_log_water_sleep_rpcs.sql` | Creates atomic `log_water_ml` and `log_sleep_data` RPCs. Adds `sleep_quality` column to `daily_activity`. |
| `20260417001000_reports_admin_read_policy.sql` | Adds RLS policy allowing admins to read all reports. |
| `20260419000001_cleaner_achievements.sql` | Replaces `get_all_achievements` with cleaner names, descriptions, and Ionicons icon names. |
| `20260425000000_create_training_plans.sql` | Creates `training_plans` table (one AI-generated plan per user). |
| `20260507000000_fix_critical_achievements.sql` | Creates the missing `award_achievement` function that `increment_steps` depends on. Locks down achievements RLS to SELECT-only. |
| `20260507000100_add_performance_indexes.sql` | Adds composite indexes on `daily_activity`, `food_logs`, `workout_sessions`, `body_metrics` for faster queries. |
| `20260512000000_analytics_indexes_and_mrr_rpc.sql` | Adds indexes for the admin analytics pages and functions that total monthly revenue. |
| `20260525000000_fix_foods_rls.sql` | Enables RLS on `foods`: signed-in users can read and insert, only the service role can edit or delete. |
| `20260525000001_rpc_auth_guards.sql` | Stops signed-in users from calling the five AI summary functions for someone else's ID. |
| `20260525000002_food_logs_index.sql` | Adds an index on `food_logs` for nutrition summaries. |
| `20261229125945_lock_down_rpcs.sql` | Limits `SECURITY DEFINER` functions to the server, except those the apps call, which check that the caller is asking about themselves. Accepted friends can see level and achievements. |
| `20261229132956_remove_duplicate_rpcs.sql` | Removes duplicate versions of five functions that made calls ambiguous. |
| `migration_community.sql` | Creates the community tables, their policies and the `post-media` bucket. `supabase db push` skips it because the name has no timestamp, so run it by hand. |

Five more SQL files are in `mobile-frontend/supabase/migrations/`. They add `muscle_fatigue`, `daily_metrics`, `calorie_targets`, extra `profiles` columns and the `profile-images` bucket. `supabase db push` does not see that folder, so run them by hand too.

---

## 12. Environment & Secrets

### Mobile App (`.env`)

| Variable | Purpose | Sensitive? |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project API endpoint | No (public) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Supabase anonymous/public API key | No (public by design, relies on RLS) |
| `EXPO_PUBLIC_GEMINI_API_KEY` | Google Gemini key for food photos | Yes, and it ships inside the app. Move this call behind an Edge Function before a public release |

### Supabase Edge Function Secrets

These are stored in the Supabase dashboard under **Settings > Edge Functions > Secrets**. They never appear in the app bundle.

| Secret | Used By | Purpose |
|---|---|---|
| `GROQ_API_KEY` | All 4 edge functions | Authenticate with Groq Cloud API for LLM and STT |
| `SUPABASE_URL` | `ai-assistant`, `generate-user-insights` | Internal reference to the project's API |
| `SUPABASE_SERVICE_ROLE_KEY` | `ai-assistant`, `generate-user-insights` | Bypass RLS for server-side data aggregation |
| `ADMIN_SECRET` | `generate-user-insights` | Gate for batch-all-users insight generation |
| `ALLOWED_ORIGINS` | All 4 edge functions | Comma-separated websites allowed to call the functions. Defaults to local addresses |

### Web Frontend

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Same Supabase project endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Same anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Admin database access, server only. Never expose it |
| `GROQ_API_KEY` | Web onboarding plan, server only |
