import { z } from 'zod';

export const createCompetitionSchema = z.object({
  editionId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullish(),
  format: z.enum(['LEAGUE', 'GROUPS_KNOCKOUT']).optional(),
  kind: z.enum(['STANDALONE_LEAGUE', 'LEAGUE_DIVISION', 'CUP', 'YOUTH', 'SPECIAL']).optional(),
  ageGroup: z.enum(['ADULT', 'YOUTH']).optional(),
  imageUrl: z.string().nullish(),
  division: z.string().nullish(),
  divisionLevel: z.number().int().min(1).max(10).nullable().optional(),
  leagueSystemId: z.string().uuid().nullable().optional(),
  sourceLeagueSystemId: z.string().uuid().nullable().optional(),
  // Legacy fields accepted for compatibility; the service ignores age limits.
  ageMin: z.number().nullish(),
  ageMax: z.number().nullish(),
  requiresAdminEligibility: z.boolean().optional(),
  minPlayers: z.number().int().min(1).optional(),
  maxPlayers: z.number().int().min(1).optional(),
  manualTeamSelection: z.boolean().optional(),
  rounds: z.number().int().min(1).max(4).optional(),
  twoLeggedStages: z.array(z.enum(['R16', 'QUARTER', 'SEMI', 'THIRD', 'FINAL'])).optional(),
  promotionSpots: z.number().int().min(0).optional(),
  relegationSpots: z.number().int().min(0).optional(),
  knockoutQualifiers: z.number().int().optional(),
  numGroups: z.number().int().optional(),
  groupSize: z.number().int().optional(),
  qualifiersPerGroup: z.number().int().optional(),
});
export const updateCompetitionSchema = createCompetitionSchema.partial();
export const competitionStatusSchema = z.object({
  status: z.enum(['DRAFT', 'ACTIVE', 'FINISHED']),
});

/** Ascenso, descenso o baja: lo decide el admin, no la posición en la tabla. */
export const registrationOutcomeSchema = z.object({
  outcome: z.enum(['NONE', 'PROMOTED', 'RELEGATED', 'WITHDRAWN']),
  outcomeNote: z.string().optional(),
});

export const reassignRegistrationSchema = z.object({
  competitionId: z.string().uuid(),
});

export type CreateCompetitionDto = z.infer<typeof createCompetitionSchema>;
