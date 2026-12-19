import {
  Box,
  Button,
  Chip,
  Divider,
  Grid2 as Grid,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePublicMatchQuery, usePublicRegistrationSummaryQuery } from '@/hooks/queries';
import { useAuthStore } from '@/store/useAuthStore';
import { AppModal } from '@/components/ui/AppModal';
import { Crest } from '@/components/ui/Crest';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/LoadingState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { MatchCard } from './MatchCard';
import { LiveScoreboard } from './LiveScoreboard';
import { MvpCard } from './MvpCard';
import { CompetitionRoster } from './CompetitionRoster';
import { RosterEditor } from './RosterEditor';
import { CompetitionTags } from './CompetitionTags';
import { getCompetitionShortLabel } from '@/utils/competitionMeta';
import { UNSCHEDULED_LABEL } from '@/utils/formatDate';
import { ROUTES } from '@/routes/routes';
import type { Match } from '@/api/matches.api';

export interface TeamInspectionTarget {
  anchorEl: HTMLElement;
  teamId: string;
  registrationId: string;
  teamName: string;
  logoUrl?: string | null;
  competitionId?: string;
  competitionName?: string;
}

export type TeamCompetitionTab = 'stats' | 'schedule' | 'roster';

type ScheduleFilter = 'SCHEDULED' | 'FINISHED' | 'ALL';

const SCHEDULED_STATUSES = new Set<Match['status']>(['LIVE', 'SCHEDULED', 'POSTPONED']);

export const isScheduledOrLive = (m: Match) => SCHEDULED_STATUSES.has(m.status);

/**
 * Ordena partidos próximos/en vivo: primero los que están EN VIVO, luego los
 * que tienen fecha confirmada (más cercano primero) y al final los pendientes
 * de programar.
 */
export const sortScheduledMatches = (matches: Match[]): Match[] =>
  [...matches].sort((a, b) => {
    const aLive = a.status === 'LIVE' ? 0 : 1;
    const bLive = b.status === 'LIVE' ? 0 : 1;
    if (aLive !== bLive) return aLive - bLive;
    const aHas = a.scheduledAt ? 0 : 1;
    const bHas = b.scheduledAt ? 0 : 1;
    if (aHas !== bHas) return aHas - bHas;
    if (!a.scheduledAt || !b.scheduledAt) return a.matchday - b.matchday;
    return new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime();
  });

/** Ordena partidos finalizados: más recientes primero. */
export const sortFinishedMatches = (matches: Match[]): Match[] =>
  [...matches].sort((a, b) => {
    if (!a.scheduledAt && !b.scheduledAt) return b.matchday - a.matchday;
    if (!a.scheduledAt) return 1;
    if (!b.scheduledAt) return -1;
    return new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime();
  });

interface Props {
  open: boolean;
  registrationId: string;
  initialTab?: TeamCompetitionTab;
  mode: 'public' | 'admin';
  onClose: () => void;
  onOpenTeamProfile?: (teamId: string) => void;
}

const MetricTile: React.FC<{ label: string; value: string | number; color?: string }> = ({
  label,
  value,
  color,
}) => (
  <Box
    sx={{
      p: 1.5,
      borderRadius: 2,
      border: '1px solid',
      borderColor: 'divider',
      bgcolor: 'background.default',
      textAlign: 'center',
      minWidth: 0,
    }}
  >
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontWeight: 600 }}>
      {label}
    </Typography>
    <Typography
      sx={{
        mt: 0.25,
        fontFamily: '"Plus Jakarta Sans", sans-serif',
        fontWeight: 800,
        fontSize: { xs: 18, sm: 20 },
        lineHeight: 1.2,
        fontVariantNumeric: 'tabular-nums',
        color: color ?? 'text.primary',
      }}
    >
      {value}
    </Typography>
  </Box>
);

export const TeamCompetitionModal: React.FC<Props> = ({
  open,
  registrationId,
  initialTab = 'stats',
  mode,
  onClose,
  onOpenTeamProfile,
}) => {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.user?.role);
  const canEditRoster = mode === 'admin' && role === 'ADMIN';

  const [tab, setTab] = useState<TeamCompetitionTab>(initialTab);
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('SCHEDULED');
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setScheduleFilter('SCHEDULED');
      setSelectedMatch(null);
    }
  }, [open, initialTab, registrationId]);

  const query = usePublicRegistrationSummaryQuery(open ? registrationId : undefined);
  const data = query.data;

  const matchDetailQuery = usePublicMatchQuery(selectedMatch?.id);
  const detailedMatch: Match | null = matchDetailQuery.data ?? selectedMatch;

  const scheduledMatches = useMemo(
    () => sortScheduledMatches((data?.matches ?? []).filter(isScheduledOrLive)),
    [data?.matches],
  );
  const finishedMatches = useMemo(
    () => sortFinishedMatches((data?.matches ?? []).filter((m) => m.status === 'FINISHED')),
    [data?.matches],
  );
  const visibleMatches = useMemo(() => {
    if (scheduleFilter === 'SCHEDULED') return scheduledMatches;
    if (scheduleFilter === 'FINISHED') return finishedMatches;
    return [...scheduledMatches, ...finishedMatches];
  }, [scheduleFilter, scheduledMatches, finishedMatches]);

  const confirmedMatches = useMemo(
    () => visibleMatches.filter((m) => m.scheduledAt || m.status === 'FINISHED'),
    [visibleMatches],
  );
  const pendingMatches = useMemo(
    () => visibleMatches.filter((m) => !m.scheduledAt && m.status !== 'FINISHED'),
    [visibleMatches],
  );

  const handleMatchClick = (m: Match) => {
    if (mode === 'admin') {
      onClose();
      navigate(ROUTES.admin.matchDetail.replace(':id', m.id));
      return;
    }
    setSelectedMatch(m);
  };

  const title = data?.team.name ?? 'Equipo';
  const subtitle = data
    ? [
        data.competition ? getCompetitionShortLabel(data.competition) : null,
        data.competition.edition?.name,
        data.registration.group?.name,
      ]
        .filter(Boolean)
        .join(' · ')
    : undefined;

  return (
    <>
      <AppModal open={open} onClose={onClose} title={title} subtitle={subtitle} maxWidth={780}>
        {query.isPending ? (
          <LoadingState rows={4} />
        ) : query.isError || !data ? (
          <ErrorState
            title="No pudimos cargar los datos del equipo"
            onRetry={() => void query.refetch()}
            retrying={query.isFetching}
          />
        ) : (
          <Stack spacing={2.5}>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1.5}
              alignItems={{ xs: 'flex-start', sm: 'center' }}
              justifyContent="space-between"
            >
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                <Crest
                  src={data.team.logoUrl ?? undefined}
                  alt={data.team.name}
                  variant="rounded"
                  sx={{
                    width: 48,
                    height: 48,
                    flexShrink: 0,
                    bgcolor: data.team.logoUrl ? 'transparent' : 'primary.soft',
                    color: 'primary.main',
                    fontWeight: 800,
                    '& img': { objectFit: 'contain' },
                  }}
                >
                  {data.team.name.charAt(0).toUpperCase()}
                </Crest>
                <Box sx={{ minWidth: 0 }}>
                  <CompetitionTags competition={data.competition} />
                  <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.75 }} flexWrap="wrap" useFlexGap>
                    <StatusBadge status={data.competition.status} />
                    {data.registration.outcome !== 'NONE' && (
                      <StatusBadge status={data.registration.outcome} />
                    )}
                    {data.registration.group && (
                      <Chip size="small" variant="outlined" label={data.registration.group.name} />
                    )}
                  </Stack>
                </Box>
              </Stack>

              {onOpenTeamProfile && (
                <Button
                  size="small"
                  variant="outlined"
                  endIcon={<OpenInNewRounded fontSize="small" />}
                  onClick={() => {
                    onClose();
                    onOpenTeamProfile(data.team.id);
                  }}
                  sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                >
                  Ver equipo y sus torneos
                </Button>
              )}
            </Stack>

            <Tabs
              value={tab}
              onChange={(_, v: TeamCompetitionTab) => setTab(v)}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              sx={{ borderBottom: 1, borderColor: 'divider', minHeight: 42 }}
            >
              <Tab value="stats" label="Estadísticas" sx={{ textTransform: 'none', minHeight: 42 }} />
              <Tab
                value="schedule"
                sx={{ textTransform: 'none', minHeight: 42 }}
                label={
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <span>Programación</span>
                    {scheduledMatches.length > 0 && (
                      <Chip
                        size="small"
                        label={scheduledMatches.length}
                        color="primary"
                        sx={{ height: 18, fontSize: 11, fontWeight: 700 }}
                      />
                    )}
                  </Stack>
                }
              />
              <Tab
                value="roster"
                label={canEditRoster ? 'Editar plantilla' : 'Plantilla'}
                sx={{ textTransform: 'none', minHeight: 42 }}
              />
            </Tabs>

            {tab === 'stats' && (
              <Stack spacing={2.5}>
                <Grid container spacing={1.25}>
                  <Grid size={{ xs: 4, sm: 2.4 }}>
                    <MetricTile
                      label="Posición"
                      value={data.standing ? `#${data.standing.position}/${data.standing.tableSize}` : '—'}
                      color="primary.main"
                    />
                  </Grid>
                  <Grid size={{ xs: 4, sm: 2.4 }}>
                    <MetricTile label="Puntos" value={data.standing?.pts ?? data.totals.points} />
                  </Grid>
                  <Grid size={{ xs: 4, sm: 2.4 }}>
                    <MetricTile label="PJ" value={data.totals.matchesPlayed} />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 2.4 }}>
                    <MetricTile
                      label="G / E / P"
                      value={`${data.totals.wins} / ${data.totals.draws} / ${data.totals.losses}`}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 2.4 }}>
                    <MetricTile
                      label="Rend."
                      value={
                        data.totals.matchesPlayed > 0
                          ? `${Math.round(data.totals.winRate * 100)}%`
                          : '—'
                      }
                    />
                  </Grid>
                  <Grid size={{ xs: 4, sm: 2.4 }}>
                    <MetricTile label="GF" value={data.totals.goalsFor} />
                  </Grid>
                  <Grid size={{ xs: 4, sm: 2.4 }}>
                    <MetricTile label="GC" value={data.totals.goalsAgainst} />
                  </Grid>
                  <Grid size={{ xs: 4, sm: 2.4 }}>
                    <MetricTile
                      label="DG"
                      value={data.totals.goalDiff > 0 ? `+${data.totals.goalDiff}` : data.totals.goalDiff}
                      color={
                        data.totals.goalDiff > 0
                          ? 'success.main'
                          : data.totals.goalDiff < 0
                            ? 'error.main'
                            : 'text.secondary'
                      }
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 2.4 }}>
                    <MetricTile label="Amarillas" value={data.totals.yellowCards} color="warning.main" />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 2.4 }}>
                    <MetricTile label="Rojas" value={data.totals.redCards} color="error.main" />
                  </Grid>
                </Grid>

                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                    Rendimiento de jugadores
                  </Typography>
                  {data.players.length === 0 ? (
                    <EmptyState
                      compact
                      variant="bench"
                      title="Todavía no hay jugadores inscritos"
                      description="Cuando el equipo tenga jugadores activos en esta competición aparecerán aquí."
                    />
                  ) : (
                    <Box sx={{ overflowX: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                      <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                        <Box component="thead" sx={{ bgcolor: 'background.default' }}>
                          <Box component="tr">
                            {['Jugador', 'PJ', 'Goles', 'TA', 'TR'].map((h, i) => (
                              <Box
                                component="th"
                                key={h}
                                scope="col"
                                sx={{
                                  px: 1.5,
                                  py: 1,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  color: 'text.secondary',
                                  textAlign: i === 0 ? 'left' : 'right',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {h}
                              </Box>
                            ))}
                          </Box>
                        </Box>
                        <Box component="tbody">
                          {data.players.map((entry) => (
                            <Box
                              component="tr"
                              key={entry.id}
                              sx={{ borderTop: '1px solid', borderColor: 'divider' }}
                            >
                              <Box component="td" sx={{ px: 1.5, py: 1 }}>
                                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
                                  <Crest
                                    src={entry.player.photoUrl ?? undefined}
                                    alt={`${entry.player.firstName} ${entry.player.lastName}`}
                                    sx={{
                                      width: 32,
                                      height: 32,
                                      fontSize: 12,
                                      flexShrink: 0,
                                      bgcolor: 'primary.soft',
                                      color: 'primary.main',
                                    }}
                                  >
                                    {entry.player.firstName.charAt(0)}
                                    {entry.player.lastName.charAt(0)}
                                  </Crest>
                                  <Box sx={{ minWidth: 0 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                                      {entry.player.firstName} {entry.player.lastName}
                                    </Typography>
                                    {entry.jerseyNumber != null && (
                                      <Typography variant="caption" color="text.secondary">
                                        #{entry.jerseyNumber}
                                      </Typography>
                                    )}
                                  </Box>
                                </Stack>
                              </Box>
                              <Box component="td" sx={{ px: 1.5, py: 1, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                {entry.stats?.matchesPlayed ?? 0}
                              </Box>
                              <Box component="td" sx={{ px: 1.5, py: 1, textAlign: 'right', fontWeight: 700, fontVariantNumeric: 'tabular-nums', color: (entry.stats?.goals ?? 0) > 0 ? 'primary.main' : 'text.primary' }}>
                                {entry.stats?.goals ?? 0}
                              </Box>
                              <Box component="td" sx={{ px: 1.5, py: 1, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                {entry.stats?.yellowCards ?? 0}
                              </Box>
                              <Box component="td" sx={{ px: 1.5, py: 1, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                                {entry.stats?.redCards ?? 0}
                              </Box>
                            </Box>
                          ))}
                        </Box>
                      </Box>
                    </Box>
                  )}
                </Box>
              </Stack>
            )}

            {tab === 'schedule' && (
              <Stack spacing={2}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {(
                    [
                      { value: 'SCHEDULED', label: `Programados (${scheduledMatches.length})` },
                      { value: 'FINISHED', label: `Finalizados (${finishedMatches.length})` },
                      { value: 'ALL', label: `Todos (${scheduledMatches.length + finishedMatches.length})` },
                    ] as const
                  ).map((opt) => (
                    <Chip
                      key={opt.value}
                      label={opt.label}
                      clickable
                      color={scheduleFilter === opt.value ? 'primary' : 'default'}
                      variant={scheduleFilter === opt.value ? 'filled' : 'outlined'}
                      onClick={() => setScheduleFilter(opt.value)}
                    />
                  ))}
                </Stack>

                {visibleMatches.length === 0 ? (
                  <EmptyState
                    compact
                    variant="court"
                    title={
                      scheduleFilter === 'SCHEDULED'
                        ? 'Sin partidos programados en esta competición'
                        : scheduleFilter === 'FINISHED'
                          ? 'Todavía no hay partidos finalizados'
                          : 'Sin partidos registrados'
                    }
                    description="Cuando la liga cargue o cierre encuentros aparecerán aquí."
                  />
                ) : (
                  <Stack spacing={2}>
                    {confirmedMatches.length > 0 && (
                      <Stack spacing={1.25}>
                        {confirmedMatches.map((m) => (
                          <MatchCard
                            key={m.id}
                            match={m}
                            compact
                            showStage
                            onClick={() => handleMatchClick(m)}
                          />
                        ))}
                      </Stack>
                    )}

                    {pendingMatches.length > 0 && (
                      <Box>
                        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
                          <PendingActionsRounded sx={{ fontSize: 18, color: 'warning.main' }} />
                          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                            {UNSCHEDULED_LABEL}
                          </Typography>
                          <Divider sx={{ flex: 1 }} />
                        </Stack>
                        <Stack spacing={1.25}>
                          {pendingMatches.map((m) => (
                            <MatchCard
                              key={m.id}
                              match={m}
                              compact
                              showStage
                              onClick={() => handleMatchClick(m)}
                            />
                          ))}
                        </Stack>
                      </Box>
                    )}
                  </Stack>
                )}
              </Stack>
            )}

            {tab === 'roster' && (
              canEditRoster ? (
                <RosterEditor
                  key={registrationId}
                  registrationId={registrationId}
                  maxPlayers={data.competition.maxPlayers}
                />
              ) : (
                <CompetitionRoster key={registrationId} registrationId={registrationId} />
              )
            )}
          </Stack>
        )}
      </AppModal>

      {mode === 'public' && selectedMatch && (
        <AppModal
          open
          onClose={() => setSelectedMatch(null)}
          title={`${selectedMatch.homeRegistration.team.name} vs ${selectedMatch.awayRegistration.team.name}`}
          subtitle={[
            selectedMatch.competition ? getCompetitionShortLabel(selectedMatch.competition) : null,
            selectedMatch.venue ?? 'Sede por confirmar',
          ]
            .filter(Boolean)
            .join(' · ')}
          maxWidth={640}
        >
          {detailedMatch && (
            <Stack spacing={2}>
              <LiveScoreboard match={detailedMatch} size="lg" />
              <MvpCard match={detailedMatch} />
            </Stack>
          )}
        </AppModal>
      )}
    </>
  );
};
