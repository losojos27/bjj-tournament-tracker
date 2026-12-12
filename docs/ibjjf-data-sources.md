# IBJJF data sources (first look, Dec 11, 2026)

IBJJF runs its brackets on https://www.bjjcompsystem.com (linked from each event page on
ibjjf.com). Looked at during the World No-Gi Championship 2026, tournament `3033`
(Thu Dec 10 to Sat Dec 12, 24 mats, 402 divisions). Everything below was read with plain curl
and a browser user agent: no login, no bot check, server-rendered HTML (no JSON found), and
every response carries `access-control-allow-origin: *`, so a browser can read it directly.

- `/tournaments/<id>/schedule`: every division with its estimated start ("09:30 AM, Thu") and
  a link to its bracket. About 120 KB.
- `/tournaments/<id>/categories`: the division list (about 400 KB, `cache-control: max-age=60`).
- `/tournaments/<id>/categories/<categoryId>`: one division's bracket, 40 to 60 KB. Each match
  has a header (`.bracket-match-header__fight` "FIGHT 32:", the mat, `.bracket-match-header__when`
  "Sat 12/12 at 02:09 PM") and two `.match-card__competitor` blocks (seed number, name, club).
  An unfilled slot reads "Winner of Fight 36, Mat 22" or "Defeated of Fight 32, Mat 22". The
  loser of a decided match carries `match-competitor--loser`; byes are `.match-card__bye`; a
  finished division has a podium block. No finish method anywhere.
- `/tournaments/<id>/tournament_days/<dayId>`: "order of fights" for one day (ids 5399, 5400,
  5401 here), four mats per page (`?page=N`), about 800 KB a page. Per mat, in order: time,
  fight number, phase ("EL1", "QF", "F"), division, both competitors. Each fight has a status
  dot (`.match-header__fight-status`); what its states look like was not checked.
- **Fight numbers are per mat**, not per event (two "FIGHT 1" in one bracket, on mats 23 and
  24): the key is mat + number + day.
- Not found: a live clock or score feed (nothing like Flo's Firebase node in the page).
- Times are the venue's local time with no zone in the markup.

Bracket layout (surveyed across all 402 divisions): each match card has
`id='match-<bracket>-<pos>'`, `pos` being a place in a 16-slot tree (1-8, 9-12, 13-14, 15). The numbers are not top to
bottom: 9 is fed by 1 and 2, 10 by 3 and 4, 11 by 5 and 6, 12 by 7 and 8, but 13 is fed by 9
and 11 and 14 by 10 and 12, so bracket order is 1,2,5,6,3,4,7,8 then 9,11,10,12. The card's
class `match-N` is the page's own running number in bracket order (1-16, 17-24, 25-28, 29-30,
31 in a division of 32) and agrees with that on all 402 divisions. Until Dec 12 the parser
took the positions in numeric order, which put a quarter of the names in boxes their feeding
fights did not lead to (728 of 4,665 on Dec 12). A division of up to 16 is one bracket and uses only the top
positions it needs (a 3- or 4-person division is 13, 14, 15). A bigger one is 2, 4 or 8 full
brackets ("Bracket 1/8"…) plus a last "Finals" bracket with that many slots. Three-person
divisions are common (86 of 402): the loser of the first fight meets the top seed. A bye card
has no header and a `.match-card__bye`. The order-of-fights page lists only fights still to
come and its times moved between two reads 20 minutes apart; the dot's markup did not differ
between fights.

The bracket pages' own times move too (a 4:01 pm fight read 4:00 pm, and a 5:48 pm one 5:39 pm,
an hour later). ibjjf.com itself (plain curl, no login) has two things the bracket site lacks. The event page
(`/events/<slug>`) carries a "year of birth | age division | belt" table. And
`/events/<tournament id>/athletes-list-by-divisions` (about 700 KB) heads each division with its
weight limit, "Adult / Male / Middle (175.60lb)"; the top class of each group has no figure.
Adult male no-gi limits at this event: 122.6, 136, 149, 162.6, 175.6, 188.6, 202, 215 lb.

Not checked yet: how fast a result appears on a bracket page.
