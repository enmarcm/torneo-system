import {
  Box,
  Button,
  Card,
  Chip,
  Divider,
  FormControl,
  Grid2 as Grid,
  InputLabel,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import SportsSoccerRounded from '@mui/icons-material/SportsSoccerRounded';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePublicMatchQuery, usePublicTeamProfileQuery } from '@/hooks/queries';
import { StatCard } from '@/components/ui/StatCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { MatchLoader } from '@/components/ui/MatchLoader';
import { AppModal } from '@/components/ui/AppModal';
import { Crest } from '@/components/ui/Crest';
import { CompetitionTags } from './CompetitionTags';
import { MatchCard } from './MatchCard';
import { LiveScoreboard } from './LiveScoreboard';
import { MvpCard } from './MvpCard';
import {
  TeamCompetitionModal,
  isScheduledOrLive,
  sortFinishedMatches,
  sortScheduledMatches,
  type TeamCompetitionTab,
  type TeamInspectionTarget,
} from './TeamCompetitionModal';
import { formatDate, UNSCHEDULED_LABEL } from '@/utils/formatDate';
import { getCompetitionShortLabel } from '@/utils/competitionMeta';
import { publicTeamPath } from '@/routes/routes';
import type { Match } from '@/api/matches.api';

type ScheduleFilter = 'SCHEDULED' | 'FINISHED' | 'ALL';

interface Props {
  teamId: string;
  mode?: 'public' | 'admin';
  initialCompetitionId?: string;
  onSelectMatch?: (match: Match) => void;
}

export const TeamPublicProfileContent: React.FC<Props> = ({
  teamId,
  mode = 'public',
  initialCompetitionId = '',
  onSelectMatch,
}) => {
  const navigate = useNavigate();
  const scheduleSectionRef = useRef<HTMLDivElement>(null);
  const query = usePublicTeamProfileQuery(teamId);

  const [competitionFilter, setCompetitionFilter] = useState(initialCompetitionId);
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>('SCHEDULED');
  const [modalReg, setModalReg] = useState<{ id: string; tab: TeamCompetitionTab } | null>(null);
  const [menuTarget, setMenuTarget] = useState<TeamInspectionTarget | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);

  const detailQuery = usePublicMatchQuery(mode === 'public' ? selectedMatch?.id : undefined);
  const detailedMatch: Match | null = detailQuery.data ?? selectedMatch;

  const data = query.data;

  const competitionMatches = useMemo(() => {
    const all = data?.matches ?? [];
    if (!competitionFilter) return all;
    return all.filter((m) => m.competitionId === competitionFilter);
  }, [data?.matches, competitionFilter]);

  const counts = useMemo(() => {
    const scheduled = competitionMatches.filter(isScheduledOrLive).length;
    const finished = competitionMatches.filter((m) => m.status === 'FINISHED').length;
    return { SCHEDULED: scheduled, FINISHED: finished, ALL: scheduled + finished };
  }, [competitionMatches]);

  const grouped = useMemo(() => {
    const list =
      scheduleFilter === 'SCHEDULED'
        ? sortScheduledMatches(competitionMatches.filter(isScheduledOrLive))
        : scheduleFilter === 'FINISHED'
          ? sortFinishedMatches(competitionMatches.filter((m) => m.status === 'FINISHED'))
          : [
              ...sortScheduledMatches(competitionMatches.filter(isScheduledOrLive)),
              ...sortFinishedMatches(competitionMatches.filter((m) => m.status === 'FINISHED')),
            ];

    const byDay = new Map<string, Match[]>();
    const pending: Match[] = [];
    for (const m of list) {
      if (!m.scheduledAt) {
        pending.push(m);
        continue;
      }
      const key = formatDate(m.scheduledAt);
      byDay.set(key, [...(byDay.get(key) ?? []), m]);
    }

    const days = [...byDay.entries()];
    if (scheduleFilter !== 'ALL') {
      days.sort((a, b) => {
        const toIso = (d: string) => d.split('-').reverse().join('-');
        return scheduleFilter === 'FINISHED'
          ? toIso(b[0]).localeCompare(toIso(a[0]))
          : toIso(a[0]).localeCompare(toIso(b[0]));
      });
    }

    return { days, pending, total: list.length };
  }, [competitionMatches, scheduleFilter]);

  const handleMatchClick = (m: Match) => {
    if (onSelectMatch) {
      onSelectMatch(m);
      return;
    }
    setSelectedMatch(m);
  };

  const jumpToCompetitionSchedule = (competitionId: string) => {
    setCompetitionFilter(competitionId);
    setScheduleFilter('SCHEDULED');
    scheduleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (query.isPending) return <MatchLoader />;
  if (query.isError || !data) {
    return (
      <ErrorState
        title="No pudimos cargar el equipo"
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }

  return (
    <Stack spacing={4}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Torneos" value={data.totals.tournaments} icon={<EmojiEventsRounded />} tint="primary" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Partidos jugados" value={data.totals.matchesPlayed} icon={<SportsSoccerRounded />} tint="info" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Victorias" value={data.totals.wins} tint="success" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard
            label="Goles (GF / GC)"
            value={`${data.totals.goalsFor} / ${data.totals.goalsAgainst}`}
          />
        </Grid>
      </Grid>

      <Box component="section" aria-labelledby="team-tournaments-heading">
        <Typography id="team-tournaments-heading" variant="h4" component="h2" sx={{ mb: 0.5 }}>
          Torneos en los que participa
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Balance del equipo en cada competición. Abre una para consultar sus estadísticas, plantilla y calendario.
        </Typography>

        {data.registrations.length === 0 ? (
          <EmptyState
            compact
            variant="table"
            title="Sin inscripciones registradas"
            description="Este equipo todavía no participa en ningún torneo."
          />
        ) : (
          <Grid container spacing={2}>
            {data.registrations.map((reg) => {
              const dg = reg.totals.goalDiff;
              return (
                <Grid size={{ xs: 12, md: 6 }} key={reg.id}>
                  <Card sx={{ p: { xs: 2, sm: 2.5 }, height: '100%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                          {reg.competition.edition.year} · {reg.competition.edition.name}
                        </Typography>
                        <Typography variant="h4" component="h3" sx={{ overflowWrap: 'anywhere' }}>
                          {getCompetitionShortLabel(reg.competition)}
                        </Typography>
                      </Box>
                      <StatusBadge status={reg.competition.status} />
                    </Stack>

                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                      <CompetitionTags competition={reg.competition} />
                      {reg.group && (
                        <Chip size="small" variant="outlined" label={reg.group.name} sx={{ height: 22, fontSize: 11 }} />
                      )}
                      {reg.scheduledCount > 0 && (
                        <Chip
                          size="small"
                          color="primary"
                          variant="outlined"
                          label={`${reg.scheduledCount} ${reg.scheduledCount === 1 ? 'programado' : 'programados'}`}
                          sx={{ height: 22, fontSize: 11, fontWeight: 700 }}
                        />
                      )}
                    </Stack>

                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                        gap: 1,
                        p: 1.25,
                        borderRadius: 2,
                        bgcolor: 'background.default',
                        textAlign: 'center',
                      }}
                    >
                      {[
                        { label: 'PJ', value: reg.totals.matchesPlayed },
                        { label: 'G-E-P', value: `${reg.totals.wins}-${reg.totals.draws}-${reg.totals.losses}` },
                        { label: 'GF:GC', value: `${reg.totals.goalsFor}:${reg.totals.goalsAgainst}` },
                        { label: 'DG', value: dg > 0 ? `+${dg}` : dg },
                        { label: 'Pts', value: reg.totals.points, strong: true },
                      ].map((stat) => (
                        <Box key={stat.label} sx={{ minWidth: 0 }}>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: 11 }}>
                            {stat.label}
                          </Typography>
                          <Typography
                            sx={{
                              fontWeight: stat.strong ? 800 : 700,
                              fontSize: { xs: 13, sm: 14 },
                              fontVariantNumeric: 'tabular-nums',
                              color:
                                stat.label === 'DG'
                                  ? dg > 0
                                    ? 'success.main'
                                    : dg < 0
                                      ? 'error.main'
                                      : 'text.secondary'
                                  : stat.strong
                                    ? 'primary.main'
                                    : 'text.primary',
                            }}
                          >
                            {stat.value}
                          </Typography>
                        </Box>
                      ))}
                    </Box>

                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 'auto' }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<BarChartRounded />}
                        onClick={() => setModalReg({ id: reg.id, tab: 'stats' })}
                        sx={{ flex: 1 }}
                      >
                        Estadísticas y plantilla
                      </Button>
                      <Button
                        size="small"
                        variant="text"
                        startIcon={<CalendarMonthRounded />}
                        onClick={() => jumpToCompetitionSchedule(reg.competition.id)}
                        sx={{ flex: 1 }}
                      >
                        Ver programación
                      </Button>
                    </Stack>
                  </Card>
                </Grid>
              );
            })}
          </Grid>
        )}
      </Box>

      <Box ref={scheduleSectionRef} component="section" aria-labelledby="team-schedule-heading">
        <Typography id="team-schedule-heading" variant="h4" component="h2" sx={{ mb: 0.5 }}>
          Programación del equipo
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Encuentros próximos, en vivo y resultados en todos sus torneos.
        </Typography>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems={{ xs: 'stretch', md: 'center' }}
          sx={{ mb: 2.5 }}
        >
          <FormControl size="small" sx={{ minWidth: { xs: 0, md: 280 } }}>
            <InputLabel>Torneo</InputLabel>
            <Select
              label="Torneo"
              value={competitionFilter}
              onChange={(e) => setCompetitionFilter(e.target.value as string)}
            >
              <MenuItem value="">Todos los torneos</MenuItem>
              {data.registrations.map((reg) => (
                <MenuItem key={reg.id} value={reg.competition.id}>
                  {getCompetitionShortLabel(reg.competition)} · {reg.competition.edition.year}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Tabs
            value={scheduleFilter}
            onChange={(_, v: ScheduleFilter) => setScheduleFilter(v)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ minHeight: 38, '& .MuiTab-root': { minHeight: 38, textTransform: 'none' } }}
          >
            {(
              [
                { value: 'SCHEDULED', label: 'Programados' },
                { value: 'FINISHED', label: 'Finalizados' },
                { value: 'ALL', label: 'Todos' },
              ] as const
            ).map((f) => (
              <Tab
                key={f.value}
                value={f.value}
                label={
                  <Stack direction="row" alignItems="center" spacing={0.75}>
                    <span>{f.label}</span>
                    <Chip
                      size="small"
                      label={counts[f.value]}
                      sx={{ height: 18, fontSize: 11, fontWeight: 700 }}
                    />
                  </Stack>
                }
              />
            ))}
          </Tabs>
        </Stack>

        {grouped.total === 0 ? (
          <EmptyState
            compact
            variant="court"
            title={
              scheduleFilter === 'SCHEDULED'
                ? 'Sin partidos programados'
                : scheduleFilter === 'FINISHED'
                  ? 'Todavía no hay resultados'
                  : 'Sin partidos para este filtro'
            }
            description="Probá seleccionando otro torneo o cambiando la pestaña."
          />
        ) : (
          <Stack spacing={3}>
            {grouped.days.map(([day, dayMatches]) => (
              <Box key={day}>
                <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 1.25 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                    {day}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={`${dayMatches.length} ${dayMatches.length === 1 ? 'partido' : 'partidos'}`}
                  />
                  <Divider sx={{ flex: 1 }} />
                </Stack>
                <Stack spacing={1.5}>
                  {dayMatches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      compact
                      competitionLabel={
                        !competitionFilter && m.competition
                          ? getCompetitionShortLabel(m.competition)
                          : undefined
                      }
                      onClick={() => handleMatchClick(m)}
                      onTeamClick={(target) => setMenuTarget(target)}
                    />
                  ))}
                </Stack>
              </Box>
            ))}

            {grouped.pending.length > 0 && (
              <Box>
                <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.25 }}>
                  <PendingActionsRounded sx={{ color: 'warning.main', fontSize: 20 }} />
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                    {UNSCHEDULED_LABEL}
                  </Typography>
                  <Chip
                    size="small"
                    color="warning"
                    variant="outlined"
                    label={`${grouped.pending.length} ${grouped.pending.length === 1 ? 'partido' : 'partidos'}`}
                  />
                  <Divider sx={{ flex: 1 }} />
                </Stack>
                <Stack spacing={1.5}>
                  {grouped.pending.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      compact
                      competitionLabel={
                        !competitionFilter && m.competition
                          ? getCompetitionShortLabel(m.competition)
                          : undefined
                      }
                      onClick={() => handleMatchClick(m)}
                      onTeamClick={(target) => setMenuTarget(target)}
                    />
                  ))}
                </Stack>
              </Box>
            )}
          </Stack>
        )}
      </Box>

      <Menu
        anchorEl={menuTarget?.anchorEl ?? null}
        open={!!menuTarget}
        onClose={() => setMenuTarget(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { minWidth: 250, borderRadius: 2.5 } } }}
      >
        {menuTarget && (
          <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Crest
                src={menuTarget.logoUrl ?? undefined}
                alt={menuTarget.teamName}
                variant="rounded"
                sx={{ width: 32, height: 32, fontSize: 13, '& img': { objectFit: 'contain' } }}
              >
                {menuTarget.teamName.charAt(0).toUpperCase()}
              </Crest>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                  {menuTarget.teamName}
                </Typography>
                {menuTarget.competitionName && (
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {menuTarget.competitionName}
                  </Typography>
                )}
              </Box>
            </Stack>
          </Box>
        )}
        <MenuItem
          onClick={() => {
            if (!menuTarget) return;
            const id = menuTarget.registrationId;
            setMenuTarget(null);
            setModalReg({ id, tab: 'stats' });
          }}
        >
          <ListItemIcon><BarChartRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Estadísticas en esta competición</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (!menuTarget) return;
            const id = menuTarget.registrationId;
            setMenuTarget(null);
            setModalReg({ id, tab: 'schedule' });
          }}
        >
          <ListItemIcon><CalendarMonthRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Partidos programados</ListItemText>
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (!menuTarget) return;
            const id = menuTarget.registrationId;
            setMenuTarget(null);
            setModalReg({ id, tab: 'roster' });
          }}
        >
          <ListItemIcon><GroupsRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Plantilla</ListItemText>
        </MenuItem>
        {menuTarget && menuTarget.teamId !== teamId && mode === 'public' && (
          <>
            <Divider />
            <MenuItem
              onClick={() => {
                const nextId = menuTarget.teamId;
                setMenuTarget(null);
                navigate(publicTeamPath(nextId));
              }}
            >
              <ListItemIcon><EmojiEventsRounded fontSize="small" /></ListItemIcon>
              <ListItemText>Ver equipo y sus torneos</ListItemText>
            </MenuItem>
          </>
        )}
      </Menu>

      {modalReg && (
        <TeamCompetitionModal
          open
          registrationId={modalReg.id}
          initialTab={modalReg.tab}
          mode={mode}
          onClose={() => setModalReg(null)}
          onOpenTeamProfile={
            mode === 'public'
              ? (nextTeamId) => {
                  if (nextTeamId !== teamId) navigate(publicTeamPath(nextTeamId));
                }
              : undefined
          }
        />
      )}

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
              <LiveScoreboard
                match={detailedMatch}
                size="lg"
                onTeamClick={(target) => setMenuTarget(target)}
              />
              <MvpCard match={detailedMatch} />
            </Stack>
          )}
        </AppModal>
      )}
    </Stack>
  );
};
