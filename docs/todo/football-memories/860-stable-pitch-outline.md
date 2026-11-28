# 860: A stable automatic pitch outline

**Status:** Shipped (worker 19fb7b1, both Macs, 28 November 2026)
**Sensitive:** no (worker outline fit only)

## What was wrong
Spec 850 found that 1e-4 grey-level noise in the painted-line filter moved the automatic outline
(IoU 0.74 Wolves, 0.21 Stoke), so the GPU mode, equal to the CPU within float rounding, proposed
different outlines. Owner: "Yes" to fixing it.

## Cause
`pitch_outline._circle` sampled 3000 random point pairs with a fixed seed: one line piece more or
less changed every draw. The centre-circle radius swung 0.27-0.37 r0 on Stoke; with a large radius
`_search` rejected the true near touchline (width < 2.5 radii) and a pitch built round a
penalty-area line won.

## What changed
- `_circle`: a deterministic vote over (centre, radius) on each cross-pitch line (0.005 r0 cells,
  smoothed, best 400 peaks scored as before). Faster: 0.46 vs 0.67 s per fit.
- `_search`: a circle too big for a box no longer rules the box out or places its touchlines.
- Tried and rejected: camera-near-halfway rule (accepted-outline agreement 0.953 -> 0.844); circle
  strength as a tie-break (penalty arcs score as high as the centre circle).

## Verification
- 16 atlases with an outline accepted in the owner's lab, fit inputs captured by rebuilding each in
  scratch. Stability (0.5% of line pieces dropped, 5 seeds): mean 0.918 -> 0.996, worst 0.212 ->
  0.773. Agreement with accepted outlines (12 in the same frame): mean 0.953 -> 0.933; the drop is
  RCW v Eagles e1e0cf6c (1.0 -> 0.79; its accepted outline is the old proposal unedited and lies on
  no painted near touchline either way), which is also the one still unstable.
- CPU vs GPU: scratch Wolves 0.998, Stoke 0.994; live MacBook Wolves rebuilds 90d7f3ea (CPU 65.8 s)
  and e898f56e (GPU 63.1 s) 0.998, same unseen sides. Wolves' outline now follows the court's
  white boundary; Stoke's is unchanged in quality (still misses the near touchline).
- Worker 372 pass (stability test red on the old code, plus a negative control), ruff, format,
  project checks. App, gateway and backend unchanged.

## Evaluation inputs
The 16 atlases were deleted on 28 Nov (owner request). Their captured fit inputs and the evaluator
are in `~/Football Video Analytics/runtime/kept-learning/outline-eval/` (not in Git).

## Still open
- e1e0cf6c: two candidate halfway circles score within 2%; a tie no fit can settle reliably.
- Near touchlines close to the camera are often missed (Stoke).
