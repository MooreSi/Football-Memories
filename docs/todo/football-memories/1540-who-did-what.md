# 1540: who did what (Player Lab)

Owner, 24 December 2026: "do 2 and 3".

## What it does

Player Lab and Player Lab Next have a **Who did what** panel: pick an analysed Veo match and see passes, passes received,
crosses and balls into the final third by shirt number. Each number opens its moments, and each moment opens the match a
little before it (`/analysed/:id?t=` in match seconds). "Which one is ...?" is remembered in that browser only.

## How

`lib/playerCredits.ts` (pure): a tag's follow-cam track, to the whole-pitch track there (`linkedNow`), to the numbered
player there (`tagIndex`). Only players the app is **sure** of are credited; the last row says how many moments had a
known player. A pass from a player to himself is not counted. Nothing is stored and the gateway is unchanged: the browser
works it out from files the Video Lab already serves, so the panel needs Video Lab access.

## Limits

- Our side only, shirt numbers only, no names: decision 033 is open and this is its provisional default.
- No goals, shots or box entries per player: those tags carry no track.
- Totals are low, by a different amount for each player, so players must not be ranked by them.
- Below 20% of outfield time known, it asks for answers in Video Lab's Numbered players instead of counting.

| Match | State |
|---|---|
| Leamington | Works: passer known for 163 of 195 passes |
| Birmingham, Stratford, Easington | Need the owner's answers, about one a player |
| Cropredy, Wolverhampton | Need team labels, then a match players run |

## Checked

Leamington, 60 credited moments shown without the app's answer: 51 shirts could be read, all 51 matched. That checks who
the player is, not whether the pass is right. The page was opened on copies of Leamington and Stratford at desktop and
phone width.
