import { asyncHandler } from '@/utils/async-handler';
import { ok, created } from '@/utils/http.util';
import { competitionsService } from './competitions.service';

export const competitionsController = {
  list: asyncHandler(async (req, res) =>
    ok(res, await competitionsService.list(req.query.editionId as string | undefined)),
  ),
  get: asyncHandler(async (req, res) => ok(res, await competitionsService.get(req.params.id))),
  create: asyncHandler(async (req, res) => created(res, await competitionsService.create(req.body))),
  update: asyncHandler(async (req, res) =>
    ok(res, await competitionsService.update(req.params.id, req.body)),
  ),
  setStatus: asyncHandler(async (req, res) =>
    ok(res, await competitionsService.setStatus(req.params.id, req.body.status)),
  ),
  setRegistrationOutcome: asyncHandler(async (req, res) =>
    ok(
      res,
      await competitionsService.setRegistrationOutcome(
        req.params.registrationId,
        req.body.outcome,
        req.body.outcomeNote,
      ),
      'Decisión registrada',
    ),
  ),
  reassignRegistration: asyncHandler(async (req, res) =>
    ok(
      res,
      await competitionsService.reassignRegistration(
        req.params.registrationId,
        req.body.competitionId,
      ),
      'Equipo reasignado correctamente',
    ),
  ),
  removeRegistration: asyncHandler(async (req, res) =>
    ok(
      res,
      await competitionsService.removeRegistration(req.params.registrationId),
      'Equipo quitado de la competiciÃ³n',
    ),
  ),
  remove: asyncHandler(async (req, res) =>
    ok(res, await competitionsService.remove(req.params.id, req.user?.id), 'Eliminado definitivamente'),
  ),
};
