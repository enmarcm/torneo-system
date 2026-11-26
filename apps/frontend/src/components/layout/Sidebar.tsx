import { Box, List, ListItemButton, ListItemIcon, ListItemText, Avatar, Typography, Tooltip, IconButton, Divider, useMediaQuery, useTheme } from '@mui/material';
import logoAzul from '@/assets/logo_azul.PNG';
import logoBlanco from '@/assets/logo.PNG';
import { useLocation, useNavigate, matchPath } from 'react-router-dom';
import { motion } from 'framer-motion';
import GridViewRounded from '@mui/icons-material/GridViewRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import SportsSoccerRounded from '@mui/icons-material/SportsSoccerRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import PersonRounded from '@mui/icons-material/PersonRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import CampaignRounded from '@mui/icons-material/CampaignRounded';
import NewspaperRounded from '@mui/icons-material/NewspaperRounded';
import BlockRounded from '@mui/icons-material/BlockRounded';
import FactCheckRounded from '@mui/icons-material/FactCheckRounded';
import DeleteSweepRounded from '@mui/icons-material/DeleteSweepRounded';
import ManageAccountsRounded from '@mui/icons-material/ManageAccountsRounded';
import PhotoLibraryRounded from '@mui/icons-material/PhotoLibraryRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import LightModeRounded from '@mui/icons-material/LightModeRounded';
import DarkModeRounded from '@mui/icons-material/DarkModeRounded';
import LogoutRounded from '@mui/icons-material/LogoutRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import { ROUTES } from '@/routes/routes';
import { useGlobalStore } from '@/store/useGlobalStore';
import { useAuthStore } from '@/store/useAuthStore';
import { getRoleLabel, type UserRole } from '@/utils/roles';
import type { ReactNode } from 'react';

interface NavItem {
  label: string;
  icon: ReactNode;
  to: string;
  /** Roles que ven la entrada. Es el mismo reparto que aplica el AppRouter. */
  roles: UserRole[];
}

const ADMIN_ONLY: UserRole[] = ['ADMIN'];
const MEDIA: UserRole[] = ['ADMIN', 'COMMUNITY_MANAGER'];
const SCORING: UserRole[] = ['ADMIN', 'SCOREKEEPER'];

const NAV_GROUPS: { label?: string; items: NavItem[] }[] = [
  {
    items: [
      { label: 'Resumen', icon: <GridViewRounded />, to: ROUTES.admin.dashboard, roles: ADMIN_ONLY },
    ],
  },
  {
    label: 'Torneos',
    items: [
      { label: 'Ediciones', icon: <EmojiEventsRounded />, to: ROUTES.admin.editions, roles: ADMIN_ONLY },
      { label: 'Competiciones', icon: <SportsSoccerRounded />, to: ROUTES.admin.competitions, roles: ADMIN_ONLY },
      { label: 'Programación', icon: <CalendarMonthRounded />, to: ROUTES.admin.schedule, roles: SCORING },
      { label: 'Historial y estadísticas', icon: <BarChartRounded />, to: ROUTES.admin.stats, roles: ADMIN_ONLY },
    ],
  },
  {
    label: 'Equipos y jugadores',
    items: [
      { label: 'Equipos', icon: <GroupsRounded />, to: ROUTES.admin.teams, roles: ADMIN_ONLY },
      { label: 'Jugadores', icon: <PersonRounded />, to: ROUTES.admin.players, roles: ADMIN_ONLY },
      { label: 'Bloqueos', icon: <BlockRounded />, to: ROUTES.admin.teamBlocks, roles: ADMIN_ONLY },
    ],
  },
  {
    label: 'Contenido del sitio',
    items: [
      { label: 'Noticias', icon: <NewspaperRounded />, to: ROUTES.admin.news, roles: MEDIA },
      { label: 'Publicidad', icon: <CampaignRounded />, to: ROUTES.admin.ads, roles: MEDIA },
      { label: 'Imágenes', icon: <PhotoLibraryRounded />, to: ROUTES.admin.media, roles: MEDIA },
    ],
  },
  {
    label: 'Sistema',
    items: [
      { label: 'Usuarios', icon: <ManageAccountsRounded />, to: ROUTES.admin.users, roles: ADMIN_ONLY },
      { label: 'Configuración', icon: <SettingsRounded />, to: ROUTES.admin.settings, roles: ADMIN_ONLY },
      { label: 'Auditoría', icon: <FactCheckRounded />, to: ROUTES.admin.audit, roles: ADMIN_ONLY },
      { label: 'Papelera', icon: <DeleteSweepRounded />, to: ROUTES.admin.trash, roles: ADMIN_ONLY },
    ],
  },
];

/** Salida al sitio público, disponible para todos los roles. */
const HOME_ITEM: NavItem = { label: 'Ir al inicio', icon: <HomeRounded />, to: ROUTES.public.home, roles: [] };

export const Sidebar: React.FC<{ onNavigate?: () => void }> = ({ onNavigate }) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const { sidebarCollapsed, mode, toggleMode } = useGlobalStore();
  const logoSrc = mode === 'dark' ? logoBlanco : logoAzul;
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);
  const expanded = isMobile || !sidebarCollapsed;
  const navGroups = NAV_GROUPS.map(({ label, items }) => ({
    label,
    items: items.filter((item) => user && item.roles.includes(user.role)),
  })).filter(({ items }) => items.length > 0);

  const isActive = (item: NavItem) => {
    if (item === HOME_ITEM) return false;
    const isRoot = item.to === '/admin';
    return !!matchPath({ path: item.to, end: isRoot }, pathname) ||
           (!isRoot && !!matchPath({ path: item.to + '/*', end: false }, pathname));
  };

  const renderItem = (item: NavItem) => {
    const active = isActive(item);
    const button = (
      <ListItemButton
        onClick={() => { navigate(item.to); onNavigate?.(); }}
        aria-label={item.label}
        aria-current={active ? 'page' : undefined}
        data-nav-active={active ? 'true' : undefined}
        sx={{
          borderRadius: expanded ? 1.5 : 1,
          py: 0.75,
          px: expanded ? 1.5 : 0.75,
          minHeight: { xs: 44, md: 36 },
          justifyContent: expanded ? 'flex-start' : 'center',
          color: active ? 'var(--text)' : 'var(--sidebarText)',
          bgcolor: active ? 'var(--sidebarActiveBg)' : 'transparent',
          transition: 'background-color 0.2s, color 0.2s',
          '&:hover': { bgcolor: active ? 'var(--sidebarActiveBg)' : 'var(--sidebarHover)' },
        }}
      >
        <ListItemIcon
          sx={{
            minWidth: 0,
            mr: expanded ? 1.5 : 0,
            color: active ? 'var(--primary)' : 'inherit',
            '& svg': { fontSize: 20 },
          }}
        >
          {item.icon}
        </ListItemIcon>
        {expanded && (
          <ListItemText
            primary={item.label}
            sx={{ my: 0 }}
            primaryTypographyProps={{ fontWeight: active ? 600 : 400, fontSize: 14, fontFamily: '"Inter", system-ui, sans-serif' }}
          />
        )}
      </ListItemButton>
    );

    return (
      <Box component="li" key={item.to}>
        {expanded ? button : <Tooltip title={item.label} placement="right" arrow>{button}</Tooltip>}
      </Box>
    );
  };

  const sidebarContent = (
    <Box
        sx={{
          width: expanded ? 240 : 64,
          maxWidth: '85vw',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          bgcolor: 'var(--sidebar)',
          color: 'var(--sidebarText)',
          borderRight: '1px solid var(--sidebarBorder)',
          overflow: 'hidden',
          '&::-webkit-scrollbar': { width: 4 },
          '&::-webkit-scrollbar-track': { bgcolor: 'transparent' },
          '&::-webkit-scrollbar-thumb': { bgcolor: 'var(--sidebarBorder)', borderRadius: 4 },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: expanded ? 2 : 1, py: 2, minHeight: 64, justifyContent: expanded ? 'flex-start' : 'center' }}>
          <Box
            component="img"
            alt="Liga Lago Futsal"
            src={logoSrc}
            sx={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              flexShrink: 0,
            }}
          />
          {expanded && (
            <Typography sx={{ color: 'var(--logo)', fontWeight: 700, fontFamily: '"Inter", system-ui, sans-serif', fontSize: 16 }} noWrap>
              Liga Lago Futsal
            </Typography>
          )}
        </Box>

        <Box
          component="nav"
          aria-label="Menú de administración"
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            px: expanded ? 1 : 0.5,
            pb: 1,
            '&::-webkit-scrollbar': { width: 3 },
            '&::-webkit-scrollbar-thumb': { bgcolor: 'var(--sidebarBorder)', borderRadius: 4 },
          }}
        >
          {navGroups.map(({ label, items }, index) => (
            <Box key={label ?? items[0].to} sx={{ mt: index > 0 ? (expanded ? 1.25 : 1) : 0 }}>
              {expanded && label && (
                <Typography component="h2" sx={{ px: 1.5, mb: 0.25, fontSize: 12, fontWeight: 700, color: 'var(--sidebarText)' }}>
                  {label}
                </Typography>
              )}
              {!expanded && index > 0 && <Divider sx={{ mx: 1.5, mb: 1, borderColor: 'var(--sidebarBorder)' }} />}
              <List disablePadding aria-label={label}>
                {items.map(renderItem)}
              </List>
            </Box>
          ))}
          <List disablePadding sx={{ mt: 1, pt: 1, borderTop: '1px solid var(--sidebarBorder)' }}>
            {renderItem(HOME_ITEM)}
          </List>
        </Box>

        {expanded && (
          <>
            <Divider sx={{ borderColor: 'var(--sidebarBorder)', mx: 1.5 }} />
            <Box sx={{ display: 'flex', flexDirection: 'column', px: 1, py: 0.75, gap: 0.25 }}>
              <ListItemButton onClick={toggleMode} sx={{ borderRadius: 1.5, color: 'var(--sidebarText)', px: 1.5, py: 0.5, minHeight: 36, '&:hover': { bgcolor: 'var(--sidebarHover)' } }}>
                <ListItemIcon sx={{ minWidth: 0, mr: 1.5, color: 'inherit', '& svg': { fontSize: 20 } }}>
                  {mode === 'dark' ? <LightModeRounded /> : <DarkModeRounded />}
                </ListItemIcon>
                <ListItemText primary={mode === 'dark' ? 'Modo claro' : 'Modo oscuro'} primaryTypographyProps={{ fontSize: 13, fontFamily: '"Inter", system-ui, sans-serif' }} />
              </ListItemButton>
            </Box>
            <Divider sx={{ borderColor: 'var(--sidebarBorder)', mx: 1.5 }} />
            {user && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1.25 }}>
                <Avatar sx={{ width: 30, height: 30, bgcolor: 'primary.main', fontWeight: 700, fontSize: 12, flexShrink: 0 }}>
                  {user.username?.[0]?.toUpperCase()}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ color: 'var(--logo)', fontSize: 12, fontWeight: 600, fontFamily: '"Inter", system-ui, sans-serif' }} noWrap>
                    {user.username.toUpperCase()}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: 'var(--sidebarText)' }}>
                    {getRoleLabel(user.role)}
                  </Typography>
                </Box>
                <Tooltip title="Cerrar sesi\u00f3n" placement="right" arrow>
                  <IconButton
                    aria-label="Cerrar sesión"
                    onClick={logout}
                    size="small"
                    sx={{ color: 'var(--sidebarText)', '&:hover': { color: 'var(--danger)', bgcolor: 'var(--sidebarHover)' }, flexShrink: 0, minWidth: 28, minHeight: 28 }}
                  >
                    <LogoutRounded sx={{ fontSize: 18 }} />
                  </IconButton>
                </Tooltip>
              </Box>
            )}
          </>
        )}
      </Box>
  );

  if (isMobile) return sidebarContent;

  return (
    <motion.div
      animate={{ width: expanded ? 240 : 64 }}
      transition={{ duration: 0.15, ease: 'easeInOut' }}
      initial={false}
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        height: '100vh',
        zIndex: 1200,
        overflow: 'hidden',
      }}
    >
      {sidebarContent}
    </motion.div>
  );
};
