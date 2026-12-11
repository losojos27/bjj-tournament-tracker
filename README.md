# BJJ tournament tracker

Bracket and schedule tracker, built for the ADCC World Championship 2026 (Kraków, Sept 12–13):
results come from FloArena automatically; the page projects mat times and shows what is on
each mat right now. A picker in the header switches events.

**Live page:** https://brackets.gracklefighter.com/

**Demo (no live event needed):** https://brackets.gracklefighter.com/?demo replays
ADCC 2026 in your browser from its real results, mats and finish times, starting at the
semifinals at 10× speed. Pause and a speed drop-down sit at the top of the page; jump-to-a-round
controls are under settings.

**IBJJF No-Gi Worlds 2026 (Las Vegas, Dec 10–12):**
https://brackets.gracklefighter.com/?event=nogiworlds2026 is the same page fed by IBJJF's
bracket site (bjjcompsystem.com), which publishes a mat and a time for every fight
(`scripts/ibjjf/`, `data/nogiworlds2026/`). It has no live scoreboard.

**ACBJJ 23 (Rio, Nov 13, 2026):** https://brackets.gracklefighter.com/acbjj23/ is a fight card
rather than a bracket: the running order with times from ACBJJ's own mat schedule on Smoothcomp,
re-read every two minutes during the event (`scripts/card/`, `data/acbjj23/`). Winners were read
off Smoothcomp's bracket pages in a browser and recorded with `scripts/card/record.mjs`.

## How it stays live
- `scripts/sync.mjs` pulls every division's bouts from FloArena's JSON endpoints and writes
  `data/adcc2026/results.json`. A GitHub Actions workflow (`.github/workflows/sync.yml`) runs
  `scripts/sync-loop.sh`, which syncs every 5 minutes for about five hours per run and commits
  when something changed; GitHub Pages redeploys on push.
- The page also polls FloArena's public Firebase feed (`/<event>/mats.json`) every 15 s for
  the bout currently on each mat: clock, score, and the winner the moment it ends. That
  result is applied to the bracket immediately, ahead of the next sync.
- Nothing is entered by hand. The follow list and a few projection settings (mats, slot
  minutes, a "break until" time for intermissions) live in the viewer's own browser.

## Run it yourself
```
node scripts/sync.mjs          # refresh data/adcc2026/results.json
node scripts/queue-test.js     # check the schedule engine
scripts/sync-loop-test.sh      # check the sync loop survives a competing push
node scripts/sim/server.mjs    # replay ADCC 2026 as a live event: http://localhost:8766 (controls at /sim/)
node scripts/sim/test.mjs      # check the simulator
node scripts/card/test.mjs     # check the fight-card projection and its sync parsers
node scripts/ibjjf/test.mjs    # check the IBJJF bracket parsers
python3 -m http.server 8000    # then open http://localhost:8000
```
No build step, no dependencies (Node 18+ for the sync script). Serve over HTTP; the theme's fonts and the results fetch don't work from `file://`.

## Layout
| Path | What |
| --- | --- |
| `index.html` | The app: bracket engine, schedule projection, live mats. |
| `events.js` | The events the picker offers, one record each. |
| `scripts/ibjjf/` | IBJJF (bjjcompsystem.com) → results.json: parsers, sync, tests. `.github/workflows/ibjjf-sync.yml` loops it. |
| `field-manual-theme/` | The visual theme (tokens, primitives, JetBrains Mono, light/dark toggle). |
| `data/<event>/results.json` | Bracket state per event (written by that event's sync). |
| `scripts/sync.mjs` | FloArena → results.json. |
| `scripts/queue-test.js` | Headless test of the schedule engine. |
| `scripts/sync-loop.sh` | The loop the workflow runs: reset, sync, commit, push, sleep. |
| `scripts/sync-loop-test.sh` | Integration test of that loop against a local bare repo. |
| `scripts/sim/` | Competition simulator: replays the finished event through fake versions of both feeds. |
| `infra/` | Terraform for the AWS side: the custom domain's DNS record, state bucket bootstrap. |
| `scripts/build-artifact.sh` | Builds `dist/artifact.html` for publishing as a Claude artifact. |
| `acbjj23/index.html` | The ACBJJ 23 fight-card page. |
| `scripts/card/` | Fight-card syncs (ACBJJ's card, Smoothcomp's schedule), projection engine, winner recorder, tests. |
| `.github/workflows/sync.yml` | Runs the FloArena sync loop and commits changes. Manual dispatch between events; the cron is commented out. |
| `.github/workflows/card-sync.yml` | Runs the Smoothcomp schedule sync loop. Manual dispatch only. |
| `CLAUDE.md` | Handoff notes, data sources, known issues. |
| `docs/acbjj23.md`, `docs/floarena-data-sources.md`, `docs/ibjjf-data-sources.md` | Reference: the fight-card event and its sources; FloArena's endpoints; IBJJF's bracket pages. |
| `docs/case-study.md` | How the app was designed and built, as a record of the back-and-forth. |
| `archive/` | Original Claude-chat handoff bundle. |
