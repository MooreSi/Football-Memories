# 1450: Shots saved and shots faced, both teams, on Veo matches

**Status:** Built (22 December 2026). Owner: "for veo matches do you have the analytics or do you need to train the
model to capture shots saved, shots faced etc. for both teams? investigate, look for new models externally and build
this in, ensure these stats are available on match report, goals & keepers and anywhere else it should be".
**Sensitive:** no. Veo data and films already held; no request to Veo or Hudl. Nothing cut from footage is in the repo.

## The answer

Veo's feed has shots, goals, the ball going out and the restarts, each with its team, but **no save** (25 matches here
and 15 on the admin library). The app's own analytics have none either. So saves are worked out:

- each shot that was not a goal gets a chance it was saved, from how soon the ball went out and what came next;
- a keeper's saves are those chances added up; shots faced are saves plus goals conceded; a team's shots on target are
  the shots the other keeper faced, so the figures always agree;
- it needs no analysis run: **every Veo match with Veo's events has it**, analysed or not;
- it is called an estimate wherever it shows. The owner's own saves always win.

`frontend/src/lib/shotOutcomes.ts` (chances), `lib/keeping.ts` (both teams' numbers), `lib/goals.ts` (`saves`).

Not known, and shown as such: a match where Veo logged no shots, and a side with a goal but no shot logged for it
(never seen in 136 cached goals). Two keepers the owner named without counts are not given a split; the team total stands.

## Where it shows

Match report (both teams' tiles, on target, radar), season report (both teams, "from N of M matches"), Goals &
Keepers (new Goalkeeping card), Match stats (same card, on target, saves, saves by period), the strip under the video,
the Library's Match Profile, Stats head to head, the reel's team stats card, and a named keeper's records in My Player.
Hudl matches get the same card and tiles from their on-target tags, not an estimate. The analysed match page and a Veo
page showing the app's analytics use the app's shots; the Veo match's report uses Veo's.

## Measured

230 of Veo's shots in 14 matches, judged from pictures by four readers who were not told what followed. They agreed on
saved or not 88% of the time (18 shots all four read). To see if they call too much "saved", one read 48 Hudl shots with
known answers: of the 19 it could judge that were not goals, 7 of 9 saves were called saved and 1 of 10 misses. **Small
numbers: the reader could not judge the rest.** Each match counted with the shares of the other 13:

| | AUC, which shot | Right | Off, a team | Within 2 | Lean |
|---|---|---|---|---|---|
| Hudl's shares (2,700 shots, 82 matches) | 0.67 | 61% | 1.45 | 75% | 1.2 too few |
| **Live: Veo's shares, pulled towards Hudl's** | 0.64 | 67% | **1.11** | **82%** | 0 |
| Live + T-DEED on film | 0.77 | 70% | 0.97 | 86% | +0.3 |

These are per match on the shots read, not every shot of a match. Veo's shots are saved more often than Hudl's (60%
against 37% of those not scored), so spec 1420's on-target figure for analysed matches, whose shots are learnt from
Veo's, was too low and has gone up with this.

## Models looked at

| Model | Saved or not, alone | With the events |
|---|---|---|
| UniSoccer (CVPR 2025), its own "saved by goal-keeper" against "shot off target" | 0.58 | - |
| UniSoccer, its features with our labels | 0.49 | 0.65 |
| V-JEPA 2 ViT-L (Something-Something v2) | 0.63 | 0.69 |
| **T-DEED, already on both Macs** | **0.73** | **0.77** |

No ready-made save model was found that works on this footage. The T-DEED row is the best of four
settings, so a little flattering. It does see saves (gain over the events 0.06 to 0.18,
90% by match), but the count per team hardly moves, so it is **not built in**.

## Open

- **Saves read on film, analysed matches.** Done in [spec 1460](1460-saves-to-watch.md); the rest of this entry is as it stood. `shot_judge.py` already reads each likely shot with T-DEED, so the save
  weights are one more small step there. It would say which shots were saved, for a list or a reel, at about 70% right;
  more labels first. Labels, plan and scripts: `~/Football-Memories-Workspace/research/saves-1450`.
- Blocked shots are counted as not saved; the readers found saved against blocked in a crowd the hardest.
