# 1500: Your answers teach the app what each player looks like

**Status:** Built 23 December 2026 (extends the trial, specs 1470 and 1490)
**Sensitive:** no account or credential surface. Reads finished runs only. It learns what children look like within one
match, so nothing learnt is kept between matches (see "What must NOT change").

Owner, 23 December 2026: "Build it", to the offer: "For other Veo matches, you could name each player a few times and it
would learn from that instead." And: "do you also correlate the players identification features to improve accuracy? if
not, do so".

## What is wrong or missing today
- Looks were taught only by shirt numbers the app had read, and the reader knows one kit in one light (Leamington).
  On every other match an answer named one stretch and taught nothing.
- On Stratford and Easington our own players were mostly not found: one average colour stood for a kit seen in sun and
  in shadow, and matched it in neither.
- With no labelled player of ours (Cropredy, Wolverhampton) the panel was missing with no reason given.

## What changes
1. **Worker, `squad_looks.py`:** each picture of ours becomes 16 numbers in which our players differ most, worked out
   with nobody named. Along one stretch the player is the same, so what varies there (light, pose, blur) is discounted
   **together with whatever varies along with it**; what differs between stretches beyond that is kept. This is where
   hair, skin, sleeves, socks and boots are correlated. A stretch is cut where the looks go over to somebody else.
   The numbers go in `squad_tracks.json` as `album`, and `pics` on each piece. The taught layer of spec 1490 is gone.
2. **Worker, `squad_kits.py`:** our kit may have two shades. Used only where they find over 1.25 times more of our time
   than the average did, so matches that worked are untouched.
3. **App, `squadTeach.ts`:** answers and well-read shirt numbers say whose pictures are whose. A player is all their
   pictures together, and each answered stretch on its own, so sun and shade can both be known. Somebody unlike everyone
   shown stays unsure. "Not one of ours" is learnt too. It is worked out again in the browser after every answer.
4. **Questions** first go to whoever's answer would settle most of the match, in the part you have open when that is
   nearly as good.
5. **Panel:** a box for a shirt number the app has not seen, and plain wording for a match whose numbers cannot be read.
   A match players run that does not know which kit is ours says what to label.
6. A run made before this has no `album` and works as before.

## Does correlating the features help?
Leamington, every shirt number hidden; stretches given the right player from looks alone, averaged over 40 random choices
of which stretch was answered:

| How the 512 numbers are used | 1 answer a player | 3 answers | Short stretches, 1 answer |
|---|---|---|---|
| As they come | 91.3% | 95.1% | 89.5% |
| Each judged separately | 91.3% | 95.1% | 89.7% |
| **Correlated (built)** | **91.7%** | **95.9%** | **92.3%** |
| Correlated, with position on the pitch added | 91.5% or worse | 96.0% or worse | 92.2% or worse |

So a small gain, most where little of a player is seen. Position added nothing and, weighted more, did harm. Shirt numbers,
running distance and "nobody is in two places" are weighed with looks afterwards, as before.

## Result
Both matches as if no shirt number could be read, answering the app's own questions in the app's own code.

| | Leamington (357 moments named by eye) | Birmingham (106 stretches named by eye) |
|---|---|---|
| After 4 answers | 66% right, 2.0% wrong | 71 right, 0 wrong, 35 without a number |
| After 6 or 7 | 88% right, 2.8% wrong | 97 right, 0 wrong, 9 without a number |
| After 14 | 95% right, 2.8% wrong | not tried |
| Share of outfield time it is sure of | about 90% | about 78% |

- The answers were given by the builder from the film, not by the owner. Birmingham's stretches are over 12 s long and in
  plain view, so its figure says nothing about bunches or short scraps.
- With shirt numbers read (Leamington) and each stretch's own readings hidden: 338 of 349 right, 9 wrong (337 before).
  Whole match: 340 of 357 right, 6 wrong, 50 questions (58 before). The four substitutions are still found.
- Found on Birmingham and fixed: the first question was an eight-second stretch that had passed from one player to
  another, and its answer taught one as the other. An answer now speaks for 15 s either side only, questions prefer long
  stretches of one player, and there is a goalkeeper button because some of our tracks turned out to be them.
- Ours on the pitch at once, before and after `squad_kits`: Stratford 0.2 to 2.3, now 4.5 to 7.1; Easington 0.1 to 4.1,
  now 6.2 to 7.5; Leamington and Birmingham unchanged.

## What must NOT change
- No face, voice or gait identification. What is learnt is what they look like in this match's clothes and light. The
  album stays with the match's own run and is never compared with another match. No child is named by the app
  (decision 033, still open).
- Match players, stats, moments and every review field. Your answers always win over looks.
- Pictures of players stay in memory or scratch, never in the repo.
- Existing app tests pass unmodified. The worker's tests of the removed layer were replaced with tests of what does its
  job now (same behaviours: unread stretch, change of player, keeper left out, failure leaves the numbers standing).

## Non-goals
Opponents, Hudl runs, statistics from the numbers, carrying looks from one match to the next.
