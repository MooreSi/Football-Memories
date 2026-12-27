import { lazy, Suspense } from "react";
import { Tags } from "lucide-react";
import { Link, NavLink } from "react-router-dom";
import { HOSTED } from "../../api/hostedFlag";
import { useLabIdentity } from "../PlayerLabAccess";
import { Spinner } from "../ui/Spinner";

const Page = lazy(() => import("../../pages/PlayerTagsPage"));

/* App spec 1720: Player Tags, for accounts with that switch (the admin's by default; the admin gives it to others).
 * The gateway checks the same switch on every save, so this only decides what is shown. */

export function PlayerTagsLink() {
  const identity = useLabIdentity("player_tags");
  if (!HOSTED || !identity.data) return null;
  return <NavLink to="/player-tags" title="Player Tags" className={({ isActive }) => `screen-link player-lab-tab ${isActive ? "is-active" : ""}`}>
    {({ isActive }) => <><Tags size={18} aria-hidden /><span className={isActive ? "nav-label active-label" : "nav-label"}>Player Tags</span></>}
  </NavLink>;
}

export function PlayerTagsRoute() {
  const identity = useLabIdentity("player_tags");
  if (HOSTED && identity.isPending) return <Spinner label="Checking your access" />;
  if (!HOSTED || identity.isError || !identity.data) return <div className="panel p-6"><h1 className="text-xl font-semibold">Player Tags</h1>
    <p className="mt-2 text-fg-muted">Player Tags is not switched on for this account. The admin can switch it on for you.</p>
    <Link className="mt-4 inline-block text-accent" to="/player">Back to My Player</Link></div>;
  return <Suspense fallback={<Spinner label="Loading Player Tags" />}><Page key={identity.data} /></Suspense>;
}
