import type { Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { trackStudySession } from '../src/controllers/analyticsController';
import * as analyticsService from '../src/services/analyticsService';
import type { AuthenticatedRequest } from '../src/types/authTypes';
import { AppError } from '../src/utils/AppError';

vi.mock('../src/services/analyticsService', () => ({ trackStudySession: vi.fn() }));

describe('analytics study-session controller', () => {
  const user = { id: 'user-a', username: 'student', created_at: '', updated_at: '' };
  const body = { timeSpent: 30, cardsStudied: 3, correctAnswers: 2, wrongAnswers: 1 };

  it('sends saved statistics and 200 after tracking a session', async () => {
    const saved = { id: 'record', userId: user.id, updatedAt: '2025-01-02T00:00:00Z',
      totalLearningTime: 30, totalCardsLearned: 3, totalCorrect: 2, totalWrong: 1, resets: 0 };
    vi.mocked(analyticsService.trackStudySession).mockResolvedValueOnce(saved);
    const res: Partial<Response> = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    await trackStudySession({ user, body } as AuthenticatedRequest, res as Response, next);
    expect(analyticsService.trackStudySession).toHaveBeenCalledExactlyOnceWith(user.id, body);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: 'success', data: saved }));
    expect(next).not.toHaveBeenCalled();
  });

  it('forwards a 400 for inconsistent answers without updating statistics', async () => {
    vi.clearAllMocks();
    const res: Partial<Response> = { status: vi.fn() };
    const next = vi.fn();
    await trackStudySession({ user, body: { ...body, cardsStudied: 4 } } as AuthenticatedRequest, res as Response, next);
    expect(next.mock.calls[0][0]).toBeInstanceOf(AppError);
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
    expect(analyticsService.trackStudySession).not.toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });
});
