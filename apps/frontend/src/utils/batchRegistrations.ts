import type { Competition } from '@/api/competitions.api';

type Division = Pick<Competition, 'leagueSystemId' | 'editionId' | 'ageGroup'> & { kind: Competition['kind'] | null };

export const divisionSystemKey = (competition: Division) =>
  competition.leagueSystemId ?? `${competition.editionId}:${competition.ageGroup}`;

export const conflictsWithSelectedDivision = (competition: Division & { id: string }, selected: Array<Division & { id: string }>) =>
  competition.kind === 'LEAGUE_DIVISION' && selected.some((other) =>
    other.id !== competition.id && other.kind === 'LEAGUE_DIVISION' && divisionSystemKey(other) === divisionSystemKey(competition));

/** Keep successful registrations when another category fails; retry only failures. */
export async function registerSelectedCompetitions(ids: string[], register: (id: string) => Promise<unknown>) {
  const succeeded: string[] = [];
  const failed: Array<{ id: string; error: unknown }> = [];
  for (const id of new Set(ids)) {
    try {
      await register(id);
      succeeded.push(id);
    } catch (error) {
      failed.push({ id, error });
    }
  }
  return { succeeded, failed };
}

export interface ReassignSourceRegistration {
  id: string;
  competitionId: string;
  status: string;
  outcome: string;
  competition: Division;
}

/**
 * Motivo por el que una inscripción no puede reasignarse a `target`, o `null` si es válida.
 *
 * Excluye la propia inscripción de origen para permitir cambiar de división
 * dentro de la misma liga (ej. Primera -> Segunda) sin auto-conflicto, mientras
 * mantiene la restricción de una sola división activa por liga en categoría libre
 * y permite múltiples inscripciones en juveniles/menores, copa o torneos especiales.
 */
export const reassignBlockedReason = (
  target: Division & { id: string },
  source: ReassignSourceRegistration,
  teamRegistrations: ReassignSourceRegistration[],
): string | null => {
  if (target.id === source.competitionId) return 'Competición actual';
  if (teamRegistrations.some((r) => r.id !== source.id && r.competitionId === target.id)) {
    return 'Ya inscrito en esta categoría';
  }
  if (target.kind === 'LEAGUE_DIVISION' && source.status === 'ACTIVE') {
    const hasOtherDivision = teamRegistrations.some(
      (r) =>
        r.id !== source.id &&
        r.status === 'ACTIVE' &&
        r.outcome !== 'WITHDRAWN' &&
        r.competition.kind === 'LEAGUE_DIVISION' &&
        divisionSystemKey(r.competition) === divisionSystemKey(target),
    );
    if (hasOtherDivision) return 'Ya tiene división en esta liga';
  }
  return null;
};
