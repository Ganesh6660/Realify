# Realify

**Real or AI?** A web game where players see one image at a time and decide whether it is a real photo or AI-generated. They have 10 seconds per image, and one miss ends the run. The best streaks go on an all-time top-10 leaderboard.

Built with Next.js, with Supabase for the leaderboard, and hosted on Vercel.

## 1. Add your images

Put the pictures in these two folders:

```
images/ai/     ← AI-generated pictures
images/real/   ← real photos
```

- Accepted formats: JPG, PNG, WebP, AVIF, GIF and TIFF. Any file name is fine.
- On every `npm run dev` and `npm run build`, the images are:
  - converted to WebP;
  - shrunk to at most 1600×1200;
  - stripped of metadata (EXIF, camera and AI-tool info);
  - renamed to a random-looking id.

  This means players can't work out the answer from the file name, the size or the metadata.
- Which image is which is checked **on the server only**. The browser never receives the answer.
- The game needs at least one image in each folder. Until then it shows "New images are coming soon".

> Adding or removing images means a new deploy: commit the images and push.

## 2. Run it on your computer

You need Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Without Supabase set up, the leaderboard is kept in memory and resets when you stop the server. That is fine for trying things out.

To use the real leaderboard locally:
1. Copy `.env.example` to `.env.local`.
2. Fill in the values (see the next section).

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the game-logic tests |
| `npm run typecheck` | Type-checks the code |
| `npm run build` | Makes a production build |

## 3. Set up the leaderboard (Supabase, free tier)

1. Create a project at https://supabase.com.
2. Open **SQL Editor**, paste the whole of [`supabase/schema.sql`](supabase/schema.sql) and click **Run**.
3. Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`;
   - **service_role** secret key → `SUPABASE_SERVICE_ROLE_KEY`.

   The service_role key is only ever used on the server. Never put it in front-end code or share it.

## 4. Deploy to Vercel

1. Push this repo to GitHub, then on Vercel choose **Add New → Project** and import it. Vercel detects Next.js; keep the default settings.
2. Under **Settings → Environment Variables**, add:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | from Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | from Supabase |
   | `ADMIN_PASSWORD` | a long password, for the admin page |
   | `SESSION_SECRET` | 32+ random characters (`openssl rand -hex 32`) |

3. Deploy. Every push to `main` redeploys automatically.

In production the game refuses to start without Supabase, so scores are never silently lost.

## 5. Admin page

Go to **`/admin`** (it isn't linked anywhere) and sign in with `ADMIN_PASSWORD`.

The page shows:
- how many AI and real images are live;
- how many games have been played;
- the top 50 scores, each with a **Remove** button.

Use **Remove** to take down a rude or fake entry.

Rude nicknames are blocked automatically using an English word list. To block more words, for example Hindi or Kannada slang, add them to `EXTRA_BLOCKED` in [`src/lib/nickname.ts`](src/lib/nickname.ts).

## How the game works

- Sudden death: 1 point per correct answer.
- A wrong answer or running out of time shows **"Wrong answer. Game over!!"**. The game never says what the right answer was.
- Images come in a random order every game. Clearing them all shows the victory screen.
- **Leaderboard:** each nickname keeps its best streak. On a tie, whoever got there first ranks higher.
- **Rewards:** rank titles (Rookie → Spotter → Detective → Truth Hunter → AI Whisperer), milestone banners every 5, a streak flame and badges.
- **Mascot:** Pixel the cat reacts to every answer.
- **Sound:** all sounds are generated in the browser. Mute with the speaker button or the **M** key.
- **Keys:** **1** = AI, **2** = Real, **R** = retry, **Enter** = play.
- **Share:** shares a link with a score card image (`/s?n=Name&s=12`).

## Project map

```
images/{ai,real}/        your source images (you add these)
scripts/build-images.mjs image pipeline → public/i/*.webp + src/generated/manifest.json
supabase/schema.sql      database tables + score function
src/lib/game.ts          game rules on the server (start, answer, timeout, score)
src/lib/rules.ts         round time, ranks, milestones, badges, colours
src/lib/store.ts         Supabase / in-memory storage
src/components/Game.tsx  the game screen
src/components/Pixel.tsx the mascot
src/app/                 pages (home, play, leaderboard, admin, share) and API routes
```
