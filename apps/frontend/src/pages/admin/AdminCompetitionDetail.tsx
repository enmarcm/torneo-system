import { Box, Grid2 as Grid, Card, Stack, Typography, Chip, Button, ButtonBase, Tabs, Tab, Avatar, TextField, MenuItem, Alert, IconButton, Tooltip } from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import { AppModal } from '@/components/ui/AppModal';
import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import SportsSoccerRounded from '@mui/icons-material/SportsSoccerRounded';
import TableChartRounded from '@mui/icons-material/TableChartRounded';
import PeopleAltRounded from '@mui/icons-material/PeopleAltRounded';
import { useCompetitionQuery, useStandingsQuery, useMatchesQuery } from '@/hooks/queries';
import { useSetRegistrationOutcome, useRemoveRegistration } from '@/hooks/mutations';
import { useToast } from '@/hooks/common/useToast';
import { extractErrorMessage } from '@/api/axios';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StatCard } from '@/components/ui/StatCard';
import { StandingsTable } from '@/components/sport/StandingsTable';
import { MatchCard } from '@/components/sport/MatchCard';
import { RosterEditor } from '@/components/sport/RosterEditor';
import { ReassignRegistrationModal, type ReassignRegistrationTarget } from '@/components/sport/ReassignRegistrationModal';
import { useTeamQuickInspector } from '@/components/sport/useTeamQuickInspector';
import { AppDrawer } from '@/components/ui/AppDrawer';
import { ROUTES } from '@/routes/routes';
import { getStatusLabel } from '@/utils/statusLabels';

type Outcome = 'NONE' | 'PROMOTED' | 'RELEGATED' | 'WITHDRAWN';

/**
 * Mover un equipo de división es una decisión de peso y no se puede deshacer
 * sola: arrastra su inscripción, su plantilla y su historial a otra categoría.
 * Por eso cada cambio pasa por una confirmación explícita que dice qué implica.
 */
const OUTCOME_CONFIRM: Record<
  Exclude<Outcome, 'NONE'>,
  { title: string; consequence: string; color: 'success' | 'error' | 'warning' }
> = {
  PROMOTED: {
    title: 'Confirmar ascenso',
    consequence:
      'El equipo sube de división para la próxima edición. Vas a tener que inscribirlo en la división de arriba cuando la crees.',
    color: 'success',
  },
  RELEGATED: {
    title: 'Confirmar descenso',
    consequence:
      'El equipo baja de división para la próxima edición. Vas a tener que inscribirlo en la división de abajo cuando la crees.',
    color: 'error',
  },
  WITHDRAWN: {
    title: 'Confirmar que no participa',
    consequence:
      'El equipo queda fuera de la próxima edición. No se borra nada: su historial y sus estadísticas se conservan para poder reincorporarlo más adelante.',
    color: 'warning',
  },
};

const AdminCompetitionDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const teamInspector = useTeamQuickInspector('admin');
  const [tab, setTab] = useState(0);
  const { data: comp, isLoading } = useCompetitionQuery(id!);
  const { data: standings = [] } = useStandingsQuery(id ?? '');
  const { data: matches = [] } = useMatchesQuery(id);
  const setOutcome = useSetRegistrationOutcome();
  const removeRegistration = useRemoveRegistration();
  // Equipo pendiente de quitar de esta competiciÃ³n. Pide confirmaciÃ³n.
  const [pendingRemoval, setPendingRemoval] = useState<{ id: string; teamName: string } | null>(null);
  const [reassignTarget, setReassignTarget] = useState<ReassignRegistrationTarget | null>(null);

  const confirmRemoval = async () => {
    if (!pendingRemoval) return;
    try {
      await removeRegistration.mutateAsync(pendingRemoval.id);
      toast.success(`${pendingRemoval.teamName} quitado de la competiciÃ³n`);
      setPendingRemoval(null);
    } catch (e) {
      toast.error(extractErrorMessage(e));
    }
  };
  const toast = useToast();

  const compTeams = (comp as any)?.registrations ?? [];

  // Movimiento pendiente de confirmar. Nada se guarda hasta que el admin acepta.
  const [pendingMove, setPendingMove] = useState<{
    registrationId: string;
    teamName: string;
    outcome: Outcome;
  } | null>(null);
  const [moveNote, setMoveNote] = useState('');
  /*
    Plantilla que se está editando. El administrador puede armarla o corregirla
    sin depender de que el delegado entre: los cierres de inscripción y las
    sanciones caen sobre la liga, no sobre el equipo.
  */
  const [rosterOf, setRosterOf] = useState<{ id: string; teamName: string } | null>(null);

  const requestOutcome = (registrationId: string, teamName: string, outcome: Outcome) => {
    // Volver a "sin decisión" no mueve a nadie, así que no necesita confirmación.
    if (outcome === 'NONE') {
      void applyOutcome(registrationId, 'NONE');
      return;
    }
    setMoveNote('');
    setPendingMove({ registrationId, teamName, outcome });
  };

  const applyOutcome = async (registrationId: string, outcome: Outcome, note?: string) => {
    try {
      await setOutcome.mutateAsync({ registrationId, outcome, outcomeNote: note || undefined });
      toast.success('Decisión registrada');
    } catch (e) {
      toast.error(extractErrorMessage(e));
    }
  };

  const confirmMove = async () => {
    if (!pendingMove) return;
    await applyOutcome(pendingMove.registrationId, pendingMove.outcome, moveNote);
    setPendingMove(null);
    setMoveNote('');
  };

  if (isLoading) return <Typography color="text.secondary">Cargando…</Typography>;
  if (!comp) return <Typography color="text.secondary">Competición no encontrada.</Typography>;

  return (
    <Box>
      <Button startIcon={<ArrowBackRounded />} onClick={() => navigate(ROUTES.admin.competitions)} sx={{ mb: 2 }}>
        Volver a competiciones
      </Button>
      <PageHeader
        title={comp.name}
        subtitle={getStatusLabel(comp.format)}
      />
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" sx={{ mb: 3 }}>
        <StatusBadge status={comp.status} />
        {comp.division && <Chip size="small" label={comp.division} variant="outlined" />}
        <Chip size="small" label={`Cupo: ${comp.minPlayers}-${comp.maxPlayers}`} variant="outlined" />
      </Stack>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Equipos" value={comp._count?.registrations ?? 0} icon={<GroupsRounded />} tint="primary" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <StatCard label="Partidos" value={comp._count?.matches ?? 0} icon={<SportsSoccerRounded />} tint="info" />
        </Grid>
      </Grid>
      <Tabs variant="scrollable" scrollButtons="auto" allowScrollButtonsMobile value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Tabla" icon={<TableChartRounded />} iconPosition="start" />
        <Tab label="Partidos" icon={<SportsSoccerRounded />} iconPosition="start" />
        <Tab label={`Equipos (${compTeams.length})`} icon={<GroupsRounded />} iconPosition="start" />
      </Tabs>
      {tab === 0 && (
        <StandingsTable
          rows={standings}
          ghostTeams={compTeams.map((r: any) => ({
            id: r.teamId ?? r.team?.id,
            name: r.team?.name ?? '—',
            logoUrl: r.team?.logoUrl ?? null,
            registrationId: r.id,
          }))}
          onTeamAction={teamInspector.openTeamMenu}
          competitionId={comp.id}
          competitionName={comp.name}
        />
      )}
      {tab === 1 && (
        <>
          <Typography variant="h4" sx={{ mb: 2 }}>Partidos</Typography>
          {matches.length === 0 ? (
            <Card sx={{ p: 3, textAlign: 'center' }}><Typography color="text.secondary">Sin partidos aún.</Typography></Card>
          ) : (
            <Stack spacing={1.5}>
              {matches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  onClick={() => navigate(ROUTES.admin.matchDetail.replace(':id', m.id))}
                  onTeamClick={teamInspector.openTeamMenu}
                />
              ))}
            </Stack>
          )}
        </>
      )}
      {tab === 2 && (
        <Box>
          <Typography variant="h4" sx={{ mb: 2 }}>Equipos registrados</Typography>
          {compTeams.length === 0 ? (
            <Card sx={{ p: 3, textAlign: 'center' }}><Typography color="text.secondary">No hay equipos registrados.</Typography></Card>
          ) : (
            <Grid container spacing={2}>
              {compTeams.map((r: any) => (
                <Grid size={{ xs: 12, md: 6 }} key={r.id}>
                  <Card sx={{ p: 2.5 }}>
                    <Stack direction="row" alignItems="center" spacing={1.5} useFlexGap flexWrap="wrap">
                      <ButtonBase
                        type="button"
                        aria-label={`Ver opciones de ${r.team?.name ?? 'equipo'}`}
                        onClick={(e) =>
                          teamInspector.openTeamMenu({
                            anchorEl: e.currentTarget,
                            teamId: r.teamId ?? r.team?.id,
                            registrationId: r.id,
                            teamName: r.team?.name ?? '—',
                            logoUrl: r.team?.logoUrl ?? null,
                            competitionId: comp.id,
                            competitionName: comp.name,
                          })
                        }
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          flex: 1,
                          minWidth: 0,
                          minHeight: 44,
                          p: 0.5,
                          m: -0.5,
                          borderRadius: 1.5,
                          textAlign: 'left',
                          '&:hover': { bgcolor: 'action.hover' },
                          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
                        }}
                      >
                        <Avatar src={r.team?.logoUrl ?? undefined} sx={{ width: 40, height: 40, flexShrink: 0, bgcolor: 'primary.soft', color: 'primary.main' }}>
                          {r.team?.name?.[0] ?? '?'}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{r.team?.name ?? '—'}</Typography>
                          <Typography variant="caption" color="text.secondary">{r.roster?.length ?? 0} jugadores</Typography>
                        </Box>
                      </ButtonBase>
                      <StatusBadge status={r.status} />
                      <Tooltip title="Cambiar de torneo o categoría">
                        <IconButton
                          size="small"
                          color="primary"
                          aria-label={`Cambiar ${r.team?.name ?? 'equipo'} de competición`}
                          onClick={() =>
                            setReassignTarget({
                              teamId: r.teamId ?? r.team?.id,
                              teamName: r.team?.name ?? 'el equipo',
                              registrationId: r.id,
                            })
                          }
                        >
                          <SwapHorizRounded fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Quitar de esta competiciÃ³n">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label={`Quitar ${r.team?.name ?? 'equipo'} de la competiciÃ³n`}
                          onClick={() => setPendingRemoval({ id: r.id, teamName: r.team?.name ?? 'el equipo' })}
                        >
                          <DeleteOutlineRounded fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>

                    <Button
                      fullWidth
                      size="small"
                      variant="outlined"
                      startIcon={<PeopleAltRounded />}
                      onClick={() => setRosterOf({ id: r.id, teamName: r.team?.name ?? 'el equipo' })}
                      sx={{ mt: 1.5 }}
                    >
                      Editar plantilla
                    </Button>

                    {/* El ascenso, el descenso y la baja los decidís vos, no la tabla. */}
                    <TextField
                      select
                      fullWidth
                      size="small"
                      label="Decisión de fin de temporada"
                      value={r.outcome ?? 'NONE'}
                      onChange={(e) =>
                        requestOutcome(r.id, r.team?.name ?? 'el equipo', e.target.value as Outcome)
                      }
                      sx={{ mt: 2 }}
                    >
                      <MenuItem value="NONE">Sin decisión</MenuItem>
                      {(comp.kind === 'LEAGUE_DIVISION' || r.outcome === 'PROMOTED') && <MenuItem value="PROMOTED" disabled={comp.kind !== 'LEAGUE_DIVISION'}>Asciende</MenuItem>}
                      {(comp.kind === 'LEAGUE_DIVISION' || r.outcome === 'RELEGATED') && <MenuItem value="RELEGATED" disabled={comp.kind !== 'LEAGUE_DIVISION'}>Desciende</MenuItem>}
                      <MenuItem value="WITHDRAWN">No participa</MenuItem>
                    </TextField>
                    {r.outcomeNote && (
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                        {r.outcomeNote}
                      </Typography>
                    )}
                  </Card>
                </Grid>
              ))}
            </Grid>
          )}
        </Box>
      )}

      <AppDrawer
        open={!!rosterOf}
        onClose={() => setRosterOf(null)}
        title="Plantilla del equipo"
        subtitle={rosterOf ? `${rosterOf.teamName} · ${comp.name}` : undefined}
      >
        {rosterOf && (
          <RosterEditor registrationId={rosterOf.id} maxPlayers={comp.maxPlayers} />
        )}
      </AppDrawer>

      <AppModal
        open={!!pendingMove}
        onClose={() => setPendingMove(null)}
        title={pendingMove ? OUTCOME_CONFIRM[pendingMove.outcome as Exclude<Outcome, 'NONE'>].title : ''}
        subtitle={pendingMove?.teamName}
        maxWidth={480}
      >
        {pendingMove && (
          <Stack spacing={2}>
            <Alert
              severity={OUTCOME_CONFIRM[pendingMove.outcome as Exclude<Outcome, 'NONE'>].color}
              variant="outlined"
            >
              {OUTCOME_CONFIRM[pendingMove.outcome as Exclude<Outcome, 'NONE'>].consequence}
            </Alert>

            <TextField
              fullWidth
              size="small"
              multiline
              minRows={2}
              label="Motivo (opcional)"
              placeholder="Ej: descenso deportivo por posición final"
              value={moveNote}
              onChange={(e) => setMoveNote(e.target.value)}
              helperText="Queda guardado junto a la decisión, para poder justificarla después."
            />

            <Stack direction="row" spacing={1} justifyContent="flex-end">
              <Button onClick={() => setPendingMove(null)}>Cancelar</Button>
              <Button
                variant="contained"
                color={OUTCOME_CONFIRM[pendingMove.outcome as Exclude<Outcome, 'NONE'>].color}
                onClick={confirmMove}
                disabled={setOutcome.isPending}
              >
                {setOutcome.isPending ? 'Guardando…' : 'Confirmar'}
              </Button>
            </Stack>
          </Stack>
        )}
      </AppModal>
      <AppModal
        open={!!pendingRemoval}
        onClose={() => setPendingRemoval(null)}
        title="Quitar equipo de la competiciÃ³n"
        subtitle={pendingRemoval?.teamName}
        maxWidth={480}
      >
        {pendingRemoval && (
          <Stack spacing={2}>
            <Alert severity="error" variant="outlined">
              Se borra la inscripciÃ³n de {pendingRemoval.teamName} en {comp.name}: su plantilla,
              sus partidos, goles, tarjetas y sanciones de esta competiciÃ³n. El equipo y sus
              inscripciones en otras categorÃ­as no se tocan. No se puede deshacer.
            </Alert>
            <Stack direction="row" spacing={1} justifyContent="flex-end">
              <Button onClick={() => setPendingRemoval(null)}>Cancelar</Button>
              <Button
                variant="contained"
                color="error"
                onClick={confirmRemoval}
                disabled={removeRegistration.isPending}
              >
                {removeRegistration.isPending ? 'Quitandoâ€¦' : 'Quitar equipo'}
              </Button>
            </Stack>
          </Stack>
        )}
      </AppModal>
      <ReassignRegistrationModal target={reassignTarget} onClose={() => setReassignTarget(null)} />
      {teamInspector.node}
    </Box>
  );
};

export default AdminCompetitionDetail;
