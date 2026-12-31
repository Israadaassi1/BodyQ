# Setup and Deployment

How to run BodyQ on your own computer, and how to publish it.

> **Draft.** Lines marked **[CONFIRM]** need an answer from the team. The two test commands in section 6 have been run. The new-database and publishing steps are based on the code and have not been run from start to finish.

## 1. What you need

- Node.js 18 or newer, and Git
- The [Supabase CLI](https://supabase.com/docs/guides/cli), signed in with `supabase login`
- A [Groq](https://console.groq.com) API key for Alexi, training plans and insights
- A [Gemini](https://aistudio.google.com) API key for food photos
- A real phone for the posture coach, because it needs a camera
- An [Expo](https://expo.dev) account, only if you want to build the phone app

```bash
git clone https://github.com/Israadaassi1/BodyQ.git
cd BodyQ
```

## 2. Database

The SQL files in this repo **don't create the whole database**. Many tables were first made in the Supabase dashboard, so choose the route that fits you.

### Option A: use the team's existing project

Ask a team member for access, then skip to section 3. Don't run `supabase db push` against the shared project unless you mean to change the live database.

### Option B: start a new project

1. **Copy the structure of the existing database.** Someone with access runs this. It needs Docker, and it copies the structure, not anyone's data.

   ```bash
   supabase link --project-ref EXISTING_PROJECT_REF
   supabase db dump -f schema.sql
   ```

2. **Load it into the new project.** Paste `schema.sql` into the SQL editor of your new Supabase project and run it. The copy already includes the changes from the migrations, so don't also run `supabase db push` for them.

3. **Point your computer at the new project** and record the existing migrations as done:

   ```bash
   supabase link --project-ref YOUR_PROJECT_REF
   supabase migration repair --status applied
   supabase migration list
   ```

   Check the project ref before the second command, because it changes the linked project's migration history.

4. **Create the storage buckets,** which the copy leaves out:

   | Bucket | Public? | Set up by |
   | --- | --- | --- |
   | `profile-images` | Yes | `mobile-frontend/supabase/migrations/20260408_profile_avatar.sql` |
   | `post-media` | Yes | Section 6 of `supabase/migrations/migration_community.sql` |
   | `report-pdfs` | No | By hand, there is no SQL file for it |

5. **Check access rules.** In the Supabase dashboard, confirm that row-level security is on for every table. The [backend guide](../architecture/BAAS_SUPABASE_BACKEND.md#6-row-level-security-rls) lists the tables this repo doesn't cover.

**What the repo is missing**

- **Tables:** `profiles`, `daily_activity`, `foods`, `food_logs`, `body_metrics`, `exercises`, `workout_sessions`, `workout_exercises`, `workout_plans`, `messages`, `conversation_participants`, `chat_messages`, `friend_requests`, `milestone_unlocks`, `user_reports`, `subscriptions`, `ai_sessions`, `notifications`, `support_tickets`, `audit_log`
- **Functions the apps call:** `get_daily_dashboard_v5`, `search_foods`, `sync_step_total`, `increment_xp`, `check_milestone_unlocks`, `claim_milestone`, `get_user_friends`, `list_inbox_threads`, `get_or_create_conversation`, `check_rate_limit`

Saving `schema.sql` in the repo as a first migration would fix this for good.

## 3. Edge Functions

These run Alexi, training plans and insights.

```bash
supabase secrets set GROQ_API_KEY=your_key ADMIN_SECRET=a_long_random_value
supabase secrets set ALLOWED_ORIGINS=https://your-site.example
supabase functions deploy
```

- `ALLOWED_ORIGINS` takes several addresses separated by commas. Put your main website first, because some functions only use the first one.
- Supabase provides `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` to the functions by itself.

## 4. Website and admin dashboard

Create `frontend/.env.local`:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_public_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
GROQ_API_KEY=your_groq_key
```

The service role key can read and change everything in the database. Keep it on the server, and never put it in a variable that starts with `NEXT_PUBLIC_`.

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:3000.

**Open the admin dashboard:** sign up, then make yourself an admin in the Supabase SQL editor:

```sql
update profiles set role = 'admin' where id = 'YOUR_USER_ID';
```

Admins are sent to `/dashboard` when they sign in.

## 5. Phone app

Create `mobile-frontend/.env`:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your_public_key
EXPO_PUBLIC_GEMINI_API_KEY=your_gemini_key
```

From the `BodyQ` folder:

```bash
cd mobile-frontend
npm install
npx expo start
```

Scan the QR code with your phone. The phone and computer need to be on the same network. If they can't be, use `npx expo start --tunnel`.

## 6. Run the tests

```bash
# Phone app: 26 tests
cd mobile-frontend
npm test

# Alexi's memory and actions: 35 tests, from the BodyQ folder
cd ..
npx deno test supabase/functions/ai-assistant/index_test.ts
```

## 7. Publish

### Website

The website is a standard Next.js app, so any Next.js host works.

1. Set the project's root folder to `frontend`.
2. Add the four variables from section 4 to the host's settings.
3. Run `npm run build` locally first to catch errors.
4. In Supabase, set the site address under **Authentication > URL Configuration**.
5. Add the address to `ALLOWED_ORIGINS`, as in section 3.

**[CONFIRM]** Which host does the team use, and what is the live address? The phone app links to `https://bodyq.app`. Does the team own that domain?

### Phone app

Builds use Expo Application Services (EAS), set up in `mobile-frontend/eas.json`.

```bash
cd mobile-frontend
npx eas-cli login
npx eas-cli build --profile preview
```

Use `--profile production` for the app stores.

**Before a public release:**

- [ ] Replace the placeholder iOS ID `com.yourname.bodyq` in `app.json`.
- [ ] Check the Android ID `bodyq.id`. It can't be changed after the first Play Store release.
- [ ] Add the `EXPO_PUBLIC_` variables to EAS, because a `.env` file ignored by Git isn't uploaded with the build.
- [ ] Move the Gemini call behind an Edge Function. For now, its key ships inside the app.
- [ ] Publish a privacy policy. See [Privacy and data](PRIVACY_AND_DATA.md).

The app is tied to one Expo account (`owner` and `projectId` in `app.json`). To build from another account, change both.

**[CONFIRM]** Which Expo account should be used, and is a store release planned?

### Watch app

The Wear OS app's source code isn't in this repo yet, so it can't be built from here.

## 8. Common problems

| What you see | Likely cause | What to do |
| --- | --- | --- |
| `relation "profiles" does not exist` during `supabase db push` | The new database has no base tables | Follow option B in section 2 |
| Community posts don't load | `migration_community.sql` was skipped, because its name has no timestamp | Run it in the SQL editor |
| "Missing Supabase env vars" in the phone app | `.env` is missing or was added after Expo started | Add it, then run `npx expo start --clear` |
| Alexi says it isn't fully connected to live AI | `GROQ_API_KEY` isn't set in Supabase | Set the secret, as in section 3 |
| "Too many requests" from Alexi | More than 15 questions in a minute | Wait a minute |
| The website is blocked by a CORS error when calling a function | Its address isn't in `ALLOWED_ORIGINS` | Add it, as in section 3 |
| Food photos fail but barcodes work | The Gemini key is missing or over its limit | Check `EXPO_PUBLIC_GEMINI_API_KEY` |
| The posture camera stays black | Camera permission is off, or there's no internet to load the pose model | Allow the camera in the phone's settings and check the connection |
| You can't open `/dashboard` | Your role isn't `admin` or `super_admin` | Change your role, as in section 4 |
