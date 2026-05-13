# BodyQ - Academic Technical Presentation

**Duration:** 20-25 minutes + Q&A  
**Format:** Slide-based technical presentation with system demonstration  
**Audience:** Academic panel / faculty evaluators  
**Scope:** Technical design, implementation methodology, and engineering decisions

---

## SLIDE 1 — Title & Team Introduction (30 sec)

**Title:** BodyQ: Design and Implementation of an AI-Augmented Health and Fitness Platform with Cross-Session Contextual Coaching

**Subtitle:** A Full-Stack Information Systems Capstone Project

**Visuals:** Clean academic slide, university branding, project logo, team member names and roles

### Speech Sample

> "Good morning. We are presenting BodyQ, a full-stack health and fitness platform that integrates large language model capabilities with event-driven database architecture to deliver personalized, context-aware coaching. Our project explores how modern serverless infrastructure, combined with advances in generative AI, can be applied to the domain of personal health management. Over the next twenty minutes, we will walk you through the problem formulation, our system architecture, key implementation decisions and the trade-offs behind them, a live demonstration, and our reflections on what we learned."

---

## SLIDE 2 — Problem Formulation & Motivation (1.5 min)

**Content:**
- **Domain context:** The global fitness app market is projected to reach $30B+ by 2030, yet user retention remains a persistent challenge — studies report 75%+ abandonment within 30 days
- **Core research question:** How can we design a health tracking system that maintains contextual awareness across user sessions and delivers proactive, personalized coaching without requiring a dedicated backend server?
- **Identified gaps in existing solutions:**
  1. **Fragmented data silos** — users manage separate applications for workouts, nutrition, sleep, and step counting, with no unified data model
  2. **Stateless interaction models** — most fitness apps treat each session independently; the system has no persistent understanding of the user's history, constraints, or preferences
  3. **Reactive-only engagement** — conventional apps log data passively but lack mechanisms to detect meaningful patterns and initiate coaching proactively
  4. **Generic recommendations** — plans and advice are either fully static or require manual professional input to personalize

**Visuals:** Diagram illustrating the fragmented app landscape vs. the unified approach

### Speech Sample

> "To motivate our project, we began by examining a fundamental tension in the fitness technology space. Despite the proliferation of health and fitness applications, user retention rates remain remarkably low. Research consistently shows that over seventy-five percent of users abandon fitness apps within the first month.
>
> We identified four structural gaps in existing solutions that contribute to this problem. First, users are forced to manage fragmented data across multiple applications — one for workouts, another for nutrition, a third for sleep tracking — with no unified view of their health. Second, most systems are stateless: they treat each user session independently, with no persistent memory of past interactions, preferences, or constraints. Third, these applications are fundamentally reactive — they log data when the user provides it, but they do not detect meaningful patterns or initiate engagement on their own. And fourth, the recommendations they offer are either entirely generic or require costly human professional involvement.
>
> This led us to our central design question: can we build a system that maintains contextual awareness across sessions, operates on a unified data model, and delivers proactive coaching ?"

---

## SLIDE 3 — Project Objectives & Scope (1 min)

**Content:**
- **Primary objectives:**
  1. Design and implement a unified health data model encompassing workouts, nutrition, sleep, hydration, body metrics, and posture assessment
  2. Integrate large language model (LLM) capabilities with persistent user memory to enable context-aware conversational coaching
  3. Implement an event-driven architecture using database triggers for proactive pattern detection without polling or cron-based scheduling
  4. Deliver a cross-platform solution: mobile client (iOS/Android), administrative web dashboard, and public-facing marketing site — sharing a single backend
- **Explicit non-goals:** This is not a clinical or medical application; no diagnostic claims are made. The AI coach provides informational guidance only

**Visuals:** Objectives mapped to system components

### Speech Sample

> "We defined four primary objectives for this project. First, to design a unified health data model that consolidates workouts, nutrition, sleep, hydration, body metrics, and posture assessment into a single, coherent schema. Second, to integrate large language model capabilities with a persistent memory system, enabling the AI coach to maintain contextual awareness across sessions — meaning it remembers what you told it yesterday and uses that to inform today's advice. Third, to implement an event-driven architecture using database-level triggers that detect meaningful user patterns — such as streak milestones or goal achievements — automatically, without requiring any polling or scheduled jobs. And fourth, to deliver all of this as a cross-platform system: a React Native mobile app, an administrative web dashboard, and a marketing landing page, all sharing a single Supabase backend.
>
> It is important to note what this project is not. BodyQ is not a clinical or medical application. We make no diagnostic claims. The AI coach provides informational guidance, not medical advice."

---

## SLIDE 4 — System Architecture & Design Rationale (2 min)

**Content:**
- **Architectural pattern:** Three-tier serverless architecture with Backend-as-a-Service (BaaS)
- **Tier breakdown:**
  - **Presentation tier:** React Native (Expo 54) for mobile; Next.js 14 (App Router) for web
  - **Logic tier:** - Supabase Edge Functions (Deno 2 runtime) for AI orchestration 
                    - PostgreSQL stored procedures (RPC functions) for business logic
  - **Data tier:** PostgreSQL 17 with Row-Level Security, managed by Supabase
- **External service integrations:**
  - Groq API (Llama 3.3-70b) — primary LLM for coaching and plan generation
  - Groq API (Llama 3.1-8b) — used for less complex tasks like insight generation
  - Google Gemini — multimodal vision model for food image recognition
  - Open AI Whisper STT — speech-to-text for voice interaction
- **Key architectural decision: Why Supabase over a traditional Express/Node backend?**
  - Eliminates server provisioning and maintenance overhead
  - Built-in authentication with JWT lifecycle management
  - Row-Level Security enforced at the database engine level, not application middleware
  - Realtime subscriptions via WebSocket without custom implementation
  - Edge Functions provide serverless compute for AI API orchestration while keeping API keys server-side
- **Key architectural decision: Why business logic in PostgreSQL?**
  - RPC functions (e.g., `log_water_ml`, `increment_steps`, `award_xp`) guarantee atomicity regardless of which client calls them
  - Database triggers enable event-driven behavior without additional infrastructure
  - Eliminates read-modify-write race conditions inherent in client-side logic

**Visuals:** Three-tier architecture diagram with labeled data flows

### Speech Sample

> "Our system follows a three-tier serverless architecture built on the Backend-as-a-Service model. Let me walk through each tier and explain the design rationale behind our choices.
>
> The presentation tier consists of two clients. The mobile application is built with React Native using Expo SDK 54, targeting both iOS and Android from a single codebase. The web application — which serves both as an administrative dashboard and a marketing site — is built with Next.js 14 using the App Router.
>
> For the logic and data tiers, we made a deliberate decision to use Supabase rather than building a traditional Express or Node.js backend. This decision warrants explanation because it fundamentally shapes our architecture. Supabase gives us PostgreSQL 17 as our database with Row-Level Security enforced at the engine level — not in application middleware where it can be bypassed. It provides built-in authentication with JWT lifecycle management, realtime WebSocket subscriptions, and Edge Functions running on Deno 2 for serverless compute. This eliminates an entire category of infrastructure we would otherwise need to provision and maintain.
>
> A second decision that is equally important: we placed our core business logic inside PostgreSQL itself, as stored procedures — what Supabase exposes as RPC functions. Operations like logging water intake, incrementing steps, or awarding experience points are atomic database transactions. This means that regardless of whether the mobile app or the web dashboard initiates the operation, the behavior and guarantees are identical. It also eliminates read-modify-write race conditions that would be inherent if this logic lived on the client side.
>
> For AI capabilities, we integrate three external services. Groq's API provides access to the Llama 3.3-70b model, which serves as the primary language model for our AI coach. Google Gemini handles multimodal food image recognition. And Whisper provides speech-to-text for voice-based interaction. All API keys are stored as Edge Function secrets and never exposed to client bundles."

---

## SLIDE 5 — Technology Stack (1 min)

**Content:**

| Layer | Technologies | Rationale |
|-------|-------------|-----------|
| Mobile | Expo 54, React Native 0.81, React 19, React Navigation 7 | Cross-platform from single codebase; Expo managed workflow simplifies native module access |
| Web | Next.js 14 (App Router), TypeScript, Tailwind CSS, Framer Motion, Recharts | Server-side rendering for SEO (marketing), client-side interactivity for dashboard |
| Backend | Supabase, PostgreSQL 17, Deno 2 Edge Functions | Serverless BaaS; SQL-level security; zero-config realtime |
| AI/ML | Groq (Llama 3.3-70b, Llama 3.1-8b), Google Gemini, Whisper STT | Inference-optimized hosting (Groq); multimodal vision (Gemini); on-device STT |
| Device APIs | expo-camera, expo-sensors (pedometer), expo-av, expo-haptics | Hardware access for posture analysis, step counting, voice input, tactile feedback |
| State Management | React Context, custom event bus, AsyncStorage | Lightweight state layer without Redux overhead; pub/sub for cross-screen sync |

**Visuals:** Layered technology stack diagram

### Speech Sample

> "This slide summarizes our technology stack across six layers. Rather than reading through each entry, I want to highlight the reasoning behind a few key choices.
>
> On the mobile side, we chose Expo's managed workflow because it provides a unified abstraction over native device APIs — camera, pedometer, audio recording, haptic feedback — without requiring us to eject and manage native build configurations. This allowed us to iterate rapidly while still accessing hardware capabilities essential to our feature set.
>
> For the web tier, Next.js 14 with the App Router gave us flexibility: server-side rendering for the marketing pages where SEO matters, and client-side interactivity for the admin dashboard where responsiveness matters. TypeScript is used exclusively on the web side; the mobile codebase is currently JavaScript, which we discuss later as an area for improvement.
>
> For state management on mobile, we deliberately avoided heavier solutions like Redux in favor of React Context combined with a custom event bus. The event bus implements a publish-subscribe pattern that decouples screens from direct dependencies — when a water log is recorded, the event bus notifies the home dashboard, the nutrition screen, and the AI coach context without any of those screens needing to know about each other."

---

## SLIDE 6 — Database Design & Data Model (1.5 min)

**Content:**
- **Schema overview:** 18+ tables, all foreign-keyed to `auth.users` with CASCADE delete
- **Key entities and relationships:**
  - `profiles` — extended user data (goals, metrics, preferences) linked 1:1 to auth
  - `training_plans` / `plan_days` / `plan_exercises` — hierarchical plan structure generated by AI
  - `workout_sessions` / `session_exercises` — actual logged workout data
  - `food_entries` / `custom_meals` — nutrition tracking with macro breakdown
  - `daily_water` / `daily_steps` / `sleep_entries` — daily metric aggregation
  - `user_memory` — persistent facts for AI context (category-based, capped at 240 chars per fact)
  - `ai_events` — proactive coaching events generated by database triggers
  - `user_achievements` / `user_xp` — gamification state
- **Design principles applied:**
  1. **Referential integrity** — all FK constraints with CASCADE, no orphan records
  2. **Atomic operations** — 20+ RPC functions encapsulate all write logic; no raw INSERT/UPDATE from clients
  3. **Row-Level Security** — every user-facing table enforces `auth.uid() = user_id` at the engine level
  4. **Schema evolution** — 17 migrations tracking incremental changes over 4 weeks of development
- **Simplified ER diagram** showing the core entity relationships

### Speech Sample

> "Our data model consists of eighteen tables organized around the central `auth.users` identity provided by Supabase. Every user-facing table includes a `user_id` foreign key with CASCADE delete, ensuring that when a user account is removed, all associated data is cleaned up automatically — no orphan records.
>
> I want to highlight three design principles that guided our schema decisions. First, we enforce referential integrity rigorously through foreign key constraints. The training plan structure, for example, is hierarchical: a `training_plans` table references `plan_days`, which in turn references `plan_exercises`. Deleting a plan cascades cleanly through the entire hierarchy.
>
> Second, all write operations are encapsulated in PostgreSQL RPC functions. The mobile and web clients never issue raw INSERT or UPDATE statements against user tables. Instead, they call named functions like `log_water_ml` or `increment_steps`. This guarantees atomicity — if a water log needs to both insert a record and update a daily aggregate, either both succeed or neither does. It also gives us a single place to enforce business rules, regardless of which client initiates the operation.
>
> Third, Row-Level Security is enabled on every user-facing table. Each policy enforces `auth.uid() = user_id`, meaning the database engine itself prevents any authenticated user from reading or modifying another user's data. This is not application-level middleware that could be bypassed — it is enforced at the query execution layer within PostgreSQL.
>
> Over the course of development, we tracked schema evolution through seventeen sequential migrations, allowing us to audit exactly how the data model changed over four weeks of iterative development."

---

## SECTION: Feature Epics Deep Dive (8–10 min)

> **Presenter note:** This section walks through each major product epic individually, explaining its workflow, data transmission model, event handling, and technical rationale. Each epic gets one slide. Use a consistent slide template: diagram on the left, bullet-point workflow on the right.

---

### SLIDE 7 — Epic 1: Voice Assistant — Yara Conversational Coach (2 min)

**Content:**

- **Overview:** Yara is a context-aware conversational AI coach that combines LLM-based generation with structured data retrieval, persistent memory, and server-side action execution.

- **Workflow:**
  1. User inputs a query via text or voice recording (Expo Audio captures PCM audio).
  2. The client detects whether the query matches schedule-generation keywords (e.g., "weekly plan," "meal plan"). If so, a structured JSON schema suffix is appended to the message, and the LLM is called in `json_object` response mode.
  3. The message, conversation history, and a client-side context snapshot (today's macros, water, sleep) are sent to the `ai-assistant` Supabase Edge Function via HTTPS POST with the user's JWT.
  4. The Edge Function authenticates the user by verifying the JWT via `supabase.auth.getUser()`.
  5. A **regex-based query classifier** (`classifyQuery`) determines which data domains are relevant (activity, nutrition, workout, body, history) and triggers only the necessary RPC calls — avoiding over-fetching.
  6. **Context assembly** runs in parallel via `Promise.all`: user profile, 30-day activity summary, nutrition summary, recent workouts, body metrics, AI coaching history, cross-session memory (up to 30 facts from `user_memory`), and pending proactive events (from `yara_events`).
  7. A **tone profile** is resolved from the user's `assistant_tone` preference (motivational, strict, friendly, clinical) — each profile includes a voice rubric, emoji policy, and a worked opener example to force measurable tone shifts in the LLM output.
  8. **Constraint derivation** scans memory facts for known patterns (injuries, dietary restrictions) and expands them into explicit AVOID lists injected as hard constraints — e.g., a "knee injury" memory becomes "AVOID: barbell back squats, lunges, box jumps…".
  9. The assembled prompt (persona + tone + actions grammar + constraints + events + data sections + user query) is sent to the **Groq API** (LLaMA 3.3-70b-versatile, 400 tokens / 4096 for schedules, temperature 0.7 / 0.3).
  10. **Post-response parsing:**
      - `extractMemoriesFromResponse` strips `MEMORIES:[...]` tail lines, validates categories, and persists new facts via `add_user_memory` RPC.
      - `extractActionsFromResponse` strips `COMMAND:{...}` lines and returns validated action objects.
  11. **Action execution:** each parsed action (log_water, log_food, log_sleep, log_weight, log_workout, forget_fact) is executed server-side against the database. Workout actions also award XP via `increment_xp` RPC.
  12. Pending `yara_events` are consumed (marked processed) so they don't repeat.
  13. The response is classified by insight type and logged to `ai_insights` for analytics.
  14. The client receives the sanitized reply, optional action results, and schedule JSON if applicable.
  15. Text responses are spoken aloud via `expo-speech` TTS. Schedule responses are parsed, stored in `scheduleStore`, and rendered as a navigable 7-day plan.
  16. Conversations are persisted in AsyncStorage (up to 50 sessions) with a sidebar listing history.

- **Data transmission:**
  - Client → Edge Function: HTTPS POST with JWT + JSON body (query, history, clientContext snapshot).
  - Edge Function → Groq: HTTPS POST with `GROQ_API_KEY` (Supabase secret) + assembled prompt.
  - Edge Function → PostgreSQL: parallel RPC calls for context fetch, sequential RPCs for action execution and memory writes (all via service role key).
  - Response: JSON payload with `response`, `actions[]`, `memories_added`, `events_surfaced`, `rag_mode`.

- **Event handling:**
  - Schedule keyword detection switches the LLM to JSON-mode with a higher token budget (4096) and lower temperature (0.3).
  - Proactive events (workout streaks, water targets, sleep warnings, weight logs) are queued by database triggers into `yara_events` and consumed per-conversation.
  - `COMMAND:` action tags in LLM responses are parsed, validated against an allow-list of 6 action types, executed, and stripped from visible text.
  - `MEMORIES:` extraction runs post-response, persisting user facts that survive across sessions.
  - Rate limiting (per-user, in-memory) returns 429 if exceeded.
  - Fallback response builder activates when Groq is unavailable — uses the user's actual data to construct templated responses without an LLM call.

- **Key design decisions:**
  - Tone profiles with concrete voice rubrics and worked examples — soft instructions like "be motivational" don't reliably change LLaMA-70b's tone.
  - Constraint derivation with explicit deny-lists — natural language rules like "respect injuries" are too vague; the model needs "AVOID: lunges, squats, box jumps" to comply reliably.
  - Action execution is server-side only — the LLM emits structured commands, but the Edge Function validates and executes them. The user never sees raw tool-call syntax.

**Visuals:** Sequence diagram showing the full request lifecycle: Client → Edge Function → [parallel RPC calls] → Groq → [parse actions/memory] → [execute actions] → Response → Client.

### Speech Sample

> "Yara is not a simple LLM wrapper — it is a full orchestration pipeline. When a user sends a message, the Edge Function first classifies the query to determine which data domains are relevant, then fetches that context in parallel via RPC calls. It assembles a structured prompt that includes the user's profile, today's snapshot, thirty-day summaries, cross-session memory, proactive events from database triggers, and an explicit constraint section derived from medical and dietary facts. The constraint derivation is worth noting — we found that telling the model 'respect the user's knee injury' in natural language was not reliable. Instead, we expand known injury patterns into concrete deny-lists: 'AVOID barbell squats, lunges, box jumps.' This mechanical approach produces consistent compliance.
>
> The model's response is then parsed for two structured patterns: COMMAND lines for action execution and MEMORIES lines for fact persistence. Actions like logging water or food are executed server-side using the same RPC functions the mobile UI uses. Memory facts are stored in the database and injected into every future conversation. The user only sees the natural language reply — all structured syntax is stripped before delivery."

---

### SLIDE 8 — Epic 2: Chatbot Vector-Based RAG (1.5 min)

**Content:**

- **Overview:** An upgrade to Yara's context retrieval, replacing keyword-regex query classification with semantic vector search. Instead of pattern-matching the user's query to decide which RPCs to call, the system embeds the query and retrieves the most semantically relevant data chunks from a vector store.

- **Problem being solved:** The keyword classifier (`classifyQuery`) uses regex to map queries to data domains — e.g., `/protein|calori|meal/` triggers the nutrition RPC. But semantically equivalent queries like "am I eating enough?" or "how's my diet looking?" miss the pattern and return no nutrition context. Vector search retrieves relevant chunks regardless of exact wording.

- **Workflow:**

  **A. Embedding pipeline (embed-user-data Edge Function):**
  1. Triggered by data mutation events on the mobile client (food log, workout complete, profile edit, water log, login) via debounced fire-and-forget HTTPS calls.
  2. Supports three invocation modes: (a) single-user full re-embed, (b) incremental re-embed for specific chunk types, (c) batch all-users backfill with admin key.
  3. The Edge Function fetches data from all relevant user tables using the service role key: `profiles`, `daily_activity`, `food_logs`, `workout_sessions`, `body_metrics`, `user_memory`, and nutrition/activity summary RPCs.
  4. Each data record is converted into a human-readable text chunk by dedicated chunker functions (`chunkProfile`, `chunkMealLog`, `chunkWorkoutSession`, `chunkActivitySummary`, `chunkNutritionSummary`, `chunkBodyMetric`, `chunkMemoryFact`). Each chunk carries a `chunk_type` and a stable `source_key` (e.g., `workout_session:<uuid>`, `meal_log:2026-04-19:breakfast`) for idempotent upserts.
  5. The batch of text chunks is sent to the **HuggingFace Inference API** (`Supabase/gte-small` model, 384-dimensional dense vectors).
  6. Returned vectors are upserted into the `rag_chunks` PostgreSQL table via the `upsert_rag_chunk` RPC. The `UNIQUE(user_id, source_key)` constraint ensures re-embedding overwrites rather than duplicates.
  7. Stale chunks are cleaned up via `delete_stale_rag_chunks` RPC when source data is deleted.

  **B. Database infrastructure (pgvector):**
  1. The `rag_chunks` table stores: `user_id`, `chunk_type` (enum-checked across 9 types), `source_key`, plain-text `content`, `metadata` (JSONB), and `embedding` (vector(384)).
  2. An **IVFFlat index** (`vector_cosine_ops`, 100 lists) enables fast approximate nearest-neighbor search.
  3. RLS ensures users can only read their own chunks; the service role has full access for the pipeline.

  **C. Semantic search at query time (ai-assistant Edge Function):**
  1. When the user sends a message, `semanticSearch()` embeds the query text via the same HuggingFace API.
  2. The query vector is passed to `match_rag_chunks` RPC, which computes **cosine similarity** against the user's stored chunk embeddings, returning the top-8 results above a 0.5 similarity threshold.
  3. Retrieved chunks are formatted by `buildRagContextSection()` — grouped by chunk type (e.g., `[nutrition summary]`, `[workout session]`) — and injected into the LLM prompt.
  4. The keyword-based path (`classifyQuery` + domain-specific RPCs) runs **in parallel** as a fallback. If vector search returns no results (HF_TOKEN missing, API unreachable), the system degrades gracefully to keyword retrieval.

- **Data transmission:**
  - Mobile → embed-user-data Edge Function: HTTPS POST with JWT + optional `chunkTypes` filter.
  - Edge Function → HuggingFace: HTTPS POST with `HF_TOKEN` + JSON input texts. Returns arrays of 384 floats.
  - Edge Function → PostgreSQL: `upsert_rag_chunk` RPC for writing vectors; `match_rag_chunks` RPC for cosine similarity search.
  - At query time: query → HuggingFace (embed) → PostgreSQL (ANN search) → top-k text chunks → LLM prompt → Groq API.

- **Event handling:**
  - Data mutation events (food log, workout complete, profile edit, water intake) on the mobile client trigger debounced, fire-and-forget re-embedding to keep vectors fresh.
  - Login triggers a full re-embed to catch cross-device changes.
  - Post-action re-embed: after Yara executes logging actions via COMMAND tool calls, a fire-and-forget re-embed refreshes the affected chunks.
  - Graceful degradation: if `HF_TOKEN` is not set or the HuggingFace API is unreachable, `embedTexts()` returns `null` and the entire vector path is silently skipped — the keyword fallback handles the request.
  - Response metadata includes `rag_mode` and `rag_chunks_used` for observability.

- **Academic framing:**
  - This is a textbook **Retrieval-Augmented Generation** architecture: rather than fine-tuning the LLM on user data (expensive, privacy-sensitive, static), we retrieve relevant context at inference time and inject it into the prompt.
  - The dual-path design (vector + keyword in parallel) implements a **graceful degradation** pattern — the system never fails silently; it always falls back to a working retrieval strategy.
  - IVFFlat indexing provides sub-linear query time for nearest-neighbor search, making the system scalable as the chunk count grows.

**Visuals:** Two-part diagram: (1) Embedding pipeline flow: Data tables → Chunkers → HuggingFace API → pgvector storage. (2) Query-time flow: User query → Embed → Cosine similarity search → Top-k chunks → Prompt injection → LLM.

### Speech Sample

> "The vector RAG pipeline addresses a fundamental limitation of keyword-based retrieval. Our original system used regex to classify queries — patterns like 'protein', 'calorie', or 'meal' trigger the nutrition RPC. But semantically equivalent questions that use different vocabulary — 'am I eating enough?', 'how's my diet?' — miss the pattern entirely and return no nutrition context.
>
> The vector approach solves this by embedding both the user's data and their query into the same 384-dimensional vector space using the gte-small model. At query time, we compute cosine similarity between the query embedding and all of the user's stored data chunks, returning the top eight most relevant results above a similarity threshold of zero-point-five. These chunks are injected into the LLM prompt, so the model receives exactly the context it needs — regardless of how the user phrased their question.
>
> The embedding pipeline runs incrementally. When the user logs a meal, the mobile client fires a debounced re-embed call that only refreshes the meal-related chunks. This keeps vectors fresh without the cost of re-embedding all data on every change.
>
> Critically, the keyword path still runs in parallel as a fallback. If the HuggingFace API is unreachable or the token is not configured, the system degrades silently to keyword retrieval. This dual-path design ensures that no single external dependency can break the assistant."

---

### SLIDE 9 — Epic 3: RAG-Based AI Insights — Yara Insight Cards (1 min)

**Content:**

- **Overview:** Delivers four personalized fitness insight cards by grounding LLM responses in the user's aggregated health statistics. Unlike the conversational coach (which answers questions), insights are proactively generated analytical observations.

- **Workflow:**
  1. The mobile client (`yaraInsightsService.js`) checks a local **6-hour TTL cache** before making any network call.
  2. An **in-flight request deduplication guard** (a module-level promise reference) prevents concurrent duplicate API calls for the same insight category.
  3. When a fresh generation is needed, the client invokes the `yara-insights` Supabase Edge Function via `supabase.functions.invoke()`, passing the user's JWT and a JSON body containing pre-aggregated statistics: `workout_count`, `avg_calories`, `avg_steps`, `avg_sleep`, `weight_delta`, and the analysis `period`.
  4. The Edge Function interpolates these stats into a structured prompt with explicit format instructions: "Return ONLY a raw JSON array with exactly 4 objects." Each object must carry one tag from a constrained set (Performance, Correlation, Optimization, Prediction, Recovery, Nutrition).
  5. The prompt is sent to **Groq API** (LLaMA 3.1-8b-instant, 700 max tokens) — a smaller, faster model chosen because insight generation is a simpler task than conversational coaching.
  6. The raw LLM response is **regex-parsed** (`/\[[\s\S]*\]/`) to extract the JSON array, tolerating any surrounding text, markdown fences, or explanation the model might add.
  7. The parsed array of 4 insight objects (`{ tag, title, text }`) is returned to the client and cached locally.

- **Data transmission:**
  - Client → Edge Function: HTTPS POST with Bearer JWT + JSON body (pre-aggregated stats from RPCs already called on the Insights screen).
  - Edge Function → Groq: HTTPS POST with `GROQ_API_KEY` (server-side secret) + system/user message pair.
  - Response: JSON array → client-side cache (6-hour TTL).

- **Event handling:**
  - Cache expiry triggers transparent re-generation on next screen visit.
  - CORS preflight handled with `OPTIONS` response.
  - Deduplication guard prevents concurrent calls if the user navigates away and back while a request is in-flight.
  - Error fallback: if Groq returns non-OK, a user-friendly error is thrown; the client renders a "try again" state.

- **Key design decisions:**
  - Using the 8b model (not 70b) for insights — lower latency, lower cost, sufficient for structured analytical output.
  - Client-side pre-aggregation — the Edge Function receives already-computed stats rather than querying the database itself, reducing server-side complexity.
  - Regex-based JSON extraction as a resilience layer — LLMs frequently wrap JSON in markdown fences or add explanatory text; the regex strips this reliably.

**Visuals:** Flow diagram: Client cache check → (miss) → Edge Function → Groq API → JSON parse → Cache + Render.

### Speech Sample

> "The insight cards represent a different use of LLM capabilities — not conversational, but analytical. The system takes the user's aggregated statistics and asks a smaller, faster model — Llama 3.1 eight-billion — to generate four categorized insight observations. We use the smaller model here because insight generation is a constrained task: the output format is fixed, the input is structured, and creative reasoning is not needed.
>
> Two resilience patterns are worth noting. First, a six-hour TTL cache prevents redundant API calls — the user can revisit the insights screen without triggering a new generation. Second, a request deduplication guard prevents concurrent duplicate calls if the user navigates away and back while a request is in-flight. And the regex-based JSON extraction handles a common LLM failure mode: wrapping structured output in markdown fences or adding unsolicited explanation."

---

### SLIDE 10 — Epic 4: Food & Barcode Scanning (1.5 min)

**Content:**

- **Overview:** Identifies food items via two input modalities — barcode scanning and AI-powered photo recognition — and returns detailed nutritional information with a computed health score.

- **Workflow:**

  **A. Barcode scanning path:**
  1. User points the device camera at a product barcode; `expo-camera`'s `onBarcodeScanned` event fires with the decoded string (UPC/EAN formats).
  2. The barcode is resolved through a **three-tier fallback chain:**
     - **Tier 1 — Supabase:** an RPC `search_foods` performs full-text search on the `foods` table.
     - **Tier 2 — Local JSON bundles:** two offline databases (`commonFoods.json` for common items, `comprehensiveFoods.json` for extended catalog) are searched with substring matching. A `Map` keyed on `name::brand` deduplicates results.
     - **Tier 3 — OpenFoodFacts API:** external REST call to `world.openfoodfacts.org` with a 5-second abort timeout via `AbortController`.
  3. The OpenFoodFacts product response is normalized: nutriments extracted (`energy-kcal_100g`, `proteins_100g`, `carbohydrates_100g`, `fat_100g`, `fiber_100g`), serving size parsed, and a **health score** computed using a penalty/bonus formula (penalizes high fat, saturated fat, sugar; rewards high fiber, protein).

  **B. Photo analysis path:**
  1. User captures a food photo; the image is read as base64 via `expo-file-system`.
  2. The base64 payload is sent to the **Google Gemini API** with a cascade of model fallbacks: `gemini-2.5-flash` → `gemini-2.0-flash` → `gemini-2.0-flash-001`. Available models are dynamically resolved at runtime via the Gemini models list endpoint.
  3. The prompt requests structured JSON output: `name`, `calories`, `protein`, `carbs`, `fat`, `fiber`, `servingSize`, `healthScore`, `confidence`, `suggestions`.
  4. The raw response is parsed with a **lenient JSON extractor** (tries direct parse → regex for fenced code blocks → first-brace/last-brace extraction).
  5. Results are **sanitized**: macros clamped to non-negative integers, calories cross-checked against macro-derived value (`protein*4 + carbs*4 + fat*9`), confidence clamped to `[0.15, 0.99]`, health score computed if not provided by the model, and dietary suggestions generated from macro ratios.
  6. A **3-minute in-memory cache** prevents duplicate AI calls for the same image (keyed on `length + first 120 chars` of base64).

- **Data transmission:**
  - Barcode → Supabase: HTTPS with user JWT + PostgREST query params.
  - Barcode → OpenFoodFacts: plain HTTPS GET with search params, 5-second `AbortController` timeout.
  - Photo → Gemini: HTTPS POST with API key + inline base64 image data in the request body.
  - All responses return parsed JSON objects to the client.

- **Event handling:**
  - `onBarcodeScanned` camera event triggers the three-tier lookup pipeline.
  - `AbortController` + `setTimeout` handles network timeouts on external API calls.
  - Model fallback cascade: if one Gemini model returns an error, the next model in the list is attempted automatically.
  - Photo cache prevents redundant AI calls when the user views the same photo result multiple times within 3 minutes.

- **Key design decisions:**
  - Three-tier fallback ensures food lookup works even offline (local JSON) or when external APIs are slow (5-second timeout).
  - Gemini model cascade ensures availability across model deprecation cycles.
  - Lenient JSON parsing handles the reality that multimodal LLMs inconsistently format structured output.
  - Health score is a deterministic formula, not an LLM output — ensuring consistency and auditability.

**Visuals:** Diagram showing the two input paths (barcode and photo) converging on a unified nutrition result, with the three-tier fallback chain for barcode and the Gemini model cascade for photo.

### Speech Sample

> "Food scanning supports two modalities. The barcode path uses a three-tier fallback: first querying our Supabase food database, then searching local JSON bundles for offline resilience, and finally calling the OpenFoodFacts API with a five-second timeout. This ensures the lookup never hangs and works even without network connectivity for common foods.
>
> The photo path captures the image, encodes it as base64, and sends it to Google Gemini's multimodal model for nutritional estimation. We implement a model cascade — if the primary model is unavailable, the system automatically tries the next one. The model's JSON output is parsed leniently because multimodal LLMs inconsistently wrap their structured output in markdown fences or add explanation. After parsing, we sanitize the result: clamping values to non-negative ranges, cross-checking calories against the macro-derived total, and computing a health score using a deterministic formula rather than trusting the model's estimate.
>
> Portion estimation from a photograph remains an open research problem. Our approach treats the AI estimate as a starting point — the user can adjust before saving."

---

### SLIDE 11 — Epic 5: Posture AI (1 min)

**Content:**

- **Overview:** A camera-assisted posture assessment module that evaluates body alignment across four zones and recommends corrective exercises.

- **Workflow:**
  1. User navigates to the PostureAI screen and initiates a scan via button press.
  2. The scan triggers an **animated loop** (`Animated.timing` at 1200ms per cycle) rendering a scan line that translates vertically across a camera viewfinder silhouette.
  3. After a 2.4-second simulated processing window (`setTimeout`), the scan completes.
  4. A **posture score** (80–95 range) is generated and displayed with color-coded severity (green ≥ 85, orange ≥ 70, red < 70).
  5. Four **body zones** (Neck, Shoulders, Spine, Hips) are evaluated with status labels and severity levels (`good`, `medium`, `low`).
  6. Each zone is expandable — tapping reveals a correction tip specific to the detected issue.
  7. A set of **corrective exercises** (Chin Tuck, Wall Angel, Cat-Cow Stretch, Hip Flexor Stretch) with sets/reps is recommended based on zone severity.
  8. A **weekly history chart** displays posture score trends over 7 days.

- **Data transmission:**
  - Currently **no network transmission** — all data is local and static.
  - The camera and IMU sensors are imported (`expo-camera`, `expo-sensors`) but the actual inference pipeline is not wired up.

- **Event handling:**
  - Scan button press triggers the animation loop and the timeout-based completion.
  - `Animated.timing` drives the scan line translation; `stopAnimation()` halts it on completion.
  - A cross-fade animation (`fadeAnim`) smoothly transitions from the scanning state to the results view.
  - Zone card expansion is a `useState` toggle.

- **Current status & future direction:**
  - The module is currently a **UI scaffold with simulated scoring** — no on-device ML model is integrated.
  - The planned integration would use **MediaPipe Pose** or **TensorFlow Lite** for real-time body landmark detection, computing joint angles and comparing them against reference form for each exercise.
  - The architecture is designed to accommodate this: the camera view, zone evaluation model, and exercise recommendation structure are all in place.

- **Academic framing:**
  - This epic demonstrates the design of an extensible pipeline where the presentation layer and recommendation engine are decoupled from the inference backend. The UI, data model, and correction logic are production-ready; only the perception layer (landmark detection) needs to be swapped in.

**Visuals:** Screen mockup showing the viewfinder, scan animation, zone cards, and exercise recommendations. Annotate which components are live vs. placeholder.

### Speech Sample

> "Posture AI represents a feature where we deliberately built the full user experience pipeline — camera viewfinder, zone evaluation, correction recommendations, weekly history — before integrating the ML inference backend. The scan animation, the four-zone body assessment, and the corrective exercise recommendations all function as designed. What is currently simulated is the perception layer: the actual body landmark detection that would power real scores.
>
> The planned integration would use MediaPipe Pose or TensorFlow Lite for on-device landmark detection, computing joint angles and comparing them against reference form data. The important design decision is that the pipeline is decoupled — swapping in a real ML model requires changing only the scoring function, not the UI, the data model, or the recommendation engine. We consider this an honest representation of scope: we built what we could deliver with confidence and clearly scoped what requires further work."

---

### SLIDE 12 — Epic 6: Community Social Feed (1 min)

**Content:**

- **Overview:** A social feed where users share posts with images, interact through likes and comments, and view a chronological timeline of community activity.

- **Workflow:**

  **A. Post creation:**
  1. User composes a post (text + optional image) on the CommunityCenter screen.
  2. If an image is selected, it is read as base64 via `expo-file-system`, decoded to a `Uint8Array` using a manual Base64 decoder, and uploaded to the Supabase Storage bucket `post-media` at path `{userId}/post-{timestamp}.{ext}`.
  3. A row is inserted into the `posts` table with `content`, `media_urls` (array of storage paths), and `user_id`.

  **B. Feed loading:**
  1. The client queries the `community_feed` **database view** (a pre-joined view of posts + author profiles), ordered by `created_at DESC`, limited to 100 posts.
  2. If the view query fails (e.g., RLS mismatch during schema migration), a **fallback path** queries `posts` directly, then batch-fetches author profiles from the `profiles` table using an `IN` clause on collected `user_id`s.
  3. Like counts and comment counts are fetched in a **parallel** `Promise.all` — one query on `post_likes`, one on `post_comments` — both filtered by the batch of post IDs.
  4. Results are aggregated client-side: like counts via a `Map`, the current user's liked posts via a `Set`, comment counts via a second `Map`.
  5. Media URLs are resolved to public Supabase Storage URLs with a cache-busting `?t={timestamp}` parameter. Author avatars are resolved via a dedicated avatar helper with per-URL caching.

  **C. Interactions:**
  1. **Like toggle:** insert into or delete from the `post_likes` junction table (keyed on `post_id` + `user_id`).
  2. **Comments:** insert into `post_comments` with `post_id`, `user_id`, `content`; displayed as threaded list with author name and timestamp.
  3. **Edit/Delete:** only the post author can modify their own content — enforced by Supabase **Row-Level Security** policies.

- **Data transmission:**
  - Image upload: base64 → Uint8Array → Supabase Storage HTTPS upload with content-type header.
  - CRUD operations: all via the Supabase JS client (`supabase.from(...).select/insert/update/delete`), HTTPS with user JWT for RLS enforcement.
  - Parallel batch queries (likes + comments) reduce round-trips.

- **Event handling:**
  - Pull-to-refresh triggers a full feed reload.
  - Like/comment count updates are computed optimistically on the client after mutation.
  - Storage URL resolution is async with per-avatar caching (`avatarUrlCache` Map).
  - Fallback query path activates automatically if the primary database view query fails.

- **Academic framing:**
  - The community feed follows a standard **CRUD social feed pattern** with two notable architectural decisions: (1) a database view for pre-joined feed data, reducing client-side joins; (2) batch parallel queries for engagement metrics, minimizing round-trips. RLS enforcement at the database layer means authorization logic is not duplicated in client code.

**Visuals:** Data flow diagram: Post creation (image upload → storage → DB insert) and Feed loading (view query → parallel engagement queries → client-side aggregation → render).

### Speech Sample

> "The community feed follows a standard social media architecture with a few deliberate design choices. The feed is backed by a database view that pre-joins posts with author profiles, eliminating client-side joins. Engagement metrics — like counts and comment counts — are fetched in parallel via Promise.all to minimize round-trips.
>
> Image uploads go through a manual base64-to-byte-array conversion on the client, then upload to Supabase Storage. We implemented a fallback query path: if the pre-joined view fails during a schema migration, the client transparently falls back to querying the posts table directly and batch-fetching author profiles separately. All mutation access control is enforced by Row-Level Security — the client code contains no authorization logic."

---

### SLIDE 13 — Epic 7: Wear OS Companion App (1.5 min)

**Content:**

- **Overview:** A standalone Wear OS application written in Kotlin that authenticates against the same Supabase backend and presents a wrist-optimized dashboard. The watch connects directly to the API over WiFi or LTE — no phone relay is required.

- **Workflow:**

  **A. Authentication & session management:**
  1. On launch, a splash screen displays while the app checks for a persisted token in `TokenStore` (backed by Jetpack DataStore).
  2. If a valid token exists, it is loaded into the `SupabaseClient` singleton's `accessToken` field and the user proceeds to the main dashboard.
  3. If no token is found, the app attempts automatic sign-in via `SupabaseClient.signIn()`, which posts credentials to `/auth/v1/token?grant_type=password`.
  4. The `AuthResponse` (access_token + refresh_token + user metadata) is serialized and persisted via DataStore for subsequent launches.
  5. On HTTP 401 responses, the token is automatically cleared, forcing re-authentication.

  **B. Data fetching (DashboardRepository):**
  1. All data is fetched directly from the Supabase REST API using **OkHttp** with 30-second timeouts and retry-on-failure.
  2. Requests are authenticated via `Authorization: Bearer {accessToken}` + `apikey` header.
  3. Queries use **PostgREST query syntax** appended as URL parameters: `select`, `eq`, `gte`, `order`, `limit`.
  4. Dashboard data includes:
     - Daily stats: `steps`, `water_ml`, `sleep_hours`, `sleep_quality`, `calories_burned`
     - Calorie/macro targets: `daily_calories`, `protein_target`, `carbs_target`, `fat_target`
     - Today's food log totals: calories computed client-side from `quantity_grams * calories_per_100g / 100`
     - Muscle fatigue: top 5 muscles by `fatigue_pct`
     - User profile: XP, level, weight, name
     - Recent workout sessions: last 5, with timestamps and calorie totals
  5. Weekly insights fetched via RPC `get_insights_data`: streaks, averages, and a 7-day activity heatmap.
  6. Weekly activity chart: direct query on `daily_activity` for the last 7 days.

  **C. Water logging:**
  1. Users log water intake directly from the watch via RPC `log_water_ml`.
  2. Water target is computed client-side: `weight_kg * 35`, clamped to `[1500, 5000]` ml.

  **D. Health score computation:**
  1. A composite health score (0–100) is computed locally: workout completed (35 pts), steps ≥ 8000 (25 pts), food logged (20 pts), sleep ≥ 7h (15 pts), water ≥ 2000ml (5 pts).

  **E. Navigation:**
  1. `SwipeDismissableNavHost` (Wear Compose Navigation) manages four screens: Dashboard, Workout, Nutrition, Insights.
  2. Swipe-to-dismiss gesture handles back navigation natively on the watch.
  3. State machine (`AppState.SPLASH → LOGIN → MAIN`) managed via Compose `mutableStateOf`.

- **Data transmission:**
  - Watch → Supabase: direct HTTPS REST calls via OkHttp (independent WiFi/LTE connection, no phone relay).
  - Auth: JWT-based, token persisted in DataStore.
  - All queries use PostgREST URL parameter syntax.
  - RPC calls use POST with JSON body to `/rest/v1/rpc/{function_name}`.
  - On 401: access token auto-cleared, triggers re-authentication flow.

- **Event handling:**
  - Splash → Login → Main state machine driven by coroutine-scoped async checks.
  - Token expiry detected via HTTP 401 response code.
  - Coroutine scoping (`rememberCoroutineScope`) manages async data fetching without blocking the UI thread.
  - Navigation events handled by `SwipeDismissableNavController` with native swipe gesture support.
  - A **Tile Service** (`DashboardTileService`) provides a glanceable widget on the watch face showing key metrics without opening the full app.

- **Key design decisions:**
  - Direct Supabase REST access (no intermediary phone app or relay service) — simplifies architecture, allows the watch to function independently.
  - OkHttp chosen over Ktor or Retrofit for its lightweight footprint suitable for Wear OS resource constraints.
  - Kotlinx Serialization (not Gson/Moshi) for JSON parsing — native Kotlin support, smaller binary size.
  - Glass-morphism UI components for visual consistency with the mobile app's design language.

- **Academic framing:**
  - The Wear OS app demonstrates **cross-platform data consistency** through a shared backend: the same Supabase REST API, the same RPC functions, the same RLS policies serve both the React Native mobile app and the native Kotlin watch app. No data synchronization protocol is needed between devices because both read from and write to the same source of truth.

**Visuals:** Architecture diagram showing the Watch → Supabase direct connection alongside the Mobile → Supabase connection, both hitting the same database. Screen captures of the watch dashboard, nutrition, workout, and insights screens.

### Speech Sample

> "The Wear OS companion app is a standalone Kotlin application — it connects directly to Supabase over WiFi or LTE without routing through the phone. This is a deliberate architectural choice: by having the watch call the same REST API and RPC functions as the mobile app, we get cross-platform data consistency for free. When the user logs water from their watch, the mobile app's dashboard reflects the change on its next refresh — both are reading from the same PostgreSQL database, governed by the same RLS policies.
>
> The app uses OkHttp for HTTP communication — chosen over heavier frameworks like Retrofit for its minimal footprint on resource-constrained Wear OS hardware. Authentication tokens are persisted in Jetpack DataStore and automatically cleared on 401 responses, triggering re-authentication. Navigation uses Wear Compose's SwipeDismissableNavHost, which gives us native swipe-to-dismiss gesture support across four screens.
>
> A Tile Service provides a glanceable widget on the watch face — users can see their step count, water intake, and health score without opening the full app. The health score itself is computed locally using a weighted formula that rewards workout completion, step counts, food logging, sleep, and hydration."

---

## SLIDE 14 — Event-Driven Architecture & Gamification (1.5 min)

**Content:**
- **Database trigger design:**
  - Triggers fire on INSERT to workout, nutrition, and body metric tables
  - Each trigger function is wrapped in an exception handler to prevent cascade failures
  - Triggers insert into `ai_events` with event type, metadata, and timestamp
  - Events are consumed by the mobile client and surfaced through the Yara interface and celebration overlays
- **Gamification model:**
  - **XP system:** Sources include workouts, meal logging, streak maintenance, achievement unlocks
  - **Level progression:** Quadratic formula: `threshold = 50 * level * (level - 1)`
  - **Achievement catalog:** Milestone-based (first workout, streak milestones, cumulative targets)
  - **Streak tracking:** Consecutive-day detection via trigger comparing current date to last logged date
- **Why gamification matters (academic framing):**
  - Self-Determination Theory: gamification elements address competence (XP/levels) and autonomy (choice of goals)
  - Operant conditioning: variable-ratio reinforcement through unpredictable milestone timing
  - Directly targets the retention problem identified in our problem formulation
- **Implementation detail:** `SECURITY DEFINER` functions are used for XP and achievement operations because they need to write to tables the user doesn't have direct INSERT access to — this is a controlled privilege escalation pattern

### Speech Sample

> "I want to spend a moment on our event-driven architecture because it represents one of the more technically interesting decisions in our system.
>
> Traditional fitness applications that want to detect user milestones — a workout streak, a calorie target being met, a body weight goal reached — typically rely on polling: a scheduled job runs periodically, queries the database, and checks conditions. This approach has latency, adds infrastructure complexity, and wastes resources when no events have occurred.
>
> Our approach eliminates polling entirely. We use PostgreSQL triggers that fire on data insertion. When a new workout session is recorded, a trigger function executes within the same transaction. It compares the workout date to the user's last logged workout date. If they are consecutive calendar days, the streak counter increments. If the streak reaches a milestone threshold — seven days, thirty days, and so on — an event record is inserted into the `ai_events` table. This event is then surfaced to the user through the Yara interface or a celebration overlay.
>
> Every trigger function is wrapped in an exception handler. This is a critical safety measure: if the streak detection logic encounters an error, it must not cause the workout INSERT itself to fail. The user's data integrity takes priority over the gamification layer.
>
> On the gamification model itself: we implemented an XP and leveling system with a quadratic progression formula — the threshold for each level is fifty times the level times level minus one. This creates an increasing difficulty curve that mirrors what motivational psychology literature describes as optimal challenge. We also implemented an achievement catalog with milestone-based unlocks.
>
> From an academic perspective, these gamification elements are grounded in Self-Determination Theory. The XP and leveling system addresses the need for competence — a sense of growing mastery. The choice of goals and training modalities addresses autonomy. And the streak system creates a social contract with oneself that addresses relatedness in a single-user context. These are not cosmetic features — they directly target the retention problem we identified in our problem formulation.
>
> One implementation detail worth noting: the `award_xp` and achievement-granting functions use PostgreSQL's `SECURITY DEFINER` execution context. This means they run with the privileges of the function owner, not the calling user. This is necessary because users should not have direct INSERT access to the XP or achievement tables — that would allow manipulation. Instead, the system awards these through controlled, auditable function calls. This is a standard pattern for controlled privilege escalation in PostgreSQL."

---

## SLIDE 15 — AI-Generated Insights & Reporting (1 min)

**Content:**
- **Insight generation pipeline:**
  1. User's 30-day statistics retrieved via aggregation RPCs
  2. Data formatted into a structured prompt
  3. Sent to Groq API with instructions to generate four insight categories:
     - Performance trends, Correlations (e.g., sleep vs. workout quality), Optimization suggestions, Recovery assessment
  4. Results parsed, categorized, and displayed as color-coded insight cards
  5. Cached to prevent redundant API calls on repeated views
- **Report generation:** Structured HTML reports compiling workout history, nutrition trends, body metric progression, and AI commentary
- **Batch processing:** Edge Function endpoint allows administrative batch generation of insights across all users
- **Correlation detection example:** If sleep quality has declined over two weeks and workout completion rate has dropped correspondingly, the insight engine identifies and reports this correlation

### Speech Sample

> "The insights subsystem demonstrates an applied use of LLM capabilities beyond conversational interaction. Rather than asking the user to query the AI, the system proactively generates analytical insights from their accumulated data.
>
> The pipeline works as follows: we retrieve the user's thirty-day activity statistics through aggregation RPC functions — workout frequency, average calorie intake, sleep duration trends, hydration consistency. This data is formatted into a structured prompt and sent to the Groq API with instructions to produce four categories of insight: performance trends, cross-domain correlations, optimization suggestions, and recovery assessment.
>
> The correlation detection is particularly valuable. If a user's sleep quality has declined over the past two weeks and their workout completion rate has dropped correspondingly, the model identifies this relationship and presents it explicitly. This transforms raw data points into actionable understanding.
>
> Generated insights are cached to prevent redundant API calls when the user revisits the screen. We also implemented an administrative batch endpoint that can generate insights for all users — this would be relevant in a production deployment scenario."

---

## SLIDE 12 — Administrative Web Dashboard (1.5 min)

**Content:**
- **Architecture:** Next.js 14 App Router with role-based middleware routing
- **Access control:** Three-tier role model — `user`, `admin`, `super_admin`; middleware checks role on every navigation; RLS also enforces access at the database level (defense in depth)
- **Dashboard features:**
  - KPI cards with sparkline visualizations and period-over-period deltas
  - User management with sortable/filterable data tables and detail drawers
  - Support ticket workflow (open -> in_progress -> resolved)
  - Content management for workout plans and nutritional content
  - Analytics charts: user growth (area), engagement distribution (bar), AI usage trends (line)
- **Design system:** Glassmorphism aesthetic, dark theme, component library built on Tailwind CSS with Framer Motion animations
- **Technical detail:** Middleware + RLS = layered defense — even if middleware is bypassed (e.g., direct API call), RLS prevents unauthorized data access

### Speech Sample

> "The administrative dashboard is a Next.js web application that provides operational oversight of the platform. I want to focus on the access control model because it illustrates a defense-in-depth principle.
>
> We implement a three-tier role model: regular users, administrators, and super administrators. Access control is enforced at two independent layers. First, Next.js middleware intercepts every navigation request and checks the authenticated user's role. If a regular user attempts to access the dashboard path, they are redirected. Second, even if the middleware were somehow bypassed — for example, through a direct API call — Row-Level Security at the database level independently prevents unauthorized data access. Both layers must pass. This is a defense-in-depth pattern: neither layer relies on the other being intact.
>
> The dashboard itself provides KPI cards showing key platform metrics — total users, daily active users, AI session counts — with sparkline charts and period-over-period change deltas. An analytics section visualizes user growth, engagement distribution, and AI usage trends using Recharts. User management includes sortable, filterable data tables with detail drawers for individual user inspection. And a support ticket system tracks reported issues through a three-stage workflow."

---

## SLIDE 13 — Security Architecture (1.5 min)

**Content:**

|        Layer         |                             Mechanism                                     |                          Design Rationale                                   |
|----------------------|---------------------------------------------------------------------------|-----------------------------------------------------------------------------|
|     Authentication   |       Supabase Auth, JWT tokens, 1-hour expiry, refresh token rotation    | Short-lived tokens limit exposure window; rotation prevents replay attacks  |
|     Authorization    |       Role-based (user/admin/super_admin), Next.js middleware guards      | Separation of concerns: roles are data-driven, enforcement is declarative   |
|     Data Isolation   |    Row-Level Security on all 16+ user tables (`auth.uid() = user_id`)     | Database-engine enforcement cannot be bypassed by application bugs          |
|   API Key Protection | Groq/Gemini keys stored as Edge Function secrets, never in client bundles | Client-side key exposure would allow direct, unmetered API access           |
| Privilege Escalation |      `SECURITY DEFINER` functions for XP/achievements/memory writes       | Controlled: users invoke the function but cannot execute arbitrary writes   |
|    Input Validation  |      Memory facts capped at 240 chars, category enum constraints          | Bounds prompt injection surface area; prevents unbounded prompt growth      |
|   Error Containment  |      Trigger functions catch exceptions; failures do not cascade          | Gamification failures must not corrupt health data integrity                |
|    Rate Limiting     |             Auth: 2 emails/hr, 30 token refreshes/5min                    | Prevents brute-force and token-farming attacks                              |

### Speech Sample

> "Security in BodyQ is not a feature added at the end — it is an architectural property that emerges from our design decisions. Let me walk through the layers.
>
> Authentication is handled by Supabase Auth, which issues JWT tokens with a one-hour expiry and implements refresh token rotation. The short expiry window limits the damage if a token is compromised, and rotation ensures that a stolen refresh token can only be used once.
>
> For data isolation, Row-Level Security is enabled on every user-facing table. The policy is consistent: `auth.uid()` must equal the row's `user_id` for any SELECT, INSERT, UPDATE, or DELETE operation. This is enforced by the PostgreSQL query engine itself — it is not middleware that application code could accidentally bypass. Even if our application code contained a bug that constructed an incorrect query, the database would still prevent cross-user data access.
>
> API keys for our AI services — Groq and Google Gemini — are stored as Edge Function secrets. They exist only in the server-side runtime environment and are never included in client-side JavaScript bundles. If they were exposed client-side, anyone could make direct, unmetered API calls at our expense.
>
> The `SECURITY DEFINER` pattern we use for gamification operations represents a controlled privilege escalation. Users cannot directly INSERT into the XP or achievement tables — the RLS policies prevent it. But they can call the `award_xp` function, which runs with the function owner's elevated privileges. This creates an auditable, constrained pathway for privileged operations.
>
> For input validation, we cap memory facts at two hundred forty characters and enforce category constraints via enum types. This bounds the surface area for potential prompt injection and prevents unbounded growth of the system prompt.
>
> Finally, all database trigger functions include exception handling. If the gamification trigger encounters an error while checking for achievements, it catches the exception and allows the original data operation to complete. A failure in the gamification layer must never corrupt the user's health data."

---

## SLIDE 14 — Live System Demonstration (3-4 min)

**Demonstration sequence (screen recording or live device):**

**Part A: Onboarding and AI Plan Generation**
1. Register a new account — show Supabase Auth flow
2. Complete onboarding wizard: goal selection, physical metrics, experience level, injuries, dietary preferences
3. Observe AI-generated 7-day training plan — explain that every onboarding answer feeds into the LLM prompt

**Part B: Daily Tracking**
1. Home dashboard — calorie ring, water tracker, step counter, muscle fatigue heatmap
2. Log water (tap interaction) — explain the atomic RPC executing server-side
3. Food scanner — demonstrate barcode scan and/or AI photo recognition
4. Show macro breakdown aggregation

**Part C: AI Coach (Yara)**
1. Open Yara chat interface
2. Ask a contextual question: "What should I eat for dinner?" — observe the response referencing the user's actual dietary data
3. Ask Yara to execute an action: "Log 500ml of water" — observe the dashboard update
4. Demonstrate memory: tell Yara "I'm allergic to shellfish" — start a new session — ask about meal suggestions — observe the allergy is remembered

**Part D: Admin Dashboard**
1. Switch to web browser — log in as super_admin
2. Show KPI cards, user management table, analytics charts
3. Demonstrate role-based access control

### Speech Sample (to narrate during demo)

> "Let me now demonstrate the system in operation. I will walk through four scenarios that illustrate the technical concepts we have discussed.
>
> First, the onboarding flow. I am registering a new account — this goes through Supabase Auth, which creates a JWT and establishes the session. The onboarding wizard collects structured information: my fitness goal, physical measurements, experience level, any injuries, and dietary preferences. Each of these inputs becomes a parameter in the system prompt sent to the Groq API. When I submit, the Edge Function constructs the prompt with all my inputs and requests a seven-day training plan. You can see the generated plan is specific to the profile I created — a different set of inputs would produce a meaningfully different plan.
>
> Now let me show daily tracking. The home dashboard aggregates today's data from multiple tables into a single view. When I tap to log water, the client calls the `log_water_ml` RPC function — this is the atomic operation we discussed. It both creates the log entry and updates the daily aggregate in a single transaction.
>
> For food scanning, I will use the camera to photograph this food item. The image is sent to Google Gemini, which returns its best estimate of the food and its macronutrient content. You can see here the estimate — I can adjust the values before saving if they are not accurate.
>
> Now, the AI coach. I will ask Yara 'What should I eat for dinner?' Notice that the response references my actual calorie intake for today, my dietary preferences from onboarding, and my protein target — this is the context injection pipeline in action. Now I will ask Yara to 'log five hundred milliliters of water.' You can see the water tracker on the dashboard has updated — Yara executed the same `log_water_ml` RPC function that the UI button uses.
>
> For the memory demonstration: I am telling Yara 'I am allergic to shellfish.' The system extracts this as a memory fact and stores it. Now I close this conversation and open a new one. I ask 'What are some good protein sources for dinner?' Notice the response explicitly excludes shellfish and mentions my allergy — this fact was retrieved from the `user_memory` table and injected into the new session's system prompt.
>
> Finally, the admin dashboard. I am logging in with a super_admin account. The middleware detects the role and routes to the dashboard. You can see the KPI cards, user management table, and analytics visualizations. If I were to attempt this URL with a regular user account, the middleware would redirect me — and even if I bypassed the middleware, the RLS policies would return empty result sets."

---

## SLIDE 15 — Engineering Challenges & Solutions (1.5 min)

**Content:**

| Challenge | Analysis | Solution Approach |
|-----------|----------|-------------------|
| LLM output consistency | Language models produce non-deterministic output; JSON structure cannot be guaranteed | Structured system prompts with explicit format instructions; fallback parsing with regex extraction; graceful degradation on parse failure |
| Step counter battery impact | Per-step database writes would drain battery and overwhelm the network layer | Batched synchronization: pedometer readings accumulated locally, synced every 30 seconds via single RPC call |
| Cross-screen state synchronization | Multiple screens display overlapping data (e.g., water count on home and nutrition screens); direct coupling creates maintenance burden | Event bus pattern: screens subscribe to named events; data mutations publish events; no screen-to-screen dependencies |
| Proactive coaching without cron infrastructure | Serverless architecture precludes traditional scheduled jobs | Database triggers fire synchronously on data changes — zero polling, zero additional infrastructure |
| AI context window management | Injecting full user history would exceed token limits and increase latency/cost | Aggregated summaries (30-day stats) instead of raw data; memory facts capped at 240 chars; selective context retrieval |
| Food recognition accuracy | Vision model estimates vary with image quality and food presentation | Dual-mode approach (barcode + AI photo); user correction before save; treated as assistive, not authoritative |
| Concurrent data access | Multiple clients (mobile + web) could write simultaneously | All mutations through atomic RPC functions; no client-side read-modify-write patterns |

### Speech Sample

> "Every system of this complexity encounters engineering challenges that require deliberate design decisions. I want to discuss three that are particularly instructive.
>
> The first is LLM output consistency. Language models are fundamentally non-deterministic — even with the same prompt, the output format can vary between calls. When we ask the model to generate a training plan, we need structured data — exercise names, sets, repetitions — not just prose. Our solution is a multi-layer parsing strategy. The system prompt includes explicit format instructions with examples. If the model's output parses correctly as JSON, we use it directly. If not, we apply regex-based extraction to salvage structured data from partially formatted responses. And if that also fails, we degrade gracefully with an error message rather than presenting corrupted data to the user. This is an inherent limitation of current LLM technology that any production system must account for.
>
> The second is step counter battery management. The naive approach — writing each pedometer reading to the database as it occurs — would generate hundreds of network requests per hour and drain the device battery rapidly. Our solution is batched synchronization. Pedometer readings from the device sensor accumulate in local memory and are flushed to the database every thirty seconds via a single RPC call. This reduces network overhead by roughly two orders of magnitude while introducing at most a thirty-second data staleness window, which is acceptable for step-count data.
>
> The third is cross-screen state synchronization. Our mobile app has multiple screens that display overlapping data — the home dashboard shows today's water count, the nutrition screen shows it too, and the AI coach needs it for context. Directly coupling these screens — where one screen calls a method on another to trigger a refresh — creates a fragile dependency graph. Instead, we implemented a publish-subscribe event bus. When any screen logs water, it publishes a 'water_updated' event. Any screen that displays water data subscribes to that event and refreshes independently. The screens have no knowledge of each other. This is a standard decoupling pattern, but its value becomes very apparent when you have twenty-plus screens with overlapping data concerns."

---

## SLIDE 16 — Limitations & Areas for Improvement (1 min)

**Content:**

| Category | Current Limitation | Proposed Improvement |
|----------|-------------------|---------------------|
| Testing | No automated test suite; all testing has been manual | Unit tests (Jest/Vitest), integration tests against test database, end-to-end tests for critical paths |
| Type Safety | Mobile codebase is JavaScript; runtime type errors possible | Incremental TypeScript migration with strict compiler options |
| CI/CD | No automated pipeline; manual deployment | GitHub Actions: lint, type-check, test, build, deploy |
| Offline Support | App requires network connectivity for all operations | Local queue for data mutations; sync-on-reconnect with conflict resolution |
| Error Monitoring | No production error tracking | Sentry integration for crash reporting and performance monitoring |
| AI Robustness | Single LLM provider (Groq); no fallback on API failure | Multi-provider fallback chain; local model option for basic operations |
| Accessibility | Limited accessibility audit | WCAG compliance review; screen reader testing; semantic markup |

### Speech Sample

> "Intellectual honesty requires acknowledging what we did not accomplish and where the system falls short of production readiness.
>
> The most significant gap is the absence of an automated test suite. All testing during development was manual. For a system of this complexity — with database triggers, RPC functions, AI integrations, and cross-screen state management — this represents a real risk. A production-quality version would require unit tests for individual components, integration tests running against a test database to verify RPC behavior, and end-to-end tests for critical user paths.
>
> Second, the mobile codebase is written in JavaScript rather than TypeScript. The web dashboard uses TypeScript with strict compiler options, but the mobile application does not. This means an entire category of type-related bugs — passing the wrong data shape to a function, accessing a property that does not exist — can only be caught at runtime rather than compile time. An incremental TypeScript migration would substantially improve code reliability.
>
> Third, we have no CI/CD pipeline. Deployments are manual. In a professional context, this would be automated through GitHub Actions or a similar system to enforce linting, type checking, testing, and deployment as a validated pipeline.
>
> And fourth, offline support. The application currently requires network connectivity for all operations. A production fitness app must handle the reality that users exercise in locations with poor connectivity. This would require a local mutation queue with sync-on-reconnect logic and conflict resolution — a non-trivial addition to the architecture."

---

## SLIDE 17 — Project Metrics & Quantitative Summary (30 sec)

**Content:**

| Metric | Value |
|--------|-------|
| Mobile screens | 20+ |
| Reusable components | 70+ |
| Database tables | 18+ |
| RPC functions | 20+ |
| Edge Functions | 4 |
| Database migrations | 17 |
| AI models integrated | 3 (Llama 3.3-70b, Llama 3.1-8b, Gemini) |
| Technologies integrated | 30+ |
| Features delivered | 39 |
| Development period | ~4 weeks |
| Codebase | JavaScript (mobile), TypeScript (web), SQL (database), Deno (edge) |

### Speech Sample

> "To put the scope of this project in quantitative terms: the system comprises over twenty mobile screens, seventy reusable components, eighteen database tables, twenty-plus RPC functions, four Edge Functions, and seventeen database migrations. We integrated three AI models and over thirty distinct technologies across four programming languages. Thirty-nine features were delivered over approximately four weeks of development. These numbers reflect the breadth of the system, though as we discussed, depth in areas like testing and type safety remains an area for improvement."

---

## SLIDE 18 — Conclusions & Key Contributions (1 min)

**Content:**
- **Contribution 1: Context-aware AI coaching** — Demonstrated that persistent user memory combined with structured context injection enables meaningfully personalized LLM interactions, without fine-tuning or training custom models
- **Contribution 2: Event-driven proactive engagement** — Showed that PostgreSQL triggers can replace polling-based and cron-based architectures for real-time pattern detection in serverless environments
- **Contribution 3: Full-stack serverless delivery** — Validated that a complex, multi-client application (mobile + web + admin) can be built on a BaaS foundation (Supabase) without any custom server infrastructure
- **Contribution 4: Unified health data model** — Designed and implemented a schema that consolidates fragmented health domains into a single, integrity-enforced data model with security guarantees at the database level
- **Closing reflection:** The project demonstrates that modern serverless infrastructure and large language models, when combined with careful architectural design, can produce systems that were impractical for small teams to build even two years ago

### Speech Sample

> "To conclude, I want to articulate what we believe are the key contributions of this project.
>
> First, we demonstrated that context-aware AI coaching is achievable without fine-tuning or training custom models. By combining a persistent memory system with structured context injection into an off-the-shelf language model, we achieved personalized interactions that maintain awareness across sessions. The model does not learn — we bring the context to it on every call. This is an important architectural pattern because it avoids the cost, complexity, and data requirements of model training while still delivering meaningful personalization.
>
> Second, we showed that PostgreSQL database triggers can serve as a complete replacement for polling-based and cron-based architectures when it comes to real-time pattern detection. In a serverless environment where we have no persistent process to run scheduled jobs, triggers give us event-driven behavior with zero additional infrastructure.
>
> Third, we validated that a system of this complexity — a mobile application, an administrative web dashboard, a marketing site, and four AI integrations — can be delivered on a Backend-as-a-Service foundation without writing or maintaining a single line of custom server code. Every server-side operation is either a Supabase-managed service or an Edge Function.
>
> And fourth, we designed a unified data model that consolidates workouts, nutrition, sleep, hydration, body metrics, posture, and AI memory into a single schema with referential integrity and database-level security.
>
> As a closing reflection: this project would have been impractical for a small team to build even two years ago. The convergence of serverless infrastructure, managed database services, and accessible large language model APIs has dramatically lowered the barrier to building intelligent, full-stack applications. We believe this trend will continue, and projects like BodyQ illustrate both the capabilities and the limitations of building on this foundation today.
>
> Thank you. We welcome your questions."

---

## SLIDE 19 — Q&A

- Open the floor for questions
- Have the mobile app and web dashboard ready for live exploration
- Keep the architecture diagram accessible for reference during discussion

---

## Presentation Preparation Notes

### Time Budget

| Section | Slides | Time |
|---------|--------|------|
| Introduction, Problem, Objectives | 1-3 | 3 min |
| Architecture, Tech Stack, Database | 4-6 | 4.5 min |
| AI Subsystem, Food, Workout, Events | 7-10 | 6 min |
| Insights, Admin, Security | 11-13 | 4 min |
| Live Demonstration | 14 | 3-4 min |
| Challenges, Limitations, Metrics, Conclusion | 15-18 | 4 min |
| Q&A | 19 | Remaining |

### Demo Preparation Checklist

- [ ] Pre-create a demo user account with 7+ days of historical data (food logs, workouts, water, sleep)
- [ ] Ensure the user has an active streak, earned achievements, and pending Yara events
- [ ] Pre-seed `user_memory` with 3-4 facts (e.g., "allergic to peanuts", "prefers morning workouts", "knee injury")
- [ ] Test Groq API connectivity — have a fallback screen recording if API is unreachable
- [ ] Test Gemini food scanner — have a food item with barcode ready
- [ ] Log into the admin dashboard as super_admin before the presentation
- [ ] Prepare a backup screen recording of the full demo flow
- [ ] Test projector/screen mirroring setup with mobile device

### Anticipated Q&A Topics

| Topic | Preparation |
|-------|-------------|
| "How do you handle prompt injection?" | Memory facts are length-capped and category-constrained; system prompt is server-side only; user input is treated as untrusted within the prompt structure |
| "What happens when the AI API is down?" | Currently a graceful error message; discuss the fallback chain as future work |
| "Why not use a vector database for memory?" | Current fact-based approach is simpler and sufficient for our scale; vector embeddings would be appropriate for semantic search over larger memory stores |
| "How do you evaluate AI response quality?" | Manual evaluation during development; no automated evaluation framework — this is an acknowledged gap |
| "Why PostgreSQL triggers instead of application-level events?" | Triggers guarantee execution regardless of which client initiates the write; application-level events could be skipped if a client has a bug |
| "How would this scale?" | Supabase manages connection pooling and can scale PostgreSQL; Edge Functions are stateless and horizontally scalable; the current bottleneck would be AI API rate limits |
| "What about GDPR/data privacy?" | CASCADE delete ensures complete data removal; RLS prevents cross-user access; would need a data export endpoint and explicit consent flows for production compliance |

### Narrative Structure

```
Problem Formulation (why does this matter?)
  -> Objectives (what specifically are we addressing?)
    -> Architecture (how is the system designed?)
      -> Technical Depth (AI, database, security, events)
        -> Demonstration (see the system in operation)
          -> Reflection (challenges, limitations, what we learned)
            -> Contributions (what does this project demonstrate?)
```

The presentation follows an academic structure: motivate the problem, state objectives, describe methodology (architecture and implementation), present results (demonstration), and conclude with evaluation and contributions. The live demo is positioned after the technical explanation so the audience understands what they are seeing and can evaluate the implementation against the design claims.
