# 038: May match facts go to Claude, with whose key, and who may use it?

**Status:** answered 2026-12-24
**Raised by:** spec 1560 AI Commentary, 2026-12-24

## The question
AI Commentary needs a Claude API key, the official `anthropic` package (a new runtime dependency), and match facts sent to
Anthropic. Each commentary costs the key's owner money.

## Why it matters
The matches are children's. The key is a credential, and every hosted family would be spending on it.

## Answer (owner, 24 Dec 2026)
- Add the package and read the key from a private secrets file the owner fills in: "Yes, do both".
- "Every family, with a daily cap": 30 a day in total across the hosted libraries, only when someone presses the button.
- As put to the owner: player and team names are swapped for codes before anything is sent.
- Changed the same day: "when a new match is available it should automatically create" one, shared with every library that has the
  match (spec 1590). The cap of 30 a day stays; the last 5 are kept for people pressing the button.
- Asked whether to go over it once for all 261 existing matches (about 16 US dollars): "No, stay within 30 a day".

## Bounds in use
- Sent: coded teams and players, times, moment kinds, counts, the age group. Never sent: names, match title, date, footage.
- The key is read from its file when needed, is never logged or returned, and only the shared service (or the owner's own
  backend) can read it.
- The shared service keeps each answer in codes, with one-way tokens of match and player name to match codes between libraries. The
  tokens never go to Claude.
- Claude Opus 5.6 needs Anthropic's 30-day retention of requests, so the coded facts are kept there up to 30 days.

## What changes if the answer differs
`DAILY_LIMIT` in `backend/app/services/commentary_writer.py`; emptying the key file switches it off everywhere.
