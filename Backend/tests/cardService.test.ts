import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as service from '../src/services/cardService';
import type { Card } from '../src/types';
import { query } from './queryMock';

vi.mock('../src/db/index', async () => ({ db: (await import('./queryMock.js')).db }));

const userId = 'user-a';
const card: Card = {
  id: 'card-b',
  title: 'Sets',
  question: 'What does union do?',
  answer: 'Combines elements',
  currentLearningLevel: 1,
  createdAt: '2025-01-02T00:00:00Z',
  tags: null,
  folderId: 'math',
};
const row = [card.id, card.title, card.question, card.answer, 1, card.createdAt, null, card.folderId];

beforeEach(() => {
  query.mockReset();
  query.mockRejectedValue(new Error('Unexpected database query'));
});

describe('card service', () => {
  it('creates a card only after checking ownership of the destination', async () => {
    const { id, ...input } = card;
    query.mockResolvedValueOnce({ rows: [[1]] }).mockResolvedValueOnce({ rows: [row] });
    await expect(service.createUserCard(userId, input)).resolves.toEqual(card);
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('"folders"."user_id"'), [card.folderId, userId], 'all');
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('insert into "cards"'),
      [expect.stringMatching(/^[0-9a-f-]{36}$/), card.title, card.question, card.answer, 1, card.createdAt, null, card.folderId], 'all');

    query.mockResolvedValueOnce({ rows: [[0]] });
    await expect(service.createUserCard(userId, input)).rejects.toMatchObject({ statusCode: 403 });
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('scopes a card read to the requesting user and hides a foreign card', async () => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.getUserCard(card.id, 'user-b')).resolves.toEqual(card);
    await expect(service.getUserCard(card.id, userId)).resolves.toBeNull();
    expect(query).toHaveBeenNthCalledWith(2,
      expect.stringMatching(/inner join "folders".*"cards"\."id" = \$1.*"folders"\."user_id" = \$2/),
      [card.id, userId, 1], 'all');
  });

  it('updates the learning level for the owner and does not write for another user', async () => {
    query.mockResolvedValueOnce({ rows: [[1]] }).mockResolvedValueOnce({ rows: [[...row.slice(0, 4), 5, ...row.slice(5)]] })
      .mockResolvedValueOnce({ rows: [[0]] });
    await expect(service.updateUserCard(card.id, 'user-b', { currentLearningLevel: 5 }))
      .resolves.toEqual({ ...card, currentLearningLevel: 5 });
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^update "cards" set "current_learning_level" = \$1/), [5, card.id], 'all');
    await expect(service.updateUserCard(card.id, userId, { currentLearningLevel: 5 })).resolves.toBeNull();
    expect(query).toHaveBeenNthCalledWith(3, expect.stringContaining('"folders"."user_id" = $2'), [card.id, userId], 'all');
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('deletes only an owned card', async () => {
    query.mockResolvedValueOnce({ rows: [[0]] }).mockResolvedValueOnce({ rows: [[1]] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.deleteUserCard(card.id, userId)).resolves.toBe(false);
    await expect(service.deleteUserCard(card.id, 'user-b')).resolves.toBe(true);
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('"folders"."user_id" = $2'), [card.id, userId], 'all');
    expect(query).toHaveBeenNthCalledWith(3, expect.stringMatching(/^delete from "cards" where "cards"\."id" = \$1/), [card.id], 'execute');
  });

  it.each([
    ['owned', (filter: Parameters<typeof service.getUserCards>[1]) => service.getUserCards(userId, filter), [userId]],
    ['legacy', service.getAllCards, []],
  ] as const)('uses the same folder/title/tag predicates for %s pagination and count', async (_label, list, ownerParams) => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [[31]] });
    await expect(list({
      folderId: card.folderId, title: 'Set', tags: 'math, theory', sortBy: 'currentLearningLevel', order: 'asc', limit: 5, offset: 10,
    })).resolves.toEqual({ cards: [card], total: 31 });
    const [[pageSql, pageParams], [countSql, countParams]] = query.mock.calls;
    expect(pageSql).toMatch(/"folder_id" = .*"title" ilike .*"tags" && ARRAY\[\$\d+, \$\d+\]::text\[\]/);
    expect(pageSql).toMatch(/order by (?:"cards"\.)?"current_learning_level" asc limit \$\d+ offset \$\d+$/);
    expect(countSql.split(' where ')[1]).toBe(pageSql.split(' where ')[1].split(' order by ')[0]);
    expect(countParams).toEqual([...ownerParams, card.folderId, '%Set%', 'math', 'theory']);
    expect(pageParams).toEqual([...countParams, 5, 10]);
  });

  it.each([
    ['owned', () => service.getUserCards(userId, {}), [userId]],
    ['legacy', () => service.getAllCards({}), []],
  ] as const)('uses default %s pagination on an empty page', async (_label, list, params) => {
    query.mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });
    await expect(list()).resolves.toEqual({ cards: [], total: 0 });
    expect(query).toHaveBeenNthCalledWith(1, expect.stringMatching(/"created_at" desc limit/), [...params, 20], 'all');
  });

  it('lists cards in an owned folder and rejects another folder before fetching its cards', async () => {
    query.mockResolvedValueOnce({ rows: [[1]] }).mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.getUserCardsByFolder(userId, card.folderId)).resolves.toEqual([card]);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringContaining('"cards"."folder_id" = $1'), [card.folderId], 'all');
    await expect(service.getUserCardsByFolder(userId, 'foreign')).rejects.toMatchObject({ statusCode: 403 });
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('supports legacy single-card reads and lookup by folder', async () => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [row] });
    await expect(service.getCardById(card.id)).resolves.toEqual(card);
    await expect(service.getCardById('missing')).resolves.toBeNull();
    await expect(service.getCardsByFolder(card.folderId)).resolves.toEqual([card]);
    expect(query).toHaveBeenNthCalledWith(3, expect.stringMatching(/"folder_id" = \$1.*"created_at" desc/), [card.folderId], 'all');
  });

  it('supports legacy create, partial update and delete', async () => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });
    const { id, ...input } = card;
    await expect(service.createCard(input)).resolves.toEqual(card);
    await expect(service.updateCard(id, { title: 'New title' })).resolves.toBeNull();
    await service.deleteCard(id);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^update "cards" set "title" = \$1/), ['New title', id], 'all');
    expect(query).toHaveBeenNthCalledWith(3, expect.stringMatching(/^delete from "cards"/), [id], 'execute');
  });

  it('reports a database failure as a server error rather than not found', async () => {
    await expect(service.getUserCard(card.id, userId)).rejects.toMatchObject({ statusCode: 500 });
  });
});
