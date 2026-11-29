# 020: Analyse Veo windows with the whole-pitch panorama by default?

**Status:** answered 2026-11-29
**Raised by:** spec 880 (whole-pitch Veo runs), 2026-11-29

## The question
Spec 880 adds a "Whole pitch (Veo panorama)" tick to Video Lab's Veo picker. Should it be ticked
by default for Veo matches, or left for you to tick each time?

## Why it matters
- Veo reads: a whole-pitch window also reads the panorama render from Veo, about 0.6 GB per
  10-minute window (RCW vs Leamington: panorama 3.77 GB, follow-cam 2.12 GB for the hour). With
  the follow-cam streamed too that is about 1 GB per window, nearly three times today's reads;
  with the follow-cam already saved in the library, today reads nothing from Veo and a whole-pitch
  window reads about 0.6 GB. Reads only: nothing on Veo changes.
- Work: about three times the detection per window (follow-cam plus two panorama lenses: about
  19 minutes on the mini alone in the spec 870 trial, against about 6.5 for the follow-cam alone
  at the same rate),
  partly offset by skipping the camera rebuild.
- Gain (spec 870 trial): everyone on the pitch in view (21 people per sample against 16), steadier
  tracks, and exact pitch metres with no marking.

## Provisional default in use
Offered on every Veo match, unticked. Gentler on Veo and on the queue until you have seen a
whole-pitch run.

## What changes if the answer differs
"Ticked by default": the picker starts ticked for Veo matches, and Pre-analysis uses it too.
A match with no panorama on Veo still stops before reading any video and says so.

ANSWER: Ticked by default (owner, 2026-11-29: "make whole pitch ticked by default"). The picker starts
ticked for Veo matches and Pre-analysis uses it too; untick it for a follow-cam-only window. A match
with no whole-pitch video on Veo stops before reading any video and says to analyse it without Whole
pitch. Asked after NL vs Boldmere went out twice without the tick. D-063.
