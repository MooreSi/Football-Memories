# 2290: our yellow and blue is known on a bright day too

**Status:** done in the worker (7444387), 30 December 2026; goes live with spec 2310

## Problem
No shirt was read in the whole Sutton United match, so its players had stand-in numbers. Our yellow and blue is brighter there than any kit colour the reader was taught: 15 from the nearest, and the limit is
10, so it was taken for a kit never met. The reader itself could read it.

## What was done
That colour is in the list of known kits (`shirt_net.KITS`). Spec 2310 makes the rule general, by hue.

## Measured
With the shirts read, in a trial: eight numbers in the match, 83 of 84 looks right on film. The live match is built again after the deploy, and is still to be checked.
