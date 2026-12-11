// The events this tracker knows. One record per event; index.html, the card page, the syncs and the tests all
// read this file. The first bracket entry is what a bare link opens (the shared ADCC link must keep working);
// ?event=<id> picks another. `short` is the name a phone's header shows, where the full title would crowd out the status.
// source 'floarena': scripts/sync.mjs writes `data`, the page polls Flo's Firebase mats feed and projects the
//   schedule itself. `blocks` is the assumed running order (kind/sex/round match results.json divisions), used
//   only until FloArena publishes its own; `starts` are each day's first bout in the viewer's local hours;
//   `gap3` is a pause in minutes between the last semifinal and the 3rd-place bouts; `demo` is the frozen
//   final results the ?demo replay runs from.
// source 'ibjjf': scripts/ibjjf/sync.mjs writes `data` from bjjcompsystem.com, which publishes a mat and a time
//   for every fight, so the page shows those instead of projecting; there is no live mat feed. `page` is the event's
//   page on ibjjf.com, read for each age division's year of birth.
// source 'card': a fight card with its own page at `href`; index.html only links to it.
const EVENTS = [
  { id:'adcc2026', title:'ADCC 2026', place:'Kraków', source:'floarena',
    flo:'52703b65-bade-46e2-9ce2-399dd32d93e4', data:'data/adcc2026/results.json', store:'adcc26',
    days:['2026-09-12','2026-09-13'], starts:['11:00','11:00'], mats:3, gap3:30, team:'country',
    demo:'scripts/sim/adcc-2026-final.json',
    blocks:[
  {id:'m-R16', label:"men round of 16",   kind:'pro', sex:'m', round:'R16', day:1},
  {id:'w-QF',  label:"women quarterfinals",  kind:'pro', sex:'w', round:'QF',  day:1},
  {id:'m-QF',  label:"men quarterfinals",    kind:'pro', sex:'m', round:'QF',  day:1},
  {id:'m-SF',  label:"men semifinals",    kind:'pro', sex:'m', round:'SF',  day:2},
  {id:'w-SF',  label:"women semifinals",  kind:'pro', sex:'w', round:'SF',  day:2},
  {id:'abs-R16',label:"absolute round of 16",kind:'abs', round:'R16', day:2},
  {id:'abs-QF',label:"absolute quarterfinals",kind:'abs', round:'QF',  day:2},
  {id:'w-3',   label:"women 3rd", kind:'pro', sex:'w', round:'3',   day:2},
  {id:'m-3',   label:"men 3rd",   kind:'pro', sex:'m', round:'3',   day:2},
  {id:'abs-SF',label:"absolute semifinals",kind:'abs', round:'SF',  day:2},
  {id:'w-F',   label:"women final",   kind:'pro', sex:'w', round:'F',   day:2},
  {id:'m-F',   label:"men final",     kind:'pro', sex:'m', round:'F',   day:2},
  {id:'abs-3', label:"absolute 3rd",kind:'abs', round:'3',  day:2},
  {id:'abs-F', label:"absolute final",kind:'abs', round:'F',   day:2},
  {id:'sf-F',  label:"super fights",kind:'sf', round:'F',  day:2},
    ] },
  { id:'nogiworlds2026', title:'IBJJF No-Gi Worlds 2026', short:'No-Gi Worlds 2026', place:'Las Vegas', source:'ibjjf',
    ibjjf:3033, page:'https://ibjjf.com/events/world-ibjjf-jiu-jitsu-no-gi-championship-2026', utcOffset:'-08:00', data:'data/nogiworlds2026/results.json', store:'bjjTracker.s.nogiworlds2026',
    days:['2026-12-10','2026-12-11','2026-12-12'], team:'club' },
  { id:'acbjj23', title:'ACBJJ 23', place:'Rio de Janeiro', source:'card', href:'acbjj23/', days:['2026-11-13'] },
];
