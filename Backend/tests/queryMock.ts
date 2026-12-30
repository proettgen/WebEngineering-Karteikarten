import { drizzle, type RemoteCallback } from 'drizzle-orm/pg-proxy';
import { vi } from 'vitest';

// Keep Drizzle's SQL generation and result mapping; replace only query execution.
export const query = vi.fn<(...args: [
  sql: string, params: unknown[], method: 'all' | 'execute',
]) => ReturnType<RemoteCallback>>();
export const db = drizzle((sql, params, method) => query(sql, params, method));
