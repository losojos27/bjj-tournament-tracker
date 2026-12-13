# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A dependency-free static web app (`index.html`, `events.js`, plus the `field-manual-theme/` kit)
that tracks BJJ tournament brackets and mat times. Events are records in `events.js`; a picker
in the header switches between them. First event: ADCC World Championship 2026, Kraków,
Sept 12–13, fed by FloArena. Second: IBJJF No-Gi Worlds 2026, Las Vegas, Dec 10–12, fed by
bjjcompsystem.com ("Events and the picker" and "IBJJF events" below). Lee uses it on a phone in the arena; other people get
the link. The repo name is deliberately generic because it will cover more than ADCC.

- **Live page (the one to share):** https://brackets.gracklefighter.com/ (GitHub Pages behind a
  custom domain; the old https://losojos27.github.io/bjj-tournament-tracker/ redirects there)
- **No-Gi Worlds 2026:** https://brackets.gracklefighter.com/?event=nogiworlds2026
- **Demo link (a replay of ADCC 2026 running in the browser, safe to hand to anyone):**
  https://brackets.gracklefighter.com/?demo
- Claude artifact snapshot (no live feeds, results as of last republish):
  https://claude.ai/code/artifact/78d4a9a4-2636-4548-9de6-b03be85ae72e

**Status (Dec 13, 2026):** the event picker and the IBJJF adapter were built on Dec 11, during
No-Gi Worlds (Dec 10–12), and are live. Worlds is over (all 402 divisions done) and
`ibjjf-sync.yml` is manual-only again. The FloArena sync
cron is still commented out and `card-sync.yml` is manual-only; re-enable the cron in `sync.yml`
before the next Flo event. What is left of the selector work is under "Next" at the end. Use
the simulator (`node scripts/sim/server.mjs`, "Simulator" under Architecture) before and after
any change to result or schedule logic; nothing has to wait for a live event.

`archive/adcc-tracker.zip` is the original Claude-chat prototype Lee handed over on Sept 12;
history only. `dist/` is git-ignored build output.

`docs/case-study.md` is the story of how this was built with Lee over Sept 12–13 (also
published as a page: https://claude.ai/code/artifact/8046ec54-d648-42d6-b131-dc48f14cbebe).
Read its last two sections before a working session: "what made it work" and "what would have
been faster" are the operating lessons. In short: Lee states constraints as they surface, so
ask about the invisible ones early (who sees the page, what must never be manual); don't widen
scope past the ask, rhetorical questions are not instructions; batch small changes into one
verify-and-push cycle; run `/spectator-audit` before asking Lee for screenshots; and never let
an unattended process run through an event without a test that simulates the failure.

## Commands

```
node scripts/sync.mjs            # FloArena -> data/adcc2026/results.json (Node 18+, no deps; optional event id)
node scripts/queue-test.js       # schedule engine on its own small fixture (Flo lists, live bouts, DQs)
scripts/sync-loop-test.sh        # the sync loop against a local bare repo with a competing push mid-loop
node scripts/sim/test.mjs        # the competition simulator: timeline, both fake feeds, the HTTP server (114 checks)
node scripts/card/test.mjs       # the fight-card projection and both card syncs' parsers (35 checks)
node scripts/ibjjf/test.mjs      # the bjjcompsystem.com parsers, on hand-written markup (28 checks)
node scripts/ibjjf/sync.mjs      # IBJJF brackets -> data/nogiworlds2026/results.json (--full re-reads finished divisions)
gh workflow run ibjjf-sync.yml   # loop that sync on GitHub for ~5.5 hours
node scripts/card/acbjj-sync.mjs # ACBJJ's card page -> data/acbjj23/card.json
node scripts/card/smoothcomp-sync.mjs  # Smoothcomp's mat schedule -> data/acbjj23/schedule.json
gh workflow run card-sync.yml    # loop that schedule sync on GitHub for ~5.5 hours (manual only)
node scripts/card/record.mjs '7=<winner name>'  # record a winner read off Smoothcomp's bracket page (seq=name)
node scripts/sim/server.mjs      # run a simulated ADCC: tracker at http://localhost:8766/?sim, controls at /sim/
                                 #   --speed 20 --from SF --sync 300 --port 8766 --host 0.0.0.0 (phone on the same wifi)
python3 -m http.server 8000      # serve locally; open http://localhost:8000 (file:// breaks fetch and fonts)
node --check <(cat events.js; sed -n '/<script id="app">/,/<\/script>/p' index.html | sed '1d;$d')   # syntax-check events.js + the app script
scripts/build-artifact.sh        # index.html -> dist/artifact.html for the artifact host
terraform -chdir=infra plan      # AWS side (profile personal_terraform); should say "No changes" between infra work
gh workflow run sync.yml         # trigger a sync on GitHub now
gh run list -w sync.yml -L5      # is the sync loop running?
/spectator-audit [url]           # in Claude Code: the novice-spectator agent walks the live page and reports confusions
```

The app script is `<script id="app">`; both the `--check` command and `queue-test.js` anchor on
that id (the head also has a one-line theme bootstrap `<script>`, and `theme.js` loads by src).
The script's last statement is the entry point: if `window.QUEUE_TEST` is a function it hands
the engine (`queue`, `S`, `SIM`, `DEMO`, `fmtResult`, `liveResult`, `setData`, `setLive`,
`forget`, `seen`) to it instead of booting; that is how the test loads the real code with stubs
(a stubbed `document`/`window`, so `render()` never runs there — UI changes are checked in a
browser against the demo, not by the harness). The three Node test files are each one script with
sequential `ok()` checks that throw on the first failure; there is no per-test selection, so
run the whole file (`node scripts/queue-test.js`, 55 checks in scenarios A–K; K is the IBJJF
event). The harness prepends `events.js` to the app script, as the page loads it first.
`scripts/sync-loop-test.sh` is a shell integration test, also run whole. On Lee's Mac it fails
(seen Dec 11, with and without that day's changes): the global pre-push secret hook slows each
push enough that the test's "outside push" loses its one-second race and is rejected.

Browser checks: serve the repo (`python3 -m http.server 8000`), open `http://localhost:8000/?demo`
(the replay needs no live event; the card page is `/acbjj23/` and reads the committed
`data/acbjj23/` files), and use the Chrome tools; the wide layout kicks in at ≥ 1000px
and the phone path can be forced from the console with
`window.matchMedia=q=>({matches:false,addEventListener(){}}); render()`.
That override does not give real phone widths. For anything a phone will show, open
`http://localhost:8000/field-manual-theme/demo.html`, replace its body with a 390x800 iframe
of the page, and drive it by clicking or dispatching events on `iframe.contentDocument` (the
app's own CSP forbids framing itself from itself and blocks `eval`). The demo shares ADCC's
saved settings on that origin, so put back any follow list a check typed in.

Deploy is `git push` to `main`; GitHub Pages redeploys in about a minute at the custom domain.
The artifact snapshot (v32) predates the demo, the SEEN memory and the wide layout; if it is
ever republished, run the build script, then publish `dist/artifact.html` with
`data/adcc2026/results.json` and `events.js` attached (plus `field-manual-theme/theme.css`, `theme.js`, and both woff2
fonts the first time or whenever the theme changes). The live page is what gets shared now.

## Architecture

**Events and the picker (Dec 11).** `events.js` is a classic script holding `EVENTS`, one record
per event (id, title, place, `source`, data path, `days`, localStorage key `store`, whether
`team` is a country or a club). The page loads it before the app script; the IBJJF sync and
`queue-test.js` evaluate the same file. `EV` is chosen by `?event=<id>`, else the event this
browser last picked (`bjjTracker.event`, written only by the picker), else the first record, so
the shared bare link still opens ADCC for anyone who never picked. `?demo` and `?sim` always
mean the first record. The picker is a native `<select>` in the header title and nowhere else (an event
section in Settings was removed on Dec 12, Lee: the drop-down is enough). On a phone (≤ 480px) the header shows the record's `short` name when it has one and
no place, so the status beside it is never cut off (Lee, Dec 11); each event has its own `S` (follow list). `FLO`/`IBJJF` gate what differs.
A Flo record also carries what used to be constants in the page: `blocks` (the assumed running
order), `starts`, `mats`, `gap3` (minutes before 3rd place; absent means no such pause) and
`demo` (the replay fixture). A Flo event with no `blocks` runs on Flo's published order alone.
`scripts/sync.mjs [eventId]` takes the guid and output path from the record. A record with
`href` (ACBJJ 23, source `card`) has its own page: the picker links to it, `?event=acbjj23` on
the bracket page redirects there, it is never remembered as the picked event, and
`acbjj23/index.html` loads `../events.js` for the same picker.

**IBJJF events (`scripts/ibjjf/`, Dec 11).** Five parts: the sync, the page's schedule, the
direct read, the division picker, and what is shown differently from ADCC.

*The sync.* `sync.mjs` reads bjjcompsystem.com's schedule page and one page per division
(`parse.mjs`, pure; page layout in `docs/ibjjf-data-sources.md`) and writes the Flo
`results.json` shape with additions: every bout has `mat`, `at` (ISO in the venue's zone, from
`utcOffset` in the record) and `no` (the fight number people see); `n` is `<date>/<mat>/<no>`
because fight numbers repeat across mats; a bye is `bye:true`, decided for whoever has it; an
unfilled slot carries the site's own wording in `aWait`/`bWait`; a division has `done`. There
is no `third` (IBJJF gives two bronzes) and no finish method. `streams` maps a mat number to
its FloGrappling live-stream link, read once from the order-of-fights pages (mats 1-22 had one
at No-Gi Worlds, 23 and 24 none). `classes` holds each division's weight limit and each age
division's year of birth, read once from ibjjf.com (the event's `page` in its record and
`/events/<id>/athletes-list-by-divisions`), not from the bracket site. A division's boxes are stored in bracket order, which is not the
order of IBJJF's position numbers (`order` in `parse.mjs`; `docs/ibjjf-data-sources.md`);
each stored division carries `o`, the layout version it was parsed under (`LAYOUT` in
`sync.mjs`: bump it when the parser changes what is stored, and finished divisions are read
once more). A pass skips divisions
already `done`; all 402 take about 20 seconds. An unchanged result is rewritten once it is 8.5
minutes old (every second pass) as a heartbeat. A pass where more than a fifth of the
division reads fail keeps the file's old time and exits non-zero, and a schedule page that
is cut short or lists under 90% of the divisions on file leaves the file alone. `ibjjf-sync.yml` loops it through `scripts/sync-loop.sh`. The results
file is about 1.5 MB (170 KB gzipped) and the page polls it every 2 minutes.

*The schedule in the page.* `queue()` hands off to `sourceQueue()`: every fight still to run
at the source's time and mat, nothing projected, no intermission rule. `slot()` shows
`aWait`/`bWait` ("winner of mat 22 fight 36") instead of propagating names. There is no live
mat feed (`liveState` `'none'`), so no mat cards. An undecided fight more than an hour past
its time drops out of up next unless a followed fighter is in it (the site leaves fights that
never ran undecided). Four things Lee chose on Dec 12 after the spectator audit: a tile whose
time has passed reads "due 11:49 am" in the warning colour (the source never says a fight has
started); the list ends with "280 more after 5:00 pm · see brackets." when it is cut at 48;
the note under next up says how to find someone (settings → following); and with no division
picked, brackets opens on a followed fighter's next fight, else a followed fighter's division,
else the first fight still to come (`currentDiv()`), not the first division in the list.

*The direct read.* The synced file is minutes behind and some fights last one (Lee, Dec 11:
five minutes "is not acceptable"), so the browser also reads bjjcompsystem.com itself
(`loadFresh()`, every 30 s, tab visible): the division on screen and the followed fighters'
unfinished divisions, at most eight, parsed with the sync's own `parse.mjs` and laid over the
synced data (`FRESH`, `applyFresh()`) until a newer synced file arrives. A direct read is
accepted only if the page is whole (`isWholePage()`) and its outline (`shapeOf()`: round names
and fight counts) equals the synced division's: on Dec 11, minutes after this shipped, Lee's
phone showed a final reading "bye / bye" in a bracket of the wrong shape while the synced file
was clean, which is what a page cut short parses into (missing cards read as byes). The sync
applies the same two checks. IBJJF caches those pages for 60 s (`cache-control: max-age=60`),
so a followed fighter's result is at most about 90 s old (from the headers, not measured);
every other fight still waits for the sync. The status line reads "read just now · synced
5:24 pm" (the synced part is dropped on a phone).

*The division picker.* With more than 24 divisions (`MANY_DIVS`) the row of division buttons
is replaced by four drop-downs, age, gender, belt and weight, the way IBJJF names a division
(Lee, Dec 11: buttons don't work for 402, and a search box was tried first and rejected). The
parts come from the division's name (`divParts()`); not every combination exists, so a change
keeps as many of the other three as it can, age first (`pickByPart()`). There are no division
buttons at all on such an event, not even for followed fighters' divisions (tried, and Lee
rejected them, Dec 11). A division of more than 16 gets a fifth drop-down, the way IBJJF
splits it: "bracket 1/2", "bracket 2/2" (each a 16-slot bracket, four rounds), "finals" (the
rounds after them) and "all brackets" (the whole tree). `partCols()` slices the flat `rounds`
for the choice; it opens on the bracket holding a followed fighter's next fight, else bracket
1, else the finals once the brackets are done (`defaultPart()`); the choice is not saved.

*What is shown differently from ADCC.* Lee's rule for a new event (Dec 11): the ADCC page is
the spec, "exactly the same, just different tournaments and fighters"; the only differences
allowed are where the source has no such data, each one told to him up front and filled with
the nearest thing the source has. So:
- Where ADCC shows a flag, a club event shows a small dot (the flags worked as bullets that
  separate the two fighters) and the full team name in small type under the fighter's name
  (`teamHtml()`; bracket boxes and up-next tiles), which Lee chose after trying the name on
  the right and then initials on the left. That adds two lines per bracket box, so `html.club`
  raises `--pitch` to 128px (boxes there are ~112px). A follow entry matches a club name.
- Where ADCC shows how a bout was won, a finished IBJJF box shows when and where it ran, and
  that time links to the mat's live stream through the same `safeVideo()` check as ADCC's
  video links. It is a live stream, not a replay of the fight.
- A fight number is a place in one mat's running order, so it is shown beside the mat
  ("mat 4 · fight 13"), never alone as `#13`.
- `classLine()` puts "age 18+ · 79.5 kg / 175.6 lb" in a small line under the bracket: the
  class's own limit in both units, the way IBJJF and FloGrappling's guide list a class, not a
  range; the top class reads "no maximum"; no year of birth on screen. IBJJF sets its limits
  in kilograms and shows this event's in its own rounded pounds, so never convert the pounds
  back with decimals: every limit is a half-kilo figure and the page shows the one each pound
  figure stands for (men 55.5 to 97.5 kg, women 46.5 to 76.5 kg, matching
  https://www.flograppling.com/articles/10779165-ibjjf-weight-classes-guide). Lee rejected the
  line between the drop-downs and the bracket, inside the drop-downs' labels, and above the
  drop-downs: nothing, neither that nor "times are estimates", may sit between the selector
  row and the bracket.

On every event (Dec 11): division buttons carry no medal (Lee: "cheesy"), follow matching
ignores accents (`fold()`), and `fmt()` puts the weekday on a time that isn't today (never a
date, however old).

Three layers, all read-only:

1. **`scripts/sync.mjs` → `data/adcc2026/results.json`** (the path is the event record's `data`). Pulls every bout from FloArena's JSON and
   normalizes it: `divs[]` each with `rounds[]` (`R16`/`QF`/`SF`/`F`) of bouts
   `{n, a, b, w, decided, result, winType, mat, video}` plus a `third` bout, and `mats[]` with
   Flo's per-mat `upcoming` lists when published. `w` is `0` (top/`a` won), `1`, or `null`.
   Round order is positional (bout `m` in round `r` feeds bout `m>>1` in `r+1`), derived by
   walking FloArena's `winnerToBoutGuid` links back from the final; bout-number order is the
   fallback. The GitHub Actions workflow (`.github/workflows/sync.yml`) is nominally a 5-minute cron, but
   GitHub fired it only three times overnight on Sept 12–13, so each run executes
   `scripts/sync-loop.sh`: reset to origin/main, sync, commit-on-change, push, sleep 300, for
   ~5.5 hours (66 passes) under a concurrency group, so one fire covers a competition day.
   `gh workflow run sync.yml` starts a loop by hand. The reset-to-origin step exists because on
   Sept 13 a hand commit of the results file made the loop's rebase conflict and every pass
   after that failed silently for two hours while the run showed "in progress".
   **Never commit a results file from a workstation while its loop is running**; only the
   loop writes it. `SYNC_STRICT=1` makes an unparseable Flo order a warning in the log.
2. **Browser polling in `index.html`.** `results.json` every 60 s, and FloArena's public
   Firebase `mats.json` every 15 s for the bout on each mat (clock, score, `isMatchOver`,
   `winner`). Neither poll re-renders while the Settings tab is open (`quiet()`). On an event
   day the header shows "results N min old" in the warning colour once `updated` is more than
   15 minutes behind, so a healthy fetch of stale data is visible (a failed fetch shows "stale").
3. **Local preferences (`S`, in localStorage).** Follow list, mats, slot durations, `breakUntil`
   (an intermission time no feed announces; the projection starts there while it's in the
   future and nothing is live),
   chosen bracket division. `S.v` is a schema version; bump it and extend the migration in
   `loadState()` when the shape changes. Start times (`DEFAULT`) and block order
   (the record's `starts` and `blocks`) come from `events.js` with no UI.

**Results.** `winnerInfo()` precedence: FloArena → live feed (`isMatchOver` + `winner`). The live
feed holds only each mat's current bout, so a finish seen there is remembered (`SEEN`, persisted
per event in localStorage for 12 h, never in sim mode) until `results.json` confirms the bout,
at which point Flo's word wins and the memory is dropped. Without that, a finished bout went
back to undecided once its mat moved on and stayed so until the next sync; the simulator showed
65 of 121 ADCC results doing that for up to 6 minutes at a 10-minute effective sync. Nothing
is entered by hand. `w === -1` means decided with no winner (double DQ); both render as out.
Participants come from FloArena's own per-round lists (`slot()`) and are propagated from earlier
winners only when Flo hasn't filled the slot. That is what makes odd brackets work: at -66kg
bout #39 was a double DQ and Flo slotted the loser of #37 into the QF. Don't add hand-coded
bracket overrides; fix the sync or the slot logic.

**Schedule (`queue()`).** Every unfought bout across both days in the record's `blocks` order,
placed on the earliest-free mat with per-round slot minutes (there is no day selector). When `results.json` carries Flo's `mats[].upcoming`
lists they win: bouts are matched by number `n` (against every bracket bout, not just today's
blocks) and placed on exactly the mats Flo lists, in Flo's order; unlisted bouts fall back to
block order on those mats plus any mat with a live bout. Without lists, the mats are `S.mats`
(plus any live mat) and the header says "(a guess)". The projection starts from a live
in-progress bout (that mat is free at now + remaining clock + 2 min; earlier entries on that mat
count as run), otherwise from the day's start on the event's calendar date (`DAY_DATES`), clamped
to now and pushed to `S.breakUntil` while that is in the future. ADCC pauses ~30 minutes between
the last semifinal and the first 3rd-place bout (Lee, Sept 13): `queue()` inserts that gap once,
on every mat, when a projection crosses from semifinals into 3rd-place bouts. Anything Flo says
beats the assumption: a live 3rd-place or final bout, or a recorded 3rd-place result, suppresses
it, and if the semis were already over when the projection starts no gap is added (that's what
"break until" is for). There is no manual anchor.

**UI.** Sticky top header (title, status line, word tabs); no bottom nav so mobile Safari's
bar doesn't stack against ours. Next up: a "nothing on the mats right now" line when nothing is
live, live mat cards (a finished bout lingers on its mat card, dimmed with "X won · finish",
until the mat's next bout starts or ~10 min pass, so a viewer who glanced away still sees who
won; the demo audit found the card vanishing too fast; the header then reads "between bouts"
rather than "nothing on the mats"; a followed fighter's loss showing there is fine by Lee), a "following" section (each followed fighter's next fight as the very same tile as up next,
tinted, in time order; a fighter with no fight to show gets a tile with the name and one
line, e.g. the neutral "no scheduled matches"; Lee, Dec 12: "the same as all the other
tiles, just surfaced at the top and highlighted". The fight also stays in its place in the
queue below), then the queue of every unfought bout across both days in running order, minus
the ones on the mats; bouts whose names are both unknown collapse into one line. Brackets: division chips (no heading repeating the division under them; Lee, Dec 11),
one column per round with CSS connectors,
opened with the last completed round fully in view at the left and the next round peeking in
(a fully decided division opens on its final); finished bouts link to Flo's video; slots
filled by someone who didn't win the feeding bout are labelled ("X in after the #39
disqualification"). Tapping any name copies it (no bio links: name spellings vary too much
across sites). Settings: following (unmatched entries flagged), appearance, projection,
data/reset. Seeds are in the data but never shown. Redraws (the 15 s live poll) preserve the
bracket's and the chip row's scroll positions. On a phone the bracket (`.bwrap`) is its own
window under the selectors and opens shrunk so the whole of it shows, small type and all
(CSS `zoom` on `.bracket`, fitted to the window's width and height, never below 0.2). A tap
zooms to full size at that spot (below 0.6 a tap zooms instead of copying a name), a pinch
zooms freely, and a "whole bracket" pill at the window's corner zooms back out; the zoom
survives redraws and resets when another bracket opens (`ZOOM`, `setZoom()`,
`placeBracket()`). The bracket's columns carry no round names at all, on any event or layout
(Lee, Dec 11); only the 3rd-place box under an ADCC bracket keeps its label. Lee asked for this on Dec 11
after the fully expanded bracket opened on empty space on his phone. The note under the bracket ("the green name won…") is not shown on a
phone, where it sat under mobile Safari's toolbar. There is no swipe hint
any more, on any layout (Lee: nothing says "scroll down for more" either). The wide layout
shows the bracket at full size and, on a fresh open, scrolls sideways to the last completed
round and down to a followed fighter's box in that round or the next, else that round's
first box. Pinch zoom has not been exercised on a real touch screen (the test browser has
only a mouse).
**Check phone changes in a real 390px viewport** (the recipe is under Commands, "Browser
checks").

**Wide layout (desktop / tablet landscape, ≥ 1000px; `html.wide`, set by `render()` from
`wide()`).** Built Sept 21 from a mock Lee picked: the bracket fills the left, and one column
on the right (`.pane.rail`, 320px, 350px from 1200px) scrolls on its own with on the mats, following,
then up next, the same order as the phone (Lee, Dec 12; following sat last in the column
from Sept 21 until then). No tabs: "settings" is a word in
the header (`.hlink`) that swaps the bracket pane for settings and back (it reads "bracket"
while settings is open; a separate back button was added and dropped on Dec 11, Lee: the
header word is enough). Both panes sit under
the sticky header at `100dvh − --hdr`, so the page itself never scrolls; each pane keeps its own
scroll across redraws (`renderMainPane`/`renderRail`), and the polls go through `refresh()`,
which redraws only the column while settings is open in wide mode (`quiet()` still freezes the
whole page on a phone). The column's type is set to the bracket boxes' scale (names .94rem,
meta .76rem) by overriding the `--fs-*` tokens on `.pane.rail .pane-in`, per Lee: the phone
scale beside the bracket looked oversized. A `matchMedia` change listener re-renders when a
tablet rotates. The mock that settled left-vs-right and the type scale:
https://claude.ai/artifact/FMqBZEdRhEeHnuLd8R29do (research summary: right rail for
secondary content, bracket reads left-to-right from the left edge). Open question: whether narrower
bracket columns (~220px) are wanted on a laptop, where a four-round men's bracket still scrolls
sideways below ~1500px; Lee hasn't said.

**Simulator (`scripts/sim/`).** `core.mjs` is pure (no Node imports, so it can run in a browser
later): it turns a finished event (`adcc-2026-final.json`, a frozen copy of the final
`results.json`; never point it at the live `data/adcc2026/results.json`) into a timeline in event-seconds. Each
bout runs on its real mat for its real finish time, in bout-number order, never before the
bouts feeding it are over, with the 30-minute intermission before 3rd place and a short stand-in
for the overnight break. From that it generates, for any moment: `results.json` as the sync
would have written it (later-round names hidden until the feeder is decided, exactly as Flo
fills them; the double-DQ replacement appears when the DQ bout ends), Flo's per-mat upcoming
lists, and the Firebase `mats` node (clock counting down, overtime periods, `red` = top slot,
the last finished bout left on the mat, plus the nameless stale entry the real feed carries).
`server.mjs` serves the repo plus `/sim/results.json`, `/sim/mats.json`, `/sim/control`
(`pause`, `speed`, `jump=<stage>`, `sync`, `reset`) and a control panel at `/sim/`. The results
file is a **snapshot every `sync` event-seconds** while the mats feed is live, which is how the
real system behaved and is what makes feed-versus-file bugs reproducible.
`core.mjs` also holds the event clock (`createClock`: speed, pause, jump, sync, a saved state
that survives a reload), shared by the server and the in-browser demo so they can't drift.
Deliberately not built (Lee, Sept 21: "hold off"): failure injection (test-division bouts, a
dead feed, an empty upcoming list) for rehearsing the Sept 13 incidents.

**Demo mode (`?demo`, any host).** The same core runs inside the page: `demoReady()` imports
`./scripts/sim/core.mjs` and fetches the frozen fixture, both same-origin, so the CSP is
unchanged and it is safe on the public site. `loadData`/`loadLive` take their input from
`demoResults()`/`demoMats()` instead of the network, and the mats feed still goes through the
real parser. Defaults: starts at the semifinals at ×10 (`?demo&from=start&speed=60` to change; the speed
drop-down and pause sit in the demo line on Next up, the jump chips in Settings);
the clock lives in sessionStorage keyed by the query string, so a reload continues and a
different link starts fresh. Next up shows a "this is a demo" line, the header says "demo ×N",
and Settings gains a demo panel (speed row, jump-to row, a leave link) that exists only in demo
mode; a jump lands on Next up. `SOURCE` (one object) is the only place the page names its data:
"FloArena live" / "live" normally, "replayed from ADCC 2026" / "replay" in demo mode; never
inline the words elsewhere. Finishes read "submission at 14:17 · overtime", "3-0 on points",
"referee decision · overtime", "won in overtime", "forfeit". Flo's result time is cumulative
(14:17 is 4:17 into overtime after 10:00 of regulation), so it is shown as is. Live-sourced
results go through `liveResult()`: the feed's score is red-blue and is read winner-first, and
its overtime marker is `period` ("TB1"), which Flo keeps on a finished bout; Flo also flags
overtime on bouts that ended at exactly regulation ("2-0 10:00 TB1"), so the simulator takes the
flag from the result string once a bout is over. `SIMULATED = SIM || DEMO` gates everything the two share: scaled projections, fast
polling, no persistence of remembered finishes. The server simulation wins if both are asked
for. Pages serves `.mjs` as `text/javascript` (checked Sept 21); if that ever changes the
import fails and the page says it couldn't load the bracket.

The page enters sim mode only with `?sim` **and** a localhost or private-network hostname
(`SIM` in `index.html`); both sim feeds are fixed same-origin paths, never a URL from the query
string, so the CSP is unchanged and the public site can't be pointed anywhere. In sim mode the
page polls faster, divides every projected duration by `DATA.sim.speed`, and shows
"simulation ×N" in the header in the warning colour.

**Test data.** FloArena runs a "Test" division (weight "106", "Test Wrestler N", bout numbers
9001+) through the live scoreboard and the upcoming lists before a day starts; on Sept 13 it
filled all three mats at 07:00. `isTestBout()` in each file drops it (weight 106, a first name
starting "Test", bout number ≥ 9000; the page also checks the feed's `division`). The two
predicates must be changed together. There is deliberately no "is this weight class in the
bracket" allowlist: a real division with an empty pool (the Absolute before it fills) would be
dropped by it.

## Fight-card events (`acbjj23/`, built Nov 13, 2026: the first non-Flo event)

ACBJJ 23 (Rio, Nov 13, 2026) is a card, not a tournament: one mat, 20 single bouts, no brackets.
Its page, https://brackets.gracklefighter.com/acbjj23/ (`acbjj23/index.html`), shares the theme
and the UI rules here but none of the bracket code; it is what a "card" event type looks like
when the tournament selector exists. **Read `docs/acbjj23.md` before touching the card page,
`scripts/card/` or another Smoothcomp event**: sources, endpoints, how the night ran. In short:

- `acbjj-sync.mjs` writes `data/acbjj23/card.json` from ACBJJ's static card page (run by hand);
  the site bills from the main event down and the night runs in the reverse of that (`seq`).
- `smoothcomp-sync.mjs` writes `data/acbjj23/schedule.json` from Smoothcomp's public
  `blocks.json` (no CORS, so the browser can't read it); `card-sync.yml` loops it. Blocks carry
  no names and no winners: they are matched to the card by running order and checked by rule
  set and weight, and on a mismatch the page falls back to the clock.
- Smoothcomp's pages with names and results sit behind Cloudflare's browser check. **Don't try
  to get around that**; open them in Chrome. Winners were read there and written with
  `record.mjs` to `data/acbjj23/results.json` (keyed by billing number `n`).
- `engine.mjs` is the pure projection (schedule time, else clock estimate); the follow card
  follows the same neutral rule as the bracket page.
- Local state: `bjjTracker.acbjj23` (follow list), plus the shared `bjjTracker.theme`.

## FloArena data

Endpoints, field names and what was ruled out are in `docs/floarena-data-sources.md`; read it
before changing `scripts/sync.mjs` or the live poll. The parts that bind elsewhere: everything
is public with no auth; the sync uses the per-division bouts endpoint and `upcoming-bouts`,
never `recent-results` (CDN-cached 20 minutes); the Firebase `mats.json` feed's `red` is the
top slot (`a`) and `blue` the bottom (`b`); no submission name exists anywhere in Flo's data.

Names in FloArena differ from Flo's published brackets ("Belal Etiabari", "Francis Pana");
FloArena is the source of truth. Seeds are unique within a division; match on seed, not name.
`team` is the country at ADCC; the `ISO` map in `index.html` turns it into a flag emoji. An
unknown country renders an empty `.flag` span on purpose, so seeds and names stay aligned. The
follow list matches a fighter's name or their country (`isFollow`, and the `hit()` in `renderNext()`
that mirrors it): "Poland" follows every Polish athlete.

## Event facts (ADCC 2026)

- Day 1 ran 3 mats. Bout numbers: men's R16 #1–40, women's QF #41–52, men's QF #53–72,
  SF #73–88. FloArena published Day 2's per-mat order around 08:00 on Sept 13 (semifinals
  first, +99kg on mat 1), so the page runs on Flo's order; the record's `blocks` are only the
  fallback. The Sept 13 verification routine
  (https://claude.ai/code/routines/trig_016fZnDBjKV4GGWf22gXegzV) is disabled; its cron
  matches Sept 13 every year, so leave it off.
- "Absolute Male" is a separate FloArena division from the Sunday "Super Fight" (one bout,
  Simoes v Duarte). Absolute had 0 bouts as of Sept 12 night; the sync picks it up (id `mabs`)
  once bouts appear and the page already has Day 2 blocks for its rounds.

## Theme

The look is `field-manual-theme/` (Lee's kit, extracted from jiu-jitsu-brain). `index.html`
links `theme.css`/`theme.js` from there and layers its own rules in the inline `<style>`, using
only the kit's tokens. Read `field-manual-theme/README.md` before touching styling; its "Rules
the look depends on" are binding:

- Fighter names are deliberately small on every event (Lee, Dec 11): `--fs-name` .88rem in rows
  and mat cards, .84rem in bracket boxes and the wide column. The following section uses the same tiles,
  so it has no type size of its own.
  A box's header line is .7rem on every event. Type sizes must stay identical across events.
- An up-next row is stacked, not two columns (Lee, Dec 11, settled over several rounds): a
  small line with the time in bold, then mat and fight number (IBJJF); the two fighters at
  full width; then a last small line, "division · round" with ordinary spacing, starting
  under the team names (the fighter names on ADCC); the round short. Tried and rejected by
  Lee: the round right-aligned, and a dot floating in a stretchy gap
  (`ROUND_SHORT`: of 32, of 16, quarter, semi, final). Faint dotted rules sit under the first
  line, between the fighters and above the last line.
- An empty slot sits where a fighter would, behind the bullet on club events and behind the
  flag's space on ADCC. "bye" reads at name size; a slot waiting on an earlier fight
  ("winner of mat 22 fight 39", "semifinal 1 winner") reads at the team-name size (.68rem).
- The two fighters of a bout are separated by a little space and a faint dotted rule
  (`--hairline-strong`), in bracket boxes and up-next rows on every event: Lee asked for it on
  Dec 11, so it is a sanctioned exception to "no borders on content surfaces".
- A loser's name is `--text-secondary` with the strike-through, a step brighter than the
  muted subtext (team names, header lines), so the two don't read as the same thing.
- A result too long for a box's header line (over ~31 characters with the bout number) wraps
  under the number and makes that box ~17px taller than its neighbours. Left that way on
  purpose: cutting the text was tried on Dec 11 and lost the end of the result.
- One typeface (JetBrains Mono, self-hosted), no borders or shadows on content surfaces,
  achromatic accent, near-square corners, no uppercase or letter-spaced labels, pills only for
  controls. Root size is bumped to 17px and the type tokens raised for phone use.
- Everything lowercase except proper nouns, as a content convention (no `text-transform`).
  Athlete and division names, "FloArena", and round codes (R16/QF/SF) keep their case; round
  names are spelled out in the UI ("semifinal").
- Colour with meaning: `--win` = `--type-a`; `--live` = `--cue-warning` as a `.cue.live` tag;
  `--follow` = an app-defined teal (#1f6f7a light / #62bccb dark, set in all three token
  blocks) — not red/brick, which Lee read as "eliminated". Follow beats win/lose on names, and
  rows/boxes containing a followed fighter get a follow tint. The kit's `--type-c/d` teals
  aren't re-lit for dark, so they aren't used for text.
- Dark mode: `--bg-card`, `--bg-card-hover`, `--chip-bg`, `--text-muted` are lifted in the
  app's own dark blocks because the kit's card tone sat too close to the ground. Keep both dark
  blocks in sync.
- Light/dark/auto are three chips in Settings (key `bjjTracker.theme`) that drive the kit's
  `AppTheme.cycle()`. The head bootstrap line must stay before the stylesheet link.
- Bracket connectors are the one load-bearing edge (`--hairline-strong`). Box height must stay
  under `--pitch` (92px; 128px on club events, set by `html.club`); `.bx` overrides the kit's 1.6 line-height for that reason. Columns are
  250px so a flag plus a long name fits.

## Audits

`.claude/agents/novice-spectator.md` is a read-only subagent that uses the live page as a
first-time spectator on a 390px phone and reports a ranked list of confusions with the smallest
fix for each; `/spectator-audit` (`.claude/skills/spectator-audit/SKILL.md`) launches it. It
ran five times on Sept 12–13 and most of the UI section above came out of it. When launching
it, tell it what is deliberate (see Lee's rules) so it doesn't re-report settled choices, and
the current time so it judges empty states fairly. The browser automation cannot see Lee's own
tabs and won't resize below ~360px; the agent forces a 390px layout width instead.

## Lee's rules for this project

- Automation and glanceability beat to-the-second accuracy: no manual levers for the
  projection, nothing entered by hand, no knobs for things the feed decides.
- Don't re-litigate settled decisions; execute. Flag uncertainty explicitly.
- An eliminated followed fighter gets a neutral "no scheduled matches" card on Next up, never
  a card that names the loss (Lee shows the page to the fighters themselves).
- The live page and `?demo` are linked from a public field report (Lee, Dec 5, 2026), so keep
  both URLs working and keep the default follow lists (`DEFAULT.follow` in both pages) empty:
  no real person's name is followed by default, and no friend of Lee's is named in the repo's
  docs.
- Settled UI (don't re-litigate, don't let an audit re-open): no day selector, Next up is
  everything still to be fought in running order; a real column bracket with a division picker, not an accordion; tabs
  at the top; theme control in Settings; names copy, they don't link; results open Flo's video
  in a new tab; results are not prefixed with "won by"; the six projection boxes stay in
  Settings; unknown-name bouts collapse into one line; no seeds on screen; the follow colour is
  a tint, not a name colour.
- Settled Dec 11–12 (details where each is described above): the stacked up-next tile; following
  first, in that same tile, on every layout; no round names on bracket columns; no swipe hint;
  no division buttons on a many-division event, four drop-downs plus the bracket part; the
  class line under the bracket, a single limit in kg and lb; team names under fighter names
  with a dot; no medals on buttons; on a phone the bracket opens shrunk to fit; the header
  drop-down is the only event picker and it keeps the tab you were on; on desktop the header
  word is the only way in and out of settings.

## Infrastructure (`infra/`, Sept 21)

Terraform for the AWS side, Lee's personal account, profile `personal_terraform`, `us-east-1`.
`infra/bootstrap` made the state bucket `bjj-tournament-tracker-tfstate-6548a670` (versioned,
encrypted, private; locking via S3 conditional writes, no DynamoDB) — run once, never again.
`infra/` is one flat root with remote state in that bucket; today it holds the Route53 CNAME
`brackets.gracklefighter.com → losojos27.github.io` (the `gracklefighter.com` zone already
existed and is not managed here). The GitHub side is set by hand: the Pages custom domain (which
made GitHub commit the `CNAME` file) and HTTPS enforcement. `cd infra && terraform plan` should
show no changes. The results sync on Lambda + EventBridge goes in this root when it's built.
The page's CSP, `SIM` gate and demo are hostname-agnostic, verified on the new origin.

## Security posture (audited Sept 13)

- Public by design: the repo and the Pages site are public; the page holds no secrets, sets no
  cookies, sends nothing anywhere. The only outbound requests are same-origin (`results.json`,
  theme, fonts, `events.js`), reads of FloArena's public Firebase feed, and, on IBJJF events,
  reads of the viewer's own divisions' pages on bjjcompsystem.com (public, CORS-open; the HTML
  is parsed with regular expressions, never inserted, and everything from it goes through `esc()`). A `<meta>` CSP in the head pins
  that: `connect-src 'self' https://floarena.firebaseio.com https://www.bjjcompsystem.com`, no objects/frames/forms, no
  external scripts. Inline script/style are allowed because the page is one file. The meta is
  ignored on the artifact host (it wraps the body), which has its own CSP.
- Everything from the feeds is untrusted: every name, team, result, clock, round and label goes
  through `esc()` before it becomes HTML (the champion-card division name was the one gap,
  fixed). Video links are accepted only if they are `https://…flograppling.com/…`, checked in
  both the sync and the page; anything else renders as plain text.
- The Actions workflow runs only on schedule and manual dispatch (never on pull requests), with
  the default `GITHUB_TOKEN` scoped to `contents: write`; it executes repo code, not feed data.
  The cloud routine pushes as Lee with the repo cloned; its prompt limits it to three files.
- Per-viewer state is browser storage only. localStorage: one `S` per event under the record's
  `store` key (`adcc26` for ADCC, `bjjTracker.s.<id>` for later events: follow list, mats,
  day starts, slot minutes, `breakUntil`, bracket division), `bjjTracker.event`
  (the picked event), `bjjTracker.theme`, and
  `bjjTracker.seen.<event guid>` (remembered live finishes, 12 h). sessionStorage:
  `bjjTracker.demo` (the demo clock) and `bjjTracker.tab` (the tab open when the picker
  changed events, read once so the new event opens on the same tab; Lee, Dec 12).
- The `gh` token on Lee's Mac has the `workflow` scope (needed to push `sync.yml`); it is in the
  macOS keychain, never in the repo. Git history was scanned for secrets: none.

## A trap in `index.html`

Many functions in the app script are written on one line. A `//` comment added in the middle of
such a line silently removes everything after it on that line, and the syntax check and the
tests still pass. On Dec 11 this dropped the `html.club` class from `renderTitle()`, which
put IBJJF brackets back on ADCC's 92px rows and made their taller boxes overlap. Use
`/* … */` inside a one-line function, and after touching one, load the page and look.

## Known limitations

- Every viewer's follow list and settings are local to their browser.
- Times display in the viewer's local zone; the configured day start is Kraków 11:00 expressed
  in local hours, so viewers outside CEST see wrong projections until a live bout anchors it.
- The Reset button uses a two-tap confirm because native `confirm()` is blocked in the
  artifact's sandboxed iframe.

## Next (order agreed Sept 13–15; brought up to date Dec 13)

The deadline is the IBJJF Austin Open in January 2027, where Lee expects to share the page with
many parents. IBJJF events are a primary use of the app (Lee, Dec 13), for fighters and
parents as much as spectators: the job is "where am I supposed to be, and when", which IBJJF's
own pages make hard to find. Lee goes to the Austin Open twice a year. A WNO may happen before then, but it's one fight at a time and won't show the
app's strengths. The tournament selector and the IBJJF adapter are built; what follows is what
is left, in order, then the sync on Lambda.

**1. After No-Gi Worlds, before Austin.**
1. Fix `scripts/sync-loop.sh` so it commits a new event's first results file: it never adds
   an untracked file, so a new event's loop would run and push nothing (code review, Dec 12).
   Do it while no loop is running; the loop resets to origin and rewrites its own script.
2. Kilogram limits for a gi event: `classLine()` turns IBJJF's pounds into kilograms with a
   rule that only fits no-gi limits (code review, Dec 12). Check against Austin's classes.
3. The rest of the Dec 12 code review, none of it touched: a swipe back can leave the header
   naming the wrong event (needs an iPhone); a Flo event with no `blocks` breaks `queue()`;
   a bracket over 16 on a division-button event shows only part; over 24 divisions with
   names that aren't IBJJF's shows no picker; an IBJJF "that's the event" can show while
   fights remain; a bracket redrawn smaller stays frozen at its old zoom.
4. The spectator audit ran on Worlds on Dec 12; four items were done (under "IBJJF events").
   Left for Lee to choose, don't act unasked: a box with both fighters struck out and a
   "winner of…" slot that never fills; a finished fight's time link reading like a replay;
   "read just now" wording; "finals" and other unfamiliar terms; fights at the same mat and
   time listed out of fight-number order; "nothing is typed in." in settings. Also seen: a
   follow entry of a first name alone shows the first fighter in the data with that name on
   the no-fight tile. Open from the build: whether a 1.5 MB results file is acceptable on
   arena wifi or should be split by day.
5. For the Austin Open: add its record (tournament id from the event's page on ibjjf.com), set
   the cron dates in `ibjjf-sync.yml`, run the sync a day early. IBJJF events are then
   configuration only. Not yet known: how fast a result reaches a bracket page, and whether
   there is any usable "on the mat now" signal (the order-of-fights page lists only fights
   still to come, with moving estimates).
6. Before the next Flo event: add its record (no `blocks`, so it runs on Flo's published
   order) and run the sync a day early.

**2. Hosting for scale** (Lee, Sept 15). Serving is not the constraint (GitHub Pages is a CDN,
and the page stays there). The gaps are (a) IBJJF is not on FloArena, so the live layer and
results needed a source adapter (built Dec 11, run from GitHub Actions for now), and (b) a sync that runs on a real schedule
(EventBridge + Lambda every minute, not GitHub's loose cron). AWS is justified for (b) and
possibly a proxy for (a). The custom domain is done (Sept 21, `infra/`).
