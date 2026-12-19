export const ROUTES = {
  login: '/login',
  admin: {
    dashboard: '/admin',
    editions: '/admin/ediciones',
    editionDetail: '/admin/ediciones/:id',
    competitions: '/admin/competiciones',
    competitionDetail: '/admin/competiciones/:id',
    teams: '/admin/equipos',
    teamDetail: '/admin/equipos/:id',
    teamBlocks: '/admin/bloqueos',
    players: '/admin/jugadores',
    playerDetail: '/admin/jugadores/:id',
    schedule: '/admin/programacion',
    matchDetail: '/admin/partidos/:id',
    stats: '/admin/estadisticas',
    ads: '/admin/publicidad',
    news: '/admin/noticias',
    media: '/admin/imagenes',
    users: '/admin/usuarios',
    audit: '/admin/auditoria',
    trash: '/admin/papelera',
    settings: '/admin/configuracion',
  },
  team: {
    home: '/equipo',
    players: '/equipo/jugadores',
    squads: '/equipo/plantillas',
    matches: '/equipo/partidos',
    stats: '/equipo/estadisticas',
    history: '/equipo/historial',
    historyDetail: '/equipo/historial/:id',
  },
  public: {
    home: '/',
    competitions: '/competiciones',
    /** Archivo de torneos ya finalizados, por año y edición. */
    history: '/historico',
    stats: '/estadisticas',
    teams: '/equipos',
    teamDetail: '/equipos/:id',
    schedule: '/calendario',
    news: '/noticias',
    newsDetail: '/noticias/:slug',
    live: '/en-vivo',
    /** Ficha de un jugador, buscada por su cédula. */
    playerSearch: '/jugador',
    /** Páginas legales editables desde el panel: términos, privacidad, cookies… */
    legal: '/legal/:slug',
  },
} as const;

/**
 * Pantallas de partidos y tablas: mientras baja su código, el loader es el de
 * la cancha con reflectores (MatchLoader) y no el balón del resto del sitio.
 */
const MATCH_ROUTES: string[] = [
  ROUTES.public.live,
  ROUTES.public.schedule,
  ROUTES.public.competitions,
  ROUTES.public.history,
  ROUTES.public.stats,
  ROUTES.team.matches,
  ROUTES.team.stats,
  ROUTES.team.history,
  ROUTES.admin.schedule,
  ROUTES.admin.stats,
];
export const isMatchRoute = (pathname: string) =>
  MATCH_ROUTES.some((r) => pathname === r || pathname.startsWith(r + '/'));

/** URL pública de una página legal a partir de su slug. */
export const legalPath = (slug: string) => ROUTES.public.legal.replace(':slug', slug);

/** URL pública del perfil de un equipo (torneos y programaciones). */
export const publicTeamPath = (id: string) => ROUTES.public.teamDetail.replace(':id', id);
