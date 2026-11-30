# 022: Which Veo matches may the match moments model train on?

**Status:** answered 2026-11-29
**Raised by:** spec 900 (match moments aligned with Veo's events), 2026-11-29

## The question
The match moments model (spec 900) has learned from one match, RCW vs Leamington. May it read
more of your Veo matches to train on, and which ones?

## Why it matters
- Alignment with Veo has levelled off on one match: held out, F1 0.75 on the kind of moment and
  0.73 with the team (model v2, 29 Nov; v1 was 0.74 / 0.70). Training data is what moves it:
  trained on half the match it scores 0.60, on four fifths 0.74, and v2's gain came from feeding
  each window twice (with a denser ball). Other ideas on Leamington alone (extra signals,
  ensembles) stayed within seed noise.
- A second match is also the only real test of how well it works on games it has not seen. The
  first such test (29 Nov: the 3-minute TFA Lions window you prepared, already on this Mac, no new
  Veo read) went badly: F1 0.20 on kind, 0.10 with team. Training on randomised copies (model v3,
  deployed) lifted that to 0.50 / 0.50, but that is 10 events from one other match: only more
  matches can show it works elsewhere and make it work better.
- Veo reads, read only: each match's whole-pitch video (panorama render, about 3.7 GB for an hour)
  plus two small files (calibration, camera path). Its follow-cam too (about 2.1 GB) unless the
  match is already saved in the library. Nothing on Veo changes.
- Work: about 2 hours of analysis per match on the mini (five windows), outside the live queue.
- Every Veo match with team events can teach it: 18 of your matches have them cached.

## Provisional default in use
Leamington only: no more Veo reads for training until you answer.

Asked again in the session on 29 Nov (~16:45) with three choices (3 RCW matches: TFA Lions,
Kidderminster CG, SBITC Eagles; all 17; Leamington only). The reply was "No preference": not taken
as a yes for reading from the Veo account, so the default stands. A plain "yes, <which matches>"
below (or in a session) starts it.

## What changes if the answer differs
"Yes, these matches": their renders are saved to a new folder (never the library), each is
analysed as whole-pitch windows, the model is retrained on all of them, and each match is also
scored as unseen (trained on the others) before the new weights replace match-moments-v2.

ANSWER: 2026-11-29 (~19:00, in the session, asked as a plain yes/no): "Yes, read those 3":
RCW vs TFA Lions (26 Sep), RCW vs Kidderminster CG (7 Nov), RCW vs SBITC Eagles (9 Nov). Read only:
whole-pitch render, calibration, camera path, and the follow-cam where the library lacks it (up to
~18 GB), into a scratch folder, never the library. Other matches still need their own yes.

Done 2026-11-30: the three matches were read (19.1 GB, scratch only), analysed, each scored as
unseen and then trained on with Leamington. Model v4 is live (spec 900): on the three away matches,
each scored unseen, F1 0.39 -> 0.55 on kind and 0.24 -> 0.42 with team against v3. Any further
match still needs its own yes.
