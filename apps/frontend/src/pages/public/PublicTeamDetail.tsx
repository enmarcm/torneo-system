import { Box, Button, Container, Stack, Typography } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usePublicTeamProfileQuery } from '@/hooks/queries';
import { Crest } from '@/components/ui/Crest';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { AdSlot } from '@/components/ui/AdSlot';
import { MatchLoader } from '@/components/ui/MatchLoader';
import { ErrorState } from '@/components/ui/ErrorState';
import { TeamPublicProfileContent } from '@/components/sport/TeamPublicProfileContent';
import { ROUTES } from '@/routes/routes';

const PublicTeamDetail: React.FC = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const query = usePublicTeamProfileQuery(id);
  const data = query.data;

  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Button
        startIcon={<ArrowBackRounded />}
        onClick={() => navigate(ROUTES.public.teams)}
        sx={{ mb: 2, color: 'text.secondary' }}
      >
        Volver a equipos
      </Button>

      {query.isPending ? (
        <MatchLoader />
      ) : query.isError || !data || !id ? (
        <ErrorState
          title="No pudimos cargar el equipo"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2.5}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            sx={{ mb: 3.5 }}
          >
            <Crest
              src={data.team.logoUrl ?? undefined}
              alt={data.team.name}
              variant="rounded"
              sx={{
                width: { xs: 64, sm: 72 },
                height: { xs: 64, sm: 72 },
                flexShrink: 0,
                bgcolor: data.team.logoUrl ? 'transparent' : 'primary.soft',
                color: 'primary.main',
                fontWeight: 800,
                fontSize: 28,
                '& img': { objectFit: 'contain' },
              }}
            >
              {data.team.name.charAt(0).toUpperCase()}
            </Crest>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography component="h1" variant="h2" sx={{ overflowWrap: 'anywhere' }}>
                  {data.team.name}
                </Typography>
                <StatusBadge status={data.team.status} />
              </Stack>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                {data.totals.tournaments} {data.totals.tournaments === 1 ? 'torneo' : 'torneos'} ·{' '}
                {data.totals.matchesPlayed}{' '}
                {data.totals.matchesPlayed === 1 ? 'partido jugado' : 'partidos jugados'}
              </Typography>
            </Box>
          </Stack>

          <TeamPublicProfileContent
            teamId={id}
            mode="public"
            initialCompetitionId={searchParams.get('c') ?? undefined}
          />
        </>
      )}

      <AdSlot placement="TEAMS" sx={{ mt: 4 }} />
    </Container>
  );
};

export default PublicTeamDetail;
