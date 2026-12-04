# Spec 1070: download the analysed video from Video Lab, with its graphics

Owner, 4 December 2026, after spec 1050: "on the video lab page i want a button to download the
analysed video with graphical overlays".

## Before

Video Lab already had "Export analysed video" (26 November), but folded away at the bottom of the
page under Download results. It painted the pitch outline, halfway line, penalty boxes,
team-coloured rings and the ball. It left out what spec 980 added to the player since: the
analytics graphic (pass arrow, ring and pointer on the player on the ball, entry zone), the call
pills top right (the app's call, and Hudl's or Veo's tag under it) and the strap. HANDOFF had
this down as not done.

## What it does

- A **Download analysed video** button in the playback bar under the video, beside the
  Analytics graphics switch. The old control under Download results goes, so there is only one.
- The recording shows what the player shows, with its switches: outline, people (and Show
  everyone), ball, and with Analytics graphics on, the graphic and the strap. The pills are
  always there when the run has anything to call, as on screen.
- It records the follow-cam clip (`sample.mp4`). On the Whole pitch view it still records the
  follow-cam, and says so.
- It records at normal speed in the browser (MediaRecorder, H.264 MP4 where the browser can, else
  WebM) and saves through a normal browser download. The tab must stay open and visible. Progress
  and Cancel sit beside the button. Nothing is uploaded or stored on the server.

## How

- The per-frame call and scene come from one function, `callSceneAt`, used by both the player
  (LabVideo) and the export, so they cannot drift apart.
- People, outline and ball stay as the canvas drawing (`paintOverlay`), drawn in step with each
  video frame.
- The call layer (graphic, pills, strap) is one SVG per frame: the player's own
  `AnalyticsGraphic` rendered to markup, plus the pills and strap as SVG
  (`analysedCallLayer.ts`). An SVG is drawn into a picture off the frame clock, so the export
  draws each one a few frames ahead (`rasterAhead`). The video gives each frame's exact time,
  so the picture for that time is normally ready when the frame arrives. If it is not ready, the
  last one drawn is used. Only a handful are kept (each is a full frame).

## Not done / limits

- Real time only: a 10-minute run takes 10 minutes.
- Not the Whole pitch view's own picture.
- No match score bug: Video Lab does not show one (the match page's download with graphics is
  spec 1050).
