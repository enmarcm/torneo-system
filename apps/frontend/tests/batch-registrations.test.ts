import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conflictsWithSelectedDivision, reassignBlockedReason, registerSelectedCompetitions, type ReassignSourceRegistration } from '../src/utils/batchRegistrations';
import type { Competition } from '../src/api/competitions.api';

const division = (id: string, changes: Partial<Competition> = {}) => ({
  id, editionId: 'edition', ageGroup: 'ADULT' as const, kind: 'LEAGUE_DIVISION' as const,
  leagueSystemId: 'league', ...changes,
});

test('multiple categories register once each and all successes are reported', async () => {
  const calls: string[] = [];
  const result = await registerSelectedCompetitions(['liga', 'copa', 'menores', 'copa'], async (id) => { calls.push(id); });
  assert.deepEqual(calls, ['liga', 'copa', 'menores']);
  assert.deepEqual(result, { succeeded: calls, failed: [] });
});

test('partial failures preserve successes and retry only the failed category', async () => {
  const error = new Error('No hay cupo');
  const calls: string[] = [];
  const result = await registerSelectedCompetitions(['liga', 'copa', 'menores'], async (id) => {
    calls.push(id);
    if (id === 'copa') throw error;
  });
  assert.deepEqual(calls, ['liga', 'copa', 'menores']);
  assert.deepEqual(result.succeeded, ['liga', 'menores']);
  assert.deepEqual(result.failed, [{ id: 'copa', error }]);
  const retried: string[] = [];
  await registerSelectedCompetitions(result.failed.map(({ id }) => id), async (id) => { retried.push(id); });
  assert.deepEqual(retried, ['copa']);
});

test('the selected division remains removable and excludes other divisions in its league', () => {
  const selected = division('primera');
  assert.equal(conflictsWithSelectedDivision(selected, [selected]), false);
  assert.equal(conflictsWithSelectedDivision(division('segunda'), [selected]), true);
  assert.equal(conflictsWithSelectedDivision(division('copa', { kind: 'CUP' }), [selected]), false);
  assert.equal(conflictsWithSelectedDivision(division('menores', { leagueSystemId: 'youth-league', ageGroup: 'YOUTH' }), [selected]), false);
  assert.equal(conflictsWithSelectedDivision(division('other-season', { leagueSystemId: 'next-league', editionId: 'next-edition' }), [selected]), false);
});

test('legacy leagues without a system use edition and age group to prevent conflicting selections', () => {
  const selected = division('primera', { leagueSystemId: null });
  assert.equal(conflictsWithSelectedDivision(division('segunda', { leagueSystemId: null }), [selected]), true);
  assert.equal(conflictsWithSelectedDivision(division('menores', { leagueSystemId: null, ageGroup: 'YOUTH' }), [selected]), false);
  assert.equal(conflictsWithSelectedDivision(division('next', { leagueSystemId: null, editionId: 'next' }), [selected]), false);
});

const reg = (id: string, competitionId: string, changes: Partial<Competition> = {}): ReassignSourceRegistration => ({
  id,
  competitionId,
  status: 'ACTIVE',
  outcome: 'NONE',
  competition: division(competitionId, changes),
});

test('reassignBlockedReason blocks current and duplicate registrations', () => {
  const primera = reg('r-1', 'primera');
  const copa = reg('r-2', 'copa', { kind: 'CUP', leagueSystemId: null });
  const regs = [primera, copa];
  assert.equal(reassignBlockedReason(division('primera'), primera, regs), 'Competición actual');
  assert.equal(reassignBlockedReason(division('copa', { kind: 'CUP', leagueSystemId: null }), primera, regs), 'Ya inscrito en esta categoría');
});

test('reassignBlockedReason allows moving Primera to Segunda and blocks moving Copa into Segunda when Primera is active', () => {
  const primera = reg('r-1', 'primera');
  const copa = reg('r-2', 'copa', { kind: 'CUP', leagueSystemId: null });
  const regs = [primera, copa];
  assert.equal(reassignBlockedReason(division('segunda'), primera, regs), null);
  assert.equal(reassignBlockedReason(division('segunda'), copa, regs), 'Ya tiene división en esta liga');
});

test('reassignBlockedReason allows multiple youth teams alongside adult league division', () => {
  const adultPrimera = reg('r-1', 'primera');
  const sub12 = reg('r-2', 'sub12', { kind: 'STANDALONE_LEAGUE', ageGroup: 'YOUTH', leagueSystemId: null });
  const sub15 = reg('r-3', 'sub15', { kind: 'STANDALONE_LEAGUE', ageGroup: 'YOUTH', leagueSystemId: null });
  const regs = [adultPrimera, sub12, sub15];
  assert.equal(
    reassignBlockedReason(division('sub17', { kind: 'STANDALONE_LEAGUE', ageGroup: 'YOUTH', leagueSystemId: null }), sub15, regs),
    null,
  );
  assert.equal(
    reassignBlockedReason(division('sub12', { kind: 'STANDALONE_LEAGUE', ageGroup: 'YOUTH', leagueSystemId: null }), sub15, regs),
    'Ya inscrito en esta categoría',
  );
});
