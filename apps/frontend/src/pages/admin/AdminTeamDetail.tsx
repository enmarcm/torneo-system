import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Avatar, Stack, Typography, Grid2 as Grid, TablePagination, FormControl, InputLabel, Select, MenuItem, Tabs, Tab, Chip } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import PersonRounded from '@mui/icons-material/PersonRounded';
import SportsSoccerRounded from '@mui/icons-material/SportsSoccerRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import { useParams, useNavigate } from 'react-router-dom';
import { historyApi, type HistoryFilters } from '@/api/history.api';
import type { PlayerHold } from '@/api/players.api';
import { usePlayerHoldsQuery, usePublicTeamProfileQuery } from '@/hooks/queries';
import LockOpenRounded from '@mui/icons-material/LockOpenRounded';
import { ReleasePlayerDialog, type ReleaseTarget } from '@/components/sport/ReleasePlayerDialog';
import { AGE_GROUP_LABELS, getCompetitionShortLabel } from '@/utils/competitionMeta';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StatCard } from '@/components/ui/StatCard';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageLoader } from '@/components/ui/PageLoader';
import { AppDrawer } from '@/components/ui/AppDrawer';
import { RosterEditor } from '@/components/sport/RosterEditor';
import { ReassignRegistrationModal, type ReassignRegistrationTarget } from '@/components/sport/ReassignRegistrationModal';
import { HistoryControls } from '@/components/sport/HistoryControls';
import { HistoryMatches } from '@/components/sport/HistoryMatches';
import { MatchCard } from '@/components/sport/MatchCard';
import { isScheduledOrLive, sortScheduledMatches } from '@/components/sport/TeamCompetitionModal';
import { useTeamQuickInspector } from '@/components/sport/useTeamQuickInspector';
import { formatDate } from '@/utils/formatDate';
import { ROUTES } from '@/routes/routes';

type TeamScheduleTab = 'SCHEDULED' | 'PENDING' | 'ALL';

const AdminTeamDetail: React.FC = () => {
  const { id } = useParams(); const navigate = useNavigate();
  const teamInspector = useTeamQuickInspector('admin');
  const scheduleRef = useRef<HTMLDivElement>(null);
  const [filters, setFilters] = useState<HistoryFilters>({ page: 1, limit: 25 });
  const [rosterOf, setRosterOf] = useState<{ id: string; label: string; max: number } | null>(null);
  const [rosterPage, setRosterPage] = useState(0);
  const [releasing, setReleasing] = useState<ReleaseTarget | null>(null);
  const [reassignTarget, setReassignTarget] = useState<ReassignRegistrationTarget | null>(null);
  const [schedCompFilter, setSchedCompFilter] = useState('');
  const [schedTab, setSchedTab] = useState<TeamScheduleTab>('SCHEDULED');
  const holdsQuery = usePlayerHoldsQuery(id, !!id);
  const profileQuery = usePublicTeamProfileQuery(id);
  const query = useQuery({ queryKey: ['history', 'team', id, filters], queryFn: () => historyApi.team(id!, filters), enabled: !!id, staleTime: 15000 });
  const profileMatches = useMemo(() => {
    const all = profileQuery.data?.matches ?? [];
    if (!schedCompFilter) return all;
    return all.filter((m) => m.competitionId === schedCompFilter);
  }, [profileQuery.data?.matches, schedCompFilter]);
  const schedCounts = useMemo(() => ({
    SCHEDULED: profileMatches.filter((m) => isScheduledOrLive(m) && !!m.scheduledAt).length,
    PENDING: profileMatches.filter((m) => isScheduledOrLive(m) && !m.scheduledAt).length,
    ALL: profileMatches.length,
  }), [profileMatches]);
  const visibleSchedule = useMemo(() => {
    if (schedTab === 'SCHEDULED') return sortScheduledMatches(profileMatches.filter((m) => isScheduledOrLive(m) && !!m.scheduledAt));
    if (schedTab === 'PENDING') return sortScheduledMatches(profileMatches.filter((m) => isScheduledOrLive(m) && !m.scheduledAt));
    return sortScheduledMatches(profileMatches);
  }, [profileMatches, schedTab]);
  if (query.isPending) return <PageLoader />;
  if (query.error || !query.data) return <ErrorState onRetry={() => void query.refetch()} />;
  const data = query.data, team = data.team;
  const historicalPlayers = data.career.flatMap((r) => r.roster.map((entry) => ({ ...entry, competition: r.competition })));
  const jumpToSchedule = (competitionId: string) => {
    setSchedCompFilter(competitionId);
    setSchedTab('SCHEDULED');
    scheduleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  return <Box>
    <Button startIcon={<ArrowBackRounded />} onClick={() => navigate(ROUTES.admin.teams)} sx={{ mb: 2 }}>Volver a equipos</Button>
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'flex-start', sm: 'center' }} sx={{ mb: 3, minWidth: 0 }}><Avatar src={team.logoUrl || undefined} sx={{ width: 64, height: 64, flexShrink: 0 }} /><Box sx={{ minWidth: 0, width: '100%' }}>
      <PageHeader title={team.name} subtitle={`${team.leader ? `Delegado: ${team.leader.username}` : 'Sin delegado asignado'} · Registro: ${formatDate(team.createdAt)}`} /><StatusBadge status={team.status} />
    </Box></Stack>
    <HistoryControls value={filters} onChange={(next) => { setRosterPage(0); setFilters(next); }} />
    <Grid container spacing={2} sx={{ mb: 3 }}>{[
      ['Torneos', data.career.length, <EmojiEventsRounded />], ['Jugadores únicos', data.players, <PersonRounded />],
      ['Partidos jugados', data.totals.matchesPlayed, <SportsSoccerRounded />], ['Goles a favor', data.totals.goalsFor, <SportsSoccerRounded />],
    ].map(([label, value, icon]) => <Grid key={String(label)} size={{ xs: 6, md: 3 }}><StatCard label={String(label)} value={value as number} icon={icon} /></Grid>)}</Grid>
    <Typography sx={{ mb: 3 }}>Ganados: {data.totals.wins} · Empatados: {data.totals.draws} · Perdidos: {data.totals.losses} · Goles en contra: {data.totals.goalsAgainst}</Typography>
    <Typography variant="h4" sx={{ mb: 1 }}>Jugadores del equipo</Typography>
    <Typography color="text.secondary" sx={{ mb: 2 }}>Los que este equipo tiene hoy en Adultos y en Menores. Al liberarlos, otro equipo podrá inscribirlos.</Typography>
    <DataTable<PlayerHold>
      rows={holdsQuery.data ?? []}
      loading={holdsQuery.isLoading}
      getRowKey={(r) => r.id}
      emptyTitle="Sin jugadores asignados"
      emptyDescription="Cuando el equipo inscriba jugadores, aparecerán aquí."
      columns={[
        { key: 'player', label: 'Jugador', render: (r) => <Button onClick={() => navigate(`/admin/jugadores/${r.player.id}`)}>{r.player.firstName} {r.player.lastName}</Button> },
        { key: 'section', label: 'Apartado', render: (r) => AGE_GROUP_LABELS[r.ageGroup] },
        { key: 'status', label: 'Estado', render: (r) => <StatusBadge status={r.player.status} /> },
      ]}
      actions={[{
        label: 'Liberar jugador',
        icon: <LockOpenRounded fontSize="small" />,
        color: 'error',
        onClick: (r) => setReleasing({ playerId: r.player.id, playerName: `${r.player.firstName} ${r.player.lastName}`, holds: [{ ageGroup: r.ageGroup, teamName: team.name }] }),
      }]}
    />
    <ReleasePlayerDialog target={releasing} onClose={() => setReleasing(null)} />
    <Typography variant="h4" sx={{ mt: 4, mb: 2 }}>Torneos y plantillas históricas</Typography>
    <DataTable rows={data.career} getRowKey={(r) => r.id} emptyTitle="Sin torneos en este periodo" emptyDescription="Consulta otro periodo o limpia los filtros." columns={[
      { key: 'edition', label: 'Edición', render: (r) => `${r.competition.edition.year} · ${r.competition.edition.name}` },
      { key: 'competition', label: 'Torneo', render: (r) => <Button onClick={() => navigate(`/admin/competiciones/${r.competition.id}`)}>{r.competition.name}</Button> },
      { key: 'status', label: 'Inscripción', render: (r) => <StatusBadge status={r.status} /> },
      { key: 'outcome', label: 'Resultado de edición', render: (r) => ({ NONE: 'Sin decisión', PROMOTED: 'Ascendido', RELEGATED: 'Descendido', WITHDRAWN: 'No participa' }[r.outcome] ?? r.outcome) },
      { key: 'players', label: 'Jugadores', align: 'right', render: (r) => r.roster.length },
      { key: 'matches', label: 'PJ', align: 'right', render: (r) => r.totals.matchesPlayed },
      { key: 'results', label: 'G / E / P', align: 'right', render: (r) => `${r.totals.wins} / ${r.totals.draws} / ${r.totals.losses}` },
      { key: 'goals', label: 'GF / GC', align: 'right', render: (r) => `${r.totals.goalsFor} / ${r.totals.goalsAgainst}` },
      { key: 'roster', label: 'Plantilla', render: (r) => <Button onClick={() => setRosterOf({ id: r.id, label: `${r.competition.name} · ${r.competition.edition.name}`, max: r.competition.maxPlayers })}>Consultar / editar</Button> },
    ]}
      actions={[
        {
          label: 'Estadísticas y programación',
          icon: <BarChartRounded fontSize="small" />,
          onClick: (r) => teamInspector.openCompetitionModal(r.id, 'stats'),
        },
        {
          label: 'Ver programación',
          icon: <CalendarMonthRounded fontSize="small" />,
          onClick: (r) => jumpToSchedule(r.competition.id),
        },
        {
          label: 'Cambiar torneo / categoría',
          icon: <SwapHorizRounded fontSize="small" />,
          color: 'primary',
          onClick: (r) => setReassignTarget({ teamId: team.id, teamName: team.name, registrationId: r.id }),
        },
      ]}
    />
    <Box ref={scheduleRef} component="section" sx={{ mt: 4 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ xs: 'flex-start', sm: 'center' }} justifyContent="space-between" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h4">Programación del equipo</Typography>
          <Typography variant="body2" color="text.secondary">
            Partidos próximos, en vivo y pendientes de fecha en sus torneos.
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<CalendarMonthRounded />} onClick={() => navigate(ROUTES.admin.schedule)}>
          Ir a programación
        </Button>
      </Stack>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ xs: 'stretch', md: 'center' }} sx={{ mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: { xs: 0, md: 280 } }}>
          <InputLabel>Torneo</InputLabel>
          <Select label="Torneo" value={schedCompFilter} onChange={(e) => setSchedCompFilter(e.target.value as string)}>
            <MenuItem value="">Todos los torneos</MenuItem>
            {(profileQuery.data?.registrations ?? []).map((reg) => (
              <MenuItem key={reg.id} value={reg.competition.id}>
                {getCompetitionShortLabel(reg.competition)} · {reg.competition.edition.year}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Tabs value={schedTab} onChange={(_, v: TeamScheduleTab) => setSchedTab(v)} variant="scrollable" scrollButtons="auto" sx={{ minHeight: 38, '& .MuiTab-root': { minHeight: 38, textTransform: 'none' } }}>
          <Tab value="SCHEDULED" label={<Stack direction="row" spacing={0.75} alignItems="center"><span>Programados</span><Chip size="small" label={schedCounts.SCHEDULED} sx={{ height: 18, fontSize: 11, fontWeight: 700 }} /></Stack>} />
          <Tab value="PENDING" label={<Stack direction="row" spacing={0.75} alignItems="center"><span>Por programar</span><Chip size="small" label={schedCounts.PENDING} color={schedCounts.PENDING > 0 ? 'warning' : 'default'} sx={{ height: 18, fontSize: 11, fontWeight: 700 }} /></Stack>} />
          <Tab value="ALL" label={<Stack direction="row" spacing={0.75} alignItems="center"><span>Todos</span><Chip size="small" label={schedCounts.ALL} sx={{ height: 18, fontSize: 11, fontWeight: 700 }} /></Stack>} />
        </Tabs>
      </Stack>
      {visibleSchedule.length === 0 ? (
        <EmptyState
          compact
          variant="court"
          title={schedTab === 'SCHEDULED' ? 'Sin partidos programados' : schedTab === 'PENDING' ? 'Sin partidos pendientes de fecha' : 'Sin partidos registrados'}
          description="Cambia el filtro de torneo o revisa la programación general."
        />
      ) : (
        <Grid container spacing={1.5}>
          {visibleSchedule.map((m) => (
            <Grid size={{ xs: 12, md: 6 }} key={m.id}>
              <MatchCard
                match={m}
                compact
                competitionLabel={!schedCompFilter && m.competition ? getCompetitionShortLabel(m.competition) : undefined}
                onClick={() => navigate(ROUTES.admin.matchDetail.replace(':id', m.id))}
                onTeamClick={teamInspector.openTeamMenu}
              />
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
    <Typography variant="h4" sx={{ mt: 4, mb: 2 }}>Jugadores por torneo</Typography>
    <DataTable rows={historicalPlayers.slice(rosterPage * 25, (rosterPage + 1) * 25)} getRowKey={(r) => r.id}
      emptyTitle="Sin jugadores inscritos" emptyDescription="No hay plantillas en el periodo seleccionado." columns={[
        { key: 'player', label: 'Jugador', render: (r) => <Button onClick={() => navigate(`/admin/jugadores/${r.player.id}`)}>{r.player.firstName} {r.player.lastName}</Button> },
        { key: 'competition', label: 'Torneo', render: (r) => `${r.competition.name} · ${r.competition.edition.year}` },
        { key: 'status', label: 'Plantilla', render: (r) => <StatusBadge status={r.status} /> },
        { key: 'matches', label: 'PJ', align: 'right', render: (r) => r.stats?.matchesPlayed ?? 0 },
        { key: 'goals', label: 'Goles', align: 'right', render: (r) => r.stats?.goals ?? 0 },
        { key: 'cards', label: 'TA / TR', align: 'right', render: (r) => `${r.stats?.yellowCards ?? 0} / ${r.stats?.redCards ?? 0}` },
      ]} />
    <TablePagination component="div" count={historicalPlayers.length} page={rosterPage} rowsPerPage={25} rowsPerPageOptions={[]} onPageChange={(_e, page) => setRosterPage(page)} labelDisplayedRows={({ from, to, count }) => `${from}–${to} de ${count}`} />
    <Box sx={{ mt: 4 }}><HistoryMatches matches={data.matches} total={data.totalMatches} page={filters.page ?? 1} limit={filters.limit ?? 25} onPage={(page) => setFilters({ ...filters, page })} /></Box>
    <AppDrawer open={!!rosterOf} onClose={() => setRosterOf(null)} title="Plantilla del torneo" subtitle={rosterOf?.label}>
      {rosterOf && <RosterEditor registrationId={rosterOf.id} maxPlayers={rosterOf.max} />}
    </AppDrawer>
    <ReassignRegistrationModal target={reassignTarget} onClose={() => setReassignTarget(null)} />
    {teamInspector.node}
  </Box>;
};
export default AdminTeamDetail;
