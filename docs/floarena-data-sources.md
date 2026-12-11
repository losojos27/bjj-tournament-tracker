# FloArena data sources (found by watching the arena page's network traffic)

Endpoint reference for `scripts/sync.mjs` and the page's live poll. Moved out of `CLAUDE.md` on Dec 11, 2026.

Base `https://arena.flograppling.com`, event `52703b65-bade-46e2-9ce2-399dd32d93e4`, no auth.
- `bracket/<event>` → divisions → weightClasses → boutPools (guids for the next call).
- `bracket/<event>/bouts/<wcGuid>/pool/<poolGuid>` → all bouts for a division. Not CDN-cached.
  Winner is `winnerWrestlerGuid` (no `winner` object); `roundName.displayName` is the round;
  `boutVideoUrl` appears once the bout is published.
- `bracket/<event>/bout/<boutGuid>` → scoring transcript (clock and point events only). Not
  used by the sync; recorded here because it proves no submission name exists anywhere in Flo's
  data, so results say "sub · 6:53" at most.
- `event/<event>/upcoming-bouts` → per-mat upcoming order, `[{name:'Mat 1', bouts:[…]}]` where
  each bout has the same shape as the bracket endpoint's (`boutNumber`, `topWrestler`,
  `bottomWrestler`, `weightClass.name`, `roundName.displayName`). Verified against real output
  on Sept 13 (it was null until the morning of Day 2, then test bouts, then real ones). The
  sync records the first bout's field names as `upcomingShape` in `results.json` and, under
  `SYNC_STRICT`, exits 1 if listed bouts yield no numbers (the loop logs a warning; results
  still commit).
- `event/<event>/recent-results` is CDN-cached 20 min (`s-maxage=1200`). Don't use it.
- Firebase `https://floarena.firebaseio.com/<event>/mats.json`: public, CORS-open, no-cache.
  `red` = FloArena top slot (`a`), `blue` = bottom (`b`); `redTeamName`/`blueTeamName` carry the
  country. `clock` counts down; `period` is `1` or `TB1`… `boutupdates.json` has no winners.
- The arena page itself and Flo's public results page are JS shells; nothing in their HTML.
- The artifact host's CSP blocks all outbound fetches, so the artifact copy has no live layer.
