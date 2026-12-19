import {
  Box,
  Container,
  Grid2 as Grid,
  Card,
  Stack,
  Typography,
  Button,
  Tabs,
  Tab,
  Chip,
  ButtonBase,
} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { Crest } from '@/components/ui/Crest';
import { MatchLoader } from '@/components/ui/MatchLoader';
import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  usePublicStandingsQuery,
  usePublicGroupsQuery,
  useBracketQuery,
  usePublicRegistrationsQuery,
} from '@/hooks/queries';
import { usePublicScope } from '@/hooks/common/usePublicScope';
import { PublicScopeFilters } from '@/components/sport/PublicScopeFilters';
import { CompetitionSectionTabs } from '@/components/sport/CompetitionSectionTabs';
import { getCompetitionAgeGroup, AGE_GROUP_LABELS } from '@/utils/competitionMeta';
import type { Competition } from '@/api/competitions.api';
import { CompetitionCard } from '@/components/sport/CompetitionCard';
import { StandingsTable } from '@/components/sport/StandingsTable';
import { BracketView } from '@/components/sport/BracketView';
import { useTeamQuickInspector } from '@/components/sport/useTeamQuickInspector';
import { EmptyState } from '@/components/ui/EmptyState';
import { AdSlot } from '@/components/ui/AdSlot';
import { ROUTES } from '@/routes/routes';

type View = 'table' | 'groups' | 'bracket';

interface PublicGroup {
  id: string;
  name: string;
  registrations: Array<{ id: string; team: { id: string; name: string; logoUrl: string | null } }>;
}

const PublicCompetitions: React.FC = () => {
  const navigate = useNavigate();
  const scope = usePublicScope();
  const teamInspector = useTeamQuickInspector('public');

  // Aquí siempre se mira una competición concreta: sin elección, la primera.
  const [selectedAgeGroup, setSelectedAgeGroup] = useState<Competition['ageGroup']>('ADULT');
  const ageGroup = scope.competition ? getCompetitionAgeGroup(scope.competition) : selectedAgeGroup;
  const sectionCompetitions = scope.competitions.filter((c) => getCompetitionAgeGroup(c) === ageGroup);
  const competition = scope.competition ?? sectionCompetitions[0];
  const cid = competition?.id;
  const isCup = competition?.format === 'GROUPS_KNOCKOUT';

  const [view, setView] = useState<View>('table');
  const activeView: View = isCup ? view : 'table';

  const [groupId, setGroupId] = useState('');
  const { data: groups = [] } = usePublicGroupsQuery(isCup ? (cid ?? '') : '');
  const { data: bracket = [] } = useBracketQuery(isCup ? (cid ?? '') : '');
  const { data: standings = [], isLoading } = usePublicStandingsQuery(
    cid ?? '',
    activeView === 'groups' ? groupId || undefined : undefined,
  );

  /* Para la tabla vacía: los inscritos en orden alfabético, con guiones, hasta el primer resultado. */
  const { data: registrations = [] } = usePublicRegistrationsQuery(scope.editionId || undefined, cid);
  const ghostTeams = useMemo(() => registrations.map((r) => ({ ...r.team, registrationId: r.id })), [registrations]);

  const groupList = groups as PublicGroup[];
  const selectedGroup = useMemo(
    () => groupList.find((g) => g.id === groupId) ?? groupList[0],
    [groupList, groupId],
  );

  return (
    <Container maxWidth="xl" sx={{ pt: 2, pb: 4 }}>
      {/*
        El encabezado se comía media pantalla antes de mostrar un solo dato: un
        "Volver", un título, un subtítulo y recién después los filtros. El nombre
        del torneo lo dice su propia portada, con la foto que cargó el admin.
      */}
      <Typography component="h1" variant="h2" sx={{ mb: 1 }}>Competiciones</Typography>
      <Button
        startIcon={<ArrowBackRounded />}
        onClick={() => navigate(ROUTES.public.home)}
        size="small"
        sx={{ mb: 1.5, color: 'text.secondary' }}
      >
        Volver
      </Button>

      <CompetitionSectionTabs value={ageGroup} competitions={scope.competitions} onChange={(next) => {
        setSelectedAgeGroup(next);
        scope.setCompetitionId('');
        setView('table');
        setGroupId('');
      }} />

      <PublicScopeFilters
        editions={scope.editions}
        editionId={scope.editionId}
        onEditionChange={(id) => { setSelectedAgeGroup(ageGroup); scope.setEditionId(id); }}
        isCurrentEdition={scope.isCurrentEdition}
        competitions={sectionCompetitions}
        competitionId={cid ?? ''}
        onCompetitionChange={(id) => {
          scope.setCompetitionId(id);
          setView('table');
          setGroupId('');
        }}
        allowAll={false}
      />

      {scope.isLoading ? <MatchLoader /> : !competition ? (
        <EmptyState
          variant="table"
          title={`Todavía no hay competiciones de ${AGE_GROUP_LABELS[ageGroup].toLowerCase()}`}
          description="Cuando arranque la edición vas a ver aquí las tablas de cada torneo."
        />
      ) : (
        <>
          <Box sx={{ mb: 2.5 }}>
            <CompetitionCard competition={competition} compact />
          </Box>

          {isCup && (
            <Tabs
              value={activeView}
              onChange={(_, v: View) => setView(v)}
              sx={{ mb: 2, minHeight: 40, '& .MuiTab-root': { minHeight: 40, textTransform: 'none' } }}
            >
              <Tab value="table" label="Tabla general" />
              <Tab value="groups" label="Grupos" />
              <Tab value="bracket" label="Llaves" />
            </Tabs>
          )}

          {/* El contenido de la pestaña elegida entra con un leve ascenso. */}
          <Box key={activeView} className="llf-rise">
          {activeView === 'bracket' ? (
            <BracketView
              rounds={bracket}
              onTeamClick={teamInspector.openTeamMenu}
              competitionId={cid}
              competitionName={competition?.name}
            />
          ) : activeView === 'groups' ? (
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 4 }}>
                <Card sx={{ p: 2 }}>
                  <Typography variant="h6" sx={{ mb: 1.5, fontWeight: 800 }}>
                    Grupos
                  </Typography>
                  <Stack spacing={1}>
                    {groupList.length === 0 && (
                      <Typography variant="body2" color="text.secondary">
                        Todavía no se sortearon los grupos.
                      </Typography>
                    )}
                    {groupList.map((g) => (
                      <Box
                        key={g.id}
                        onClick={() => setGroupId(g.id)}
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          cursor: 'pointer',
                          border: '1px solid',
                          borderColor: selectedGroup?.id === g.id ? 'primary.main' : 'divider',
                          bgcolor: selectedGroup?.id === g.id ? 'primary.soft' : 'transparent',
                        }}
                      >
                        <Stack
                          direction="row"
                          alignItems="center"
                          justifyContent="space-between"
                          sx={{ mb: 1 }}
                        >
                          <Typography sx={{ fontWeight: 700 }}>{g.name}</Typography>
                          <Chip size="small" variant="outlined" label={`${g.registrations.length}`} />
                        </Stack>
                        <Stack spacing={0.5}>
                          {g.registrations.map((r) => (
                            <ButtonBase
                              key={r.id}
                              type="button"
                              aria-label={`Ver opciones de ${r.team.name}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                teamInspector.openTeamMenu({
                                  anchorEl: event.currentTarget,
                                  teamId: r.team.id,
                                  registrationId: r.id,
                                  teamName: r.team.name,
                                  logoUrl: r.team.logoUrl,
                                  competitionId: cid,
                                  competitionName: competition?.name,
                                });
                              }}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
                              }}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'flex-start',
                                gap: 1,
                                minHeight: 44,
                                minWidth: 0,
                                px: 0.75,
                                mx: -0.75,
                                borderRadius: 1.5,
                                textAlign: 'left',
                                color: 'primary.main',
                                overflowWrap: 'anywhere',
                                '&:hover': { bgcolor: 'action.hover' },
                                '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
                              }}
                            >
                              <Crest
                                src={r.team.logoUrl ?? undefined}
                                sx={{ width: 20, height: 20, fontSize: 10, flexShrink: 0 }}
                              >
                                {r.team.name[0]}
                              </Crest>
                              <Typography variant="body2" sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>
                                {r.team.name}
                              </Typography>
                            </ButtonBase>
                          ))}
                        </Stack>
                      </Box>
                    ))}
                  </Stack>
                </Card>
              </Grid>
              <Grid size={{ xs: 12, md: 8 }}>
                {isLoading ? (
                  <MatchLoader />
                ) : (
                  <StandingsTable
                    rows={standings}
                    ghostTeams={ghostTeams}
                    onTeamAction={teamInspector.openTeamMenu}
                    competitionId={cid}
                    competitionName={competition?.name}
                  />
                )}
              </Grid>
            </Grid>
          ) : isLoading ? (
            <MatchLoader />
          ) : (
            <StandingsTable
              rows={standings}
              ghostTeams={ghostTeams}
              onTeamAction={teamInspector.openTeamMenu}
              competitionId={cid}
              competitionName={competition?.name}
            />
          )}
          </Box>
        </>
      )}

      {teamInspector.node}
      <AdSlot placement="STANDINGS" sx={{ mt: 4 }} />
    </Container>
  );
};

export default PublicCompetitions;
