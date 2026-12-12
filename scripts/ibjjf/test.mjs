#!/usr/bin/env node
// Checks the bjjcompsystem.com parsers against hand-written markup in the site's shape (no real pages or names
// are kept in the repo). Run: node scripts/ibjjf/test.mjs
import { parseSchedule, parseBracket, whenIso, parseDayIds, parseStreams, parseWeights, parseAges, isWholePage, shapeOf } from './parse.mjs';
let checks = 0; const ok = (c, m) => { checks++; if (!c) throw new Error('FAILED: ' + m); };
const comp = (n, name, club, lost) => `<span class='match-card__competitor-n'>${n}</span>\n<span class='match-card__competitor-description${lost ? ' match-competitor--loser' : ''}'>\n<div class='match-card__competitor-name'>${name}</div>\n<div class='match-card__club-name'>${club}</div>\n</span>`;
const wait = t => `<span class='match-card__child-description'>\n<div class='match-card__child-where'>${t}</div>\n<div class='match-card__child-where'>-</div>\n</span>`;
const bye = () => `<span class='match-card__competitor-n'></span>\n<span class='match-card__competitor-description'>\n<div class='match-card__bye'>BYE</div>\n</span>`;
const match = (b, pos, head, A, B) => `<div class='tournament-category__match'>\n<div class='tournament-category__match-header'>\n${head ? `<div class='bracket-match-header'>\n<div class='bracket-match-header__where'><span class='bracket-match-header__fight'>FIGHT ${head[0]}:</span> Mat ${head[1]}</div>\n<div class='bracket-match-header__when'>${head[2]}</div>\n</div>` : ''}\n</div>\n<div class='tournament-category__match-card match-1' id='match-${b}-${pos}'>\n<div class='match-card match-card--${head ? 'blue' : ''}'>\n<div class='match-card__competitor match-card__competitor--red' id='competitor-1'>\n${A}\n</div>\n<hr>\n<div class='match-card__competitor' id='competitor-2'>\n${B}\n</div>\n</div>\n</div>\n</div>`;
const page = (labels, matches, extra = '') => `<div class='category-title__divisions'>${labels.map(l => `<span class='category-title__label'>\n<i class='fa'></i>\n ${l} \n</span>`).join('')}</div>${matches.join('\n')}${extra}`;
const ctx = { year: '2026', utcOffset: '-08:00' };

// schedule: one division listed on two days keeps one id and both starts
const sched = parseSchedule(`<a target="_blank" href="/tournaments/9/categories/11">Adult / Male / BLACK / Middle<span>01:38 PM, Fri</span></a> x <a target="_blank" href="/tournaments/9/categories/12">Master 1 / Female / BLUE / Light &amp; Co<span>09:30 AM, Thu</span></a> <a target="_blank" href="/tournaments/9/categories/11">Adult / Male / BLACK / Middle<span>09:42 AM, Sat</span></a>`);
ok(sched.length === 2 && sched[0].id === '11' && sched[0].starts.length === 2, 'schedule: two divisions, the repeated one merged');
ok(sched[1].name === 'Master 1 / Female / BLUE / Light & Co', 'schedule: entities decoded');
ok(whenIso('Sat 12/12 at 03:04 PM', '2026', '-08:00') === '2026-12-12T15:04:00-08:00', 'time: afternoon');
ok(whenIso('Thu 12/10 at 12:05 AM', '2026', '-08:00') === '2026-12-10T00:05:00-08:00' && whenIso('Thu 12/10 at 12:05 PM', '2026', '-08:00').includes('T12:05'), 'time: the two twelves');

// three people: the loser of the first fight meets the top seed; the site names the feeding fights itself
const three = parseBracket(page(['Juvenile 1', 'Male', 'BLUE', 'Rooster'], [
  match(1, 15, [39, 22, 'Sat 12/12 at 03:04 PM'], wait('Winner of Fight 36, Mat 22'), wait('Winner of Fight 32, Mat 22')),
  match(1, 13, [32, 22, 'Sat 12/12 at 02:09 PM'], comp(2, 'Two', 'Club B'), comp(3, 'Three', 'Club C')),
  match(1, 14, [36, 22, 'Sat 12/12 at 02:41 PM'], comp(1, 'One', 'Club A'), wait('Defeated of Fight 32, Mat 22')),
]), ctx);
ok(three.rounds.map(r => r.name + r.bouts.length).join() === 'SF2,F1', 'three people: two semifinals and a final');
ok(three.rounds[0].bouts[0].n === '2026-12-12/22/32' && three.rounds[0].bouts[0].no === '32' && three.rounds[0].bouts[0].mat === 22, 'a fight is keyed by day, mat and number (numbers repeat across mats)');
ok(three.rounds[0].bouts[1].bWait === 'Defeated of Fight 32, Mat 22' && three.rounds[0].bouts[1].b === null && !three.rounds[0].bouts[1].decided, 'a waiting slot keeps the site\'s wording and is not a bye');
ok(three.rounds[1].bouts[0].aWait === 'Winner of Fight 36, Mat 22' && three.size === 3 && !three.done, 'final waits on both; three people; not done');

// eight slots with a bye, a decided fight, and a finished division
const eight = parseBracket(page(['Adult', 'Female', 'BLACK', 'Light'], [
  match(1, 9, [1, 5, 'Fri 12/11 at 09:30 AM'], comp(1, 'A', 'X'), comp(8, 'H', 'Y', true)),
  match(1, 11, null, comp(4, 'D', 'X'), bye()),   // 11 is the second box down, 10 the third: IBJJF's numbers are not top to bottom
  match(1, 10, [2, 5, 'Fri 12/11 at 09:40 AM'], comp(3, 'C', 'X', true), comp(6, 'F', 'Y')),
  match(1, 12, [1, 6, 'Fri 12/11 at 09:30 AM'], comp(7, 'G', 'X', true), comp(2, 'B', 'Y', true)),
  match(1, 13, [3, 5, 'Fri 12/11 at 10:00 AM'], comp(1, 'A', 'X'), comp(4, 'D', 'X')),
  match(1, 14, null, comp(6, 'F', 'Y'), bye()),
  match(1, 15, [4, 5, 'Fri 12/11 at 10:30 AM'], wait('Winner of Fight 3, Mat 5'), comp(6, 'F', 'Y')),
]), ctx);
const qf = eight.rounds[0].bouts;
ok(eight.rounds.map(r => r.name).join() === 'QF,SF,F', 'eight slots: quarterfinals first');
ok(qf[0].w === 0 && qf[0].decided && qf[2].w === 1, 'the loser mark decides the winner, either side');
ok(qf[1].bye && qf[1].decided && qf[1].w === 0 && qf[1].n === null, 'a bye is decided for the fighter who has it and has no fight number');
ok(qf[3].decided && qf[3].w === null, 'both marked out: decided with no winner');
ok(qf[0].n !== qf[3].n, 'fight 1 on mat 5 and fight 1 on mat 6 are different fights');
ok(eight.rounds[1].bouts[1].bye && eight.rounds[1].bouts[1].w === 0, 'a bye in a later round');
ok(parseBracket(page(['Adult'], [match(1, 15, [9, 1, 'Fri 12/11 at 09:30 AM'], comp(1, 'A', 'X'), comp(2, 'B', 'Y', true))], "<div class='podium'></div>"), ctx).done, 'a podium means the division is done');

// 17+ people: 16-slot brackets feed a last "Finals" bracket; rounds are named back from the final
const sub = b => Array.from({ length: 15 }, (_, i) => match(b, i + 1, [i + 1, b, 'Fri 12/11 at 09:30 AM'], comp(1, `P${b}-${i}a`, 'X'), comp(2, `P${b}-${i}b`, 'Y')));
const big = parseBracket(page(['Adult', 'Male', 'BLUE', 'Middle'], [...sub(1), ...sub(2), ...sub(3), ...sub(4), match(5, 13, [20, 1, 'Sat 12/12 at 09:30 AM'], wait('Winner of Fight 15, Mat 1'), wait('Winner of Fight 15, Mat 2')), match(5, 14, [20, 2, 'Sat 12/12 at 09:30 AM'], wait('x'), wait('y')), match(5, 15, [30, 1, 'Sat 12/12 at 11:30 AM'], wait('x'), wait('y'))]), ctx);
ok(big.rounds.map(r => r.name + r.bouts.length).join() === 'R6432,R3216,R168,QF4,SF2,F1', 'four brackets of 16: round of 64 down to the final');
ok(big.rounds[3].bouts[2].a.name === 'P3-14a' && big.rounds[0].bouts[8].a.name === 'P2-0a', 'each bracket\'s last fight is a quarterfinal, in bracket order');
// box order inside a bracket: 1,2,5,6,3,4,7,8 then 9,11,10,12 (so the fights feeding box m are 2m and 2m+1)
ok(big.rounds[0].bouts.slice(0, 8).map(b => b.no).join() === '1,2,5,6,3,4,7,8' && big.rounds[1].bouts.slice(0, 4).map(b => b.no).join() === '9,11,10,12', 'boxes are in bracket order, not in the order of IBJJF\'s position numbers');
ok(parseBracket('<html>nothing here</html>', ctx) === null, 'a page with no matches parses to nothing');
// stream links: one per mat column; tracking parameters dropped; a mat without a link, or with a link elsewhere, has none
ok(parseDayIds("<div class='panel-collapse collapse' id='day7'></div><div id='day8'></div><a href='#day7'>").join() === '7,8', 'day ids from the schedule page');
const col = (mat, href) => `<li class='sliding-columns__column'>\n<div class='sticky-panel'><div class='grid-column__header'>\nMat ${mat}\n${href ? `<a target="_blank" href="${href}"><img class="live--flo" src="/x.png" /></a>` : ''}</div></div><ul class='list-unstyled tournament-day__mats'></ul></li>`;
const st = parseStreams('<ul>' + col(1, 'https://www.flograppling.com/live/1?streamId=10&amp;utm_medium=partner&amp;contract_id=abc&amp;utm_term=mat.1') + col(2, '') + col(3, 'https://evil.example/live/1?flograppling.com') + col(4, 'http://www.flograppling.com/live/1') + '</ul>');
ok(st['1'] === 'https://www.flograppling.com/live/1?streamId=10&contract_id=abc', 'a mat\'s stream link, tracking parameters dropped: ' + st['1']);
ok(st['2'] === null && st['3'] === null && st['4'] === null, 'no link, another site\'s link and a non-https link all mean no stream');
// weight limits and years of birth from ibjjf.com
const w = parseWeights('<h4>Adult / Male / Middle (175.60lb)</h4><p>Black / Adult / Male / Middle (175.60lb)</p><h4>Master 1 / Female / Light Feather (114.00lb)</h4><h4>Juvenile 2 / Male / Ultra Heavy</h4><h4>Adult / Male / Heavy (202.00lb)</h4>');
ok(w['Adult/Male/Middle'] === 175.6 && w['Master1/Female/Light Feather'] === 114 && w['Adult/Male/Heavy'] === 202 && Object.keys(w).length === 3, 'weight limits by age, gender and class; a class with no limit is absent: ' + JSON.stringify(w));
const ag = parseAges('<table><tr><th>Year Of Birth</th><th>Age Division</th><th>Belt</th></tr><tr><td>2010</td><td>Juvenile1</td><td>Blue</td></tr><tr><td>2008 and earlier</td><td>Adult</td><td>Blue</td></tr><tr><td>1996 and earlier</td><td>Master 1</td><td>x</td></tr></table><table><tr><td>1900</td><td>Other</td></tr></table>');
ok(ag.Juvenile1 === '2010' && ag.Adult === '2008 and earlier' && ag.Master1 === '1996 and earlier' && !ag.Other, 'years of birth by age division, from the first table only');
ok(Object.keys(parseAges('<p>nothing</p>')).length === 0, 'no table, no ages');
// a page cut short must be recognisable: it parses into a smaller, wrong bracket
ok(isWholePage('<html><body>x</body></html>\n') && !isWholePage('<html><body>x') && !isWholePage(''), 'a whole page ends with its closing tag');
ok(shapeOf(big.rounds) === 'R64:32,R32:16,R16:8,QF:4,SF:2,F:1' && shapeOf(three.rounds) === 'SF:2,F:1', 'the outline of a division');
{ const whole = [...sub(1), ...sub(2), match(3, 15, [30, 1, 'Sat 12/12 at 11:30 AM'], wait('x'), wait('y'))], cut = whole.slice(0, 22);   // lost the end of bracket 2 and the finals bracket
  const a = parseBracket(page(['Adult'], whole), ctx), b = parseBracket(page(['Adult'], cut), ctx);
  ok(shapeOf(a.rounds) === 'R32:16,R16:8,QF:4,SF:2,F:1' && shapeOf(b.rounds) !== shapeOf(a.rounds), 'a cut page gives a different outline, which is how it is caught: ' + shapeOf(b.rounds)); }
console.log(`ALL IBJJF CHECKS PASSED (${checks} checks)`);
