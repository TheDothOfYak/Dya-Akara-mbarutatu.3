© 2026 Isaac Flake. All Rights Reserved.

# Going Online — the honest 10-minute guide

**Read this first:** having a Firebase project and a `firebase.json` in the repo does **not**
make the game online. Firebase here only *hosts the files* (like GitHub Pages does). Every
computer that opens the game still keeps its own private world in its own browser storage —
which is why you and your friend could type codes at each other all day and never connect.

The game's real online features (cross-device **accounts**, cross-device **friends** and
**chat**, cross-device **private matches**, **shared tournaments** and the **ranked season
ladder**, the **shared player market**, and the **admin panel's live game edits**) run on a
free **Supabase** project. One of you sets it up once; then it works for everyone who plays
your deployment.

> **Dya'Akara is online-first.** The cloud is the source of truth and the game will not start
> a session without a reachable Supabase project — on boot it holds behind a "Reaching the
> Guild…" overlay until the servers answer, and re-blocks if the connection drops. The
> deployment shipped in `js/config.js` already has a live project baked in, so players are
> online by default. (A future offline-vs-AI mode will let you play against the AI with no
> connection; until then, being offline means the overlay, not a private local game.)

> **Already set up from an earlier version?** Just re-run `supabase/schema.sql` (Step 2) —
> every statement is idempotent, so it only adds the new tables (`dya_listings` for the
> shared market, `dya_tournaments`/`dya_tournament_players` for shared tournaments,
> `dya_season_queue` for the ranked season ladder, `dya_config` for admin edits,
> `dya_accounts`/`dya_bans` for cross-device accounts, `dya_messages` for friend chat)
> and leaves your existing data alone.

---

## Step 1 — Create the Supabase project (one person, once)

1. Go to <https://supabase.com>, sign up (free), and click **New project**.
2. Name it anything (e.g. `dya-akara`), pick a region near you, set any database password
   (you won't need it again for this), and create the project.
3. Wait a minute for it to finish provisioning.

## Step 2 — Create the game's tables

1. In the Supabase dashboard, open **SQL Editor → New query**.
2. Open the file **`supabase/schema.sql`** from this repository, copy ALL of it, paste it
   into the query window, and press **Run**.
3. You should see "Success. No rows returned". Done — the tables exist.
4. **Lock the database down.** Do the same with **`supabase/security_1_functions.sql`**,
   then with **`supabase/security_2_lockdown.sql`**. Without them, anyone holding the
   site's public key could read every player's email and password hash and change any
   save. With them, each player can only read and change their own account and saves,
   and only a signed-in Admin Panel can change admin settings. (Re-running `schema.sql`
   later keeps the lock-down. In an emergency, `supabase/security_undo.sql` puts the old
   open rules back without touching any data.)

## Step 3 — Get your two magic values

In the dashboard go to **Settings → API** (or "Project Settings → API keys"):

- **Project URL** — looks like `https://abcdefghij.supabase.co`
- **anon public key** — a long string starting with `eyJ…`
  (use the *anon public* key — NEVER the `service_role` key)

## Step 4 — Put the values into the game

Two ways — pick either:

**A. In-game (fastest — do this on EACH computer):**
1. Open the game → log in → **Friends**.
2. Click **🌐 Set up online play**.
3. Paste the Project URL and the anon key → **Connect**.
4. You'll see `✓ Connected` and the Friends screen now shows **your friend code**.

**B. Baked into the deployment (once, for everybody):**
1. Edit `js/config.js` and fill in:
   ```js
   url: 'https://YOURPROJECT.supabase.co',
   anonKey: 'eyJ…',
   ```
2. Commit and redeploy (GitHub Pages / Firebase Hosting). Everyone who loads the site is
   online automatically.

## Cross-device accounts — log in anywhere

Once online is configured (Steps 1–4), **your email+password account is no longer trapped
on one device.** Log in with the same email and password on your laptop, your phone's
browser, a computer at work, a computer at a family member's house — anywhere — and you get
the same collection, gold, level, friends, and settings.

How it works: your whole save is stored in the `dya_accounts` table, keyed to your email.
When you log in anywhere, the game fetches that row and picks up exactly where you left
off; every save pushes the latest copy back (usually within ~1–2 seconds). Bans travel the
same way — if the Guild bans you on one device, that ban is enforced the moment you log in
on any other.

If you already had a local-only account from before this existed, just log in as normal on
whichever device you use most — that device's copy becomes the cloud original from then on,
and every other device you log into afterward will get it.

**Every game rides the same login.** The account is shared by every game on the Flake Games
home page (`index.html`, where you sign in once). Your 4 Brothers World hero, bag and world are
saved to it too (in `dya_config`, under `fbw:<account id>:…`), so the same hero plays on every
computer you sign in on; the game has no sign-in of its own. No extra setup: it uses this same Supabase project.

**The Admin Panel can also manage accounts it's never locally seen** — Overview has a
"🔎 Look up & load" box: type a player's email and their whole account loads in for editing,
banning, or granting resources, exactly like any account created on that browser.

## Step 5 — Add each other

1. Each player opens **Friends** — a 6-character **friend code** is shown at the top
   (e.g. `K7WMPQ`). This code is permanent for that account on that device.
2. Player A tells Player B their code (or vice versa).
3. Player B types the code into the **Add friend** box → **Add friend**.
4. Player A opens **Friends → Pending** and clicks **Accept** (requests also pop up as
   notifications; the list refreshes itself every ~15 seconds).
5. You now see each other under **🌐 ONLINE FRIENDS**, with live online/away/offline status.

## Step 6 — Play each other (cross-device private match)

1. Either player: **Play → Private Match → Open a room** → pick a pouch.
   A 5-letter **room code** appears (e.g. `TRK4Q`).
2. Tell the other player the code.
3. Other player: **Play → Private Match → Join room** → enter the code → pick a pouch.
4. The match starts on both computers simultaneously — same field, same creatures, live.
   Quick-chat works across the wire. Pausing is cosmetic in online matches.

### Good to know about online matches

- The engine runs deterministic lockstep: both computers simulate the identical match and
  only exchange your clicks (~500 ms input delay by design — this game is about placing
  tokens, not twitch aiming, so it feels fine).
- **Use the same browser on both computers** (Chrome↔Chrome is ideal). Different browsers
  can disagree on floating-point trigonometry; the game detects this and warns you if it
  ever happens.
- If your friend disconnects, you can claim the victory or wait for them.
- Duels and the matchmaking queue still run against the Dya'kukull (the 100 AI players);
  online play covers **friends**, **private matches**, the **shared market**, and
  **shared tournaments** (below).

## The shared market (real buy & sell)

Once online is configured, **Market → My Stall → ＋ New listing** offers a destination:

- **🌐 Online market** — the listing goes into the shared `dya_listings` table and appears
  in every player's Market → Browse (marked `🌐 PLAYER`). The full token travels with the
  listing. **Every token is one of a kind**: buying is an atomic database update that only
  succeeds while the listing is still active, so exactly one buyer ever wins it. Everyone
  else is told the token has left the market. While listed, the token is escrowed out of
  your collection; the sale proceeds (minus the Guild's rarity tax) arrive on your next
  sync, within ~20 seconds.
- **🏪 Local stalls** — the old behavior: your own world's Dya'kukull market, offers and
  negotiation included.

## Shared tournaments (real players, across devices)

Once online is configured, tournaments are **real and shared** — every device sees the same
open events in **Tournaments → Tournament Browser**.

- **Create one for your friends.** ＋ Create tournament → leave **🌐 Online — friends can
  join** ON. Set an optional **password** to keep it private. Your friends see it in their
  own browser and **Join** from their own devices (a password prompt appears if you set one).
- **Real players first.** Tournaments are for real players. The Dya'kukull only pad the
  **empty** seats, and only when you **▶ Go live** — they never form a field by themselves,
  and joining always seats a real player ahead of any filler.
- **Real matches in a structure.** A bracket is just normal matches played in order. A
  pairing between **two real players is a live head-to-head match** — both sit down and play
  it across their devices (same lockstep engine as Private Matches; no room code to
  exchange — it's derived from the bracket). Against a Dya'kukull filler you play their
  submitted pouch. If your live opponent isn't around, you can play their pouch instead so
  the bracket never stalls. Every result is recorded to your match history, and the bracket
  fills in for everyone as results come in.
- **Titles are official-only.** A friend's tournament plays for gold and glory. **Titles**
  come only from the **official season** — the ranked ladder (promotions) and the official
  bracket events the Guild runs from the Admin Panel. The season-ending **Interplanetary**
  is one of those.

Tables: `dya_tournaments` (one row per shared event, bracket and all) and
`dya_tournament_players` (one row per **real** registrant — the AI are never stored here).

### The official season is a ranked ladder (Play → Ranked Season)

The Guild's season isn't a bracket — it's one long **ranked ladder** everyone
climbs together:

- **It doesn't start until you open it.** You are the organizer of the Guild
  season: it stays closed until you **Open the official season** from the Admin
  Panel (Tournaments tab). Until then players see "the Guild hasn't opened this
  season yet" and can't play ranked ladder matches; the moment you open it, every
  player's game learns within a minute. You can close it again anytime.
- **You start in your Local circuit** and play other players there. Winning
  raises your ranked rating; **enough rating promotes you** to the next circuit
  (Local → Regional → Half Planet → Whole Planet → Interplanetary).
- **A match is always available.** *Find a Season Match* pairs you with a real
  player in your circuit who's also searching (an atomic claim over a shared
  queue, then a live cross-device match). If nobody is searching this instant, a
  **Dya'kukull of your circuit fills in**, so you never wait.
- **Titles are earned by reaching each circuit** — official-season only.
- The **leaderboard** reads real ratings shared by every player's game.

Offline, the ladder still runs — you climb by beating the Dya'kukull of your
circuit; set up online play to face real players and share the leaderboard.

### Official bracket tournaments (Admin Panel)

In **`admin.html` → Tournaments** you can, with online configured:

- **Create an official season tournament** — name, circuit, size, format, optional entry fee
  and password. It's marked official (the only kind that awards titles) and hosted by the
  Guild, so you don't need to take a seat yourself.
- **▶ Make live** once your players have joined — real players are seated first, the
  Dya'kukull pad any empty seats, and the bracket begins.
- **Monitor** a running event's live bracket and standings.

## Admin edits reach every player

The Admin Panel (`admin.html`) can edit creatures (stats, behaviors, sprites), all game
text, balance tables, and AI tuning. With online configured, every save is pushed to the
`dya_config` table and **every player's game adopts the newest revision within a minute** —
no redeploy needed. Note: if two players are mid-**online match** when an edit lands, their
games could momentarily disagree about creature stats; the desync detector will catch it.
Prefer pushing balance changes when no one is mid-match.

## Troubleshooting

| Symptom | Fix |
|---|---|
| "Connected to Supabase, but the game tables are missing" | You skipped Step 2 — run `supabase/schema.sql` in the SQL Editor. |
| "Supabase rejected the key" | You pasted the wrong key. Use the **anon public** key from Settings → API. |
| Friend code box says "Not found" | Codes are 6 characters, no zeros/ones (to avoid look-alikes). Ask your friend to re-read theirs from THEIR Friends screen. Both of you must have finished Step 4. |
| "No host answered on that code" | The host's room closed (they left the screen) or the code was mistyped. Room codes are 5 letters and single-use. |
| Room won't open: "Is Realtime enabled…" | In Supabase: Project Settings → API → make sure Realtime is enabled (it is by default on new projects). |

## A note on security

The included SQL policies are **open**: anyone who has your site's anon key can read or
write any of the game's tables directly via Supabase's API, bypassing the game entirely.
For a game shared among friends this has always been the tradeoff — but it's worth being
explicit now that **accounts** use the same policy: a determined visitor who inspects your
deployed site's source (where the anon key lives, in `js/config.js`) could read or edit
another player's gold, collection, or password hash directly, not just friend codes or
listings. That's the accepted tradeoff for this repo's whole online layer — don't deploy it
somewhere you wouldn't trust everyone with a link to the site.

If that ever matters more for your deployment, the real fix is switching `dya_accounts` to
Supabase Auth (real login sessions) with a row-level policy scoped to `auth.uid()` instead
of the open policy — a bigger change than anything here. The scaffolding for Supabase
email/password login already exists behind `useAuth: true` in `js/config.js`, unused by
default.

## Live broadcasts from the Admin Panel

Admin Panel → **Announcements** publishes live to every open copy of the site: the card game, 4 Brothers World, Torcain's Run and the film page. No extra setup is needed beyond the `dya_config` table that `supabase/schema.sql` already creates.

- **Announcement**: goes into the Announcements section of the homepage, pops up on screen, and is added to every real player's notifications.
- **Avizu'Vac post** or **pop-up only**.
- **Banner** across the top of the screen, with an optional link and auto-hide time.
- **Maintenance screen** that covers an app until you lift it, and **Refresh everyone** to reload open pages after a deploy.

Each one can go everywhere or to a single app. It is stored in `dya_config` under the key `live` and sent on the Supabase Realtime channel `dya-live`, so open pages update within a second; pages also re-check every 20 seconds in case realtime is blocked. The code is `js/core/broadcast.js`.
