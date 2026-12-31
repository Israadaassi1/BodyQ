# Privacy and Data

What BodyQ stores, where it goes, and how to delete it.

> **Draft, based on the code.** This describes how the app works today. It is not a legal privacy policy. Lines marked **[CONFIRM]** need an answer from the team, and a public release needs a policy checked by someone qualified.

> **Not medical advice.** BodyQ gives general fitness guidance, and its AI can be wrong. It doesn't diagnose or treat anything. Talk to a doctor before changing your training or diet if you have an injury or a health condition, and stop if something hurts.

## The short version

- Your account and activity are stored in Supabase.
- When you talk to Alexi, your question and the related health data go to Groq.
- When you scan a meal with a photo, the photo goes to Google Gemini.
- The posture coach works on your phone. BodyQ doesn't record or upload the video.
- There is no "delete my account" button yet.

## What BodyQ stores

| Data | Examples | Where |
| --- | --- | --- |
| Account | Email, name, profile photo, role | Supabase |
| Body details | Date of birth, gender, height, weight, body fat, goal | Supabase |
| Daily activity | Steps, water, sleep, calories | Supabase |
| Food | Meals, portions and times | Supabase |
| Training | Workouts, plans, muscle fatigue | Supabase |
| Facts Alexi remembers | Injuries, medical facts, diet, equipment, schedule, preferences | Supabase |
| Community | Posts, comments, likes, photos, friend requests, direct messages | Supabase |
| Problem reports | What you write to the team | Supabase |
| Chat history | Up to 50 conversations with Alexi | Your phone |
| Settings | Theme, notifications, workout schedule | Your phone |

Injuries and medical facts are sensitive health data. Many countries have stricter rules for it.

## Who else receives data

| Service | What it receives | When |
| --- | --- | --- |
| **Supabase** | Everything marked "Supabase" above | Whenever you use the app |
| **Groq** | Your question and recent messages, name, goal, body details, daily and 30-day summaries, and the facts Alexi remembers | When you chat with Alexi |
| **Groq** | Your voice recording, to turn it into text | When you speak to Alexi |
| **Groq** | Age, gender, height, weight, goal, injuries and preferences | When a training plan is made |
| **Groq** | Activity summaries | When insight cards are made |
| **Google Gemini** | The photo of your meal | When you scan a meal with a photo |
| **Open Food Facts** | The barcode or search words | When you look up a food |

The app also downloads code, fonts and images from jsDelivr, Google Fonts, GitHub and Unsplash. Those services can see your internet address, as with any website.

**[CONFIRM]** How long do Groq and Google keep this data on your plans, and do they use it to train their models? Check the current terms for the exact plan you use, because free and paid plans can differ.

## Camera and microphone

- **Posture coach and mini-game:** a model running on the phone turns each video frame into body points. BodyQ saves the workout results, not the video.
- **Voice commands during a workout:** on phones that support them, these use the phone's own speech recognition, which may send audio to Apple or Google.
- **Talking to Alexi:** the recording is sent through a BodyQ server function to Groq. BodyQ doesn't save the audio.
- **Step counting:** uses the phone's motion sensor.

You can turn any of these off in the phone's settings.

## Who can see it

- **Meant to be only you:** food, daily activity, training plans, muscle fatigue, Alexi's memory, insights and XP. Access rules on these tables, and checks in the database functions, block other users.
- **Friends you've accepted:** your level and achievements.
- **All signed-in users:** community posts, comments and likes.
- **Anyone with the link:** profile photos and photos in posts, because both are stored in public folders.
- **Admins:** account details, problem reports and usage figures in the dashboard. Anyone with full access to the Supabase project can see all stored data.

**[CONFIRM]** The access rules for profiles, workout sessions, body measurements and direct messages aren't in this repo. Check them in Supabase before promising that they are private. The [backend guide](../architecture/BAAS_SUPABASE_BACKEND.md#6-row-level-security-rls) has the full list.

## Deleting data

**What you can do now**

- Delete food entries in the app.
- Ask Alexi to forget a fact.
- Remove chats and settings stored on the phone by deleting the app.

**Deleting a whole account** has to be done by an admin in Supabase:

1. Delete the user's files in the `profile-images`, `post-media` and `report-pdfs` storage folders.
2. Delete the user under **Authentication > Users**.
3. Check that nothing is left. In the tables this repo creates, deleting the user also deletes their rows. Tables made in the dashboard, such as `profiles`, `workout_sessions` and `messages`, may need clearing by hand.

**[CONFIRM]** Who handles these requests, at which contact address, and how quickly? How long are backups kept?

## Known gaps

- [ ] **No account deletion in the app.** Apple and Google both require it for apps where people create an account.
- [ ] **No privacy page on the website.** The sign-up form links to `/privacy`, which doesn't exist.
- [ ] **Chats stay on the phone after signing out.** They aren't separated by account, so the next person to sign in on that phone could see them.
- [ ] **No clear notice** before health data goes to Groq or meal photos go to Google.
- [ ] **No data export.** People can't download a copy of everything BodyQ holds about them.
- [ ] **No minimum age.** **[CONFIRM]** What should it be?
- [ ] **The Gemini key ships inside the app.** It should move to a server function.
