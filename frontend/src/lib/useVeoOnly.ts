import { useHudlLibrary, useHudlStatus } from "../api/hudl";
import { useVeoStatus } from "../api/veo";
import { connectionAllowed, connectionShown } from "./connections";

/** `veoOnly`: pages read the Veo matches in place of Hudl's. `noHudl`: nothing from Hudl can name a player.
 *  `pending`: not known yet, so the page waits and does not show the Hudl version first. */
export type VeoOnly = { veoOnly: boolean; noHudl: boolean; pending: boolean };

const asking = (q: { isPending: boolean; fetchStatus: string }) => q.isPending && q.fetchStatus === "fetching";

/** A library is Veo only with Hudl hidden or (hosted) not allowed and Veo shown, as since 2026-11-15. Spec 1730
 *  (owner, 27 December 2026: "anyone's page who just has veo connected and not hudl"): it also is where Hudl is
 *  shown but no Hudl login is saved, no Hudl match is in the library and a Veo login is saved; a hosted library
 *  can tick Hudl's permission box and never sign in. If the helper does not answer, the old rule decides.
 *  `evenHidden` (spec 1770, the Stats page): Veo hidden in this browser does not count against it. The switch is the
 *  browser's, so it follows every account signed in there, and left a library with only Veo an empty Hudl page. */
export function useVeoOnly({ evenHidden = false }: { evenHidden?: boolean } = {}): VeoOnly {
  const hudlShown = connectionShown("hudl"), veoShown = connectionShown("veo");
  const hiddenVeo = evenHidden && !veoShown && connectionAllowed("veo"), hudlAllowed = connectionAllowed("hudl");
  const both = (hudlShown && veoShown) || (hiddenVeo && hudlAllowed);
  const hudl = useHudlStatus(both), veo = useVeoStatus(both);
  const veoAlone = both && hudl.data?.configured === false && veo.data?.configured === true;
  // Read only where it decides: a signed-in library's can be tens of megabytes.
  const library = useHudlLibrary(veoAlone);
  if (!both) return { veoOnly: !hudlShown && (veoShown || hiddenVeo), noHudl: !hudlShown, pending: false };
  if (asking(hudl) || (hudl.data?.configured === false && asking(veo)) || (veoAlone && asking(library))) return { veoOnly: false, noHudl: false, pending: true };
  const veoOnly = veoAlone && !library.data?.length;
  return { veoOnly, noHudl: veoOnly, pending: false };
}
