import {
  Box,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/useAuthStore';
import { AppModal } from '@/components/ui/AppModal';
import { Crest } from '@/components/ui/Crest';
import { publicTeamPath, ROUTES } from '@/routes/routes';
import {
  TeamCompetitionModal,
  type TeamCompetitionTab,
  type TeamInspectionTarget,
} from './TeamCompetitionModal';
import { TeamPublicProfileContent } from './TeamPublicProfileContent';

export function useTeamQuickInspector(mode: 'public' | 'admin') {
  const navigate = useNavigate();
  const role = useAuthStore((s) => s.user?.role);
  const isAdmin = role === 'ADMIN';

  const [menuTarget, setMenuTarget] = useState<TeamInspectionTarget | null>(null);
  const [modalState, setModalState] = useState<{
    registrationId: string;
    initialTab: TeamCompetitionTab;
  } | null>(null);
  const [profileTeamId, setProfileTeamId] = useState<string | null>(null);

  const openTeamMenu = useCallback((target: TeamInspectionTarget) => {
    setMenuTarget(target);
  }, []);

  const openCompetitionModal = useCallback(
    (registrationId: string, initialTab: TeamCompetitionTab = 'stats') => {
      setModalState({ registrationId, initialTab });
    },
    [],
  );

  const openTeamProfile = useCallback(
    (teamId: string) => {
      if (mode === 'public') {
        navigate(publicTeamPath(teamId));
        return;
      }
      if (isAdmin) {
        navigate(ROUTES.admin.teamDetail.replace(':id', teamId));
        return;
      }
      // SCOREKEEPER no tiene acceso a /admin/equipos/:id: mostrar vista solo lectura.
      setProfileTeamId(teamId);
    },
    [mode, isAdmin, navigate],
  );

  const openFromMenu = (tab: TeamCompetitionTab) => {
    if (!menuTarget) return;
    const regId = menuTarget.registrationId;
    setMenuTarget(null);
    setModalState({ registrationId: regId, initialTab: tab });
  };

  const node = (
    <>
      <Menu
        anchorEl={menuTarget?.anchorEl ?? null}
        open={!!menuTarget}
        onClose={() => setMenuTarget(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        transformOrigin={{ vertical: 'top', horizontal: 'center' }}
        slotProps={{ paper: { sx: { minWidth: 256, borderRadius: 2.5 } } }}
      >
        {menuTarget && (
          <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Crest
                src={menuTarget.logoUrl ?? undefined}
                alt={menuTarget.teamName}
                variant="rounded"
                sx={{
                  width: 32,
                  height: 32,
                  fontSize: 13,
                  bgcolor: menuTarget.logoUrl ? 'transparent' : 'primary.soft',
                  color: 'primary.main',
                  '& img': { objectFit: 'contain' },
                }}
              >
                {menuTarget.teamName.charAt(0).toUpperCase()}
              </Crest>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                  {menuTarget.teamName}
                </Typography>
                {menuTarget.competitionName && (
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {menuTarget.competitionName}
                  </Typography>
                )}
              </Box>
            </Stack>
          </Box>
        )}

        <MenuItem onClick={() => openFromMenu('stats')}>
          <ListItemIcon><BarChartRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Estadísticas en esta competición</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => openFromMenu('schedule')}>
          <ListItemIcon><CalendarMonthRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Partidos programados</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => openFromMenu('roster')}>
          <ListItemIcon><GroupsRounded fontSize="small" /></ListItemIcon>
          <ListItemText>
            {mode === 'admin' && isAdmin ? 'Editar plantilla' : 'Plantilla'}
          </ListItemText>
        </MenuItem>
        <Divider />
        <MenuItem
          onClick={() => {
            if (!menuTarget) return;
            const teamId = menuTarget.teamId;
            setMenuTarget(null);
            openTeamProfile(teamId);
          }}
        >
          <ListItemIcon><EmojiEventsRounded fontSize="small" /></ListItemIcon>
          <ListItemText>Ver equipo y sus torneos</ListItemText>
        </MenuItem>
      </Menu>

      {modalState && (
        <TeamCompetitionModal
          open
          registrationId={modalState.registrationId}
          initialTab={modalState.initialTab}
          mode={mode}
          onClose={() => setModalState(null)}
          onOpenTeamProfile={openTeamProfile}
        />
      )}

      {profileTeamId && (
        <AppModal
          open
          onClose={() => setProfileTeamId(null)}
          title="Equipo y torneos"
          subtitle="Vista de consulta"
          maxWidth={920}
        >
          <TeamPublicProfileContent
            teamId={profileTeamId}
            mode="admin"
            onSelectMatch={(match) => {
              setProfileTeamId(null);
              navigate(ROUTES.admin.matchDetail.replace(':id', match.id));
            }}
          />
        </AppModal>
      )}
    </>
  );

  return {
    openTeamMenu,
    openCompetitionModal,
    openTeamProfile,
    node,
  };
}
