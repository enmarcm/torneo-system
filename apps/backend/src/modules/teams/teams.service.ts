import { prisma } from '@/lib/prisma';
import { AppError } from '@/utils/app-error';
import { MESSAGES } from '@/config/constants';
import { hashPassword } from '@/utils/password.util';
import { purgeTeam } from '@/utils/cascade.util';
import { trashService } from '@/modules/trash/trash.service';
import { standingsService } from '@/modules/standings/standings.service';
import { Prisma } from '@prisma/client';

/** Nombre del escalón dentro del sistema de liga. El 1 está por encima del 2. */
const DIVISION_NAMES: Record<number, string> = {
  1: 'Primera División',
  2: 'Segunda División',
  3: 'Tercera División',
  4: 'Cuarta División',
};

const divisionName = (level: number | null) =>
  level == null ? null : (DIVISION_NAMES[level] ?? `División ${level}`);

const publicMatchInclude = {
  homeRegistration: {
    select: {
      id: true,
      team: { select: { id: true, name: true, logoUrl: true } },
    },
  },
  awayRegistration: {
    select: {
      id: true,
      team: { select: { id: true, name: true, logoUrl: true } },
    },
  },
  competition: {
    select: {
      id: true,
      name: true,
      kind: true,
      ageGroup: true,
      format: true,
      division: true,
      divisionLevel: true,
      editionId: true,
      edition: { select: { id: true, name: true, year: true, status: true } },
    },
  },
  mvpPlayer: { select: { id: true, firstName: true, lastName: true, photoUrl: true } },
} as const;

const computeRegistrationTotals = (
  registrationId: string,
  matches: Array<{
    status: string;
    homeRegistrationId: string;
    awayRegistrationId: string;
    homeScore: number;
    awayScore: number;
  }>,
) => {
  let matchesPlayed = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;

  for (const m of matches) {
    if (m.status !== 'FINISHED') continue;
    const isHome = m.homeRegistrationId === registrationId;
    const isAway = m.awayRegistrationId === registrationId;
    if (!isHome && !isAway) continue;
    const gf = isHome ? m.homeScore : m.awayScore;
    const ga = isHome ? m.awayScore : m.homeScore;
    matchesPlayed += 1;
    goalsFor += gf;
    goalsAgainst += ga;
    if (gf > ga) wins += 1;
    else if (gf < ga) losses += 1;
    else draws += 1;
  }

  return {
    matchesPlayed,
    wins,
    draws,
    losses,
    goalsFor,
    goalsAgainst,
    goalDiff: goalsFor - goalsAgainst,
    points: wins * 3 + draws,
  };
};

export const teamsService = {
  listPublic: () =>
    prisma.team.findMany({
      where: { status: 'ACTIVE' },
      select: { id: true, name: true, logoUrl: true, status: true, _count: { select: { registrations: true } } },
      orderBy: { name: 'asc' },
    }),

  publicRegistrationSummary: async (registrationId: string) => {
    const reg = await prisma.teamRegistration.findUnique({
      where: { id: registrationId },
      select: {
        id: true,
        status: true,
        outcome: true,
        groupId: true,
        competitionId: true,
        team: { select: { id: true, name: true, logoUrl: true, status: true } },
        group: { select: { id: true, name: true } },
        competition: {
          select: {
            id: true,
            name: true,
            kind: true,
            ageGroup: true,
            format: true,
            division: true,
            divisionLevel: true,
            status: true,
            maxPlayers: true,
            editionId: true,
            edition: { select: { id: true, name: true, year: true, seasonNumber: true, status: true } },
          },
        },
      },
    });
    if (!reg) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');

    const [standingsRows, matches, roster] = await Promise.all([
      standingsService.byCompetition(reg.competitionId, reg.groupId ?? undefined),
      prisma.match.findMany({
        where: {
          competitionId: reg.competitionId,
          OR: [{ homeRegistrationId: registrationId }, { awayRegistrationId: registrationId }],
        },
        include: publicMatchInclude,
        orderBy: { scheduledAt: 'asc' },
      }),
      prisma.rosterEntry.findMany({
        where: { teamRegistrationId: registrationId, status: 'ACTIVE', player: { status: 'ACTIVE' } },
        select: {
          id: true,
          jerseyNumber: true,
          player: { select: { id: true, firstName: true, lastName: true, photoUrl: true, position: true } },
          stats: { select: { matchesPlayed: true, goals: true, assists: true, yellowCards: true, redCards: true } },
        },
      }),
    ]);

    const players = [...roster].sort((a, b) => {
      const goalsDiff = (b.stats?.goals ?? 0) - (a.stats?.goals ?? 0);
      if (goalsDiff !== 0) return goalsDiff;
      const mpDiff = (b.stats?.matchesPlayed ?? 0) - (a.stats?.matchesPlayed ?? 0);
      if (mpDiff !== 0) return mpDiff;
      const lastDiff = a.player.lastName.localeCompare(b.player.lastName, 'es');
      if (lastDiff !== 0) return lastDiff;
      return a.player.firstName.localeCompare(b.player.firstName, 'es');
    });

    const matchTotals = computeRegistrationTotals(registrationId, matches);
    let yellowCards = 0;
    let redCards = 0;
    for (const entry of players) {
      yellowCards += entry.stats?.yellowCards ?? 0;
      redCards += entry.stats?.redCards ?? 0;
    }

    const standingRow = standingsRows.find((r) => r.registrationId === registrationId) ?? null;

    return {
      registration: {
        id: reg.id,
        status: reg.status,
        outcome: reg.outcome,
        group: reg.group,
      },
      team: reg.team,
      competition: reg.competition,
      standing: standingRow ? { ...standingRow, tableSize: standingsRows.length } : null,
      totals: {
        ...matchTotals,
        winRate: matchTotals.matchesPlayed > 0 ? matchTotals.wins / matchTotals.matchesPlayed : 0,
        yellowCards,
        redCards,
      },
      players,
      matches,
    };
  },

  publicProfile: async (teamId: string) => {
    const team = await prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true, name: true, logoUrl: true, status: true },
    });
    if (!team) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');

    const registrations = await prisma.teamRegistration.findMany({
      where: { teamId },
      select: {
        id: true,
        status: true,
        outcome: true,
        group: { select: { id: true, name: true } },
        competition: {
          select: {
            id: true,
            name: true,
            kind: true,
            ageGroup: true,
            format: true,
            division: true,
            divisionLevel: true,
            status: true,
            maxPlayers: true,
            editionId: true,
            edition: { select: { id: true, name: true, year: true, seasonNumber: true, status: true } },
          },
        },
        _count: {
          select: {
            roster: { where: { status: 'ACTIVE', player: { status: 'ACTIVE' } } },
          },
        },
      },
      orderBy: [
        { competition: { edition: { year: 'desc' } } },
        { competition: { edition: { seasonNumber: 'desc' } } },
        { createdAt: 'desc' },
      ],
    });

    const regIds = registrations.map((r) => r.id);
    const matches =
      regIds.length > 0
        ? await prisma.match.findMany({
            where: {
              OR: [{ homeRegistrationId: { in: regIds } }, { awayRegistrationId: { in: regIds } }],
            },
            include: publicMatchInclude,
            orderBy: { scheduledAt: 'asc' },
            take: 500,
          })
        : [];

    const enrichedRegistrations = registrations.map((r) => {
      const regMatches = matches.filter(
        (m) => m.homeRegistrationId === r.id || m.awayRegistrationId === r.id,
      );
      const totals = computeRegistrationTotals(r.id, regMatches);
      const scheduledCount = regMatches.filter(
        (m) => m.status === 'LIVE' || m.status === 'SCHEDULED' || m.status === 'POSTPONED',
      ).length;
      return {
        id: r.id,
        status: r.status,
        outcome: r.outcome,
        group: r.group,
        competition: r.competition,
        totals,
        scheduledCount,
        rosterCount: r._count.roster,
      };
    });

    let matchesPlayed = 0;
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    for (const r of enrichedRegistrations) {
      matchesPlayed += r.totals.matchesPlayed;
      wins += r.totals.wins;
      draws += r.totals.draws;
      losses += r.totals.losses;
      goalsFor += r.totals.goalsFor;
      goalsAgainst += r.totals.goalsAgainst;
    }

    return {
      team,
      totals: {
        tournaments: registrations.length,
        matchesPlayed,
        wins,
        draws,
        losses,
        goalsFor,
        goalsAgainst,
        goalDiff: goalsFor - goalsAgainst,
      },
      registrations: enrichedRegistrations,
      matches,
    };
  },

  list: (page = 1, limit = 50) =>
    prisma.team.findMany({
      skip: (page - 1) * limit,
      take: limit,
      include: {
        leader: { select: { username: true, email: true, status: true } },
        _count: { select: { registrations: true } },
      },
      orderBy: { name: 'asc' },
    }),

  get: async (id: string) => {
    const t = await prisma.team.findUnique({
      where: { id },
      include: {
        leader: { select: { username: true, email: true, status: true } },
        registrations: {
          include: { competition: true, roster: { include: { player: true } } },
        },
      },
    });
    if (!t) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');
    return t;
  },

  create: async (data: {
    name: string;
    logoUrl?: string;
    leaderUsername: string;
    leaderPassword: string;
  }) => {
    const taken = await prisma.user.findUnique({ where: { username: data.leaderUsername } });
    if (taken) throw new AppError(409, 'Ya existe un usuario con ese nombre', 'DUPLICATE');
    return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const team = await tx.team.create({
        data: { name: data.name, logoUrl: data.logoUrl ?? null },
      });
      const passwordHash = await hashPassword(data.leaderPassword);
      await tx.user.create({
        data: {
          username: data.leaderUsername,
          passwordHash,
          role: 'TEAM_LEADER',
          teamId: team.id,
        },
      });
      return team;
    });
  },

  update: (id: string, data: { name?: string; logoUrl?: string }) =>
    prisma.team.update({ where: { id }, data }),

  setStatus: (id: string, status: 'ACTIVE' | 'INACTIVE') =>
    prisma.team.update({ where: { id }, data: { status } }),

  /**
   * Solo se elimina un equipo sin inscripciones históricas. Desactivar
   * conserva su trayectoria y la de sus rivales; purgeTeam aplica la regla.
   */
  remove: async (id: string, actorId?: string) => {
    const team = await prisma.team.findUnique({ where: { id }, include: { leader: true } });
    if (!team) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');

    return trashService.withTrash('TEAM', id, actorId, async (tx) => {
      await purgeTeam(tx, id, team.leader?.id ?? null);
      return { id };
    });
  },

  /**
   * Inscribe un equipo en una competición.
   *
   * Un equipo juega **una sola división por edición**. No es una preferencia de
   * formato: el sistema de liga entrelaza las divisiones de una edición y de ahí
   * salen el ascenso y el descenso, que dejan de significar algo si el mismo
   * club aparece en dos escalones a la vez. La copa y los torneos de menores o
   * especiales no entran en la cuenta: ahí sí puede jugar en paralelo.
   *
   * La regla se aplica sobre las inscripciones vivas. Si el administrador marcó
   * la anterior como "No participa" o la desactivó, el equipo queda libre para
   * entrar a otra división: la puerta de salida existe y es explícita.
   */
  register: async (teamId: string, competitionId: string) => {
    const competition = await prisma.competition.findUnique({
      where: { id: competitionId },
      select: { id: true, editionId: true, kind: true, leagueSystemId: true, ageGroup: true },
    });
    if (!competition) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');

    const already = await prisma.teamRegistration.findFirst({
      where: { teamId, competitionId },
      select: { id: true },
    });
    if (already) throw new AppError(409, MESSAGES.alreadyRegistered, 'ALREADY_REGISTERED');

    if (competition.kind === 'LEAGUE_DIVISION') {
      const inDivision = await prisma.teamRegistration.findFirst({
        where: {
          teamId,
          status: 'ACTIVE',
          outcome: { not: 'WITHDRAWN' },
          competition: { editionId: competition.editionId, ageGroup: competition.ageGroup, leagueSystemId: competition.leagueSystemId, kind: 'LEAGUE_DIVISION' },
        },
        select: {
          competition: { select: { name: true, division: true, divisionLevel: true } },
        },
      });
      if (inDivision) {
        const c = inDivision.competition;
        // Se nombra la división ocupada: "ya está en una" no dice dónde buscarla.
        const where = divisionName(c.divisionLevel) ?? c.division ?? c.name;
        throw new AppError(
          409,
          `El equipo ya está en ${where}. ${MESSAGES.alreadyInDivision}`,
          'ALREADY_IN_DIVISION',
        );
      }
    }

    return prisma.teamRegistration.create({ data: { teamId, competitionId } });
  },

  registrations: (teamId: string) =>
    prisma.teamRegistration.findMany({
      where: { teamId },
      include: {
        competition: { include: { edition: { select: { id: true, name: true, year: true } } } },
        roster: { include: { player: true, stats: true } },
        _count: { select: { homeMatches: true, awayMatches: true } },
      },
    }),

  history: async (id: string) => {
    const team = await prisma.team.findUnique({ where: { id }, select: { id: true } });
    if (!team) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');
    const regs = await prisma.teamRegistration.findMany({
      where: { teamId: id },
      select: { id: true },
    });
    const regIds = regs.map((r) => r.id);
    if (regIds.length === 0) return [];
    return prisma.match.findMany({
      where: {
        OR: [{ homeRegistrationId: { in: regIds } }, { awayRegistrationId: { in: regIds } }],
      },
      include: {
        homeRegistration: { include: { team: true } },
        awayRegistration: { include: { team: true } },
        competition: true,
      },
      orderBy: { scheduledAt: 'desc' },
    });
  },

  stats: async (id: string) => {
    const team = await prisma.team.findUnique({ where: { id }, select: { id: true } });
    if (!team) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');
    const regs = await prisma.teamRegistration.findMany({
      where: { teamId: id },
      select: { id: true },
    });
    const regIds = regs.map((r) => r.id);
    const matches = await prisma.match.findMany({
      where: {
        OR: [{ homeRegistrationId: { in: regIds } }, { awayRegistrationId: { in: regIds } }],
        status: 'FINISHED',
      },
    });
    const totalPlayed = matches.length;
    let wins = 0;
    let losses = 0;
    let draws = 0;
    let goalsFor = 0;
    let goalsAgainst = 0;
    for (const m of matches) {
      const isHome = regIds.includes(m.homeRegistrationId);
      const gf = isHome ? m.homeScore : m.awayScore;
      const ga = isHome ? m.awayScore : m.homeScore;
      goalsFor += gf;
      goalsAgainst += ga;
      if (gf > ga) wins++;
      else if (gf < ga) losses++;
      else draws++;
    }
    return { totalPlayed, wins, losses, draws, goalsFor, goalsAgainst, winRate: totalPlayed > 0 ? wins / totalPlayed : 0 };
  },

  players: async (id: string) => {
    const team = await prisma.team.findUnique({ where: { id }, select: { id: true } });
    if (!team) throw new AppError(404, MESSAGES.notFound, 'NOT_FOUND');
    return prisma.rosterEntry.findMany({
      where: { teamRegistration: { teamId: id }, status: 'ACTIVE' },
      include: {
        player: true,
        teamRegistration: { include: { competition: true } },
        stats: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  },
};
