# Fight-card events: ACBJJ 23 (`acbjj23/`, built Nov 13, 2026: the first non-Flo event)

Reference for the fight-card page and its two syncs. Moved out of `CLAUDE.md` on Dec 11, 2026; the summary and the binding rules stay there.

ACBJJ 23 (Rio, Nov 13, 2026) is a card, not a tournament: one mat, 20 single bouts, no brackets.
It has its own page, https://brackets.gracklefighter.com/acbjj23/ (`acbjj23/index.html`), which
shares the theme and the UI rules in `CLAUDE.md` but none of the bracket code; `index.html` was not
touched. The tournament selector still doesn't exist; this page is what a "card" event type
looks like when it does.

- **Card (names, countries, teams):** `scripts/card/acbjj-sync.mjs` reads
  https://events.acbjj.com/card23.html (static HTML, the card inline as `var FIGHTS = [...]`,
  plus `var PRELIMS_FROM`) and writes `data/acbjj23/card.json`. The site bills from the main
  event (n = 1) down and **the night runs in the reverse of that** (`seq`). Run by hand.
- **Schedule (when, and what is on): Smoothcomp.** ACBJJ runs its events on
  acbjj.smoothcomp.com (ACBJJ 23 is event `36384`, mat `209349`; Lee's lead, after I had
  written the event off as feedless). The schedule page's own XHR,
  `/en/event/<id>/schedule/new/blocks.json?matIds[]=<mat>`, is public JSON with no login and no
  bot check (plain curl gets 200): one block per bout in mat order with `estimated_start`/
  `estimated_end` (ISO with offset; Smoothcomp says these move in real time) and
  `running_matches_count`/`finished_matches_count`/`total_matches`. Siblings:
  `schedule/new/matcategories.json` and `schedule/new/mats.json/<matCategoryId>` (how to find
  the mat id). It sends no CORS header, so the browser can't read it: `scripts/card/
  smoothcomp-sync.mjs` writes `data/acbjj23/schedule.json`, and `.github/workflows/
  card-sync.yml` (manual dispatch only) runs it through `scripts/sync-loop.sh` every 2 minutes
  for ~5.5 hours (150 passes). An unchanged schedule is rewritten every 10 minutes as a heartbeat.
- **Blocks carry no names and no winners.** They are matched to the card by running order and
  checked by rule set and weight (`sig()`); on any mismatch the file says `ok:false` and the
  page falls back to the clock rather than put a time on the wrong bout. The Smoothcomp pages
  that do have names and results (`schedule/matchlist`, `bracket/<id>` with its signed
  `getRenderData` URL, `results`) sit behind Cloudflare's browser check and return 403 to
  anything but a browser. **Don't try to get around that**; open them in Chrome if needed.
- **Winners: Smoothcomp's bracket pages, read in Chrome (found during the event).** Each bout
  is its own one-match bracket (`bracket_id` in `blocks.json`);
  `/en/event/<id>/bracket/<bracket_id>` marks the winner (`.player.winner`, placement 1). Those
  pages sit behind the browser check, which clears without interaction in Chrome after a few
  seconds, so no script can read them. On Nov 13 a session watched the public `blocks.json` for
  each finish, opened that bout's bracket page in Chrome, and ran
  `node scripts/card/record.mjs '<seq>=<winner name>'` (the name must be one of that bout's two
  fighters) to write `data/acbjj23/results.json`
  (`{updated, now, results:{"<n>":{w, endedAt}}}`, keyed by billing number `n`, `w` = 0 (`a`) /
  1 (`b`) / -1); all 20 landed within about a minute of the finish. Smoothcomp does not say how
  a bout was won, so the page marks the winner and shows no method. Its `results` page (medals)
  stayed empty and `schedule/matchlist` lists only bouts still to come. The official site,
  Telegram and Tapology were ruled out beforehand (no result fields; no per-bout posts;
  hand-entered, paid API, and a card that disagreed with the official one).
- The event ran 19:17 to about 00:18 Rio for 20 bouts (about 15 minutes a bout on average, the late
  title bouts up to 27), and ACBJJ operated Smoothcomp live throughout: started/finished counts
  and moving estimates were accurate all night. Lee kept the unchanged-schedule heartbeat at 10
  minutes (the "read N min ago" line can reach ~12 during a long bout).
- **Projection (`scripts/card/engine.mjs`, pure; `scripts/card/test.mjs`).** With a usable
  schedule, each bout takes its block's time; a running block is live; a finished block is over.
  A schedule nobody is operating degrades to its own planned times and the page flags it as old
  after 25 minutes. Without a schedule it is the clock alone (`start` + `slotMin` per bout) and
  the page says every time is an estimate. A bout that must be over is never "up next". The
  follow card follows the same neutral rule as the bracket page.
- Sources disagreed on the start: the official countdown and the YouTube stream say 18:00 Rio,
  Smoothcomp's first bout and the promoter's own time-zone poster say 19:00. The first bout is
  19:00; the stream opens an hour early.
- Local state: `bjjTracker.acbjj23` (follow list), plus the shared `bjjTracker.theme`.
