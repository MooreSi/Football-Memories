# 1860: numbers on the match video go by the person, and never on somebody who is not ours

Owner, 27 December 2026, with pictures of Norton Lindsey v Studley: "how can the attached player who is the opposition be identified
as the opposition correctly by the orange tag but you add a player tag as number 5 above their head?", "ensure the improved learning
applies to all games", "why have the other two players ... not have a player shirt number", "retrospectively apply the shirt numbers
so they are tracked across the whole game", and "why did a spectator on another pitch get allocated a player number".

**Status:** Live 28 December 2026
**Sensitive:** no. No login, session, Hudl or Veo account request or library file handling changes.

## Why it happened

- **The ring and the number never asked each other.** The ring is the kit's colour at that moment; the number was a shirt reading
  spread over everything the tracker's number for that person covered.
- **The tracker's number is not one person.** Where two players cross it goes over from one to the other. In part 1 its number 1 is
  Studley's 8 for 15 seconds and then our 5; the 5 read later was put on both (spec 1750 rule: somebody read keeps the number).
- **One person is many tracker's numbers.** It breaks several times a minute, and nothing carried who it was over the break.
- **The spectator** (part 1, 68 s, a child with a ball by the fence) had our 7 because the link to the whole-pitch tracks put him on one
  of our tracks for two seconds. Nothing asked whether he was a player.

## What changes

- **Worker, `squad_people.py`:** `identities.json` already cuts the tracker's numbers where the look changes and joins what is one
  person. Each of those people is told ours or not by their looks and shirt colour, taught by the match itself, and ours are given a
  number: the shirts read on them, before and after; else the player they look like, where the match shows that is right 95% of the
  time on people whose shirt was read. Written as `film[].people` in `squad_tracks.json`.
- **A finished run is given it in under a minute** with no film read: `cli film-people <runtime> <runs>`. The originals are kept.
- **App, `filmPeople.ts`:** numbers are followed person by person. Nobody who is not ours has one. A shirt read on somebody turns
  their ring to our colour; no other number goes on somebody in the other kit. By looks alone a number is dashed (not sure).
- **Passes, shots and goals** go by the same person (`whoByPerson`), so a referee or a defender is never credited.

## What must NOT change

- A run without `people` behaves as before. The keeper's tag, the owner's answers and the 2D map's own tracks are as they were.
- Possession and the other team analytics still go by the kit timeline: only the drawn ring follows the shirt.

## Measured (main at spec 1870, then this), moments three a second

| | Studley | Stratford | Easington | Leamington | Wolverhampton | Cropredy |
|---|---|---|---|---|---|---|
| Our number under the other side's ring | 5,510 to 158 | 7,357 to 18 | 4,593 to 234 | 2,156 to 1 | 2,791 to 156 | 2,719 to 13 |
| Our number on a referee | 1,175 to 2 | 939 to 0 | 327 to 17 | 39 to 0 | 342 to 0 | 195 to 1 |
| Goals with a scorer | 3 to 3 | 4 to 5 | 9 to 10 | 14 to 15 | 2 to 2 | 3 to 3 |

What is left under the other side's ring is goalkeepers, whose tag goes by where they stand. Of 110 people who are not ours, judged by
eye at Studley, 40 had a number and 4 do now. Against shirts read by eye there: right 10,873 to 12,354 moments, wrong 46 to 31.

**As it went live**, every match on its rebuilt run, the same shirts read, without and with this. "Other ring" here includes goalkeepers, and all
that is left there is them:

| | Studley | Birmingham | Stratford | Easington | Leamington | Wolverhampton | Cropredy |
|---|---|---|---|---|---|---|---|
| Our number under the other side's ring | 5,584 to 158 | 4,064 to 726 | 8,301 to 596 | 4,378 to 234 | 2,295 to 1 | 2,796 to 156 | 2,840 to 13 |
| Our players with a number | 72.6% to 77.2% | 85.2% to 90.0% | 57.9% to 65.2% | 71.9% to 74.6% | 89.1% to 91.2% | 87.8% to 90.2% | 89.5% to 92.8% |
| Goals with a scorer | 3 to 3 | 3 to 5 | 3 to 4 | 9 to 9 | 14 to 14 | 2 to 2 | 3 to 3 |

Numbers under a referee's ring (Studley 811) are our own players with their shirt read, wrongly ringed; the ring is put right too.

**Seen only on the live page:** the counts above are of people with a ring, so they missed children in yellow bibs on the next pitch, who
had our 9, 5 and 4 by looks with no ring at all. Tracks the page already knows are off the pitch (`labOffPitch`) now have a number only when
their shirt was read. Moments: Studley 388 to 13, Easington 1,161 to 69, Wolverhampton 952 to 56, Leamington 493 to 30; ours lost none.

## Goals, checked on the film

- A tracker's number can go from one of ours to another just as the ball is struck (Leamington 30:58: 7 scored, 16 stood beside him). A
  change is only known to lie between two shirts read, so within a second of one the whole-pitch link decides, if it names either.
- Two shirts read within a second of the strike that agree beat who the person mostly is (Easington 32:30: 8; Leamington 13:57: 6).

## Rules for the next change

- A 4 read after a 14 on one tracker's number is a real 4 or a 14 side on. Looks decide it (`_hidden`), never the readings alone.
- Count people with no ring too, and look at the first seconds of the real page: a measure of ringed people cannot see a spectator.
- Test on the pictures, not only the counts: `research/teams-1860` has the sheets, the by-eye answers and the scripts (never commit).
- Do not name more people by lowering the 95%: who is left blank is mostly side on or far off, and a wrong number is worse.
