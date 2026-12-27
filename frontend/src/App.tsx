import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { PlayerLabNextRoute, PlayerLabRoute } from "./components/PlayerLabAccess";
import { LabelFramesRoute, VideoLabRoute } from "./components/VideoLabAccess";
import { PlayerTagsRoute } from "./components/playerTags/PlayerTagsAccess";
import { AppShell } from "./components/AppShell";
import { EmptyState } from "./components/ui/EmptyState";
import { ClipExplorerPage } from "./pages/ClipExplorerPage";
import { DownloadedPage } from "./pages/DownloadedPage";
import { ReelStudioPage } from "./pages/ReelStudioPage";
import { PlayerReelPage } from "./pages/PlayerReelPage";
import { BackupSettings } from "./components/settings/BackupSettings";
import { AdvancedSettings } from "./components/settings/AdvancedSettings";
import { PlaybackSettings } from "./components/settings/PlaybackSettings";
import { StorageSettings } from "./components/settings/StorageSettings";
import { ThemeSettings } from "./components/settings/ThemeSettings";
import { UpdateSettings } from "./components/settings/UpdateSettings";
import { HostedUpdateSettings } from "./components/settings/HostedUpdateSettings";
import { ConnectionsPage } from "./pages/ConnectionsPage";
import { SettingsLayout } from "./pages/SettingsPage";
import { ImportPage } from "./pages/ImportPage";
import { LibraryPage } from "./pages/LibraryPage";
import { MatchDetailPage } from "./pages/MatchDetailPage";
import { PlayerHubPage } from "./pages/PlayerHubPage";
import { ReelBuilderPage } from "./pages/ReelBuilderPage";
import { ReelsPage } from "./pages/ReelsPage";
import { PlayerPage } from "./pages/PlayerPage";
import { HudlMatchPage } from "./pages/HudlMatchPage";
import { HudlPlayerPage } from "./pages/HudlPlayerPage";
import { VeoMatchFullPage } from "./pages/VeoMatchFullPage";
// App spec 1280: a whole match the app analysed (it carries the Video Lab's workspace, so it loads on demand).
const AnalysedMatchPage = lazy(() => import("./pages/AnalysedMatchPage"));
import { OpponentsPage } from "./pages/OpponentsPage";
import { TournamentReportPage } from "./pages/TournamentReportPage";
import { ReportPage } from "./pages/ReportPage";
import { Compass } from "lucide-react";
import { HOSTED } from "./api/helperBase";
import { HostedNeedsConnection } from "./components/HostedConnectionsNote";
import { useHostedPermissions } from "./api/hostedPermissions";

function DownloadedRoute() {
  const perms = useHostedPermissions();
  if (HOSTED && !perms.data?.hudl && !perms.data?.veo) return <HostedNeedsConnection />;
  return <DownloadedPage />;
}

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<LibraryPage />} />
        <Route path="hudl/:id" element={<HudlMatchPage />} />
        <Route path="veo/:id" element={<VeoMatchFullPage />} />
        <Route path="analysed/:id" element={<Suspense fallback={<div className="panel p-6 text-sm text-fg-muted">Loading the analysed match…</div>}><AnalysedMatchPage /></Suspense>} />
        <Route path="player/hudl/:name" element={<HudlPlayerPage />} />
        <Route path="opponents" element={<OpponentsPage />} />
        <Route path="report/match/:id" element={<ReportPage kind="match" />} />
        <Route path="report/tournament/:id" element={<TournamentReportPage />} />
        <Route path="report/season" element={<ReportPage kind="season" />} />
        <Route path="matches/:id" element={<MatchDetailPage />} />
        <Route path="clips" element={<ClipExplorerPage />} />
        <Route path="downloaded" element={<DownloadedRoute />} />
        <Route path="clips/reel/new" element={<ReelStudioPage />} />
        <Route path="clips/reel/player" element={<PlayerReelPage />} />
        <Route path="clips/reels" element={<ReelsPage />} />
        <Route path="clips/reels/:id" element={<ReelBuilderPage />} />
        <Route path="player" element={<PlayerPage />} />
        <Route path="player-tags" element={<PlayerTagsRoute />} />
        <Route path="player-lab" element={<PlayerLabRoute />} />
        <Route path="player-lab/next" element={<PlayerLabNextRoute />} />
        <Route path="video-lab" element={<VideoLabRoute />} />
        <Route path="video-lab/labels" element={<LabelFramesRoute />} />
        <Route path="player/lab" element={<Navigate to="/player-lab" replace />} />
        <Route path="player/choose" element={<PlayerPage choose />} />
        <Route path="player/:id" element={<PlayerHubPage />} />
        <Route path="import" element={<ImportPage />} />
        <Route path="settings" element={<SettingsLayout />}>
          <Route index element={<PlaybackSettings />} />
          <Route path="advanced" element={<AdvancedSettings />} />
          <Route path="storage" element={<StorageSettings />} />
          <Route path="backups" element={<BackupSettings />} />
          <Route path="connections" element={<ConnectionsPage embedded />} />
          <Route path="themes" element={<ThemeSettings />} />
          <Route path="update" element={HOSTED ? <HostedUpdateSettings /> : <UpdateSettings />} />
        </Route>
        <Route path="*" element={<EmptyState icon={Compass} title="Page not found" />} />
      </Route>
    </Routes>
  );
}
