import { carry, type SquadReview, type SquadTracks } from "../videoLab/squadNumbers";
import { numberPlayers } from "../videoLab/squadAuto";

// Spec 1600: telling a match's players apart takes seconds, so it is done off the page.
self.onmessage = (e: MessageEvent<{ doc: SquadTracks; squad: SquadReview }>) => {
  const { doc, squad } = e.data;
  self.postMessage(carry(numberPlayers(doc, squad.marks), squad));
};
