import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppError } from '../src/utils/AppError';
import { globalErrorHandler } from '../src/utils/errorHandler';

function appWithError(error: Error) {
  const app = express();
  app.get('/', (_req, _res, next) => next(error));
  app.use(globalErrorHandler);
  return app;
}

afterEach(() => vi.restoreAllMocks());

describe('global error handler', () => {
  it.each([[404, 'fail'], [503, 'error']])('preserves the status and message of an AppError (%i)', async (code, status) => {
    const response = await request(appWithError(new AppError('Known failure', code))).get('/');
    expect(response.status).toBe(code);
    expect(response.body).toEqual({ status, message: 'Known failure' });
  });

  it('logs unexpected errors and returns a generic 500 response', async () => {
    const error = new Error('Internal driver details');
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await request(appWithError(error)).get('/');
    expect(response.status).toBe(500);
    expect(response.body).toEqual({ status: 'error', message: 'Something went very wrong on the server!' });
    expect(log).toHaveBeenCalledWith(expect.any(String), error);
  });
});
