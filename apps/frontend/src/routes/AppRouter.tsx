import { Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { ROUTES } from './routes';
import { RoleGuard, PublicOnly } from './RoleGuard';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { TeamLayout } from '@/components/layout/TeamLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';

import { PageLoader } from '@/components/ui/PageLoader';

const Loading = () => <PageLoader minHeight="100vh" />;

// Public
const PublicHome = lazy(() => import('@/pages/public/PublicHome'));
const PublicCompetitions = lazy(() => import('@/pages/public/PublicCompetitions'));
const PublicHistory = lazy(() => import('@/pages/public/PublicHistory'));
const PublicSchedule = lazy(() => import('@/pages/public/PublicSchedule'));
const PublicLive = lazy(() => import('@/pages/public/PublicLive'));
const PublicStats = lazy(() => import('@/pages/public/PublicStats'));
const PublicPlayerSearch = lazy(() => import('@/pages/public/PublicPlayerSearch'));
const PublicTeams = lazy(() => import('@/pages/public/PublicTeams'));
const PublicTeamDetail = lazy(() => import('@/pages/public/PublicTeamDetail'));
const PublicNews = lazy(() => import('@/pages/public/PublicNews'));
const PublicNewsDetail = lazy(() => import('@/pages/public/PublicNewsDetail'));
const PublicLegal = lazy(() => import('@/pages/public/PublicLegal'));

// Auth
const Login = lazy(() => import('@/pages/auth/Login'));

// Admin
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard'));
const AdminEditions = lazy(() => import('@/pages/admin/AdminEditions'));
const AdminEditionDetail = lazy(() => import('@/pages/admin/AdminEditionDetail'));
const AdminCompetitions = lazy(() => import('@/pages/admin/AdminCompetitions'));
const AdminCompetitionDetail = lazy(() => import('@/pages/admin/AdminCompetitionDetail'));
const AdminTeams = lazy(() => import('@/pages/admin/AdminTeams'));
const AdminTeamDetail = lazy(() => import('@/pages/admin/AdminTeamDetail'));
const AdminTeamBlocks = lazy(() => import('@/pages/admin/AdminTeamBlocks'));
const AdminPlayers = lazy(() => import('@/pages/admin/AdminPlayers'));
const AdminPlayerDetail = lazy(() => import('@/pages/admin/AdminPlayerDetail'));
const AdminSchedule = lazy(() => import('@/pages/admin/AdminSchedule'));
const AdminMatchDetail = lazy(() => import('@/pages/admin/AdminMatchDetail'));
const AdminStats = lazy(() => import('@/pages/admin/AdminStats'));
const AdminAudit = lazy(() => import('@/pages/admin/AdminAudit'));
const AdminTrash = lazy(() => import('@/pages/admin/AdminTrash'));
const AdminAds = lazy(() => import('@/pages/admin/AdminAds'));
const AdminMedia = lazy(() => import('@/pages/admin/AdminMedia'));
const AdminNews = lazy(() => import('@/pages/admin/AdminNews'));
const AdminUsers = lazy(() => import('@/pages/admin/AdminUsers'));
const AdminSettings = lazy(() => import('@/pages/admin/AdminSettings'));

// Team
const TeamHome = lazy(() => import('@/pages/team/TeamHome'));
const TeamPlayers = lazy(() => import('@/pages/team/TeamPlayers'));
const TeamSquads = lazy(() => import('@/pages/team/TeamSquads'));
const TeamMatches = lazy(() => import('@/pages/team/TeamMatches'));
const TeamStats = lazy(() => import('@/pages/team/TeamStats'));
const TeamHistory = lazy(() => import('@/pages/team/TeamHistory'));
const TeamHistoryDetail = lazy(() => import('@/pages/team/TeamHistoryDetail'));

export const AppRouter: React.FC = () => (
  <Suspense fallback={<Loading />}>
    <Routes>
      {/* Auth (only logged-out) */}
      <Route element={<PublicOnly />}>
        <Route path={ROUTES.login} element={<Login />} />
      </Route>

{/*
        El panel es el mismo para todo el staff; lo que cambia es qué pantallas
        alcanza cada rol. Cada grupo declara quiénes entran, y el guard manda al
        resto a su propia portada en vez de al login.
      */}
      <Route element={<RoleGuard allow={['ADMIN']} />}>
        <Route element={<AdminLayout />}>
          <Route path={ROUTES.admin.dashboard} element={<AdminDashboard />} />
          <Route path={ROUTES.admin.editions} element={<AdminEditions />} />
          <Route path={ROUTES.admin.editionDetail} element={<AdminEditionDetail />} />
          <Route path={ROUTES.admin.competitions} element={<AdminCompetitions />} />
          <Route path={ROUTES.admin.competitionDetail} element={<AdminCompetitionDetail />} />
          <Route path={ROUTES.admin.teams} element={<AdminTeams />} />
          <Route path={ROUTES.admin.teamDetail} element={<AdminTeamDetail />} />
          <Route path={ROUTES.admin.teamBlocks} element={<AdminTeamBlocks />} />
          <Route path={ROUTES.admin.players} element={<AdminPlayers />} />
          <Route path={ROUTES.admin.playerDetail} element={<AdminPlayerDetail />} />
          <Route path={ROUTES.admin.stats} element={<AdminStats />} />
          <Route path={ROUTES.admin.audit} element={<AdminAudit />} />
          <Route path={ROUTES.admin.trash} element={<AdminTrash />} />
          <Route path={ROUTES.admin.users} element={<AdminUsers />} />
          <Route path={ROUTES.admin.settings} element={<AdminSettings />} />
        </Route>
      </Route>

      {/* Community manager: publicidad e imágenes del sitio. */}
      <Route element={<RoleGuard allow={['ADMIN', 'COMMUNITY_MANAGER']} />}>
        <Route element={<AdminLayout />}>
          <Route path={ROUTES.admin.ads} element={<AdminAds />} />
          <Route path={ROUTES.admin.media} element={<AdminMedia />} />
          <Route path={ROUTES.admin.news} element={<AdminNews />} />
        </Route>
      </Route>

      {/* Anotador: resultados de los partidos. */}
      <Route element={<RoleGuard allow={['ADMIN', 'SCOREKEEPER']} />}>
        <Route element={<AdminLayout />}>
          <Route path={ROUTES.admin.schedule} element={<AdminSchedule />} />
          <Route path={ROUTES.admin.matchDetail} element={<AdminMatchDetail />} />
        </Route>
      </Route>

      {/* Team leader */}
      <Route element={<RoleGuard allow={['TEAM_LEADER']} />}>
        <Route element={<TeamLayout />}>
          <Route path={ROUTES.team.home} element={<TeamHome />} />
          <Route path={ROUTES.team.players} element={<TeamPlayers />} />
          <Route path={ROUTES.team.squads} element={<TeamSquads />} />
          <Route path={ROUTES.team.matches} element={<TeamMatches />} />
          <Route path={ROUTES.team.stats} element={<TeamStats />} />
          <Route path={ROUTES.team.history} element={<TeamHistory />} />
          <Route path={ROUTES.team.historyDetail} element={<TeamHistoryDetail />} />
        </Route>
      </Route>

      {/* Public */}
      <Route element={<PublicLayout />}>
        <Route path={ROUTES.public.home} element={<PublicHome />} />
        <Route path={ROUTES.public.competitions} element={<PublicCompetitions />} />
        <Route path={ROUTES.public.history} element={<PublicHistory />} />
        <Route path={ROUTES.public.schedule} element={<PublicSchedule />} />
        <Route path={ROUTES.public.live} element={<PublicLive />} />
        <Route path={ROUTES.public.stats} element={<PublicStats />} />
        <Route path={ROUTES.public.teams} element={<PublicTeams />} />
        <Route path={ROUTES.public.teamDetail} element={<PublicTeamDetail />} />
        <Route path={ROUTES.public.playerSearch} element={<PublicPlayerSearch />} />
        <Route path={ROUTES.public.news} element={<PublicNews />} />
        <Route path={ROUTES.public.newsDetail} element={<PublicNewsDetail />} />
        <Route path={ROUTES.public.legal} element={<PublicLegal />} />
      </Route>

      <Route path="*" element={<Navigate to={ROUTES.public.home} replace />} />
    </Routes>
  </Suspense>
);
