# 1040: Move a line whole, size the penalty boxes, snap lines to the markings

**Status:** Shipped 3 December 2026 (app only); LIVE on the admin library as main 13140d6
**Sensitive:** no (Video Lab frontend only. No Hudl request, no credential, session or library
change; no worker, gateway or backend change. The snap reads the paused frame in the browser; no
picture leaves the page.)

## Owner request (3 December 2026)
On 261108 U11 v Stoke 5097091d, scoreboard 05:15 (about 25.4 s into the run), after spec 1020:
"still not working, i cannot pull the near touchline backwards to the white cones circled in black
which is the edge of the pitch, moving the green dots rotates the green line, i also need to be
able to resize/change the penalty box and it hasn't added one as per the attached image".
Then: "computer vision should be better than a human eye so i expect this to be perfect when i
wake up that is your goal".

## What was wrong
1. **A line could only be turned.** Dragging a dot lays the line through that dot and the other
   one, so moving the near touchline back towards the cones turned it about its far dot.
2. **No penalty box in the editor.** The Lab drew the FA box for the pitch format and nothing let
   you see or change it while placing the lines.
3. **Placing by hand to the pixel is slow.** The near touchline at 25.4 s had to move 82 px of 1920
   onto a row of three small cones.

## What changes
- **Move a line whole** (`slideLine`, `PitchLineLayer`): an unseen 26-unit band along each line;
  drag it (or focus it and use the arrow keys) and the line moves keeping its direction. The other
  placed lines stay put. A slide that would fold the pitch is refused.
- **Penalty boxes** (`penaltyBox.ts`): both boxes are the same size, `{depth, width}` as shares of
  the pitch. They are drawn dashed in the editor with a white square at each front corner in view;
  drag a corner (or arrow keys) to size both. The panel says the size in metres ("as you set
  them" or "the FA size for this pitch") with "Use the FA size". Saved inside the line mark as one
  extra landmark, `Left|Right box, near|far front corner`, whose pitch point is the corner (the
  review has no box field; marks hold at most 28 landmarks). Read back only from line marks
  (corner marks name box corners too, at the FA size). The Lab overlay, the 2D map and the
  analytics' box entries use the saved size.
- **Snap lines to the markings** (`markingSnap.ts`, `lineSnap.ts`, `videoFrame.ts`): a button in
  the editor reads the paused frame (a canvas at the video's size), finds the markings and lays
  every line in the picture exactly on the marking nearest it. Lines are laid one at a time (far,
  near, halfway, left, right) by sliding onto one point and turning about it onto the other, so
  each lies exactly through the marking. The panel lists each line: what it went onto, how far it
  moved, and the nearest marking of the other kind ("A painted line lies 50 px from it"), with
  "Put it back", "Use the cones / the painted line instead", "Snap it" (again) and "Undo snap".
  If the picture cannot be read (not loaded, or a canvas the browser will not share) it says so
  and changes nothing. The report goes once you move anything by hand.

### How the markings are found (on a copy at most 960 px wide)
- A marking pixel is colourless, at least luminance 100, and at least 30 levels brighter than
  the mean of a window an eightieth of the frame across. Grass specks stand 20 to 30 above; paint
  and cones 70 to 150.
- Each white blob is a cone, paint or nothing:
  - **Cone:** small, at least as wide as tall, at least 35% filled, a ring of green turf round it
    (bbox+5 minus bbox+2, clear of shadow and coding fringe), and open green turf above it (a boot
    has a leg). Blobs closer than two cone widths along a row count as one cone.
  - **Paint:** what is left of a blob after an opening by a 9 px square (players, nets seen square
    on), at least 20 px long.
- **Painted lines:** every line within a band of 12% of the frame's height either side of the
  line as drawn, turned up to 8 degrees, scored by how much of its length paint covers. Places
  where something crosses the band are left out. A line must run along 35% of the stretch, with a
  run of 36 px, and its middle is fitted to a fraction of a pixel. A weak line crossing a line
  twice as strong within the stretch is a piece of it seen at a slant. A painted line must lie on
  the ground: green turf beyond its edge on one side (the pitch), turf-coloured ground on the
  other (haze greys far turf: Stoke 87 s, 120,120,114).
- **Cone rows:** lines through pairs of cones, gathered within a cone's width, refitted with half
  a cone's width allowed (hand-placed cones sit a third of a width out). A row needs three cones
  along 35% of the stretch and must hold three times as many cones as chance would put along a
  line of its length, given how thick the cones lie round it (Stoke's 3G pitch has flat marker
  discs all over it). Rows sharing cones are one row. Two cones count only when the line as drawn
  already runs through both.
- The nearest marking (mean distance along the stretch) wins; stretches under 12% of the frame
  width are left alone.

## Evidence (Stoke 5097091d and its child run b9c46bdc, real frames, offline and in the browser)
| Moment | Lines snapped (moved, px of 1920) |
|---|---|
| 25.4 s | near onto the circled cones (82), right goal line onto paint (4) |
| 26.2 s | near onto cones (2), right onto paint (0) |
| 2.9 s | far (3), halfway (6), left (11) onto paint |
| 87.4 s | far onto paint (10), halfway onto paint (26); right sliver left alone |
| 116.2 s | far onto the cone row (11), with the paint 50 px away offered; left onto paint (5) |
| 150 s (b9c46bdc) | far onto paint (42), halfway (76), right (17) |
| 235.9 s (b9c46bdc) | far onto paint (27), near onto cones (2), right onto paint (2) |

Close-ups of each snapped line checked by eye at 2.9, 25.4, 87.4 and 116.2 s. A sweep (each line
drawn 150 px either side and turned up to 5 degrees, 155 placements per line) showed every line
drawn within about 40 px of its marking lands on it. 50 to 90 ms a frame.
In the browser (read-only harness on the real run): the 25.4 s snap matched; put back, snap
again, undo, the 116.2 s offer, a box corner (12 m to 12.6 m) and a line slide all worked.

## Tests (written first and seen failing; each detector rule checked by breaking it)
`markingSnap.test.ts` (31), `lineSnap.test.ts` (8), `pitchEditTools.test.ts`,
`PitchLineSlide.test.tsx`, `PitchMapBox.test.tsx`, and four page tests in
`PitchLinesWorkspace.test.tsx` (box sizing saved and reopened; snap and save; put back and undo;
an unreadable picture). Breaking each rule in turn (paint on grass, green one side, hazy ground,
turf above a cone, hazy turf, half-width slack, distinct cones, crossing pieces, the 30-level
margin, chance rows, two-cone rows and their reach, the shortest stretch, merging rows, the loose
gathering) fails at least one test. No existing test edited (one import line extended). Two of
this spec's own tests were changed before they passed: the slanted-stretch case was shortened to
lie inside the rule it tests, and the side-by-side cones case draws its line a cone's width off
them once the two-cone rule existed.

## What must NOT change
- Dragging a dot still lays the line through that dot (spec 990).
- Marks without a box landmark draw the FA box, as before.
- No line is moved unless you press the button; nothing is saved until "Save pitch here".

## Limits and what was not verified
- At 150 s (b9c46bdc) the owner's far line runs along two far cones, 10 to 14 px from them. Two
  cones do not make a row unless the line runs through both, so it went to the big pitch's paint
  42 px away. "Put it back" keeps it; the far cone row from 116 s, carried there, passes 10 and
  20 px from those two cones, so the frame alone cannot tell.
- At 2.9 s the bottom bars of the mini goals along the far fence make a weak "painted line" 17 px
  above the far touchline; a line drawn nearer them than the touchline goes there.
- Drawn 45 px or more off a goal line, the nearest "paint" can be a goal frame or net.
- Box corners are not snapped. Cones near the camera (wider than 5% of the frame) are not cones.
- Not checked on the owner's own screen or a phone; the browser check used the read-only harness.
