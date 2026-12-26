import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../src/lib/prisma.js', () => ({
  prisma: {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
  },
}));

vi.mock('../../src/lib/config.js', () => ({
  getConfig: () => ({ ADMIN_API_KEY: 'admin_secret_key' }),
}));

import { app } from '../../src/index.js';
import { prisma } from '../../src/lib/prisma.js';

beforeEach(() => {
  vi.mocked(prisma.$queryRaw).mockClear();
  vi.mocked(prisma.$queryRaw).mockResolvedValue([{ '?column?': 1 }]);
});

describe('GET /health', () => {
  it('returns 200 with status ok without touching the database', async () => {
    const res = await app.request('/health');
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('agrigui-ai');
    expect(body.timestamp).toBeDefined();
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('reports the short commit of the running build (to verify deploys)', async () => {
    vi.stubEnv('RENDER_GIT_COMMIT', '247fe8d205bf2cd7514428c4dfd29b35fb76c662');
    try {
      const body = await (await app.request('/health')).json();
      expect(body.commit).toBe('247fe8d');
    } finally {
      vi.unstubAllEnvs();
    }
  });
});

describe('GET /health/db', () => {
  const ADMIN_HEADERS = { 'x-api-key': 'admin_secret_key' };

  it('returns 401 without the admin key and does not touch the database', async () => {
    const res = await app.request('/health/db');
    expect(res.status).toBe(401);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('returns 200 with db reachable when query succeeds', async () => {
    const res = await app.request('/health/db', { headers: ADMIN_HEADERS });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.db).toBe('reachable');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('returns 503 with db unreachable when query fails', async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValueOnce(new Error('connection refused'));

    const res = await app.request('/health/db', { headers: ADMIN_HEADERS });
    expect(res.status).toBe(503);

    const body = await res.json();
    expect(body.status).toBe('error');
    expect(body.db).toBe('unreachable');
  });
});
