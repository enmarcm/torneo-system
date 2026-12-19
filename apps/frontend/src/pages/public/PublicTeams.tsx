import {
  Box,
  Container,
  Grid2 as Grid,
  Card,
  Stack,
  Typography,
  Button,
  Chip,
} from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import { Crest } from '@/components/ui/Crest';
import { useNavigate } from 'react-router-dom';
import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { usePublicRegistrationsQuery } from '@/hooks/queries';
import { usePublicScope } from '@/hooks/common/usePublicScope';
import { PublicScopeFilters } from '@/components/sport/PublicScopeFilters';
import { CompetitionHeading } from '@/components/sport/CompetitionHeading';
import { EmptyState } from '@/components/ui/EmptyState';
import { AdSlot } from '@/components/ui/AdSlot';
import { publicTeamPath, ROUTES } from '@/routes/routes';
import type { PublicRegistration } from '@/api/public.api';

const PublicTeams: React.FC = () => {
  const navigate = useNavigate();
  const scope = usePublicScope();

  const { data: registrations = [] } = usePublicRegistrationsQuery(scope.editionId);

  /** Cada competición con los equipos que se inscribieron en ella. */
  const sections = useMemo(
    () =>
      scope.visibleCompetitions.map((competition) => ({
        competition,
        teams: registrations.filter((r: PublicRegistration) => r.competitionId === competition.id),
      })),
    [scope.visibleCompetitions, registrations],
  );

  const totalTeams = sections.reduce((acc, s) => acc + s.teams.length, 0);

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Button
        startIcon={<ArrowBackRounded />}
        onClick={() => navigate(ROUTES.public.home)}
        sx={{ mb: 1, color: 'text.secondary' }}
      >
        Volver
      </Button>
      <Typography component="h1" variant="h2" sx={{ mb: 0.5 }}>
        Equipos
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        {scope.edition
          ? `Clubes inscritos en ${scope.edition.name}, competición por competición.`
          : 'Clubes inscritos, competición por competición.'}
      </Typography>

      <PublicScopeFilters
        editions={scope.editions}
        editionId={scope.editionId}
        onEditionChange={scope.setEditionId}
        isCurrentEdition={scope.isCurrentEdition}
        competitions={scope.competitions}
        competitionId={scope.competitionId}
        onCompetitionChange={scope.setCompetitionId}
      />

      {sections.length === 0 ? (
        <EmptyState
          icon={<GroupsRounded sx={{ fontSize: 32 }} />}
          title="Todavía no hay competiciones"
          description="Cuando se abra la edición vas a ver aquí los equipos de cada torneo."
        />
      ) : totalTeams === 0 ? (
        <EmptyState
          variant="bench"
          seats={6}
          filled={0}
          title="Sin equipos inscritos"
          description="Todavía no hay clubes inscritos en esta selección. Cuando la liga los cargue, aparecen acá con su escudo."
        />
      ) : (
        <Stack spacing={5}>
          {sections.map(({ competition, teams }) => (
            <Box key={competition.id}>
              <CompetitionHeading
                competition={competition}
                count={`${teams.length} ${teams.length === 1 ? 'equipo' : 'equipos'}`}
              />
              {teams.length === 0 ? (
                <EmptyState
                  variant="bench"
                  compact
                  seats={6}
                  filled={0}
                  title="Todavía no hay equipos inscritos en esta competición"
                />
              ) : (
                <Grid container spacing={2}>
                  {teams.map((r: PublicRegistration, i: number) => (
                    <Grid size={{ xs: 6, sm: 6, md: 4, lg: 3 }} key={r.id}>
                      <Card
                        component={motion.div}

                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.2) }}
                        className="llf-cardlink"
                        role="button"
                        tabIndex={0}
                        aria-label={`Ver equipo ${r.team.name}`}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            navigate(`${publicTeamPath(r.team.id)}?c=${competition.id}`);
                          }
                        }}
                        sx={{ p: { xs: 1.75, sm: 3 }, height: '100%', textAlign: 'center', cursor: 'pointer' }}
                        onClick={() => navigate(`${publicTeamPath(r.team.id)}?c=${competition.id}`)}
                      >
                        <Crest
                          src={r.team.logoUrl ?? undefined}
                          sx={{
                            width: { xs: 52, sm: 64 },
                            height: { xs: 52, sm: 64 },
                            mx: 'auto',
                            mb: { xs: 1.25, sm: 2 },
                            bgcolor: 'primary.soft',
                            color: 'primary.main',
                            fontWeight: 800,
                            fontSize: 24,
                          }}
                        >
                          {r.team.name[0]}
                        </Crest>
                        <Typography variant="h4" sx={{ mb: 0.5, fontSize: { xs: 15, sm: undefined }, overflowWrap: 'anywhere' }}>
                          {r.team.name}
                        </Typography>
                        {r.group && (
                          <Chip size="small" variant="outlined" label={r.group.name} sx={{ mt: 0.5 }} />
                        )}
                      </Card>
                    </Grid>
                  ))}
                </Grid>
              )}
            </Box>
          ))}
        </Stack>
      )}

      <AdSlot placement="TEAMS" sx={{ mt: 4 }} />
    </Container>
  );
};

export default PublicTeams;
