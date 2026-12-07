import { useMutation, useQueryClient } from '@tanstack/react-query';
import { editionsApi, type Edition } from '@/api/editions.api';
import { competitionsApi, fixturesApi, type Competition } from '@/api/competitions.api';
import { knockoutApi } from '@/api/knockout.api';
import { teamBlocksApi } from '@/api/team-blocks.api';
import { teamsApi, type Team } from '@/api/teams.api';
import { playersApi, type Player, type AgeGroup } from '@/api/players.api';
import { rostersApi, type RosterEntry, type CreateRosterPlayerInput } from '@/api/rosters.api';
import { matchesApi, matchEventsApi, type Match, type AttendanceEntry } from '@/api/matches.api';
import { adsApi, type Ad } from '@/api/ads.api';
import { newsApi, type ArticlePayload } from '@/api/news.api';
import { authApi } from '@/api/auth.api';
import { siteApi, type SiteSettings, type LegalPagePayload } from '@/api/site.api';
import { usersApi, type CreateUserPayload, type ManagedUser, type UpdateUserPayload } from '@/api/users.api';
import { useAuthStore } from '@/store/useAuthStore';

const invalidate = (qc: ReturnType<typeof useQueryClient>, keys: string[][]) => {
  return Promise.all([...keys, ['history']].map((key) => qc.invalidateQueries({ queryKey: key })));
};

export const useLoginMutation = () => {
  const setSession = useAuthStore((s) => s.setSession);
  return useMutation({
    mutationFn: ({ username, password }: { username: string; password: string }) =>
      authApi.login(username, password),
    onSuccess: (data) => setSession(data.user, data.accessToken),
  });
};

/** El propio usuario carga o cambia su correo de contacto. */
export const useUpdateMe = () => {
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: (data: { email: string | null }) => authApi.updateMe(data),
    onSuccess: (user) => setUser(user),
  });
};

/** El propio usuario cambia su contraseña, sabiendo la anterior. */
export const useChangeMyPassword = () =>
  useMutation({
    mutationFn: (data: { currentPassword: string; newPassword: string }) =>
      authApi.changePassword(data),
  });

/* Cuentas del sistema. Tocan `teams` porque el delegado cuelga de un equipo. */
export const useCreateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateUserPayload) => usersApi.create(data),
    onSuccess: () => invalidate(qc, [['users'], ['teams']]),
  });
};
export const useUpdateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateUserPayload }) => usersApi.update(id, data),
    onSuccess: () => invalidate(qc, [['users'], ['teams']]),
  });
};
export const useSetUserPassword = () =>
  useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      usersApi.setPassword(id, password),
  });
export const useSetUserStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: ManagedUser['status'] }) =>
      usersApi.setStatus(id, status),
    onSuccess: () => invalidate(qc, [['users'], ['teams']]),
  });
};
export const useDeleteUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => usersApi.remove(id),
    onSuccess: () => invalidate(qc, [['users'], ['teams']]),
  });
};

export const useCreateEdition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: editionsApi.create,
    onSuccess: () => invalidate(qc, [['editions'], ['public', 'editions']]),
  });
};
export const useUpdateEdition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Edition> }) => editionsApi.update(id, data),
    onSuccess: () => invalidate(qc, [['editions'], ['public', 'editions']]),
  });
};
export const useSetEditionStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: Edition['status'] }) => editionsApi.setStatus(id, status),
    onSuccess: () => invalidate(qc, [['editions'], ['public', 'editions']]),
  });
};
export const useCreateCompetition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: competitionsApi.create,
    onSuccess: () => invalidate(qc, [['competitions'], ['public', 'competitions']]),
  });
};
export const useUpdateCompetition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Competition> }) => competitionsApi.update(id, data),
    onSuccess: () => invalidate(qc, [['competitions'], ['public', 'competitions']]),
  });
};
export const useSetCompetitionStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: Competition['status'] }) => competitionsApi.setStatus(id, status),
    onSuccess: () => invalidate(qc, [['competitions'], ['public', 'competitions']]),
  });
};

export const useCreateTeam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teamsApi.create,
    onSuccess: () => invalidate(qc, [['teams'], ['public', 'teams']]),
  });
};
export const useUpdateTeam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Team> }) => teamsApi.update(id, data),
    onSuccess: (_d, vars) => invalidate(qc, [['teams'], ['teams', vars.id], ['public', 'teams']]),
  });
};
export const useSetTeamStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) => teamsApi.setStatus(id, status),
    onSuccess: () => invalidate(qc, [['teams'], ['public', 'teams']]),
  });
};
export const useRegisterTeam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, competitionId }: { id: string; competitionId: string }) => teamsApi.register(id, competitionId),
    onSuccess: () => invalidate(qc, [['teams'], ['competitions'], ['public', 'teams'], ['public', 'competitions'], ['public', 'registrations']]),
  });
};

export const useCreatePlayer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: playersApi.create,
    onSuccess: () => invalidate(qc, [['players'], ['public', 'players']]),
  });
};
export const useUpdatePlayer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Player> }) => playersApi.update(id, data),
    onSuccess: () => invalidate(qc, [['players'], ['public', 'players']]),
  });
};
export const useSetPlayerStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'ACTIVE' | 'INACTIVE' }) => playersApi.setStatus(id, status),
    onSuccess: () => invalidate(qc, [['players'], ['public', 'players']]),
  });
};
/** Libera al jugador en un apartado. Cierra sus plantillas vigentes en ese club, por eso invalida también las plantillas. */
export const useReleasePlayer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ageGroup }: { id: string; ageGroup: AgeGroup }) => playersApi.release(id, ageGroup),
    onSuccess: () => invalidate(qc, [['players'], ['public', 'players'], ['roster'], ['roster-candidates'], ['teams'], ['competitions'], ['history']]),
  });
};
export const useSetPlayerDegree = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { universityDegreeVerified: boolean; degreeDocUrl?: string } }) =>
      playersApi.setDegree(id, data),
    onSuccess: () => invalidate(qc, [['players'], ['public', 'players']]),
  });
};

export const useAddRoster = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ registrationId, data }: { registrationId: string; data: { playerId: string; jerseyNumber?: number } }) =>
      rostersApi.add(registrationId, data),
    onSuccess: (_d, vars) => invalidate(qc, [['roster', vars.registrationId], ['roster-candidates', vars.registrationId], ['public', 'roster', vars.registrationId], ['players'], ['competitions'], ['teams'], ['match-attendance']]),
  });
};
/** Copia la plantilla del torneo anterior a esta inscripción. */
export const useImportPreviousRoster = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (registrationId: string) => rostersApi.importPrevious(registrationId),
    onSuccess: (_d, registrationId) =>
      invalidate(qc, [['roster', registrationId], ['roster'], ['roster-candidates'], ['public', 'roster', registrationId], ['players'], ['competitions'], ['teams']]),
  });
};
export const useUpdateRoster = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { jerseyNumber?: number; status?: 'ACTIVE' | 'INACTIVE' } }) =>
      rostersApi.update(id, data),
    onSuccess: () => invalidate(qc, [['roster'], ['roster-candidates'], ['public', 'roster'], ['players'], ['competitions'], ['teams'], ['match-attendance']]),
  });
};
export const useSetEligibility = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, approved }: { id: string; approved: boolean }) => rostersApi.setEligibility(id, approved),
    onSuccess: () => invalidate(qc, [['roster']]),
  });
};
export const useRemoveRoster = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: rostersApi.remove,
    onSuccess: () => invalidate(qc, [['roster'], ['roster-candidates'], ['public', 'roster'], ['players'], ['competitions'], ['teams'], ['match-attendance']]),
  });
};

export const useCreateMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: matchesApi.create,
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches'], ['dashboard'], ['match-attendance']]),
  });
};
export const useUpdateMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Match> }) => matchesApi.update(id, data),
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches'], ['dashboard'], ['match-attendance']]),
  });
};
export const useStartMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: matchesApi.start,
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches'], ['dashboard'], ['match-attendance']]),
  });
};
export const useFinishMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: matchesApi.finish,
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches'], ['dashboard'], ['standings'], ['public', 'standings'], ['stats']]),
  });
};
export const useDeleteMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: matchesApi.remove,
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches'], ['dashboard'], ['match-attendance']]),
  });
};
/** Asigna día y hora a un partido que salió del sorteo sin fecha. */
export const useScheduleMatch = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { scheduledAt: string | null; venue?: string | null };
    }) => matchesApi.schedule(id, data),
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches'], ['dashboard'], ['match-attendance']]),
  });
};
export const useSetMatchMvp = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: { playerId: string; photoUrl?: string | null; note?: string | null };
    }) => matchesApi.setMvp(id, data),
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches']]),
  });
};
export const useClearMatchMvp = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: matchesApi.clearMvp,
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches']]),
  });
};

// Sorteo de calendario
const FIXTURE_KEYS = [['matches'], ['public', 'matches'], ['standings'], ['public', 'standings'], ['competitions'], ['dashboard']];

export const useDrawLeagueFixture = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fixturesApi.drawLeague,
    onSuccess: () => invalidate(qc, FIXTURE_KEYS),
  });
};
export const useDrawGroupStage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fixturesApi.drawGroups,
    onSuccess: () => invalidate(qc, [...FIXTURE_KEYS, ['public', 'groups']]),
  });
};
export const useClearFixture = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ competitionId, stage }: { competitionId: string; stage: 'LEAGUE' | 'GROUP' }) =>
      fixturesApi.clear(competitionId, stage),
    onSuccess: () => invalidate(qc, FIXTURE_KEYS),
  });
};

// Cuadro de eliminatoria
const BRACKET_KEYS = [['bracket'], ['matches'], ['public', 'matches']];

export const useGenerateBracket = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: knockoutApi.generate,
    onSuccess: () => invalidate(qc, BRACKET_KEYS),
  });
};
export const useSeedBracket = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: knockoutApi.seedFromGroups,
    onSuccess: () => invalidate(qc, BRACKET_KEYS),
  });
};
export const useCreateTieMatches = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: knockoutApi.createMatches,
    onSuccess: () => invalidate(qc, BRACKET_KEYS),
  });
};
export const useResolveTie = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: knockoutApi.resolve,
    onSuccess: () => invalidate(qc, BRACKET_KEYS),
  });
};
export const useSetTieWinner = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ tieId, winnerRegistrationId }: { tieId: string; winnerRegistrationId: string }) =>
      knockoutApi.setWinner(tieId, winnerRegistrationId),
    onSuccess: () => invalidate(qc, BRACKET_KEYS),
  });
};

// Bloqueo de equipos
export const useBlockTeam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teamBlocksApi.create,
    onSuccess: () => invalidate(qc, [['team-blocks'], ['teams'], ['public', 'teams']]),
  });
};
export const useLiftTeamBlock = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, liftReason }: { id: string; liftReason?: string }) =>
      teamBlocksApi.lift(id, liftReason),
    onSuccess: () => invalidate(qc, [['team-blocks'], ['teams'], ['public', 'teams']]),
  });
};

/**
 * Borrado definitivo. El backend lo rechaza con 409 si la entidad tiene
 * historial, así que la UI muestra ese mensaje en vez de romper.
 */
export const useDeleteTeam = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: teamsApi.remove,
    onSuccess: () => invalidate(qc, [['teams'], ['public', 'teams'], ['dashboard']]),
  });
};
export const useDeletePlayer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: playersApi.remove,
    onSuccess: () => invalidate(qc, [['players'], ['public', 'players'], ['dashboard']]),
  });
};
export const useDeleteCompetition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: competitionsApi.remove,
    onSuccess: () =>
      invalidate(qc, [['competitions'], ['public', 'competitions'], ['dashboard']]),
  });
};
export const useDeleteEdition = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: editionsApi.remove,
    onSuccess: () => invalidate(qc, [['editions'], ['public', 'editions'], ['dashboard']]),
  });
};

/** Ascenso / descenso / no participa: decisión del admin sobre la inscripción. */
export const useSetRegistrationOutcome = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      registrationId,
      outcome,
      outcomeNote,
    }: {
      registrationId: string;
      outcome: 'NONE' | 'PROMOTED' | 'RELEGATED' | 'WITHDRAWN';
      outcomeNote?: string;
    }) => competitionsApi.setRegistrationOutcome(registrationId, outcome, outcomeNote),
    onSuccess: () =>
      invalidate(qc, [['competitions'], ['standings'], ['public', 'standings'], ['teams']]),
  });
};
export const useRemoveRegistration = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (registrationId: string) => competitionsApi.removeRegistration(registrationId),
    onSuccess: () =>
      invalidate(qc, [
        ['competitions'],
        ['standings'],
        ['public', 'standings'],
        ['teams'],
        ['matches'],
      ]),
  });
};
export const useReassignRegistration = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ registrationId, competitionId }: { registrationId: string; competitionId: string }) =>
      competitionsApi.reassignRegistration(registrationId, competitionId),
    onSuccess: () =>
      invalidate(qc, [
        ['competitions'],
        ['public', 'competitions'],
        ['public', 'registrations'],
        ['standings'],
        ['public', 'standings'],
        ['teams'],
        ['public', 'teams'],
        ['matches'],
        ['public', 'matches'],
        ['bracket'],
        ['roster'],
        ['players'],
        ['dashboard'],
      ]),
  });
};
export const useCreateMatchEvent = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      matchId,
      data,
    }: {
      matchId: string;
      data: { type: 'GOAL' | 'YELLOW' | 'RED' | 'SUB' | 'OTHER'; minute: number; teamRegistrationId: string; playerId?: string };
    }) => matchEventsApi.create(matchId, data),
    onSuccess: () => invalidate(qc, [['matches'], ['public', 'matches'], ['standings'], ['stats']]),
  });
};

export const useCreateAd = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adsApi.create,
    onSuccess: () => invalidate(qc, [['ads'], ['public', 'ads']]),
  });
};
export const useUpdateAd = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Ad> }) => adsApi.update(id, data),
    onSuccess: () => invalidate(qc, [['ads'], ['public', 'ads']]),
  });
};
export const useDeleteAd = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: adsApi.remove,
    onSuccess: () => invalidate(qc, [['ads'], ['public', 'ads']]),
  });
};

/*
  Noticias y fichas técnicas. Tocan la caché pública además de la del panel: el
  redactor suele tener el sitio abierto al lado para ver cómo quedó.
*/
const NEWS_KEYS = [['news'], ['public', 'news']];

export const useCreateArticle = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: ArticlePayload) => newsApi.create(data),
    onSuccess: () => invalidate(qc, NEWS_KEYS),
  });
};
export const useUpdateArticle = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ArticlePayload }) => newsApi.update(id, data),
    onSuccess: () => invalidate(qc, NEWS_KEYS),
  });
};
/** Vuelve a calcular la ficha con los números de hoy. */
export const useRegenerateArticleSheet = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => newsApi.regenerate(id),
    onSuccess: () => invalidate(qc, NEWS_KEYS),
  });
};
export const useDeleteArticle = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: newsApi.remove,
    onSuccess: () => invalidate(qc, NEWS_KEYS),
  });
};


export const useSetMatchAttendance = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, entries }: { id: string; entries: AttendanceEntry[] }) => matchesApi.setAttendance(id, entries),
    onSuccess: (sheet, { id }) => {
      qc.setQueryData(['match-attendance', id], sheet);
    },
  });
};


export const useCreateRosterPlayer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ registrationId, data }: { registrationId: string; data: CreateRosterPlayerInput }) => rostersApi.createPlayer(registrationId, data),
    onSuccess: (_entry, { registrationId }) => invalidate(qc, [['roster', registrationId], ['roster-candidates'], ['public', 'roster', registrationId], ['competitions'], ['teams'], ['players'], ['match-attendance']]),
  });
};

/*
  Configuración del sitio y páginas legales. Además de la caché del panel se
  refresca la pública: el pie y los textos legales dependen de estos datos.
*/
const SITE_KEYS = [['site-settings'], ['legal-pages'], ['public', 'site'], ['public', 'legal']];

export const useUpdateSiteSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<SiteSettings>) => siteApi.updateSettings(data),
    onSuccess: () => invalidate(qc, SITE_KEYS),
  });
};
export const useCreateLegalPage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: LegalPagePayload) => siteApi.createLegal(data),
    onSuccess: () => invalidate(qc, SITE_KEYS),
  });
};
export const useUpdateLegalPage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: LegalPagePayload }) => siteApi.updateLegal(id, data),
    onSuccess: () => invalidate(qc, SITE_KEYS),
  });
};
export const useDeleteLegalPage = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => siteApi.removeLegal(id),
    onSuccess: () => invalidate(qc, SITE_KEYS),
  });
};
