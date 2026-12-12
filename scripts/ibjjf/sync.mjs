#!/usr/bin/env node
// bjjcompsystem.com -> data/<event>/results.json, in the shape scripts/sync.mjs writes for FloArena, plus a mat
// and a time on every bout (IBJJF publishes both). No dependencies.
// Run: node scripts/ibjjf/sync.mjs [eventId] [--full]
// A pass re-reads only divisions that still have a fight to run; --full re-reads all of them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSchedule, parseBracket, parseDayIds, parseStreams, parseWeights, parseAges, isWholePage, shapeOf } from './parse.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EVENTS = new Function(fs.readFileSync(path.join(ROOT, 'events.js'), 'utf8') + ';return EVENTS')();
const args = process.argv.slice(2), full = args.includes('--full');
const ev = EVENTS.find(e => e.id === (args.find(a => !a.startsWith('-')) || EVENTS.find(e => e.source === 'ibjjf').id));
if (!ev || ev.source !== 'ibjjf') { console.error('not an IBJJF event'); process.exit(1); }
const BASE = `https://www.bjjcompsystem.com/tournaments/${ev.ibjjf}`, OUT = path.join(ROOT, ev.data);
const UA = 'Mozilla/5.0 (compatible; bjj-tournament-tracker sync)';

async function get(p) {
  for (let i = 0; ; i++) {
    try { const r = await fetch(`${BASE}/${p}`, { headers: { 'User-Agent': UA, Accept: 'text/html' } }); if (!r.ok) throw new Error(`${r.status} for ${p}`); return await r.text(); }
    catch (e) { if (i >= 2) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); }
  }
}
const title = s => s.split('/').map(x => x.trim()).map(x => /^[A-Z]+$/.test(x) ? x[0] + x.slice(1).toLowerCase() : x).join(' ');   // "Adult / Male / BLUE / Rooster" -> "Adult Male Blue Rooster"

const LAYOUT = 2;   // bump when parse.mjs changes how a stored division is laid out (2: boxes in bracket order, Dec 12)
let prev = null; try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) {}
const prevById = new Map((prev?.divs || []).map(d => [d.id, d]));
const schedHtml = await get('schedule');
const cats = parseSchedule(schedHtml);
if (!cats.length) { console.error('the schedule page listed no divisions; leaving the file alone'); process.exit(1); }
// the schedule page decides which divisions exist, so a page cut short would make the rest vanish from the file
if (!isWholePage(schedHtml) || prev?.divs?.length && cats.length < 0.9 * prev.divs.length) { console.error(`the schedule page looks cut short (${cats.length} divisions, ${prev?.divs?.length ?? 0} on file); leaving the file alone`); process.exit(1); }
const year = ev.days[0].slice(0, 4), divs = new Array(cats.length); let fetched = 0, failed = 0;
const todo = cats.map((c, i) => [c, i]);
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job; (job = todo.shift());) {
    const [c, i] = job, id = 'c' + c.id, old = prevById.get(id);
    if (old && old.done && old.o === LAYOUT && !full) { divs[i] = old; continue; }   // a finished division stored under an older box order is read once more
    try {
      const html = await get(`categories/${c.id}`); if (!isWholePage(html)) throw new Error('page cut short');
      const b = parseBracket(html, { year, utcOffset: ev.utcOffset }); fetched++;
      if (!b) { divs[i] = old || null; continue; }
      // a division never loses rounds or fights mid-event: a smaller outline than last time is a bad read, not news
      if (old && shapeOf(b.rounds) !== shapeOf(old.rounds) && b.rounds.reduce((n, r) => n + r.bouts.length, 0) < old.rounds.reduce((n, r) => n + r.bouts.length, 0)) throw new Error(`outline shrank from ${shapeOf(old.rounds)} to ${shapeOf(b.rounds)}`);
      const parts = c.name.split('/').map(x => x.trim());
      divs[i] = { id, name: title(c.name), sex: /female/i.test(parts[1] || '') ? 'w' : 'm', kind: 'ibjjf', size: b.size, done: b.done, o: LAYOUT, rounds: b.rounds, third: null };
    } catch (e) { failed++; divs[i] = old || null; console.error(`division ${c.id}: ${e.message}`); }
  }
}));
const list = divs.filter(Boolean);
// Each mat's FloGrappling stream link sits on the order-of-fights pages, which are big (0.8 MB for four mats) and
// do not change: read them once, on the first pass that has none, or with --full.
let streams = prev?.streams || null;
if (!streams || full) {
  try { const day = parseDayIds(schedHtml).pop(), found = {};
    for (let page = 1; day && page <= 12; page++) { const got = parseStreams(await get(`tournament_days/${day}?page=${page}`)); if (!Object.keys(got).length) break; Object.assign(found, got); }
    for (const k of Object.keys(found)) if (!found[k]) delete found[k];
    if (Object.keys(found).length) { streams = found; console.log(`stream links for ${Object.keys(found).length} mats`); }
  } catch (e) { console.error('stream links: ' + e.message); }
}
// Each division's weight limit and each age division's year of birth are on ibjjf.com, not the bracket site. They do
// not change during an event: read once, on the first pass that has none, or with --full.
let classes = prev?.classes || null;
if ((!classes || full) && ev.page) {
  try { const page = async u => { const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'text/html' } }); if (!r.ok) throw new Error(`${r.status} for ${u}`); return r.text(); };
    const weights = parseWeights(await page(`https://ibjjf.com/events/${ev.ibjjf}/athletes-list-by-divisions`)), ages = parseAges(await page(ev.page));
    if (Object.keys(weights).length || Object.keys(ages).length) { classes = { weights, ages }; console.log(`${Object.keys(weights).length} weight limits, ${Object.keys(ages).length} age divisions`); }
  } catch (e) { console.error('weights and ages: ' + e.message); }
}
const body = d => JSON.stringify([d.divs, d.streams || null, d.classes || null]);
// A pass that could not read most of what it tried is not a sync: it keeps the old time, so the page's "results N min
// old" warning can fire, and it exits non-zero so the loop logs a warning.
const sick = failed > Math.max(2, 0.2 * (fetched + failed));
const out = { updated: sick && prev ? prev.updated : new Date().toISOString(), event: { id: ev.id, source: 'ibjjf', tournament: ev.ibjjf }, mats: [], streams, classes, divs: list };
const bouts = list.reduce((n, d) => n + d.rounds.reduce((m, r) => m + r.bouts.filter(b => b.n).length, 0), 0);
const decided = list.reduce((n, d) => n + d.rounds.reduce((m, r) => m + r.bouts.filter(b => b.n && b.decided).length, 0), 0);
console.log(`${list.length} divisions (${fetched} read, ${failed} failed), ${decided}/${bouts} fights decided`);
// unchanged: leave the file alone, except for a heartbeat so the page can tell a quiet spell from a dead sync. Passes
// are about 4.6 minutes apart, so 8.5 lands on every second pass (9.2 min); 10 landed on every third (13.8 min), which
// with the deploy and the page's poll crossed the page's 15-minute warning in a quiet spell.
if (sick) console.error(`${failed} of ${fetched + failed} division reads failed; the file keeps its old time`);
if (prev && body(prev) === body(out) && (sick || Date.now() - new Date(prev.updated).getTime() < 8.5 * 60000)) { console.log('no change'); process.exit(sick ? 1 : 0); }
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out));
if (sick) process.exit(1);
