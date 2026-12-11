// The events this tracker knows. One record per event; index.html, the syncs and the tests all read this file.
// The first entry is what a bare link opens (the shared ADCC link must keep working); ?event=<id> picks another.
// source 'floarena': scripts/sync.mjs writes `data`, the page polls Flo's Firebase mats feed and projects the
// schedule itself. source 'ibjjf': scripts/ibjjf/sync.mjs writes `data` from bjjcompsystem.com, which publishes
// a mat and a time for every fight, so the page shows those instead of projecting; there is no live mat feed.
const EVENTS = [
  { id:'adcc2026', title:'ADCC 2026', place:'Kraków', source:'floarena',
    flo:'52703b65-bade-46e2-9ce2-399dd32d93e4', data:'data/results.json', store:'adcc26',
    days:['2026-09-12','2026-09-13'], team:'country', demo:true },
  { id:'nogiworlds2026', title:'IBJJF No-Gi Worlds 2026', place:'Las Vegas', source:'ibjjf',
    ibjjf:3033, utcOffset:'-08:00', data:'data/nogiworlds2026/results.json', store:'bjjTracker.s.nogiworlds2026',
    days:['2026-12-10','2026-12-11','2026-12-12'], team:'club' },
];
