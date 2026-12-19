import { Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import { useState } from 'react';
import type { Competition } from '@/api/competitions.api';
import { useCompetitionQuery, useStandingsQuery } from '@/hooks/queries';
import { useRemoveRegistration } from '@/hooks/mutations';
import { useToast } from '@/hooks/common/useToast';
import { extractErrorMessage } from '@/api/axios';
import { useAuthStore } from '@/store/useAuthStore';
import { getDivisionLabel } from '@/utils/statusLabels';
import { AppModal } from '@/components/ui/AppModal';
import { Crest } from '@/components/ui/Crest';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState, StandingsSkeleton } from '@/components/ui/LoadingState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { StandingsTable } from './StandingsTable';
import { ReassignRegistrationModal, type ReassignRegistrationTarget } from './ReassignRegistrationModal';
import { useTeamQuickInspector } from './useTeamQuickInspector';

interface Props {
  competition: Competition;
  onClose: () => void;
}

export const CompetitionOverviewModal: React.FC<Props> = ({ competition, onClose }) => {
  const detail = useCompetitionQuery(competition.id);
  const standings = useStandingsQuery(competition.id);
  const teamInspector = useTeamQuickInspector('admin');
  const isAdmin = useAuthStore((s) => s.user?.role === 'ADMIN');
  const removeRegistration = useRemoveRegistration();
  const toast = useToast();
  // Equipo pendiente de quitar de esta competición. Pide confirmación.
  const [pendingRemoval, setPendingRemoval] = useState<{ id: string; name: string } | null>(null);
  const [reassignTarget, setReassignTarget] = useState<ReassignRegistrationTarget | null>(null);
  const confirmRemoval = async () => {
    if (!pendingRemoval) return;
    try {
      await removeRegistration.mutateAsync(pendingRemoval.id);
      toast.success(`${pendingRemoval.name} quitado de la competición`);
      setPendingRemoval(null);
    } catch (e) {
      toast.error(extractErrorMessage(e));
    }
  };
  const registrations = [...(detail.data?.registrations ?? [])].sort((a, b) =>
    a.team.name.localeCompare(b.team.name, 'es'),
  );

  return (
    <AppModal
      open
      onClose={onClose}
      title={competition.name}
      subtitle={getDivisionLabel(competition.divisionLevel) || competition.division || undefined}
      maxWidth={1040}
    >
      <Stack spacing={3}>
        <Stack direction="row" spacing={1}>
          <StatusBadge status={competition.format} />
          <StatusBadge status={detail.data?.status ?? competition.status} />
        </Stack>
        <Box component="section" aria-label="Equipos de la competición">
          <Typography variant="h4" sx={{ mb: 2 }}>
            Equipos inscritos{detail.data ? ` (${registrations.length})` : ''}
          </Typography>
          {detail.isPending ? <LoadingState rows={3} /> : detail.isError ? (
            <ErrorState title="No pudimos cargar los equipos" onRetry={() => void detail.refetch()} retrying={detail.isFetching} />
          ) : registrations.length === 0 ? (
            <EmptyState compact title="Todavía no hay equipos inscritos" description="Los equipos aparecerán aquí cuando se inscriban en esta competición." />
          ) : (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 3 }}>
              {registrations.map((registration) => (
                <Stack key={registration.id} direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Stack
                  component={ButtonBase}
                  onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
                    teamInspector.openTeamMenu({
                      anchorEl: e.currentTarget,
                      teamId: registration.team.id,
                      registrationId: registration.id,
                      teamName: registration.team.name,
                      logoUrl: registration.team.logoUrl,
                      competitionId: competition.id,
                      competitionName: competition.name,
                    })
                  }
                  aria-label={`Ver opciones de ${registration.team.name}`}
                  direction="row"
                  alignItems="center"
                  spacing={1.5}
                  sx={{ py: 1.5, flex: 1, textAlign: 'left', minWidth: 0, '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}
                >
                  <Crest src={registration.team.logoUrl ?? undefined} alt={registration.team.name} sx={{ width: 40, height: 40, bgcolor: 'background.default', color: 'text.secondary', '& img': { objectFit: 'contain' } }}>
                    {registration.team.name.charAt(0)}
                  </Crest>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{registration.team.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{registration.roster.length} jugadores</Typography>
                  </Box>
                  <StatusBadge status={registration.status} />
                </Stack>
                {isAdmin && (
                  <>
                    <Tooltip title="Cambiar de torneo o categoría">
                      <IconButton
                        color="primary"
                        aria-label={`Cambiar ${registration.team.name} de competición`}
                        onClick={() =>
                          setReassignTarget({
                            teamId: registration.team.id,
                            teamName: registration.team.name,
                            registrationId: registration.id,
                          })
                        }
                      >
                        <SwapHorizRounded />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Quitar de esta competición">
                      <IconButton
                        color="error"
                        aria-label={`Quitar ${registration.team.name} de la competición`}
                        onClick={() => setPendingRemoval({ id: registration.id, name: registration.team.name })}
                      >
                        <DeleteOutlineRounded />
                      </IconButton>
                    </Tooltip>
                  </>
                )}
                </Stack>
              ))}
            </Box>
          )}
        </Box>
        <Box component="section" aria-label="Tabla de posiciones" sx={{ minWidth: 0 }}>
          {standings.isPending ? <StandingsSkeleton rows={4} /> : standings.isError ? (
            <ErrorState title="No pudimos cargar la tabla de posiciones" onRetry={() => void standings.refetch()} retrying={standings.isFetching} />
          ) : (
            <>
              {!standings.data?.length && <Typography variant="h4" sx={{ mb: 2 }}>Tabla de posiciones</Typography>}
              <StandingsTable
                rows={standings.data ?? []}
                ghostTeams={registrations.map((registration) => ({ ...registration.team, registrationId: registration.id }))}
                onTeamAction={teamInspector.openTeamMenu}
                competitionId={competition.id}
                competitionName={competition.name}
              />
            </>
          )}
        </Box>
      </Stack>
      {teamInspector.node}
      <Dialog open={!!pendingRemoval} onClose={() => setPendingRemoval(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Quitar {pendingRemoval?.name}</DialogTitle>
        <DialogContent>
          <Alert severity="error" variant="outlined">
            Se borra su inscripción en {competition.name}: plantilla, partidos, goles, tarjetas y
            sanciones de esta competición. El equipo y sus otras categorías no se tocan. No se puede deshacer.
          </Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingRemoval(null)}>Cancelar</Button>
          <Button variant="contained" color="error" onClick={confirmRemoval} disabled={removeRegistration.isPending}>
            {removeRegistration.isPending ? 'Quitando…' : 'Quitar equipo'}
          </Button>
        </DialogActions>
      </Dialog>
      <ReassignRegistrationModal target={reassignTarget} onClose={() => setReassignTarget(null)} />
    </AppModal>
  );
};
