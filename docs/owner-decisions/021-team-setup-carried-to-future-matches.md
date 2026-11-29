# 021: What should Set up teams carry to future matches?

**Status:** answered 2026-11-29
**Raised by:** Video Lab session, 2026-11-29 (spec 890, Set up teams in the Training tab)

## The question
Labels made in Set up teams teach kits for the match they were made on. For later matches, the lab
reuses only our team's player and goalkeeper kits (matches whose title shares our club's name).
Should anything else carry over: the referee's kit, sideline people, or players' names?

## Why it matters
Referees at grassroots matches change week to week and often wear whatever they own; a black kit
also matches coats on the sideline, so a carried referee kit can turn parents into referees.
Opponents change every match. Naming a player across matches would need a squad list (shirt number
to name) the app does not have, and it must never come from faces or how someone looks.

## Provisional default in use
Only our team's kits carry to other matches. Referee, opponent and sideline labels teach the match
they were made on (every window of it). No names.

## What changes if the answer differs
Referee kits: `rememberKits` would also keep referee examples from other matches, probably only
for colourful referee kits. Names: a squad list per team (number to name) applied through the shirt
numbers the lab already reads, as a separate spec.

ANSWER: "Keep team kits only" (owner, 2026-11-29). Only our team's player and keeper kits carry to
later matches; referee, opponent and sideline labels teach only the match they were made on, and no
names are carried. The provisional default is now the rule; nothing in the code changes.
