import { describe, expect, it } from 'vitest';
import { createAnalyticsBody, updateAnalyticsBody } from '../src/validation/analyticsValidation';
import { loginBody, registerBody } from '../src/validation/authValidation';
import { cardCreateInFolderSchema, cardSchema, cardSortSchema, cardUpdateSchema } from '../src/validation/cardValidation';
import { booleanQuerySchema, positiveIntegerStringSchema } from '../src/validation/common';
import { folderHierarchySchema, folderInputSchema } from '../src/validation/folderValidation';
import { paginationSchema, searchPaginationSchema, sortedPaginationSchema } from '../src/validation/pagination';

describe('backend request validation', () => {
  it.each([
    ['basic', paginationSchema],
    ['search', searchPaginationSchema],
    ['sorted', sortedPaginationSchema],
  ] as const)('enforces bounds and converts HTTP query strings for %s pagination', (_kind, schema) => {
    expect(schema.parse({ limit: '100', offset: '0' })).toMatchObject({ limit: 100, offset: 0 });
    expect(schema.parse({ limit: '1', offset: '3' })).toMatchObject({ limit: 1, offset: 3 });
    expect(schema.parse({})).toEqual({});
    for (const invalid of [{ limit: '0' }, { limit: '101' }, { limit: 5 }, { offset: '-1' }]) {
      expect(schema.safeParse(invalid).success).toBe(false);
    }
  });

  it('rejects invalid sorting and accepts a case-insensitive direction', () => {
    expect(sortedPaginationSchema.parse({ order: 'DESC' })).toEqual({ order: 'DESC' });
    expect(sortedPaginationSchema.safeParse({ order: 'sideways' }).success).toBe(false);
    expect(cardSortSchema.safeParse({ sortBy: 'question' }).success).toBe(false);
    expect(cardSortSchema.safeParse({ order: 'sideways' }).success).toBe(false);
  });

  it('requires complete card creation data and normalizes tags', () => {
    const content = { title: ' Sets ', question: 'Union?', answer: 'Combine elements' };
    const card = { ...content, currentLearningLevel: 0, createdAt: '2025-01-02T00:00:00Z',
      folderId: '00000000-0000-4000-8000-000000000001' };
    expect(cardSchema.safeParse(content).success).toBe(false);
    expect(cardSchema.parse(card).tags).toBeNull();
    expect(cardSchema.parse({ ...card, tags: [' '] }).tags).toBeNull();
    expect(cardSchema.parse({ ...card, tags: [' math ', ' '] })).toMatchObject({ title: 'Sets', tags: ['math'] });
    expect(cardCreateInFolderSchema.parse(content)).toMatchObject({ currentLearningLevel: 0, tags: null });
    expect(cardCreateInFolderSchema.parse({ ...content, tags: [' '] }).tags).toBeNull();
    expect(cardCreateInFolderSchema.parse({ ...content, tags: [' math ', ' '] }).tags).toEqual(['math']);
  });

  it('accepts a partial learning-level update at either bound and rejects invalid values', () => {
    for (const currentLearningLevel of [0, 5]) {
      expect(cardUpdateSchema.parse({ currentLearningLevel })).toEqual({ currentLearningLevel });
    }
    for (const currentLearningLevel of [-1, 6, 1.5, '2']) {
      expect(cardUpdateSchema.safeParse({ currentLearningLevel }).success).toBe(false);
    }
  });

  it('rejects whitespace-only folders and enforces a positive, bounded hierarchy depth', () => {
    expect(folderInputSchema.parse({ name: ' Algebra ', parentId: null })).toEqual({ name: 'Algebra', parentId: null });
    for (const invalid of [{}, { name: '  ' }, { name: 'Math', parentId: 123 }]) {
      expect(folderInputSchema.safeParse(invalid).success).toBe(false);
    }
    expect(folderHierarchySchema.parse({ includeCards: 'false', maxDepth: '10' })).toEqual({ includeCards: false, maxDepth: 10 });
    for (const maxDepth of ['0', '11']) {
      expect(folderHierarchySchema.safeParse({ maxDepth }).success).toBe(false);
    }
  });

  it('handles shared query converters without accepting invalid input', () => {
    expect(booleanQuerySchema.parse('false')).toBe(false);
    expect(booleanQuerySchema.safeParse('yes').success).toBe(false);
    expect(positiveIntegerStringSchema.parse('2')).toBe(2);
    expect(positiveIntegerStringSchema.safeParse('-1').success).toBe(false);
  });

  it('defaults analytics counters and requires at least one valid field for updates', () => {
    expect(createAnalyticsBody.parse({})).toEqual({
      totalLearningTime: 0, totalCardsLearned: 0, totalCorrect: 0, totalWrong: 0, resets: 0,
    });
    expect(updateAnalyticsBody.parse({ resets: 0 })).toEqual({ resets: 0 });
    for (const invalid of [{}, { resets: -1 }, { totalLearningTime: '30' }, { totalCorrect: 1.5 }]) {
      expect(updateAnalyticsBody.safeParse(invalid).success).toBe(false);
    }
  });

  it('accepts valid credentials and rejects missing or malformed registration and login fields', () => {
    const password = 'Example1!';
    expect(registerBody.safeParse({ username: 'student', password }).success).toBe(true);
    expect(registerBody.safeParse({ username: 's', password }).success).toBe(false);
    expect(loginBody.safeParse({ usernameOrEmail: 'student', password }).success).toBe(true);
    expect(loginBody.safeParse({ usernameOrEmail: 'student' }).success).toBe(false);
  });
});
