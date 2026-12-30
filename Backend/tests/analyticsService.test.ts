import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as service from '../src/services/analyticsService';
import { query } from './queryMock';

vi.mock('../drizzle/db', async () => ({ db: (await import('./queryMock.js')).db }));

const userId = 'user-a';
const record = {
  id: 'record-a', userId, totalLearningTime: 90, totalCardsLearned: 4, totalCorrect: 3,
  totalWrong: 1, resets: 2, updatedAt: '2025-01-02T00:00:00Z',
};
const row = Object.values(record);
const empty = { totalLearningTime: 0, totalCardsLearned: 0, totalCorrect: 0, totalWrong: 0, resets: 0 };
const session = { timeSpent: 30, cardsStudied: 3, correctAnswers: 2, wrongAnswers: 1 };

beforeEach(() => {
  query.mockReset();
  query.mockRejectedValue(new Error('Unexpected database query'));
});

describe('analytics service', () => {
  it('accumulates time, studied cards and answer counts without resetting other fields', async () => {
    const updated = { ...record, totalLearningTime: 120, totalCardsLearned: 7, totalCorrect: 5, totalWrong: 2 };
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [Object.values(updated)] });
    await expect(service.trackStudySession(userId, session)).resolves.toEqual(updated);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^update "analytics" set .*"analytics"\."user_id" = \$6/),
      [120, 7, 5, 2, expect.any(String), userId], 'all');
  });

  it.each([
    ['study time cannot be negative', { ...session, timeSpent: -1 }],
    ['answer counts must sum to studied cards', { ...session, wrongAnswers: 0 }],
  ])('does not access analytics when %s', async (_label, data) => {
    await expect(service.trackStudySession(userId, data)).rejects.toMatchObject({ statusCode: 400 });
    expect(query).not.toHaveBeenCalled();
  });

  it('initializes missing statistics for an existing user', async () => {
    const created = { ...record, ...empty };
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [[userId]] })
      .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [Object.values(created)] });
    await expect(service.getUserAnalytics(userId)).resolves.toEqual(created);
    expect(query).toHaveBeenNthCalledWith(4, expect.stringMatching(/^insert into "analytics"/),
      [userId, 0, 0, 0, 0, 0, expect.any(String)], 'all');
  });

  it('does not insert analytics if the owner does not exist or already has analytics', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [[userId]] }).mockResolvedValueOnce({ rows: [row] });
    await expect(service.createUserAnalytics(userId, empty)).rejects.toMatchObject({ statusCode: 404 });
    await expect(service.createUserAnalytics(userId, empty)).rejects.toMatchObject({ statusCode: 409 });
    expect(query.mock.calls.every(([sql]) => sql.startsWith('select'))).toBe(true);
  });

  it('increments only the reset count for a valid reset type', async () => {
    const updated = { ...record, resets: 3 };
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [Object.values(updated)] });
    await expect(service.trackReset(userId, 'folder')).resolves.toEqual(updated);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^update "analytics" set "resets" = \$1, "updated_at" = \$2/),
      [3, expect.any(String), userId], 'all');
  });

  it('adds supplied counters and retains those omitted from incremental updates', async () => {
    const updated = { ...record, totalCorrect: 6, resets: 3 };
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [Object.values(updated)] });
    await expect(service.incrementAnalytics(userId, { totalCorrect: 3, resets: 1 })).resolves.toEqual(updated);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^update "analytics"/),
      [90, 4, 6, 1, 3, expect.any(String), userId], 'all');
  });

  it('rejects negative values and reports updates against a missing record', async () => {
    await expect(service.incrementAnalytics(userId, { resets: -1 })).rejects.toMatchObject({ statusCode: 400 });
    await expect(service.updateUserAnalytics(userId, { totalCorrect: -1 })).rejects.toMatchObject({ statusCode: 400 });
    expect(query).not.toHaveBeenCalled();
    query.mockResolvedValueOnce({ rows: [] });
    await expect(service.updateUserAnalytics(userId, { resets: 0 })).rejects.toMatchObject({ statusCode: 404 });
  });

  it('deletes only analytics associated with the requested user and reports no match', async () => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.deleteUserAnalytics(userId)).resolves.toBe(true);
    await expect(service.deleteUserAnalytics('user-b')).resolves.toBe(false);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^delete from "analytics" where "analytics"\."user_id" = \$1/),
      ['user-b'], 'all');
  });

  it('preserves legacy lookup and record-ID update/delete behavior', async () => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.getAnalytics()).resolves.toBeNull();
    await expect(service.createAnalytics({ userId, ...empty })).resolves.toEqual(record);
    await expect(service.updateAnalytics('missing', { resets: 1 })).resolves.toBeNull();
    await expect(service.deleteAnalytics('missing')).resolves.toBe(false);
    expect(query).toHaveBeenNthCalledWith(3, expect.stringContaining('"analytics"."id" = $3'), [1, expect.any(String), 'missing'], 'all');
    expect(query).toHaveBeenNthCalledWith(4, expect.stringContaining('"analytics"."id" = $1'), ['missing'], 'all');
  });

  it('maps a failed analytics query to an application server error', async () => {
    await expect(service.getUserAnalytics(userId)).rejects.toMatchObject({ statusCode: 500 });
  });
});
