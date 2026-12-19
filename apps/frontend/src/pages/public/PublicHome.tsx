import { Box, Container, Grid2 as Grid, Card, Chip, Stack, Typography, Button } from '@mui/material';
import TodayRounded from '@mui/icons-material/TodayRounded';
import StarRounded from '@mui/icons-material/StarRounded';
import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import dayjs from 'dayjs';
import {
  usePublicEditionsQuery,
  usePublicCompetitionsQuery,
  usePublicMatchesQuery,
  usePublicMatchQuery,
  usePublicNewsQuery,
} from '@/hooks/queries';
import { MatchCard } from '@/components/sport/MatchCard';
import { LiveScoreboard } from '@/components/sport/LiveScoreboard';
import { useTeamQuickInspector } from '@/components/sport/useTeamQuickInspector';
import { PublicHero } from '@/components/sport/PublicHero';
import { CompetitionCard } from '@/components/sport/CompetitionCard';
import { AppModal } from '@/components/ui/AppModal';
import { AdSlot } from '@/components/ui/AdSlot';
import { LoadingState, MatchCardSkeleton } from '@/components/ui/LoadingState';
import { ErrorState } from '@/components/ui/ErrorState';
import { EmptyState } from '@/components/ui/EmptyState';
import { NextMatchRow } from '@/components/sport/NextMatchRow';
import { ROUTES } from '@/routes/routes';
import { isComingSoon } from '@/routes/comingSoon';
import { AGE_GROUP_LABELS, getCompetitionAgeGroup, sortCompetitions, getCompetitionShortLabel } from '@/utils/competitionMeta';
import type { Edition, Competition, Match } from '@/api/public.api';
import { ARTICLE_KIND_LABEL } from '@/api/news.api';

const PublicHome: React.FC = () => {
  const navigate = useNavigate();
  const teamInspector = useTeamQuickInspector('public');
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const editionsQuery = usePublicEditionsQuery();
  const editions: Edition[] = editionsQuery.data ?? [];
  const active: Edition | undefined = editions.find((e: Edition) => e.status === 'ACTIVE') ?? editions[0];
  const compsQuery = usePublicCompetitionsQuery(active?.id);
  const comps = sortCompetitions((compsQuery.data ?? []) as Competition[]);
  const liveQuery = usePublicMatchesQuery(undefined, 'LIVE', active?.id);
  const liveMatches: Match[] = liveQuery.data ?? [];
  /*
    El visitante llega "justo después del pitazo final" a preguntar cómo quedó,
    así que lo primero que tiene que haber es un resultado. Antes la portada
    consultaba solo LIVE y SCHEDULED: el partido que acababa de terminar
    desaparecía del sitio en el momento de mayor tráfico.
  */
  /*
    Los de hoy van sin filtro de estado y en orden de hora: el que está por
    empezar, el que se está jugando y el que ya terminó son la misma jornada y
    el visitante los lee de corrido.
  */
  const todayQuery = usePublicMatchesQuery(undefined, undefined, active?.id, {
    day: 'today',
    limit: 8,
  });
  const todayMatches: Match[] = todayQuery.data ?? [];
  const todayIds = new Set(todayMatches.map((m: Match) => m.id));

  // Las tres últimas publicaciones. La portada las muestra como adelanto; el
  // apartado completo vive en /noticias.
  const latestNews = usePublicNewsQuery({ limit: 3 }).data ?? [];

  /*
    Destacados: los que el administrador marcó con el check al ponerles día y
    hora. Es la curaduría de la liga sobre su propio fixture.
  */
  const featuredQuery = usePublicMatchesQuery(undefined, undefined, active?.id, {
    featured: true,
    limit: 20,
  });
  /*
    "De la semana" se resuelve acá porque la API no sabe acotar por semana: un
    destacado dentro de tres meses no es la respuesta que alguien vino a buscar
    hoy. La ventana arranca al comienzo de HOY, no en este instante: un
    destacado de esta tarde cuya hora ya pasó sigue siendo el partido de la
    semana, y con `upcoming` se caía de la lista al dar la hora.

    Tampoco se descarta por estar en la columna de hoy. Que aparezca en las dos
    es correcto: una dice qué se juega hoy y la otra cuál eligió destacar la
    liga, y esconderlo de la segunda hacía que destacar un partido de hoy no
    tuviera ningún efecto visible.
  */
  const weekStart = dayjs().startOf('day');
  const weekEnd = dayjs().add(7, 'day').endOf('day');
  const featuredWeek: Match[] = (featuredQuery.data ?? [])
    .filter((m: Match) => {
      if (!m.scheduledAt) return false;
      const at = dayjs(m.scheduledAt);
      return !at.isBefore(weekStart) && !at.isAfter(weekEnd);
    })
    .slice(0, 6);

  const finishedQuery = usePublicMatchesQuery(undefined, 'FINISHED', active?.id, {
    limit: 8,
    order: 'desc',
  });
  // Lo de hoy ya tiene su columna: la última jornada muestra lo anterior.
  const finished: Match[] = (finishedQuery.data ?? [])
    .filter((m: Match) => !todayIds.has(m.id))
    .slice(0, 4);

  /*
    Sin esto las cuatro consultas caían a `[]` ante cualquier fallo, así que
    "cargando", "el servidor no responde" y "todavía no hay partidos" se veían
    exactamente igual: una frase gris diciendo que no hay nada. En un sitio que
    se presenta como la fuente oficial, afirmar que no hay partidos porque falló
    la red es peor que no decir nada.
  */
  const failed =
    editionsQuery.isError ||
    compsQuery.isError ||
    liveQuery.isError ||
    featuredQuery.isError ||
    finishedQuery.isError ||
    todayQuery.isError;
  const retryAll = () => {
    void editionsQuery.refetch();
    void compsQuery.refetch();
    void liveQuery.refetch();
    void featuredQuery.refetch();
    void finishedQuery.refetch();
    void todayQuery.refetch();
  };

  /*
    El listado no trae los eventos, así que el detalle abría siempre con el
    historial vacío incluso en un partido con cuatro goles cargados.
  */
  const detailQuery = usePublicMatchQuery(selectedMatch?.id);
  const detailedMatch: Match | null = detailQuery.data ?? selectedMatch;

  const competitionLabel = (m: Match) =>
    m.competition ? getCompetitionShortLabel(m.competition) : undefined;

  return (
    <Box>
      {/*
        La portada va fuera del contenedor y sin margen: ocupa el ancho entero y
        arranca pegada arriba, por detrás de la barra superior.
      */}
      {active ? (
        <PublicHero
          editionName={active.name}
          seasonNumber={active.seasonNumber}
          liveCount={liveMatches.length}
        >
          <AdSlot
            placement="HOME_BANNER"
            label="Espacio publicitario"
            priority
            showNavigation
            onDark
            sx={{ width: '100%', maxWidth: 1080, '& img': { objectFit: 'contain' } }}
          />
        </PublicHero>
      ) : <Container maxWidth="xl" sx={{ pt: 3 }}>
        <Typography component="h1" variant="h2">Liga Lago Futsal</Typography>
        <Typography color="text.secondary" variant="body2" sx={{ mt: 0.75 }}>Partidos, resultados y posiciones de la liga.</Typography>
      </Container>}

      <Container maxWidth="xl" sx={{ pt: { xs: 2, md: 2.5 }, pb: { xs: 3, md: 4 } }}>
        {failed ? (
          <ErrorState
            title="No pudimos cargar la jornada"
            message="El sitio no está pudiendo hablar con el servidor de la liga. Los resultados que veas abajo pueden estar desactualizados."
            onRetry={retryAll}
          />
        ) : null}

        {liveMatches.length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
              <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: 'var(--live)', animation: 'pulse 1.4s infinite' }} />
              <Typography variant="h4" component="h2">En vivo ahora</Typography>
              <Box sx={{ flex: 1 }} />
              {!isComingSoon(ROUTES.public.live) && (
                <Button size="small" endIcon={<ArrowForwardRounded />} sx={{ flexShrink: 0, whiteSpace: 'nowrap', minHeight: 40 }} onClick={() => navigate(ROUTES.public.live)}>
                  Ver todos
                </Button>
              )}
            </Stack>
            <Grid container spacing={2}>
              {liveMatches.map((m: Match) => (
                <Grid size={{ xs: 12, md: 6 }} key={m.id}>
                  <MatchCard
                    match={m}
                    competitionLabel={competitionLabel(m)}
                    onClick={() => setSelectedMatch(m)}
                    onTeamClick={teamInspector.openTeamMenu}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        {/*
          Las dos preguntas del día, una al lado de la otra: qué se juega hoy y
          cuáles son los partidos que la liga eligió destacar esta semana.
          Apiladas empujaban todo fuera de la primera pantalla del teléfono.
        */}
        <Grid container spacing={2.5} sx={{ mt: 0.5 }}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
              <TodayRounded sx={{ fontSize: 20, color: 'primary.main' }} />
              <Typography variant="h4" component="h2">Partidos de hoy</Typography>
              {todayMatches.length > 0 && (
                <Chip
                  size="small"
                  label={todayMatches.length}
                  color="primary"
                  sx={{ height: 20, fontSize: 11, fontWeight: 700 }}
                />
              )}
              <Box sx={{ flex: 1 }} />
              <Button size="small" endIcon={<ArrowForwardRounded />} sx={{ flexShrink: 0, whiteSpace: 'nowrap', minHeight: 40 }} onClick={() => navigate(ROUTES.public.schedule)}>
                Ver calendario
              </Button>
            </Stack>
            {todayQuery.isLoading ? (
              <MatchCardSkeleton count={3} />
            ) : todayMatches.length === 0 ? (
              <EmptyState
                variant="court"
                compact
                title="Hoy no se juega"
                extra={<NextMatchRow editionId={active?.id} />}
              />
            ) : (
              <Stack spacing={1.5}>
                {todayMatches.map((m: Match) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    compact
                    competitionLabel={competitionLabel(m)}
                    onClick={() => setSelectedMatch(m)}
                    onTeamClick={teamInspector.openTeamMenu}
                  />
                ))}
              </Stack>
            )}
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
              <StarRounded sx={{ fontSize: 20, color: 'var(--accent)' }} />
              <Typography variant="h4" component="h2">Destacados de la semana</Typography>
              <Box sx={{ flex: 1 }} />
              <Button size="small" endIcon={<ArrowForwardRounded />} sx={{ flexShrink: 0, whiteSpace: 'nowrap', minHeight: 40 }} onClick={() => navigate(ROUTES.public.schedule)}>
                Ver calendario
              </Button>
            </Stack>
            {featuredQuery.isLoading ? (
              <MatchCardSkeleton count={3} />
            ) : featuredWeek.length === 0 ? (
              <EmptyState
                variant="court"
                compact
                title="Sin destacados esta semana"
                description="La liga marca los partidos clave de cada fecha. Cuando los elija, aparecen acá."
              />
            ) : (
              <Stack spacing={1.5}>
                {featuredWeek.map((m: Match) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    compact
                    competitionLabel={competitionLabel(m)}
                    showStatus={false}
                    onClick={() => setSelectedMatch(m)}
                    onTeamClick={teamInspector.openTeamMenu}
                  />
                ))}
              </Stack>
            )}
          </Grid>
        </Grid>

        {/*
          Los resultados no se van de la portada: el visitante llega "justo
          después del pitazo final" a preguntar cómo quedó. Lo de hoy ya está
          arriba, así que acá queda lo anterior.
        */}
        {finished.length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
              <Typography variant="h4" component="h2">Última jornada</Typography>
              <Box sx={{ flex: 1 }} />
              <Button size="small" endIcon={<ArrowForwardRounded />} sx={{ flexShrink: 0, whiteSpace: 'nowrap', minHeight: 40 }} onClick={() => navigate(ROUTES.public.schedule)}>
                Ver todos
              </Button>
            </Stack>
            <Grid container spacing={2}>
              {finished.map((m: Match) => (
                <Grid size={{ xs: 12, sm: 6, md: 3 }} key={m.id}>
                  <MatchCard
                    match={m}
                    compact
                    competitionLabel={competitionLabel(m)}
                    onClick={() => setSelectedMatch(m)}
                  />
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        <AdSlot placement="HOME_INLINE" sx={{ mt: 3 }} />

        {latestNews.length > 0 && (
          <Box sx={{ mt: 3 }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.5 }}>
              <Typography variant="h4" component="h2">Noticias y fichas</Typography>
              <Box sx={{ flex: 1 }} />
              <Button size="small" endIcon={<ArrowForwardRounded />} sx={{ flexShrink: 0, whiteSpace: 'nowrap', minHeight: 40 }} onClick={() => navigate(ROUTES.public.news)}>
                Ver todas
              </Button>
            </Stack>
            <Grid container spacing={2}>
              {latestNews.map((a) => (
                <Grid size={{ xs: 12, sm: 6, md: 4 }} key={a.id}>
                  <Card
                    className="llf-cardlink"
                    sx={{
                      height: '100%',
                      overflow: 'hidden',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                    onClick={() => navigate(`/noticias/${a.slug}`)}
                  >
                    {a.coverUrl && (
                      <Box
                        component="img"
                        src={a.coverUrl}
                        alt=""
                        sx={{ width: '100%', height: 140, objectFit: 'cover', display: 'block' }}
                      />
                    )}
                    <Box sx={{ p: 2 }}>
                      <Chip
                        size="small"
                        label={ARTICLE_KIND_LABEL[a.kind]}
                        variant="outlined"
                        sx={{ height: 20, fontSize: 11, fontWeight: 700, mb: 1 }}
                      />
                      <Typography variant="h4" sx={{ mb: 0.5 }}>{a.title}</Typography>
                      {a.summary && (
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          sx={{
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}
                        >
                          {a.summary}
                        </Typography>
                      )}
                    </Box>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        <Box sx={{ mt: 3 }}>
          <Typography variant="h4" component="h2" sx={{ mb: 1.5 }}>Competiciones</Typography>
          <Grid container spacing={3}>
            {(['YOUTH', 'ADULT'] as const).map((ageGroup) => {
              const groupCompetitions = comps.filter((c) => getCompetitionAgeGroup(c) === ageGroup);
              return (
                <Grid size={{ xs: 12, md: 6 }} key={ageGroup}>
                  <Box component="section" aria-labelledby={`home-competitions-${ageGroup}`}>
                    <Typography id={`home-competitions-${ageGroup}`} variant="h4" component="h3" sx={{ mb: 1.5 }}>
                      {AGE_GROUP_LABELS[ageGroup]}
                    </Typography>
                    {compsQuery.isLoading ? <LoadingState rows={1} height={148} /> : (
                      <Stack spacing={2}>
                        {groupCompetitions.map((c) => (
                          <CompetitionCard
                            key={c.id}
                            competition={c}
                            compact
                            onClick={() => navigate(`${ROUTES.public.competitions}?c=${c.id}`)}
                          />
                        ))}
                        {!compsQuery.isError && groupCompetitions.length === 0 && (
                          <Typography color="text.secondary" variant="body2">
                            No hay competiciones de {AGE_GROUP_LABELS[ageGroup].toLowerCase()} en esta edición.
                          </Typography>
                        )}
                      </Stack>
                    )}
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      </Container>

      <AppModal
        open={!!selectedMatch}
        onClose={() => setSelectedMatch(null)}
        title={selectedMatch ? `${selectedMatch.homeRegistration.team.name} vs ${selectedMatch.awayRegistration.team.name}` : ''}
        subtitle={
          selectedMatch
            ? [competitionLabel(selectedMatch), selectedMatch.venue ?? 'Sede por confirmar']
                .filter(Boolean)
                .join(' · ')
            : undefined
        }
        maxWidth={640}
      >
        {detailedMatch && (
          <Stack spacing={2}>
            <LiveScoreboard match={detailedMatch} size="lg" onTeamClick={teamInspector.openTeamMenu} />
            <AdSlot placement="MATCH_DETAIL" />
          </Stack>
        )}
      </AppModal>
      {teamInspector.node}
    </Box>
  );
};

export default PublicHome;
