# Realify by NATTON SkillX Junior

**Real or AI?** A web game where players see one image at a time and decide whether it is a real photo or AI-generated. They have 10 seconds per image, and one miss ends the run. The best streaks go on an all-time top-10 leaderboard.

Built with Next.js, with Supabase for the leaderboard, and hosted on Vercel.

## 1. Add your images

Put the pictures in these two folders on your computer:

```
images/ai/     ← AI-generated pictures
images/real/   ← real photos
```

Then upload them to Supabase (set up Supabase first, see section 3):

```bash
npm run images:upload             # adds new pictures
npm run images:upload -- --prune  # also removes pictures you deleted from the folders
```

- Accepted formats: JPG, PNG, WebP, AVIF, GIF and TIFF. Any file name is fine.
- Before uploading, each picture is:
  - converted to WebP;
  - shrunk to at most 1600×1200;
  - stripped of metadata (EXIF, camera and AI-tool info);
  - renamed to a random-looking id.

  This means players can't work out the answer from the file name, the size or the metadata.
- The pictures go to a **private** Supabase Storage bucket (`game-images`) and the answers to the `images` table. Players get pictures through the site at `/img/<id>`, and the browser never receives the answer.
- **The picture folders are never committed to Git** (they're in `.gitignore`), because the folder names are the answers and the repository is public. Keep your originals safe yourself.
- The live site picks up uploads within about a minute. No redeploy needed.
- The game needs at least one image of each kind. Until then it shows "New images are coming soon".
- Without Supabase (local testing only), `npm run dev` uses the pictures straight from the folders.

## 2. Run it on your computer

You need Node.js 22 or newer (the Supabase library requires it).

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

## Brand and seasons

- **Logo:** stored at [`public/brand/skillx-logo.png`](public/brand/skillx-logo.png). It appears in the intro, on the title screen, on the leaderboard and on the share card. To use a new or sharper logo:
  1. Replace that file. Keep a white or transparent background.
  2. If the new file's width and height are different, update `LOGO_W` and `LOGO_H` in [`src/components/Brand.tsx`](src/components/Brand.tsx).
- **Colours:** taken from the logo. Navy is the background, cyan (the X) means AI, orange (from "Junior") means Real, yellow is Play and scores, green is correct and coral is game over. They are set in [`src/app/globals.css`](src/app/globals.css) and [`src/lib/rules.ts`](src/lib/rules.ts).
- **Logo intro:** plays once per visit when someone opens the home page. A tap or key press skips it. The jingle only plays if the browser already allows sound.
- **Christmas skin:** switches on by itself from 1 December to 1 January and adds:
  - snow and lights;
  - a Santa hat on Pixel;
  - a red Play button.

  To force it on or off, set `NEXT_PUBLIC_REALIFY_SEASON` to `christmas` or `none` in Vercel and redeploy. Leave it empty to use the dates.

## How the game works

- Sudden death: 1 point per correct answer.
- A wrong answer or running out of time shows **"Wrong answer. Game over!!"**. The game never says what the right answer was.
- Images come in a random order every game. Clearing them all shows the victory screen.
- **Leaderboard:** each nickname keeps its best run. On the same streak, the faster total answer time ranks higher (only correct answers are timed, at most 10 s each); if that ties too, whoever got there first.
- **Rewards:** rank titles (Rookie → Spotter → Detective → Truth Hunter → AI Whisperer), milestone banners every 5, a streak flame and badges.
- **Mascot:** Pixel the cat reacts to every answer. He wears the SkillX badge.
- **Title screen:** works like an arcade machine. If nobody plays, it switches between the title and the high scores every 7 seconds.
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
src/components/Brand.tsx the logo and the REALIFY wordmark
src/components/ArcadeHome.tsx the title screen
src/components/Splash.tsx the logo intro
src/app/                 pages (home, play, leaderboard, admin, share) and API routes
```
