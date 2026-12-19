import { Card, Box, Typography, Stack, ButtonBase } from '@mui/material';
import SportsSoccerRounded from '@mui/icons-material/SportsSoccerRounded';
import StyleRounded from '@mui/icons-material/StyleRounded';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Crest } from '@/components/ui/Crest';
import { LIVE_REFETCH_MS } from '@/hooks/queries';
import { getStatusLabel } from '@/utils/statusLabels';
import { formatTime, formatDateTimeOrPending, UNSCHEDULED_LABEL } from '@/utils/formatDate';
import { getCompetitionShortLabel } from '@/utils/competitionMeta';
import { joinMatchRoom, leaveMatchRoom, getSocket } from '@/lib/socket';
import type { Match, MatchEvent } from '@/api/matches.api';
import type { TeamInspectionTarget } from './TeamCompetitionModal';

interface Props {
  match: Match;
  showFeed?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onTeamClick?: (target: TeamInspectionTarget) => void;
}

export const LiveScoreboard: React.FC<Props> = ({ match, showFeed = true, size = 'md', onTeamClick }) => {
  const [score, setScore] = useState({ home: match.homeScore, away: match.awayScore });
  const [status, setStatus] = useState(match.status);
  const [events, setEvents] = useState<MatchEvent[]>(match.events ?? []);

  useEffect(() => {
    setScore({ home: match.homeScore, away: match.awayScore });
    setStatus(match.status);
    if (match.events) setEvents(match.events);
  }, [match]);

  /*
    El gol entra desde arriba, en naranja, y vuelve al rojo del vivo. Se cuenta
    cada cambio para forzar el remonte del dígito; el primer render no salta.
  */
  const [bump, setBump] = useState({ home: 0, away: 0 });
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setBump((b) => ({ home: b.home + 1, away: b.away }));
  }, [score.home]);
  useEffect(() => {
    if (first.current) return;
    setBump((b) => ({ home: b.home, away: b.away + 1 }));
  }, [score.away]);

  useEffect(() => {
    joinMatchRoom(match.id);
    const s = getSocket();
    const onUpdate = (p: { matchId: string; homeScore?: number; awayScore?: number; status?: string }) => {
      if (p.matchId !== match.id) return;
      setScore((cur) => ({ home: p.homeScore ?? cur.home, away: p.awayScore ?? cur.away }));
      if (p.status) setStatus(p.status as Match['status']);
    };
    const onEvent = (p: {
      matchId: string;
      type: string;
      minute: number;
      playerId?: string;
      playerName?: string | null;
    }) => {
      if (p.matchId !== match.id) return;
      const [firstName, ...rest] = (p.playerName ?? '').split(' ');
      setEvents((cur) => [
        {
          id: `tmp-${Date.now()}`,
          type: p.type as MatchEvent['type'],
          minute: p.minute,
          playerId: p.playerId ?? null,
          teamRegistrationId: '',
          player: p.playerName ? { id: p.playerId ?? '', firstName, lastName: rest.join(' ') } : null,
        } as MatchEvent,
        ...cur,
      ]);
    };
    s.on('match:update', onUpdate);
    s.on('match:event', onEvent);
    return () => {
      leaveMatchRoom(match.id);
      s.off('match:update', onUpdate);
      s.off('match:event', onEvent);
    };
  }, [match.id]);

  const reduceMotion = useReducedMotion();
  const isLive = status === 'LIVE';
  /*
    Un partido que todavía no se jugó no tiene marcador. Mostrar "0 : 0" a 64px
    lo hace parecer un empate consumado, y es justo el dato que alguien después
    repite en un grupo de WhatsApp. En su lugar va cuándo y dónde se juega.
  */
  const notPlayedYet = status === 'SCHEDULED' || status === 'POSTPONED';
  const isFinished = status === 'FINISHED';
  const scoreSize = size === 'lg' ? 64 : size === 'md' ? 48 : 32;

  return (
    <Card sx={{ p: { xs: 2, sm: 3 }, overflow: 'hidden' }}>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          {match.competition && (
            <Typography
              variant="caption"
              sx={{ display: 'block', fontWeight: 800, color: 'primary.main' }}
              noWrap
            >
              {getCompetitionShortLabel(match.competition)}
            </Typography>
          )}
          <Typography
            variant="caption"
            color="text.secondary"
            // Sede y hora pueden ser largas: se parten en dos líneas antes que perder la hora con "…".
            sx={{ display: 'block', fontWeight: 600, overflowWrap: 'anywhere' }}
          >
            {match.venue ?? 'Sede por confirmar'} ·{' '}
            {match.scheduledAt ? formatTime(match.scheduledAt) : UNSCHEDULED_LABEL}
          </Typography>
        </Box>
        {isLive ? (
          <Box
            component={motion.div}
            animate={undefined}
            transition={{ duration: 1.4, repeat: Infinity }}
            sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, pl: 1.25, pr: 0.875, py: 0.5, borderRadius: 999, bgcolor: 'var(--live)', color: 'var(--liveOn)', fontSize: 12, fontWeight: 700 }}
          >
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: 'currentColor' }} />
            EN VIVO
            {/*
              El anillo se llena en el mismo tiempo que tarda el refresco de
              respaldo: la espera se ve, no se sufre. Si el socket trae el gol
              antes, el marcador cambia igual; el anillo solo dice "esto se
              está actualizando".
            */}
            <Box
              component="svg"
              viewBox="0 0 22 22"
              aria-hidden
              sx={{ width: 16, height: 16, transform: 'rotate(-90deg)', flexShrink: 0 }}
            >
              <circle cx="11" cy="11" r="8" fill="none" stroke="currentColor" strokeWidth="2.5" opacity="0.3" />
              <Box
                component="circle"
                cx="11"
                cy="11"
                r="8"
                sx={{
                  fill: 'none',
                  stroke: 'currentColor',
                  strokeWidth: 2.5,
                  strokeLinecap: 'round',
                  strokeDasharray: 50.3,
                  strokeDashoffset: 50.3,
                  animation: reduceMotion ? 'none' : `llfSweep ${LIVE_REFETCH_MS}ms linear infinite`,
                }}
              />
            </Box>
          </Box>
        ) : (
          <StatusBadge status={status} />
        )}
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)', gap: { xs: 1, sm: 2 }, alignItems: 'center' }}>
        {onTeamClick ? (
          <ButtonBase
            type="button"
            aria-label={`Opciones de ${match.homeRegistration.team.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onTeamClick({
                anchorEl: e.currentTarget,
                teamId: match.homeRegistration.team.id,
                registrationId: match.homeRegistration.id,
                teamName: match.homeRegistration.team.name,
                logoUrl: match.homeRegistration.team.logoUrl,
                competitionId: match.competitionId,
                competitionName: match.competition ? getCompetitionShortLabel(match.competition) : undefined,
              });
            }}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 0,
              p: 0.75,
              borderRadius: 2,
              transition: 'background-color 0.15s ease',
              '&:hover': { bgcolor: 'action.hover' },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
            }}
          >
            <Crest alt={match.homeRegistration.team.name} src={match.homeRegistration.team.logoUrl ?? undefined} sx={{ width: { xs: 44, sm: 64 }, height: { xs: 44, sm: 64 }, mb: 1 }}>
              {match.homeRegistration.team.name[0]}
            </Crest>
            <Typography sx={{ fontWeight: 600, textAlign: 'center', fontSize: { xs: 13, sm: 15 }, overflowWrap: 'anywhere' }}>{match.homeRegistration.team.name}</Typography>
          </ButtonBase>
        ) : (
          <Stack alignItems="center" sx={{ minWidth: 0 }}>
            <Crest alt={match.homeRegistration.team.name} src={match.homeRegistration.team.logoUrl ?? undefined} sx={{ width: { xs: 44, sm: 64 }, height: { xs: 44, sm: 64 }, mb: 1 }}>
              {match.homeRegistration.team.name[0]}
            </Crest>
            <Typography sx={{ fontWeight: 600, textAlign: 'center', fontSize: { xs: 13, sm: 15 }, overflowWrap: 'anywhere' }}>{match.homeRegistration.team.name}</Typography>
          </Stack>
        )}

        <Stack alignItems="center" sx={{ minWidth: { xs: 0, sm: 120 }, width: { xs: 104, sm: 'auto' }, overflowWrap: 'anywhere' }}>
          {/*
            El marcador cambia solo por socket. Sin `aria-live` el cambio ocurre
            en silencio: quien escucha la pantalla nunca se entera del gol.
          */}
          {notPlayedYet ? (
            <Stack alignItems="center" spacing={0.5}>
              <Typography
                sx={{
                  fontFamily: '"Plus Jakarta Sans", sans-serif',
                  fontWeight: 800,
                  fontSize: Math.round(scoreSize * 0.42),
                  color: 'text.secondary',
                  lineHeight: 1,
                }}
              >
                VS
              </Typography>
              <Typography variant="body2" align="center" sx={{ fontWeight: 600 }}>
                {formatDateTimeOrPending(match.scheduledAt)}
              </Typography>
              {match.venue && (
                <Typography variant="caption" color="text.secondary" align="center">
                  {match.venue}
                </Typography>
              )}
            </Stack>
          ) : (
            <Typography
              aria-live={isLive ? 'polite' : 'off'}
              aria-atomic="true"
              aria-label={`Marcador: ${match.homeRegistration.team.name} ${score.home}, ${match.awayRegistration.team.name} ${score.away}`}
              sx={{
                fontFamily: '"Plus Jakarta Sans", sans-serif',
                fontWeight: 800,
                fontSize: { xs: Math.min(scoreSize, 28), sm: scoreSize },
                whiteSpace: 'nowrap',
                fontVariantNumeric: 'tabular-nums',
                color: isLive ? 'var(--live)' : 'text.primary',
                lineHeight: 1,
              }}
            >
              <Box
                component="span"
                key={`h${bump.home}`}
                sx={{ display: 'inline-block', animation: bump.home && !reduceMotion ? 'llfBump 0.5s cubic-bezier(.2,.8,.2,1)' : 'none' }}
              >
                {score.home}
              </Box>
              {' : '}
              <Box
                component="span"
                key={`a${bump.away}`}
                sx={{ display: 'inline-block', animation: bump.away && !reduceMotion ? 'llfBump 0.5s cubic-bezier(.2,.8,.2,1)' : 'none' }}
              >
                {score.away}
              </Box>
            </Typography>
          )}
          {isFinished && <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>Final</Typography>}
        </Stack>

        {onTeamClick ? (
          <ButtonBase
            type="button"
            aria-label={`Opciones de ${match.awayRegistration.team.name}`}
            onClick={(e) => {
              e.stopPropagation();
              onTeamClick({
                anchorEl: e.currentTarget,
                teamId: match.awayRegistration.team.id,
                registrationId: match.awayRegistration.id,
                teamName: match.awayRegistration.team.name,
                logoUrl: match.awayRegistration.team.logoUrl,
                competitionId: match.competitionId,
                competitionName: match.competition ? getCompetitionShortLabel(match.competition) : undefined,
              });
            }}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              minWidth: 0,
              p: 0.75,
              borderRadius: 2,
              transition: 'background-color 0.15s ease',
              '&:hover': { bgcolor: 'action.hover' },
              '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
            }}
          >
            <Crest alt={match.awayRegistration.team.name} src={match.awayRegistration.team.logoUrl ?? undefined} sx={{ width: { xs: 44, sm: 64 }, height: { xs: 44, sm: 64 }, mb: 1 }}>
              {match.awayRegistration.team.name[0]}
            </Crest>
            <Typography sx={{ fontWeight: 600, textAlign: 'center', fontSize: { xs: 13, sm: 15 }, overflowWrap: 'anywhere' }}>{match.awayRegistration.team.name}</Typography>
          </ButtonBase>
        ) : (
          <Stack alignItems="center" sx={{ minWidth: 0 }}>
            <Crest alt={match.awayRegistration.team.name} src={match.awayRegistration.team.logoUrl ?? undefined} sx={{ width: { xs: 44, sm: 64 }, height: { xs: 44, sm: 64 }, mb: 1 }}>
              {match.awayRegistration.team.name[0]}
            </Crest>
            <Typography sx={{ fontWeight: 600, textAlign: 'center', fontSize: { xs: 13, sm: 15 }, overflowWrap: 'anywhere' }}>{match.awayRegistration.team.name}</Typography>
          </Stack>
        )}
      </Box>

      {showFeed && events.length > 0 && (
        <Box sx={{ mt: 3, borderTop: '1px solid', borderColor: 'divider', pt: 2 }}>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
            Eventos
          </Typography>
          <Stack spacing={0.5} sx={{ mt: 1, maxHeight: 180, overflow: 'auto' }}>
            <AnimatePresence initial={false}>
              {events.map((e: MatchEvent) => (
                <motion.div
                  key={e.id}
                  initial={{ x: -16, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ duration: 0.18 }}
                >
                  <Stack direction="row" spacing={1.25} alignItems="center" sx={{ py: 0.5 }}>
                    <Box
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                        bgcolor:
                          e.type === 'GOAL'
                            ? 'var(--successSoft)'
                            : e.type === 'RED'
                              ? 'var(--dangerSoft)'
                              : 'var(--warningSoft)',
                        color:
                          e.type === 'GOAL'
                            ? 'var(--success)'
                            : e.type === 'RED'
                              ? 'var(--danger)'
                              : 'var(--warning)',
                        '& svg': { fontSize: 14 },
                      }}
                    >
                      {/* Iconos dibujados, no emoji: el emoji lo pinta cada sistema a su manera. */}
                      {e.type === 'GOAL' ? (
                        <SportsSoccerRounded />
                      ) : e.type === 'SUB' ? (
                        <SwapHorizRounded />
                      ) : (
                        <StyleRounded />
                      )}
                    </Box>
                    {/*
                      El nombre manda y el tipo lo acompaña: la pregunta de quien
                      mira es quien lo hizo, no de que clase de jugada se trata.
                    */}
                    <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0 }} noWrap>
                      {e.player ? `${e.player.firstName} ${e.player.lastName}` : getStatusLabel(e.type)}
                    </Typography>
                    {e.player && (
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {getStatusLabel(e.type)}
                      </Typography>
                    )}
                  </Stack>
                </motion.div>
              ))}
            </AnimatePresence>
          </Stack>
        </Box>
      )}
    </Card>
  );
};
