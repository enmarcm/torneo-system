import { Router } from 'express';
import { authMiddleware } from '@/middlewares/auth.middleware';
import { requireRole, restrictFields } from '@/middlewares/role.middleware';
import { validate } from '@/middlewares/validate.middleware';
import { audit } from '@/middlewares/audit.middleware';
import { competitionsController } from './competitions.controller';
import {
  createCompetitionSchema,
  updateCompetitionSchema,
  competitionStatusSchema,
  registrationOutcomeSchema,
  reassignRegistrationSchema,
} from './competitions.schema';
import { MEDIA_FIELDS, MEDIA_ROLES } from '@/config/roles';

export const competitionsRouter = Router();

competitionsRouter.get('/', competitionsController.list);
competitionsRouter.get('/:id', authMiddleware, requireRole('ADMIN'), competitionsController.get);
competitionsRouter.post(
  '/',
  authMiddleware,
  requireRole('ADMIN'),
  validate(createCompetitionSchema),
  audit('CREATE', 'Competition'),
  competitionsController.create,
);
/* El community manager entra a este PATCH, pero solo con `imageUrl`. */
competitionsRouter.patch(
  '/:id',
  authMiddleware,
  requireRole(...MEDIA_ROLES),
  restrictFields(['COMMUNITY_MANAGER'], MEDIA_FIELDS.competition),
  validate(updateCompetitionSchema),
  audit('UPDATE', 'Competition'),
  competitionsController.update,
);
competitionsRouter.patch(
  '/:id/status',
  authMiddleware,
  requireRole('ADMIN'),
  validate(competitionStatusSchema),
  audit('STATUS', 'Competition'),
  competitionsController.setStatus,
);
competitionsRouter.patch(
  '/registrations/:registrationId/outcome',
  authMiddleware,
  requireRole('ADMIN'),
  validate(registrationOutcomeSchema),
  audit('OUTCOME', 'TeamRegistration'),
  competitionsController.setRegistrationOutcome,
);
competitionsRouter.patch(
  '/registrations/:registrationId/competition',
  authMiddleware,
  requireRole('ADMIN'),
  validate(reassignRegistrationSchema),
  audit('REASSIGN', 'TeamRegistration'),
  competitionsController.reassignRegistration,
);
/* Quita un equipo de esta competiciÃ³n, sin tocar el club ni sus otras inscripciones. */
competitionsRouter.delete(
  '/registrations/:registrationId',
  authMiddleware,
  requireRole('ADMIN'),
  audit('DELETE', 'TeamRegistration'),
  competitionsController.removeRegistration,
);
competitionsRouter.delete(
  '/:id',
  authMiddleware,
  requireRole('ADMIN'),
  audit('DELETE', 'Competition'),
  competitionsController.remove,
);
