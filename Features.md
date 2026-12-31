# Features

All 39 BodyQ features, and how each one is built.

## 🔐 Identity, Onboarding & Access

|  # | Feature                       | Implementation                                                                      |
| -: | ----------------------------- | ----------------------------------------------------------------------------------- |
|  1 | **User Authentication**       | Supabase Auth, JWT sessions, rotating refresh tokens, authentication state listener |
|  2 | **Onboarding Wizard**         | Multi-step profile collection followed by AI-generated 7-day plan                   |
|  3 | **App Tour**                  | First-run guided walkthrough persisted with AsyncStorage                            |
| 26 | **Profile Management**        | Editable goals, biometrics, preferences, equipment, diet and assistant settings     |
| 27 | **Settings**                  | Help Center, reporting, terms, trust center and notification preferences            |
| 37 | **Role-Based Access Control** | `user`, `admin`, and `super_admin` roles with middleware and RLS                    |

## 📊 Daily Tracking & Nutrition

|  # | Feature                      | Implementation                                               |
| -: | ---------------------------- | ------------------------------------------------------------ |
|  4 | **Home Dashboard**           | Aggregated daily data through `get_daily_dashboard_v5`       |
|  5 | **Calorie & Macro Tracking** | Food logs combined with nutritional data and calorie targets |
|  6 | **Water Tracking**           | Atomic `log_water_ml` RPC                                    |
|  7 | **Step Counting**            | Expo Pedometer with batched database writes                  |
|  8 | **Sleep Logging**            | Sleep duration and quality tracking with event detection     |
|  9 | **Nutrition / Meal Logging** | Search, barcode and image-based meal logging                 |
| 10 | **Food Scanner**             | Barcode lookup and AI-powered food recognition               |

## 🏋️ Training & Movement

|  # | Feature                     | Implementation                                            |
| -: | --------------------------- | --------------------------------------------------------- |
| 11 | **Workout Training Hub**    | Exercise database with local fallback                     |
| 12 | **Active Workout Sessions** | Live sessions, completion tracking and achievement checks |
| 13 | **Posture AI**              | Real-time camera-based exercise form analysis             |
| 14 | **Muscle Fatigue Tracking** | Muscle mapping and recovery-window calculations           |
| 24 | **Schedule & Planning**     | Persistent workout schedule with AI modification          |
| 30 | **Workout History**         | Historical workout session retrieval                      |

## 🤖 AI Coaching

|  # | Feature                      | Implementation                                         |
| -: | ---------------------------- | ------------------------------------------------------ |
| 15 | **Alexi AI Coach**           | Conversational coach that answers from the user's data |
| 16 | **Voice AI Coach**           | Whisper speech recognition + Alexi + text-to-speech     |
| 17 | **Cross-Session Memory**     | Persistent user memory with categorized facts          |
| 18 | **Proactive Events**         | Database-driven event detection and notification queue |
| 19 | **AI Insights**              | Personalized insight generation with caching           |
| 20 | **AI Training Plans**        | AI-generated 7-day training plans                      |
| 38 | **Batch Insight Generation** | Admin-controlled generation across users               |

## 🏆 Gamification & Retention

|  # | Feature          | Implementation                                  |
| -: | ---------------- | ----------------------------------------------- |
| 21 | **XP & Levels**  | Database-backed XP system and level calculation |
| 22 | **Achievements** | Automatic achievement evaluation after workouts |
| 23 | **Streaks**      | Visit tracking and milestone progression        |
| 31 | **Mini-Game**    | Client-side Flappy Bird implementation          |

## 📈 Reporting & Community

|  # | Feature                      | Implementation                                               |
| -: | ---------------------------- | ------------------------------------------------------------ |
| 25 | **User Reports & Analytics** | Aggregated workout, nutrition, sleep and body-metric reports |
| 28 | **Problem Reporting**        | Support workflow: `open → in_progress → resolved`            |
| 29 | **Community & Messaging**    | Posts, likes, comments, friends and live direct messages     |
| 39 | **Notifications**            | Local notification scheduling and administrative templates   |

## 🖥️ Platform, Admin & Infrastructure

|  # | Feature                  | Implementation                                                    |
| -: | ------------------------ | ----------------------------------------------------------------- |
| 32 | **Custom Splash Screen** | Parallel initialization of fonts, authentication and initial data |
| 33 | **Event Bus**            | In-memory pub/sub system for cross-screen events                  |
| 34 | **Admin Dashboard**      | 15 administrative pages                                          |
| 35 | **Admin Analytics**      | KPIs, growth charts, revenue breakdown and AI analytics           |
| 36 | **Marketing Website**    | Animated marketing site with lazy-loaded sections                 |
