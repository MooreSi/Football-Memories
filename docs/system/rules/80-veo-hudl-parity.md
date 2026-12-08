# Veo and Hudl runs offer the same Video Lab

Owner, 8 December 2026: "whether you are analysing a Veo or a Hudl video the feature and
capabilities should be parity".

A Video Lab run made from Hudl footage gets every tool and view a Veo run gets, and the other way
round:

- the pitch line editor on the video (touchlines, goal lines, halfway line, penalty boxes);
- the bird's-eye view and its boundary and halfway editing;
- the live 2D pitch beside the video;
- the app's pitch analytics (Hudl-style tags, the call on the video and its graphics), read
  beside the source's own tags (Hudl's tags or Veo's events), never instead of them.

Where the two sources differ underneath (Veo has a whole-pitch view and its own calibration; Hudl
has a panned stitched picture and its own tags), the difference is in how a tool gets its
geometry, not in whether the owner gets the tool. Example: a Hudl run's automatic pitch comes from
its painted lines (`pitch_calibration` in camera_motion.json, spec 1150); a Veo run's from its own
whole-pitch calibration. Both end as the same pitch marks in the Lab.

## What this means for a change

- A feature built for one source is built for both in the same change, or the gap is written
  down in the domain README and the handoff as unfinished, with the reason.
- A tool must never vanish without saying so. If a run lacks what a tool needs (no pitch atlas,
  no camera motion), the page says which tools are off, why, and how to get them back (a rebuild
  button). 261206 U11 v Manchester City lost the editor, bird's-eye, 2D pitch and analytics
  silently because one worker stage refused the run.
- A check of a Video Lab change covers at least one Veo run and one Hudl run.
