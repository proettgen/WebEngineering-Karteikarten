import { getTableConfig } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cards, folders } from '../drizzle/schema';
import * as service from '../src/services/folderService';
import { query } from './queryMock';

vi.mock('../src/db/index', async () => ({ db: (await import('./queryMock.js')).db }));

const folder = {
  id: 'folder-a', userId: 'user-a', name: 'Algebra', parentId: 'math',
  createdAt: '2025-01-02T00:00:00Z', lastOpenedAt: null,
};
const { id, userId, name, createdAt, parentId } = folder;
const row = [id, name, parentId, userId, createdAt, null];

beforeEach(() => {
  query.mockReset();
  query.mockRejectedValue(new Error('Unexpected database query'));
});

describe('folder service', () => {
  it('inserts a nested folder only if its parent is owned by the user', async () => {
    query.mockResolvedValueOnce({ rows: [[parentId]] }).mockResolvedValueOnce({ rows: [row] })
      .mockResolvedValueOnce({ rows: [] });
    await expect(service.createUserFolder(userId, { name, parentId })).resolves.toEqual(folder);
    expect(query).toHaveBeenNthCalledWith(1, expect.stringContaining('"folders"."user_id" = $2'), [parentId, userId, 1], 'all');
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^insert into "folders"/),
      [expect.stringMatching(/^[0-9a-f-]{36}$/), name, parentId, userId, expect.any(String), null], 'all');
    await expect(service.createUserFolder(userId, { name, parentId: 'foreign' })).rejects.toMatchObject({ statusCode: 403 });
    expect(query).toHaveBeenCalledTimes(3);
  });

  it('stores a root without a parent lookup', async () => {
    query.mockResolvedValueOnce({ rows: [[id, name, null, userId, createdAt, null]] });
    await expect(service.createUserFolder(userId, { name })).resolves.toEqual({ ...folder, parentId: null });
    expect(query).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^insert into "folders"/),
      [expect.any(String), name, null, userId, expect.any(String), null], 'all');
  });

  it('scopes reads and ownership checks to the folder ID and user', async () => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [[id]] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.getUserFolder(id, userId)).resolves.toEqual(folder);
    await expect(service.getUserFolder(id, 'user-b')).resolves.toBeNull();
    await expect(service.verifyFolderOwnership(id, userId)).resolves.toBe(true);
    await expect(service.verifyFolderOwnership(id, 'user-b')).resolves.toBe(false);
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/"id" = \$1.*"user_id" = \$2/), [id, 'user-b', 1], 'all');
    expect(query).toHaveBeenNthCalledWith(4, expect.stringMatching(/"id" = \$1.*"user_id" = \$2/), [id, 'user-b', 1], 'all');
  });

  it('moves an owned folder to root without changing its name, and denies a foreign parent', async () => {
    query.mockResolvedValueOnce({ rows: [[id]] }).mockResolvedValueOnce({ rows: [[id, name, null, userId, createdAt, createdAt]] })
      .mockResolvedValueOnce({ rows: [[id]] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.updateUserFolder(id, userId, { parentId: null }))
      .resolves.toEqual({ ...folder, parentId: null, lastOpenedAt: createdAt });
    expect(query).toHaveBeenNthCalledWith(2,
      expect.stringMatching(/^update "folders" set "parent_id" = \$1, "last_opened_at" = \$2 where .*"user_id" = \$4/),
      [null, expect.any(String), id, userId], 'all');
    await expect(service.updateUserFolder(id, userId, { parentId: 'foreign' })).rejects.toMatchObject({ statusCode: 403 });
    await expect(service.updateUserFolder(id, 'user-b', { name: 'Denied' })).resolves.toBeNull();
    expect(query).toHaveBeenCalledTimes(5);
  });

  it('deletes only the owned folder and delegates dependent card cleanup to the schema', async () => {
    query.mockResolvedValueOnce({ rows: [[id]] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.deleteUserFolder(id, userId)).resolves.toBe(true);
    await expect(service.deleteUserFolder(id, 'user-b')).resolves.toBe(false);
    expect(query).toHaveBeenNthCalledWith(2,
      expect.stringMatching(/^delete from "folders" where .*"id" = \$1.*"user_id" = \$2/), [id, 'user-b'], 'all');
    const cardFolderKey = getTableConfig(cards).foreignKeys.find(key => key.reference().columns.some(column => column.name === cards.folderId.name));
    expect(cardFolderKey?.reference().foreignTable).toBe(folders);
    expect(cardFolderKey?.onDelete).toBe('cascade');
  });

  it.each([
    ['user folders', () => service.getUserFolders(userId, 5, 10), /"user_id" = \$1/, [userId]],
    ['user root folders', () => service.getUserRootFolders(userId, 5, 10), /"user_id" = \$1.*"parent_id" is null/, [userId]],
    ['user folder search', () => service.searchUserFolders(userId, 'Al', 5, 10), /"user_id" = \$1.*"name" ilike \$2/, [userId, '%Al%']],
    ['legacy folders', () => service.getAllFolders(5, 10), /from "folders"/, []],
    ['legacy root folders', () => service.getRootFolders(5, 10), /"parent_id" is null/, []],
    ['legacy child folders', () => service.getChildFolders(parentId, 5, 10), /"parent_id" = \$1/, [parentId]],
    ['legacy folder search', () => service.searchFolders('Al', 5, 10), /"name" ilike \$1/, ['%Al%']],
  ] as const)('paginates %s while returning the count before pagination', async (_label, list, predicate, params) => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [[42]] });
    await expect(list()).resolves.toEqual({ folders: [folder], total: 42 });
    expect(query).toHaveBeenNthCalledWith(1, expect.stringMatching(predicate), [...params, 5, 10], 'all');
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(predicate), [...params], 'all');
    expect(query.mock.calls[1][0]).toMatch(/^select count\(\*\)/);
  });

  it('supports legacy lookup and existence checks', async () => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [[id]] }).mockResolvedValueOnce({ rows: [] });
    await expect(service.getFolderById(id)).resolves.toEqual(folder);
    await expect(service.getFolderById('missing')).resolves.toBeNull();
    await expect(service.folderExists(id)).resolves.toBe(true);
    await expect(service.folderExists('missing')).resolves.toBe(false);
    expect(query).toHaveBeenNthCalledWith(4, expect.stringMatching(/"folders"\."id" = \$1/), ['missing', 1], 'all');
  });

  it('supports legacy create, partial update and delete', async () => {
    query.mockResolvedValueOnce({ rows: [row] }).mockResolvedValueOnce({ rows: [] }).mockResolvedValueOnce({ rows: [] });
    const { id: folderId, ...input } = folder;
    await expect(service.createFolder(input)).resolves.toEqual(folder);
    await expect(service.updateFolder('missing', { name: 'New', parentId: null, createdAt, lastOpenedAt: createdAt })).resolves.toBeNull();
    expect(query).toHaveBeenNthCalledWith(2, expect.stringMatching(/^update "folders" set "name" = \$1, "parent_id" = \$2/),
      ['New', null, createdAt, createdAt, 'missing'], 'all');
    await service.deleteFolder(folderId);
    expect(query).toHaveBeenNthCalledWith(3, expect.stringMatching(/^delete from "folders"/), [folderId], 'execute');
  });
});
