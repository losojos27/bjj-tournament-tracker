// Pure parsers for bjjcompsystem.com's server-rendered pages (see docs/ibjjf-data-sources.md). No Node imports.
// A division's page is one or more 16-slot brackets whose match cards carry id='match-<bracket>-<pos>', pos being
// a position in a 16-slot tree (1-8 first round, 9-12, 13-14, 15); a small division uses only the top positions.
// Divisions over 16 people are 2, 4 or 8 such brackets plus a last "Finals" bracket of that many slots.
const un = s => String(s ?? '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const ROUNDS = ['F', 'SF', 'QF', 'R16', 'R32', 'R64', 'R128'];   // counted back from the final
const lvl = pos => pos >= 15 ? 3 : pos >= 13 ? 2 : pos >= 9 ? 1 : 0;           // depth inside one 16-slot bracket
// Positions in bracket order, top to bottom, per depth. IBJJF's position numbers are NOT in that order: 9 is fed
// by 1 and 2, but 10 by 3 and 4 sits third, and 11 (fed by 5 and 6) second; 13 is fed by 9 and 11, 14 by 10 and 12.
// Surveyed on all 402 divisions of No-Gi Worlds 2026 against the page's own running match number (class `match-N`).
const order = [[1, 2, 5, 6, 3, 4, 7, 8], [9, 11, 10, 12], [13, 14], [15]];

// the schedule page: every division with its bracket id and each day's estimated start
export function parseSchedule(html) {
  const out = new Map();
  for (const m of html.matchAll(/href="\/tournaments\/\d+\/categories\/(\d+)">([^<]+)<span>([^<]*)<\/span>/g)) {
    const id = m[1], name = un(m[2]);
    if (!out.has(id)) out.set(id, { id, name, starts: [] });
    out.get(id).starts.push(un(m[3]));
  }
  return [...out.values()];
}

// the schedule page's day ids (tournament_days/<id>), in order
export function parseDayIds(html) { return [...new Set([...html.matchAll(/id='day(\d+)'/g)].map(m => m[1]))]; }

// one page of a day's "order of fights" (four mats a page): each mat's FloGrappling live-stream link, where it has
// one. Tracking parameters are dropped; anything that is not an https flograppling.com address is ignored.
export function parseStreams(html) {
  const out = {};
  for (const col of html.split("<li class='sliding-columns__column'>").slice(1)) {
    const mat = (col.match(/grid-column__header[^>]*>\s*Mat (\d+)/) || [])[1]; if (!mat) continue;
    out[mat] = null;
    const href = (col.slice(0, 4000).match(/href="(https:\/\/[^"]+)"/) || [])[1]; if (!href) continue;
    try { const u = new URL(un(href)); if (!/(^|\.)flograppling\.com$/i.test(u.hostname)) continue;
      for (const k of [...u.searchParams.keys()]) if (/^utm_/i.test(k)) u.searchParams.delete(k);
      out[mat] = u.toString(); } catch (e) {}
  }
  return out;
}

// ibjjf.com's "athletes list by divisions" page names each division with its weight limit, "Adult / Male / Middle
// (175.60lb)"; the top class of each group has none. -> {"Adult/Male/Middle": 175.6, ...}
export function parseWeights(html) {
  const text = un(String(html).replace(/<[^>]+>/g, ' ')), out = {};
  for (const m of text.matchAll(/((?:Juvenile|Master) ?\d|Adult) \/ (Male|Female) \/ ([A-Za-z][A-Za-z ]*?) \((\d+(?:\.\d+)?) ?lb\)/g)) out[`${m[1].replace(/ /g, '')}/${m[2]}/${m[3].trim()}`] = +m[4];
  return out;
}
// ibjjf.com's event page has a table: year of birth | age division | belts. -> {"Adult": "2008 and earlier", "Juvenile1": "2010", ...}
export function parseAges(html) {
  const out = {}, i = String(html).indexOf('Year Of Birth'); if (i < 0) return out;
  for (const row of html.slice(i).split('</table>')[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)) {
    const c = [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map(x => un(x[1].replace(/<[^>]+>/g, ' ')));
    if (c.length >= 2 && /^\d{4}( and earlier)?$/i.test(c[0])) out[c[1].replace(/ /g, '')] = c[0];
  }
  return out;
}

// "Sat 12/12 at 03:04 PM" -> ISO in the venue's zone
export function whenIso(text, year, utcOffset) {
  const m = String(text || '').match(/(\d{1,2})\/(\d{1,2}) at (\d{1,2}):(\d{2}) ([AP]M)/i); if (!m) return null;
  let h = +m[3] % 12; if (/pm/i.test(m[5])) h += 12;
  const p = n => String(n).padStart(2, '0');
  return `${year}-${p(m[1])}-${p(m[2])}T${p(h)}:${m[4]}:00${utcOffset}`;
}

function competitor(chunk) {
  if (/match-card__bye/.test(chunk)) return { bye: true };
  const name = (chunk.match(/match-card__competitor-name'>([^<]*)/) || [])[1];
  if (!name) { const w = [...chunk.matchAll(/match-card__child-where'>([^<]*)/g)].map(x => un(x[1])).filter(x => x && x !== '-'); return { wait: w[0] || null }; }
  const seed = +(chunk.match(/match-card__competitor-n'>\s*(\d+)/) || [])[1] || null;
  return { p: { name: un(name), seed, team: un((chunk.match(/match-card__club-name'>([^<]*)/) || [])[1]) }, lost: /match-competitor--loser/.test(chunk) };
}

// A page that arrived cut short parses into a smaller, wrong bracket (missing cards read as byes), so callers check
// this first and keep what they had.
export function isWholePage(html) { return /<\/html>\s*$/i.test(String(html || '')); }
// the outline of a parsed division, for telling a sound re-read from a damaged one: "R32:16,R16:8,QF:4,SF:2,F:1"
export function shapeOf(rounds) { return (rounds || []).map(r => `${r.name}:${r.bouts.length}`).join(','); }

// one division page -> {name, rounds:[{name,bouts}], size, done}. `ctx`: {year, utcOffset}
export function parseBracket(html, ctx) {
  const labels = [...html.matchAll(/<span class='category-title__label[^']*'>([\s\S]*?)<\/span>/g)].map(m => un(m[1].replace(/<[^>]+>/g, '')));
  const cards = new Map(); let nb = 0;
  for (const part of html.split("<div class='tournament-category__match'>").slice(1)) {
    const id = part.match(/id='match-(\d+)-(\d+)'/); if (!id) continue;
    const b = +id[1], pos = +id[2]; nb = Math.max(nb, b);
    const head = part.match(/bracket-match-header__fight'>FIGHT (\d+):<\/span>\s*Mat (\d+)/);
    const when = (part.match(/bracket-match-header__when'>([^<]*)/) || [])[1];
    const body = part.slice(part.indexOf("class='match-card "));
    const [ca, cb] = body.split('<hr>');
    cards.set(`${b}-${pos}`, { b, pos, fight: head ? head[1] : null, mat: head ? +head[2] : null, at: when ? whenIso(when, ctx.year, ctx.utcOffset) : null, A: competitor(ca || ''), B: competitor(cb || '') });
  }
  if (!cards.size) return null;
  const subs = nb > 1 ? nb - 1 : 1;                       // 16-slot brackets feeding the last one
  const finals = nb > 1 ? nb : null;
  const minPos = b => Math.min(...[...cards.values()].filter(c => c.b === b).map(c => c.pos));
  const subLvl0 = lvl(minPos(1));                         // a small division starts above the first round
  const rounds = [];
  for (let l = subLvl0; l <= 3; l++) { const per = 8 >> l, bouts = []; for (let s = 1; s <= subs; s++) for (let k = 0; k < per; k++) bouts.push(cards.get(`${s}-${order[l][k]}`) || null); rounds.push(bouts); }
  if (finals) for (let l = lvl(minPos(finals)); l <= 3; l++) { const per = 8 >> l, bouts = []; for (let k = 0; k < per; k++) bouts.push(cards.get(`${finals}-${order[l][k]}`) || null); rounds.push(bouts); }
  const day = iso => iso ? iso.slice(0, 10) : 'x';
  const bout = c => {
    if (!c) return { n: null, a: null, b: null, w: null, decided: true, bye: true, result: null, winType: null, mat: null, at: null, video: null };
    const a = c.A.p || null, b = c.B.p || null, bye = !!(c.A.bye || c.B.bye) || !c.fight && (!a || !b) && !c.A.wait && !c.B.wait;
    let w = null, decided = false;
    if (bye) { decided = true; w = a && !b ? 0 : b && !a ? 1 : null; }
    else if (c.A.lost || c.B.lost) { decided = true; w = c.A.lost && c.B.lost ? null : c.A.lost ? 1 : 0; }
    const o = { n: c.fight ? `${day(c.at)}/${c.mat}/${c.fight}` : null, no: c.fight, a, b, w, decided, result: null, winType: null, mat: c.mat, at: c.at, video: null };
    if (bye) o.bye = true;
    if (c.A.wait) o.aWait = c.A.wait; if (c.B.wait) o.bWait = c.B.wait;
    return o;
  };
  const named = rounds.map((bouts, i) => ({ name: ROUNDS[rounds.length - 1 - i], bouts: bouts.map(bout) }));
  const people = new Set(); for (const r of named) for (const b of r.bouts) for (const p of [b.a, b.b]) if (p) people.add(p.name);
  return { labels, rounds: named, size: people.size, done: /class='podium'/.test(html) || named.every(r => r.bouts.every(b => b.decided)) };
}
