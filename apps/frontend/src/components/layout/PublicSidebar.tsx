import {
  Box,
  Button,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import HomeRounded from '@mui/icons-material/HomeRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import LiveTvRounded from '@mui/icons-material/LiveTvRounded';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import BadgeRounded from '@mui/icons-material/BadgeRounded';
import HistoryRounded from '@mui/icons-material/HistoryRounded';
import NewspaperRounded from '@mui/icons-material/NewspaperRounded';
import MenuOpenRounded from '@mui/icons-material/MenuOpenRounded';
import LoginRounded from '@mui/icons-material/LoginRounded';
import { useLocation, useNavigate } from 'react-router-dom';
import { PUBLIC_TOPBAR_H } from './PublicTopbar';
import { useGlobalStore } from '@/store/useGlobalStore';
import { useSiteLogos } from '@/hooks/common/useSiteLogos';
import { ROUTES } from '@/routes/routes';
import { usePublicEditionsQuery, usePublicMatchesQuery } from '@/hooks/queries';
import { useRef, type ReactNode } from 'react';
import { RailIndicator } from './RailIndicator';
import { isComingSoon } from '@/routes/comingSoon';

export interface PublicNavItem {
  label: string;
  to: string;
  icon: ReactNode;
}

/** Recorrido público, en el orden en que le sirve al visitante. */
export const PUBLIC_NAV: PublicNavItem[] = [
  { label: 'Inicio', to: ROUTES.public.home, icon: <HomeRounded /> },
  { label: 'Competiciones', to: ROUTES.public.competitions, icon: <EmojiEventsRounded /> },
  { label: 'Histórico', to: ROUTES.public.history, icon: <HistoryRounded /> },
  { label: 'Calendario', to: ROUTES.public.schedule, icon: <CalendarMonthRounded /> },
  { label: 'En vivo', to: ROUTES.public.live, icon: <LiveTvRounded /> },
  { label: 'Estadísticas', to: ROUTES.public.stats, icon: <BarChartRounded /> },
  { label: 'Equipos', to: ROUTES.public.teams, icon: <GroupsRounded /> },
  { label: 'Noticias', to: ROUTES.public.news, icon: <NewspaperRounded /> },
  { label: 'Buscar jugador', to: ROUTES.public.playerSearch, icon: <BadgeRounded /> },
];

export const PUBLIC_SIDEBAR_WIDTH = 260;

interface Props {
  /** El panel se cierra al navegar: se abrió para ir a un lado, ya se fue. */
  onNavigate?: () => void;
  /** Cierra el panel desde su propio botón, sin tocar la barra de atrás. */
  onClose?: () => void;
}

/**
 * Panel de navegación del sitio público.
 *
 * No ocupa lugar: vive escondido y sale por encima del contenido cuando se
 * toca el botón de la barra superior. Eso es lo que le devuelve el ancho
 * completo de la pantalla a lo que el visitante vino a leer, que en un teléfono
 * en la cancha es todo lo que hay.
 *
 * Solo destinos: la marca, el interruptor de tema y la entrada a la sesión
 * viven en la barra superior, siempre a la vista sin abrir nada.
 *
 * El único dato que muestra por su cuenta es cuántos partidos hay en vivo,
 * porque es la respuesta que hace que alguien entre al sitio.
 */
export const PublicSidebar: React.FC<Props> = ({ onNavigate, onClose }) => {
  const { pathname } = useLocation();
  const listRef = useRef<HTMLUListElement>(null);
  const navigate = useNavigate();
  const isDark = useGlobalStore((s) => s.mode) === 'dark';
  const logos = useSiteLogos();
  const logoSrc = isDark ? logos.oscuro : logos.claro;

  /*
    Consultas compartidas con la portada y la pantalla de en vivo: react-query
    las resuelve por clave, así que acá no cuestan una petición nueva. El socket
    del layout las invalida cuando un partido arranca o termina.
  */
  const { data: editions = [] } = usePublicEditionsQuery();
  const active =
    editions.find((e: { status: string }) => e.status === 'ACTIVE') ?? editions[0];
  const { data: liveMatches = [] } = usePublicMatchesQuery(undefined, 'LIVE', active?.id);
  /*
    Hasta que la edición resuelve, la consulta vuelve sin acotar y trae partidos
    de temporadas viejas: el contador parpadearía con un número que no es el que
    muestran la portada ni la pantalla de en vivo.
  */
  const liveCount = active?.id ? liveMatches.length : 0;

  const go = (to: string) => {
    navigate(to);
    onNavigate?.();
  };

  return (
    <Box
      component="nav"
      aria-label="Navegación principal"
      sx={{
        width: PUBLIC_SIDEBAR_WIDTH,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        /*
          Velo, no panel: sale por encima del contenido y lo deja entrever. El
          desenfoque no es adorno — flota sobre lo que toque (tarjeta blanca,
          panel héroe, la foto de una competición) y sin él los rótulos se
          pierden sobre la mitad de esos fondos.
        */
        /*
          Opaco casi del todo, no medio velo: el panel sale por encima de la
          portada a pantalla completa, que es oscura, y con el velo flojo los
          rótulos quedaban grises sobre azul sin llegar a leerse.
        */
        bgcolor: 'var(--railScrimSolid)',


        borderRight: '1px solid',
        borderColor: 'var(--sidebarBorder)',
      }}
    >
      {/*
        La marca del panel, calcada de la barra superior: mismo alto, mismos
        márgenes y mismo orden. Como el panel entra tapando la barra, el logotipo
        que había arriba queda reemplazado por este mientras se desliza, en vez
        de quedar uno al lado del otro.
      */}
      <Stack
        direction="row"
        alignItems="center"
        sx={{
          minHeight: { xs: PUBLIC_TOPBAR_H.xs, md: PUBLIC_TOPBAR_H.md },
          px: { xs: 1, md: 2 },
          gap: { xs: 0.5, md: 1 },
          borderBottom: '1px solid',
          borderColor: 'var(--sidebarBorder)',
          flexShrink: 0,
        }}
      >
        <Tooltip title="Cerrar menú">
          <IconButton
            onClick={onClose}
            aria-label="Cerrar menú"
            sx={{ color: 'var(--sidebarText)' }}
          >
            <MenuOpenRounded />
          </IconButton>
        </Tooltip>

        <Stack
          direction="row"
          alignItems="center"
          spacing={{ xs: 1, md: 1.25 }}
          sx={{ minWidth: 0, px: 0.5, py: 0.5 }}
        >
          <Box
            component="img"
            src={logoSrc}
            alt=""
            sx={{
              width: { xs: 32, md: 38 },
              height: { xs: 32, md: 38 },
              borderRadius: logos.personalizado ? 0 : '50%',
              objectFit: 'contain',
              flexShrink: 0,
              boxShadow: isDark ? '0 0 0 1px rgba(255,255,255,0.12)' : 'none',
            }}
          />
          <Typography
            component="span"
            noWrap
            sx={{
              fontFamily: '"Plus Jakarta Sans", sans-serif',
              fontWeight: 800,
              fontSize: { xs: 15, md: 17 },
              letterSpacing: '-0.01em',
              color: 'var(--logo)',
            }}
          >
            Liga Lago Futsal
          </Typography>
        </Stack>
      </Stack>

      <List ref={listRef} sx={{ position: 'relative', flex: 1, px: 1.25, py: 1.5 }}>
        <RailIndicator containerRef={listRef} deps={[pathname]} />
        {PUBLIC_NAV.map((item) => {
          const isActive =
            item.to === ROUTES.public.home
              ? pathname === item.to
              : pathname === item.to || pathname.startsWith(`${item.to}/`);
          const soon = isComingSoon(item.to);
          // Una sección pendiente no anuncia partidos: el contador solo va en la que funciona.
          const isLiveItem = !soon && item.to === ROUTES.public.live && liveCount > 0;

          return (
            <ListItemButton
              key={item.to}
              onClick={() => go(item.to)}
              aria-current={isActive ? 'page' : undefined}
              data-nav-active={isActive ? 'true' : undefined}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                minHeight: 44,
                px: 1.5,
                color: isActive ? 'primary.main' : 'var(--sidebarText)',
                bgcolor: isActive ? 'var(--sidebarActiveBg)' : 'transparent',
                transition: 'background-color 0.16s ease, color 0.16s ease',
                '&:hover': {
                  bgcolor: isActive ? 'var(--sidebarActiveBg)' : 'var(--sidebarHover)',
                  color: isActive ? 'primary.main' : 'var(--logo)',
                },
                '&:hover .MuiListItemIcon-root': { transform: 'translateX(2px)' },
              }}
            >
              <ListItemIcon sx={{ minWidth: 0, mr: 1.75, color: 'inherit', transition: 'transform 0.2s', '& svg': { fontSize: 21 } }}>
                {item.icon}
              </ListItemIcon>

              <ListItemText
                primary={item.label}
                primaryTypographyProps={{
                  fontWeight: isActive ? 700 : 500,
                  fontSize: 14,
                  noWrap: true,
                }}
              />

              {soon && (
                <Typography
                  component="span"
                  sx={{
                    px: 0.875,
                    height: 20,
                    display: 'inline-flex',
                    alignItems: 'center',
                    borderRadius: 999,
                    bgcolor: 'warning.main',
                    color: 'warning.contrastText',
                    fontSize: 10.5,
                    fontWeight: 800,
                    letterSpacing: 0.3,
                    flexShrink: 0,
                  }}
                >
                  Pronto
                </Typography>
              )}

              {isLiveItem && (
                <Stack
                  direction="row"
                  alignItems="center"
                  spacing={0.625}
                  sx={{
                    px: 0.875,
                    height: 20,
                    borderRadius: 999,
                    bgcolor: 'var(--live)',
                    color: 'var(--liveOn)',
                    flexShrink: 0,
                  }}
                >
                  <Box
                    sx={{
                      width: 5,
                      height: 5,
                      borderRadius: '50%',
                      bgcolor: 'currentColor',
                      animation: 'pulse 1.4s infinite',
                    }}
                  />
                  <Typography
                    component="span"
                    sx={{
                      fontSize: 11,
                      fontWeight: 800,
                      lineHeight: 1,
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {liveCount}
                  </Typography>
                </Stack>
              )}
            </ListItemButton>
          );
        })}
      </List>

      {/*
        El acceso al panel administrativo cierra el menú, separado de los
        destinos públicos por una línea: no es un lugar más del recorrido, es la
        puerta de servicio. Antes ocupaba el rincón más visible de la barra
        superior, en un sitio que es para el público.
      */}
      <Box sx={{ p: 1.5, borderTop: '1px solid', borderColor: 'var(--sidebarBorder)' }}>
        <Button
          fullWidth
          variant="outlined"
          startIcon={<LoginRounded />}
          onClick={() => {
            navigate(ROUTES.login);
            onNavigate?.();
          }}
          sx={{ justifyContent: 'flex-start', px: 1.5, py: 1, fontSize: 14 }}
        >
          Apartado administrativo
        </Button>
      </Box>
    </Box>
  );
};
