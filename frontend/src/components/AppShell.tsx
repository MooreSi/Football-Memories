import { PlayerLabLink } from "./PlayerLabAccess";
import { VideoLabLink } from "./VideoLabAccess";
import { PlayerTagsLink } from "./playerTags/PlayerTagsAccess";
import { useHudlAutoCheck } from "./hudl/useHudlAutoCheck";
import { useVeoAutoCheck } from "./veo/useVeoAutoCheck";
import { useVeoSaving } from "./veo/useVeoSaving";
import { useCommentaryKeeper } from "./match/useCommentaryKeeper";
import { ChartColumn, Clapperboard, HardDriveDownload, Library, Search, Settings, UserRound } from "lucide-react";
import { Fragment, type FormEvent, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { Brand } from "./BrandMark";
import { UpdateBadge } from "./settings/UpdateSettings";
import { HostedUpdateBadge } from "./settings/HostedUpdateSettings";
import { AlertsBell } from "./AlertsBell";
import { HostedAccountLink } from "./HostedAccountLink";
import { HostedAdminLink } from "./HostedAdminLink";
import { HOSTED } from "../api/helperBase";
import { useHostedPermissions } from "../api/hostedPermissions";

// Only screens that work are listed (brief section 19). Layout follows reference 1:
// Clips left the top bar (owner request 2026-11-26): its matches are in the Library.
// brand left, pill navigation (active pill labelled and glowing, others round icons), search right.
const ALL_NAV = [
  { to: "/", label: "Library", icon: Library, end: true },
  // Owner request 2026-11-27: Opponents moved from the Library heading to the top bar.
  // Owner request 2026-12-08: renamed Stats; the address stays /opponents.
  { to: "/opponents", label: "Stats", icon: ChartColumn, end: false },
  { to: "/downloaded", label: "Downloaded", icon: HardDriveDownload, end: false, helper: true },
  // Spec 1360 (owner request 2026-12-17): the Reel Studio, one click from anywhere. A reel
  // needs the helper, so a hosted copy shows it once Hudl or Veo is connected.
  { to: "/clips/reel/new", label: "Reel Studio", icon: Clapperboard, end: true, helper: true },
  { to: "/player", label: "My Player", icon: UserRound, end: false },
  // Owner request 2026-12-18: Import left the top bar; the Library's "+ Import a match" reaches /import.
  { to: "/settings", label: "Settings", icon: Settings, end: false },
];
// Downloaded lists what the helper saved: in a hosted copy, only once Hudl or Veo is connected.
function useNav() {
  const perms = useHostedPermissions();
  const any = Boolean(perms.data?.hudl || perms.data?.veo);
  return ALL_NAV.filter((item) => !(HOSTED && "helper" in item && !any));
}

function PillNav() {
  const NAV = useNav();
  return (
    <nav aria-label="Main" className="screen-navigation flex items-center gap-1.5 sm:gap-2">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <Fragment key={to}><NavLink
          to={to}
          end={end}
          title={label}
          className={({ isActive }) => `screen-link ${isActive ? "is-active" : ""}`}
        >
          {({ isActive }) => (
            <>
              <Icon size={18} aria-hidden />
              <span className={isActive ? "nav-label active-label" : "nav-label"}>{label}</span>
            </>
          )}
        </NavLink>{to === "/player" && <><PlayerTagsLink /><PlayerLabLink /><VideoLabLink /></>}</Fragment>
      ))}
    </nav>
  );
}

function GlobalSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/");
  };
  return (
    <form role="search" onSubmit={submit} className="relative hidden md:block">
      <label className="sr-only" htmlFor="global-search">
        Search matches
      </label>
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-fg-subtle" aria-hidden />
      <input
        id="global-search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search matches"
        className="h-11 w-64 rounded-full border border-line bg-ink-800/80 pr-4 pl-10 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none"
      />
    </form>
  );
}

export function AppShell() {
  const { pathname } = useLocation();
  useHudlAutoCheck();
  useVeoAutoCheck();
  useVeoSaving();
  useCommentaryKeeper();
  // Player Tags (spec 1720) is a workspace like the Video Lab, not a profile page.
  const screen = pathname.startsWith("/player") && !pathname.startsWith("/player-tags") ? "profile"
    : (pathname.startsWith("/matches/") || pathname.startsWith("/hudl/")) || pathname.startsWith("/clips") ? "analysis"
    : pathname === "/" ? "dashboard" : "settings";
  return (
    <div className={`app-surface min-h-screen ${pathname.startsWith("/player-lab") || pathname.startsWith("/player-tags") ? "player-lab-surface" : ""}`} data-screen={screen}>
      <header className="app-header sticky top-0 z-30">
        <div className="header-inner">
          <Brand />
          <div className="nav-wrap">
            <PillNav />
          </div>
          {HOSTED ? <HostedUpdateBadge /> : <UpdateBadge />}
          <AlertsBell />
          <HostedAdminLink />
          <HostedAccountLink />
          <GlobalSearch />
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
