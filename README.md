# هِداية · Hidaya

A trilingual (Arabic, English, French) Islamic app: Quran, tafsir, stories, adhkar, hadith, prayer times, qibla, a worship hub, and an admin dashboard that sends motivational stars. By M.I.H Digital Solution.

Built with React, Vite, TypeScript, Tailwind CSS, shadcn-style components and Supabase.

## Run it

```bash
npm install
npm run dev
```

With no `.env`, the app runs in **local demo mode**: Profile and `/admin` offer "Try as a user" and "Try as an admin" with made-up data stored in that browser. Once Supabase keys are set, demo mode is gone and only the database decides who is an admin.

## Connect Supabase

1. Create a Supabase project. Run all four files in `supabase/migrations/` in order, in the SQL Editor (or `supabase db push`). They are safe to run again.
2. Copy `.env.example` to `.env` and fill in the project URL and publishable key. Set the same two variables on your host. Never use the secret or service-role key here.
3. In Google Cloud, create an OAuth web client whose redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`. Enter its ID and secret in Supabase under Authentication → Providers → Google.
4. In Supabase under Authentication → URL Configuration, set your site URL and add `<your-site>/profile` and `http://localhost:5173/profile` as redirect URLs.
5. Under Authentication → Providers, turn the Email provider off. The app only uses Google, and this stops anyone registering someone else's address with a password.
6. Sign in with Google as `mohammediibrahimhichem@gmail.com`. That account becomes admin by itself. For any other admin, let them sign in once, then run this in the SQL Editor:

```sql
update public.profiles set role = 'admin' where email = 'the-admin@example.com';
```

## Admin control plane

`/admin` has seven tabs: overview and stars, hadith review, queues, additions and fixes, announcements, audit log, and service health.

- **Every change needs a reason and is logged.** Admins change content only through database functions (`admin_save_content`, `admin_rollback`, `admin_void_star`, `admin_close_report`, `admin_grant_stars`) that write `admin_audit_logs` in the same transaction. Direct writes to these tables are refused, admins included.
- **Hadiths** move from draft to review to published. The database refuses to publish one without a grade, a book, a number and a Dorar check, and refuses "verified" without a dorar.net link. The app never sets that status by itself: a person does the check.
- **Rollback** restores content as it was before a log entry. Undoing an addition hides it, because nothing is deleted.
- **Stars** given by mistake are marked void with a reason. The person's count never goes down.
- **Additions and fixes** (`content_overrides`) reach the app without a new release: a new reciter, a replacement audio address, a prayer correction for a city, or an extra daily challenge. To give a listed reciter without a source a mushaf, use the reciter's `id` from `src/data/reciters.ts` as the identifier.
- **Announcements** have a start and an end, and disappear by themselves.

## Deploy

`npm run build` writes a static site to `dist/`. Every path must serve `index.html`; `vercel.json` and `public/_redirects` do that for Vercel, Netlify and Cloudflare Pages.

## Stars only go up

- A database trigger rejects any update that lowers `stars_count`, whoever sends it.
- Users can edit only their name, picture and wilaya. `role`, `stars_count` and usage time are blocked by column permissions and by a second trigger.
- Stars come only from `award_motivational_star` and `admin_grant_stars` (admins) and `submit_daily_quiz` (graded in the database, one attempt a day, four correct answers needed).
- The app also ignores any late update that carries a lower number.

`tests/migration.test.ts` runs the real migration in Postgres and checks each of these.

## Checks

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript |
| `npm test` | Database security, admin rules, prayer times, player, backup and data tests |
| `npm run verify:content` | Compares every bundled Quran quote with alquran.cloud and calls each outside service. Needs internet. |
| `npm run seed:quiz` | Rebuilds the quiz SQL after editing `src/data/quiz.ts` |

## Content

Quran text, translations, tafsir, Bukhari, Muslim, Nawawi, recitations and prayer times come from public services listed on the About page. Prayer times and qibla fall back to an on-device calculation.

The adhkar, stories, causes of revelation, fiqh, creed, quotes and quiz in `src/data/` are short texts written for this app with their references. **Have a qualified person review them, and their translations, before publishing.**

## Offline

The website keeps its own files for offline use through a service worker written at build time. Pages of Quran, tafsir, hadith and prayer times are kept once opened. Profile can download the whole Quran text, and any full surah can be downloaded from the reciter library.

## Known limits

- The full adhan plays only while the app is open. The Android app can also show reminders when it is closed. They are planned for the next eight days each time the app opens.
- Health checks run in the admin's browser when asked, not on a schedule.
- Grades shown on the bundled adhkar come from `src/data/adhkar.ts`. None has been checked against Dorar yet, and the app says so.
- Nine requested reciters have no known source on mp3quran.net. They are listed without a play button.
- Text-to-speech uses the voices installed on the device. The app says so when there is none for the language.
- Quiz questions ship with the app for practice mode, so a determined user could look up the answers. The limit is one star a day.

## Android app

The `android/` folder wraps the same app with Capacitor. You need JDK 21 and the Android SDK (platform 36).

```bash
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. It is signed with a throwaway debug key, which is fine for testing. For Google Play, create your own signing key, keep it safe, and build a release bundle.

Google does not allow its sign-in page inside an app's web view, so Google login on Android needs a native sign-in plugin. Until then, use the website to sign in.
