import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Chip,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { AppModal } from '@/components/ui/AppModal';
import { LoadingState } from '@/components/ui/LoadingState';
import { SaveButton } from '@/components/ui/SaveButton';
import { useCompetitionsQuery, useEditionsQuery, useTeamRegistrationsQuery } from '@/hooks/queries';
import { useReassignRegistration } from '@/hooks/mutations';
import { useToast } from '@/hooks/common/useToast';
import { extractErrorMessage } from '@/api/axios';
import type { Competition } from '@/api/competitions.api';
import {
  AGE_GROUP_LABELS,
  getCompetitionSubtitle,
  getCompetitionTags,
  sortCompetitions,
} from '@/utils/competitionMeta';
import { getStatusColor, getStatusLabel } from '@/utils/statusLabels';
import { reassignBlockedReason } from '@/utils/batchRegistrations';

export interface ReassignRegistrationTarget {
  teamId: string;
  teamName: string;
  registrationId?: string;
}

interface Props {
  target: ReassignRegistrationTarget | null;
  onClose: () => void;
}

export const ReassignRegistrationModal: React.FC<Props> = ({ target, onClose }) => {
  const toast = useToast();
  const reassign = useReassignRegistration();
  const [sourceRegId, setSourceRegId] = useState('');
  const [targetCompId, setTargetCompId] = useState('');

  const {
    data: teamRegs = [],
    isLoading: loadingRegs,
    error: regsError,
    refetch: refetchRegs,
  } = useTeamRegistrationsQuery(target?.teamId, !!target);
  const {
    data: competitions = [],
    isLoading: loadingComps,
    error: compsError,
    refetch: refetchComps,
  } = useCompetitionsQuery();
  const { data: editions = [] } = useEditionsQuery();

  useEffect(() => {
    setSourceRegId(target?.registrationId ?? '');
    setTargetCompId('');
    reassign.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.teamId, target?.registrationId]);

  useEffect(() => {
    if (target && !target.registrationId && !sourceRegId && teamRegs.length === 1) {
      setSourceRegId(teamRegs[0].id);
    }
  }, [target, sourceRegId, teamRegs]);

  const editionMap = useMemo(
    () => new Map(editions.map((e) => [e.id, e])),
    [editions],
  );

  const sourceReg = useMemo(
    () => teamRegs.find((r) => r.id === sourceRegId) ?? null,
    [teamRegs, sourceRegId],
  );

  const editionLabel = (editionId: string) => {
    const edition = editionMap.get(editionId);
    if (!edition) return 'Sin edición';
    return edition.name.includes(String(edition.year))
      ? edition.name
      : `${edition.name} (${edition.year})`;
  };

  const sortedCompetitions = useMemo(() => {
    const byEdition = new Map<string, Competition[]>();
    for (const c of competitions) {
      const list = byEdition.get(c.editionId) ?? [];
      list.push(c);
      byEdition.set(c.editionId, list);
    }
    const orderedEditions = Array.from(byEdition.keys()).sort((a, b) => {
      if (sourceReg) {
        if (a === sourceReg.competition.editionId && b !== sourceReg.competition.editionId) return -1;
        if (b === sourceReg.competition.editionId && a !== sourceReg.competition.editionId) return 1;
      }
      const ea = editionMap.get(a);
      const eb = editionMap.get(b);
      const yearDiff = (eb?.year ?? 0) - (ea?.year ?? 0);
      if (yearDiff !== 0) return yearDiff;
      return (ea?.name ?? '').localeCompare(eb?.name ?? '', 'es');
    });
    return orderedEditions.flatMap((edId) => sortCompetitions(byEdition.get(edId) ?? []));
  }, [competitions, editionMap, sourceReg]);

  const targetComp = useMemo(
    () => sortedCompetitions.find((c) => c.id === targetCompId) ?? null,
    [sortedCompetitions, targetCompId],
  );

  const activePlayers = useMemo(
    () => (sourceReg ? sourceReg.roster.filter((r) => r.status === 'ACTIVE').length : 0),
    [sourceReg],
  );
  const matchCount =
    (sourceReg?._count?.homeMatches ?? 0) + (sourceReg?._count?.awayMatches ?? 0);

  const blocked =
    sourceReg && targetComp ? reassignBlockedReason(targetComp, sourceReg, teamRegs) : null;

  const loading = loadingRegs || loadingComps;
  const loadError = regsError || compsError;

  const handleClose = () => {
    if (!reassign.isPending) onClose();
  };

  const handleSubmit = async () => {
    if (!sourceReg || !targetComp || blocked || reassign.isPending) return;
    try {
      const res = await reassign.mutateAsync({
        registrationId: sourceReg.id,
        competitionId: targetComp.id,
      });
      const parts = [
        `${target?.teamName ?? 'Equipo'} movido a ${res.competition.name}`,
        `plantilla conservada (${res.preservedPlayers} ${res.preservedPlayers === 1 ? 'jugador' : 'jugadores'})`,
      ];
      if (res.clearedMatches > 0) {
        parts.push(
          `${res.clearedMatches} ${res.clearedMatches === 1 ? 'partido limpiado' : 'partidos limpiados'}`,
        );
      }
      toast.success(parts.join(' · '));
      onClose();
    } catch (e) {
      toast.error(extractErrorMessage(e));
    }
  };

  return (
    <AppModal
      open={!!target}
      onClose={handleClose}
      title="Cambiar de torneo o categoría"
      subtitle={target?.teamName}
      maxWidth={560}
    >
      {target && (
        <Stack spacing={2}>
          {loadError && (
            <Alert
              severity="error"
              action={
                <Button
                  color="inherit"
                  onClick={() => {
                    void refetchRegs();
                    void refetchComps();
                  }}
                >
                  Reintentar
                </Button>
              }
            >
              No pudimos cargar las inscripciones o las competiciones disponibles.
            </Alert>
          )}

          {loading ? (
            <LoadingState rows={3} />
          ) : (
            <>
              {!target.registrationId ? (
                teamRegs.length === 0 ? (
                  <Alert severity="info" variant="outlined">
                    Este equipo todavía no está inscrito en ninguna competición.
                  </Alert>
                ) : (
                  <TextField
                    select
                    fullWidth
                    label="Inscripción actual a mover"
                    value={sourceRegId}
                    onChange={(e) => {
                      setSourceRegId(e.target.value);
                      setTargetCompId('');
                    }}
                  >
                    {teamRegs.map((reg) => {
                      const count = reg.roster.filter((entry) => entry.status === 'ACTIVE').length;
                      return (
                        <MenuItem key={reg.id} value={reg.id}>
                          {reg.competition.name} · {editionLabel(reg.competition.editionId)} ·{' '}
                          {AGE_GROUP_LABELS[reg.competition.ageGroup]} ({count}{' '}
                          {count === 1 ? 'jugador' : 'jugadores'})
                        </MenuItem>
                      );
                    })}
                  </TextField>
                )
              ) : (
                sourceReg && (
                  <Card variant="outlined" sx={{ p: 2, bgcolor: 'var(--surface2)', boxShadow: 'none' }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
                      Inscripción actual
                    </Typography>
                    <Typography sx={{ fontWeight: 600 }}>
                      {sourceReg.competition.name} · {editionLabel(sourceReg.competition.editionId)}
                    </Typography>
                    <Stack direction="row" useFlexGap flexWrap="wrap" spacing={0.5} sx={{ mt: 1 }}>
                      {getCompetitionTags(sourceReg.competition).map((tag) => (
                        <Chip
                          key={tag.label}
                          size="small"
                          label={tag.label}
                          color={tag.color}
                          variant="outlined"
                        />
                      ))}
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`${activePlayers} ${activePlayers === 1 ? 'jugador activo' : 'jugadores activos'}`}
                      />
                      <Chip
                        size="small"
                        variant="outlined"
                        label={`${matchCount} ${matchCount === 1 ? 'partido' : 'partidos'}`}
                      />
                    </Stack>
                  </Card>
                )
              )}

              {teamRegs.length > 0 && (
                <>
                  <Autocomplete
                    options={sortedCompetitions}
                    value={targetComp}
                    disabled={!sourceReg || reassign.isPending || !!loadError}
                    groupBy={(c) => editionLabel(c.editionId)}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    getOptionLabel={(c) =>
                      [c.name, getCompetitionSubtitle(c)].filter(Boolean).join(' · ')
                    }
                    getOptionDisabled={(c) =>
                      !sourceReg || !!reassignBlockedReason(c, sourceReg, teamRegs)
                    }
                    onChange={(_event, selected) => setTargetCompId(selected?.id ?? '')}
                    noOptionsText="No hay competiciones disponibles"
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Torneo o categoría destino"
                        placeholder="Selecciona la competición destino"
                      />
                    )}
                    renderOption={(props, c) => {
                      const { key, ...optionProps } = props;
                      const reason = sourceReg
                        ? reassignBlockedReason(c, sourceReg, teamRegs)
                        : null;
                      return (
                        <Box component="li" key={c.id} {...optionProps} sx={{ alignItems: 'flex-start' }}>
                          <Box sx={{ minWidth: 0, py: 0.75 }}>
                            <Typography sx={{ fontWeight: 600, fontSize: 14, overflowWrap: 'anywhere' }}>
                              {c.name}
                            </Typography>
                            <Stack direction="row" useFlexGap sx={{ mt: 0.5, flexWrap: 'wrap', gap: 0.5 }}>
                              {getCompetitionTags(c).map((tag) => (
                                <Chip
                                  key={tag.label}
                                  size="small"
                                  label={tag.label}
                                  color={tag.color}
                                  variant="outlined"
                                />
                              ))}
                              {c.status !== 'ACTIVE' && (
                                <Chip
                                  size="small"
                                  label={getStatusLabel(c.status)}
                                  color={getStatusColor(c.status)}
                                />
                              )}
                            </Stack>
                            {reason && (
                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                                {reason}
                              </Typography>
                            )}
                          </Box>
                        </Box>
                      );
                    }}
                  />
                  <Typography variant="body2" color="text.secondary">
                    Un club puede tener varios equipos en juveniles/menores, pero solo una división activa por liga en categoría libre.
                  </Typography>
                </>
              )}

              {sourceReg && targetComp && (
                <Stack spacing={1.25}>
                  {matchCount > 0 ? (
                    <Alert severity="warning" variant="outlined">
                      Se eliminarán {matchCount}{' '}
                      {matchCount === 1 ? 'partido' : 'partidos'}, sus cruces de grupo o eliminatoria y sus estadísticas acumuladas en{' '}
                      <strong>{sourceReg.competition.name}</strong>. La plantilla completa ({activePlayers}{' '}
                      {activePlayers === 1 ? 'jugador activo' : 'jugadores activos'}) se conservará en{' '}
                      <strong>{targetComp.name}</strong>.
                    </Alert>
                  ) : (
                    <Alert severity="info" variant="outlined">
                      <strong>{target.teamName}</strong> pasará de{' '}
                      <strong>{sourceReg.competition.name}</strong> a{' '}
                      <strong>{targetComp.name}</strong> conservando su plantilla completa ({activePlayers}{' '}
                      {activePlayers === 1 ? 'jugador activo' : 'jugadores activos'}).
                    </Alert>
                  )}

                  {sourceReg.competition.ageGroup !== targetComp.ageGroup && (
                    <Alert severity="info" variant="outlined">
                      Este cambio mueve la inscripción de{' '}
                      <strong>{AGE_GROUP_LABELS[sourceReg.competition.ageGroup]}</strong> a{' '}
                      <strong>{AGE_GROUP_LABELS[targetComp.ageGroup]}</strong> y transferirá los pases de sus jugadores activos al apartado destino. Si algún jugador pertenece a otro club en{' '}
                      {AGE_GROUP_LABELS[targetComp.ageGroup]}, el cambio se bloqueará hasta liberarlo.
                    </Alert>
                  )}

                  {activePlayers > targetComp.maxPlayers && (
                    <Alert severity="warning" variant="outlined">
                      La plantilla tiene {activePlayers} jugadores activos y el cupo máximo de{' '}
                      <strong>{targetComp.name}</strong> es {targetComp.maxPlayers}. Se conservarán todos los jugadores, pero no podrás sumar más hasta ajustar el cupo.
                    </Alert>
                  )}
                </Stack>
              )}

              <Stack
                direction={{ xs: 'column-reverse', sm: 'row' }}
                spacing={1.5}
                justifyContent="flex-end"
                sx={{ pt: 1 }}
              >
                <Button disabled={reassign.isPending} onClick={handleClose}>
                  Cancelar
                </Button>
                <SaveButton
                  loading={reassign.isPending}
                  busyLabel="Reasignando…"
                  error={reassign.isError}
                  disabled={!sourceReg || !targetComp || !!blocked || !!loadError}
                  onClick={handleSubmit}
                >
                  Confirmar cambio
                </SaveButton>
              </Stack>
            </>
          )}
        </Stack>
      )}
    </AppModal>
  );
};
